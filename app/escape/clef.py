"""Drawing checks with Cloudflare Workers AI's Clef models.

A drawing is re-encoded here (never stored, never logged) and sent to Clef
with the puzzle's hidden yes/no question. Clef answers with a probability.
Uses only the standard library, called from a worker thread.
"""

from __future__ import annotations

import asyncio
import base64
import io
import json
import logging
import urllib.error
import urllib.request
from typing import Any

from PIL import Image, UnidentifiedImageError

from app.config import AiConfig

logger = logging.getLogger(__name__)
CLEF_URL = "https://api.cloudflare.com/client/v4/accounts/{account}/ai/run/@cf/cloudflare/{model}"
MAX_DRAWING_BYTES = 2 * 1024 * 1024
MAX_DRAWING_PIXELS = 4_000_000
MAX_SIDE = 768
TIMEOUT_SEC = 30
STATE = (
    "A quick hand-drawn sketch made by a player in a party game, drawn with a finger "
    "or mouse on a blank white canvas. Sketches are rough, simple and often messy."
)


class DrawingError(ValueError):
    def __init__(self, code: str) -> None:
        self.code = code
        super().__init__(code)


def prepare_drawing(raw: bytes) -> str:
    """Validate a PNG drawing and return it as base64 JPEG on white.

    Rejects non-PNGs, oversized or huge images, and blank canvases (so an
    empty canvas never costs a model call).
    """
    if len(raw) > MAX_DRAWING_BYTES:
        raise DrawingError("drawing_too_large")
    if not raw.startswith(b"\x89PNG\r\n\x1a\n"):
        raise DrawingError("invalid_drawing")
    try:
        with Image.open(io.BytesIO(raw)) as image:
            if image.format != "PNG" or image.width * image.height > MAX_DRAWING_PIXELS:
                raise DrawingError("invalid_drawing")
            image.load()
            rgba = image.convert("RGBA")
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError) as exc:
        raise DrawingError("invalid_drawing") from exc
    canvas = Image.new("RGB", rgba.size, "white")
    canvas.paste(rgba, mask=rgba.getchannel("A"))
    # Anything darker than near-white counts as ink.
    if canvas.convert("L").point(lambda value: 255 if value < 235 else 0).getbbox() is None:
        raise DrawingError("blank_drawing")
    canvas.thumbnail((MAX_SIDE, MAX_SIDE))
    output = io.BytesIO()
    canvas.save(output, format="JPEG", quality=85)
    return base64.b64encode(output.getvalue()).decode("ascii")


def _post(ai: AiConfig, payload: dict[str, Any]) -> dict[str, Any]:
    request = urllib.request.Request(
        CLEF_URL.format(account=ai.account_id, model=ai.model),
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {ai.api_token}",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=TIMEOUT_SEC) as response:
            return json.loads(response.read())
    except urllib.error.HTTPError as exc:
        # Error text only: never the drawing, never the token.
        logger.warning("Clef error %s: %s", exc.code, exc.read()[:300])
        raise DrawingError("check_failed") from exc
    except (urllib.error.URLError, TimeoutError, ValueError) as exc:
        logger.warning("Clef request failed: %s", type(exc).__name__)
        raise DrawingError("check_failed") from exc


async def ask_drawing(ai: AiConfig, image_b64: str, puzzle: dict[str, Any]) -> float:
    """Probability (0-1) that the drawing matches the puzzle's question."""
    question: dict[str, Any] = {"type": "noul", "instructions": puzzle["question"]}
    if puzzle.get("criteria"):
        question["criteria"] = dict(puzzle["criteria"])
    payload = {
        "model": ai.model,
        "state": STATE,
        "images": [{"content_type": "image/jpeg", "base64": image_b64}],
        "questions": {"match": question},
    }
    body = await asyncio.to_thread(_post, ai, payload)
    try:
        if not body.get("success", False):
            raise KeyError("success")
        return float(body["result"]["answers"]["match"]["noul"])
    except (KeyError, TypeError, ValueError) as exc:
        logger.warning("Clef returned an unexpected response.")
        raise DrawingError("check_failed") from exc
