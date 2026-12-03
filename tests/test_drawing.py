import io
import json
from dataclasses import replace
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw

import app.main as main_module
from app.config import AiConfig, LimitsConfig, load_config
from app.escape.clef import DrawingError, prepare_drawing
from app.escape.engine import EscapeEngine, EscapeEngineError
from app.escape.store import RoomStore
from app.main import create_app
from tests.test_app import _drain, _receive_until, make_config

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = {"origin": "http://testserver"}


def drawing_png(*, blank=False, size=512):
    image = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    if not blank:
        draw = ImageDraw.Draw(image)
        draw.ellipse((150, 150, 350, 350), outline=(0, 0, 0, 255), width=10)
    output = io.BytesIO()
    image.save(output, format="PNG")
    return output.getvalue()


def ai_config(**limits):
    config = make_config()
    return replace(
        config,
        limits=LimitsConfig(500, 10, 50),
        ai=AiConfig(enabled=True, account_id="acct", api_token="secret-token", **limits),
    )


# ------------------------------------------------------------------ config

def test_ai_is_off_by_default_and_credentials_only_come_from_env(tmp_path):
    path = tmp_path / "config.yaml"
    config = load_config(path, environ={})
    assert config.ai.enabled is False and config.ai.active is False
    written = path.read_text()
    assert "CF_" not in written and "api_token" not in written

    path.write_text("security:\n  admin_key: test-key\nai:\n  enabled: true\n")
    without_env = load_config(path, environ={})
    assert without_env.ai.enabled is True and without_env.ai.active is False
    with_env = load_config(
        path, environ={"CF_ACCOUNT_ID": "acct", "CF_API_TOKEN": "secret-token"}
    )
    assert with_env.ai.active is True
    assert with_env.ai.model == "clef-flash"
    # The token never shows up in a repr (and so never in a log line).
    assert "secret-token" not in repr(with_env)
    assert "secret-token" not in path.read_text()


def test_bundled_drawing_room_needs_ai():
    off = RoomStore(make_config())
    off.load_bundled_rooms()
    assert "sketchbook" not in off.rooms
    on = RoomStore(ai_config())
    on.load_bundled_rooms()
    assert "sketchbook" in on.rooms


def test_drawing_endpoint_does_not_exist_when_ai_is_off():
    with TestClient(create_app(make_config())) as client:
        response = client.post("/api/drawing", content=drawing_png(), headers=ORIGIN)
        assert response.status_code in {404, 405}


# ------------------------------------------------------------------ image prep

def test_prepare_drawing_rejects_blank_non_png_and_huge_images():
    assert prepare_drawing(drawing_png())
    with pytest.raises(DrawingError, match="blank_drawing"):
        prepare_drawing(drawing_png(blank=True))
    with pytest.raises(DrawingError, match="invalid_drawing"):
        prepare_drawing(b"GIF89a" + b"0" * 100)
    jpeg = io.BytesIO()
    Image.new("RGB", (10, 10)).save(jpeg, format="JPEG")
    with pytest.raises(DrawingError, match="invalid_drawing"):
        prepare_drawing(jpeg.getvalue())
    with pytest.raises(DrawingError, match="invalid_drawing"):
        prepare_drawing(drawing_png(size=2100))
    with pytest.raises(DrawingError, match="drawing_too_large"):
        prepare_drawing(b"\x89PNG\r\n\x1a\n" + b"0" * (3 * 1024 * 1024))


# ------------------------------------------------------------------ gameplay

def start_game(client, prefix):
    host = client.websocket_connect(f"/ws?player_id={prefix}-host-player-1", headers=ORIGIN).__enter__()
    host.send_json({"type": "game.create", "admin_key": "test-admin-key", "room_id": "sketchbook"})
    created = _receive_until(host, "game.created")[-1]
    host.send_json({"type": "lobby.set_name", "name": "Host"})
    host.send_json({"type": "lobby.create_team", "name": "Owls"})
    host.send_json({"type": "lobby.start"})
    _receive_until(host, "game.snapshot")
    _drain(host)
    return host, created["game_id"], f"{prefix}-host-player-1"


def post_drawing(client, game_id, player_id, puzzle_id="page-one", body=None, headers=ORIGIN):
    return client.post(
        "/api/drawing",
        params={"game_id": game_id, "player_id": player_id, "puzzle_id": puzzle_id},
        content=drawing_png() if body is None else body,
        headers={"content-type": "image/png", **headers},
    )


def test_drawing_check_flow_wrong_then_right(monkeypatch):
    calls = []

    async def fake_ask(ai, image_b64, puzzle):
        calls.append((ai.model, puzzle["question"]))
        return 0.2 if len(calls) == 1 else 0.9

    monkeypatch.setattr(main_module, "ask_drawing", fake_ask)
    app = create_app(ai_config())
    with TestClient(app) as client:
        host, game_id, player_id = start_game(client, "draw-flow")
        try:
            # The hidden question and criteria never reach players.
            host.send_json({"type": "puzzle.open", "puzzle_id": "page-one"})
            opened = _receive_until(host, "game.puzzle")[-1]["puzzle"]
            assert not {"question", "criteria", "threshold"} & set(opened)
            assert "sun" not in json.dumps(opened).lower().replace("sunflower", "")

            wrong = post_drawing(client, game_id, player_id)
            assert wrong.status_code == 200 and wrong.json() == {"correct": False}
            result = _receive_until(host, "game.answer_result")[-1]
            assert result["correct"] is False and result["guess"] == ""
            assert calls == [("clef-flash", "Does this sketch show the sun?")]

            # The normal cooldown applies, before any model call.
            cooled = post_drawing(client, game_id, player_id)
            assert cooled.status_code == 409 and cooled.json()["detail"] == "answer_cooldown"
            assert len(calls) == 1

            state = app.state.escape_engine.games[game_id]
            team = next(iter(state.teams.values()))
            team.cooldowns.clear()
            right = post_drawing(client, game_id, player_id)
            assert right.json() == {"correct": True}
            assert _receive_until(host, "game.answer_result")[-1]["correct"] is True
            snapshot = _receive_until(host, "game.snapshot")[-1]
            page = next(p for p in snapshot["puzzles"] if p["id"] == "page-one")
            assert page["state"] == "solved" and page["gives"] == "sun"

            again = post_drawing(client, game_id, player_id)
            assert again.json()["detail"] == "puzzle_already_solved"
            assert len(calls) == 2
            # Drawings can't be "answered" as text.
            host.send_json({"type": "puzzle.submit", "puzzle_id": "page-two", "answer": "flower"})
            assert _receive_until(host, "error")[-1]["error"] == "invalid_answer"
        finally:
            host.__exit__(None, None, None)


def test_drawing_requests_are_validated_before_any_model_call(monkeypatch):
    calls = []

    async def fake_ask(ai, image_b64, puzzle):
        calls.append(1)
        return 0.9

    monkeypatch.setattr(main_module, "ask_drawing", fake_ask)
    app = create_app(ai_config(checks_per_player_per_min=2))
    with TestClient(app) as client:
        host, game_id, player_id = start_game(client, "draw-checks")
        try:
            assert post_drawing(client, game_id, player_id, headers={}).status_code == 403
            assert post_drawing(
                client, game_id, player_id, headers={"origin": "https://evil.test"}
            ).status_code == 403
            assert post_drawing(client, game_id, "someone-else-player").status_code == 404
            assert post_drawing(client, "no-such-game", player_id).status_code == 404
            blank = post_drawing(client, game_id, player_id, body=drawing_png(blank=True))
            assert blank.status_code == 400 and blank.json()["detail"] == "blank_drawing"
            # Requests rejected before the limiter (origin, player, game) don't
            # count; blank and wrong-puzzle ones do, using up the allowance of 2.
            assert post_drawing(client, game_id, player_id, puzzle_id="the-map").json()["detail"] == "puzzle_not_found"
            limited = post_drawing(client, game_id, player_id)
            assert limited.status_code == 429
            assert calls == []
        finally:
            host.__exit__(None, None, None)


def test_engine_rejects_text_answers_and_unknown_drawings():
    config = ai_config()
    rooms = RoomStore(config)
    rooms.load_bundled_rooms()
    from app.games import GameRegistry
    from app.lobby import LobbyManager, LobbyTeam

    games = GameRegistry(config)
    lobbies = LobbyManager(config)
    game = games.create("draw-engine-host", "sketchbook")
    lobby = lobbies.create_game(game)
    lobby.players["draw-engine-host"].name = "Host"
    lobby.teams["team-a"] = LobbyTeam("team-a", "Owls")
    lobby.players["draw-engine-host"].team_id = "team-a"
    engine = EscapeEngine(rooms, lobbies)
    engine.start(game, now=100)
    with pytest.raises(EscapeEngineError, match="invalid_answer"):
        engine.submit_answer(game, "draw-engine-host", "page-one", "sun", now=101)
    with pytest.raises(EscapeEngineError, match="puzzle_not_found"):
        engine.begin_drawing_check(game, "draw-engine-host", "last-page", now=101)
    # A teammate's cooldown doesn't void a drawing already being checked.
    engine.finish_drawing_check(game, "draw-engine-host", "page-one", 0.1, now=102)
    assert engine.finish_drawing_check(
        game, "draw-engine-host", "page-one", 0.95, now=103
    )["correct"] is True
    snapshot = engine.snapshot(game, recipient_id="draw-engine-host", now=104)
    feed = snapshot["activity"]
    assert [entry["type"] for entry in feed] == ["wrong", "solve"]
