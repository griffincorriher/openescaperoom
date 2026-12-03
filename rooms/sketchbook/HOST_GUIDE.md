# The Sketchbook: host guide

A short room that shows off the `drawing` puzzle type. It needs drawing checks turned on (`ai.enabled: true` plus the CF_ACCOUNT_ID and CF_API_TOKEN environment variables); otherwise the server skips this room.

1. **The Morning Page:** draw the sun. Gives `sun`.
2. **The Garden Page:** draw a flower. Gives `flower`.
3. **The Last Page** (meta): `sunflower`.

Drawings are checked by Cloudflare's clef-flash model against a hidden yes/no question. If a team is stuck on a reasonable drawing, use Skip puzzle.
