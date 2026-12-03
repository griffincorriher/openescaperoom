import copy
import json
import random
from dataclasses import replace
from pathlib import Path

import pytest
import yaml
from fastapi.testclient import TestClient

from app.config import LimitsConfig
from app.escape.checkers import selection_line
from app.escape.engine import EscapeEngine, EscapeEngineError
from app.escape.loader import RoomValidationError, validate_room
from app.escape.store import RoomStore
from app.escape.word_search import (
    WordSearchError,
    count_occurrences,
    generate_grid,
)
from app.games import GameRegistry
from app.lobby import LobbyManager, LobbyTeam
from app.main import create_app
from tests.test_escape import make_config

ROOM_DIR = Path(__file__).resolve().parents[1] / "rooms" / "star-chart"


def room_data():
    return yaml.safe_load((ROOM_DIR / "room.yaml").read_text(encoding="utf-8"))


def chart(data):
    return next(p for p in data["puzzles"] if p["id"] == "chart-room")


# ---------------------------------------------------------------- validation

def test_sample_room_validates_with_trial_grids():
    room = validate_room(room_data(), ROOM_DIR)
    assert set(room["word_searches"]) == {"chart-room", "night-names"}
    assert room["word_searches"]["night-names"]["leftover"] == "SKY"


@pytest.mark.parametrize(
    ("changes", "message"),
    [
        ({"size": 4}, "size must be an integer from 5 to 15"),
        ({"size": 16}, "size must be an integer from 5 to 15"),
        ({"size": True}, "size must be an integer"),
        ({"words": ["SEXTANT"]}, "must be a list of 2-30 words"),
        ({"words": ["SEX TANT", "COMPASS"]}, "must contain only the letters A-Z"),
        ({"words": ["SEXTANT", "COMPAS5"]}, "must contain only the letters A-Z"),
        ({"words": ["SEXTANT", "CAFÉ"]}, "must contain only the letters A-Z"),
        ({"words": ["SEXTANT", 7]}, "must contain only the letters A-Z"),
        ({"size": 6, "words": ["SEXTANT", "MAP"]}, "must be 2-6 letters long"),
        ({"words": ["SEXTANT", "sextant"]}, "words must be unique"),
        ({"words": ["SEAHORSE", "SEA", "COMPASS"]}, "'SEAHORSE' contains 'SEA'"),
        ({"words": ["SEAHORSE", "AES", "COMPASS"]}, "contains 'AES' reversed"),
        ({"show_words": "yes"}, "show_words must be true or false"),
        ({"directions": "diagonal"}, "directions must be 'all' or 'straight'"),
        (
            {"size": 5, "words": ["ABCDE", "FGHIJ", "KLMNO", "PQRST"]},
            "allows at most 15",
        ),
        ({"leftover_answer": "SKY 2"}, "leftover_answer must contain letters A-Z"),
        ({"leftover_answer": "SKY"}, "must be at least 100 letters"),
    ],
)
def test_word_search_validation_rejects_bad_fields(changes, message):
    data = room_data()
    chart(data).update(changes)
    with pytest.raises(RoomValidationError, match=message):
        validate_room(data, ROOM_DIR)


def test_word_search_validation_rejects_unknown_fields_and_unplaceable_layouts():
    data = room_data()
    chart(data)["answer"] = "nope"
    with pytest.raises(RoomValidationError, match="Unknown puzzles\\[0\\] field: answer"):
        validate_room(data, ROOM_DIR)

    data = room_data()
    # 4 five-letter words in a 5x5 grid with only right/down allowed and
    # leftover letters filling the rest: no layout can work.
    chart(data).update(
        {
            "size": 5,
            "words": ["ABCDE", "FGHIJ", "KLMNO", "PQRST", "UVWXY"],
            "directions": "straight",
            "leftover_answer": None,
        }
    )
    with pytest.raises(RoomValidationError):
        validate_room(data, ROOM_DIR)

    data = room_data()
    # 25 distinct letters + 1 leftover letter means one crossing is needed in
    # a 5x5 grid, but no two words share a letter: the trial generation must
    # reject the room at load instead of failing mid-game.
    chart(data).update(
        {"size": 5, "words": ["ABCDE", "FGHIJ", "KLMNO", "PQRST", "UVWXY"],
         "directions": "straight", "leftover_answer": "Z"}
    )
    with pytest.raises(RoomValidationError, match="could not be placed"):
        validate_room(data, ROOM_DIR)


def test_word_search_puzzle_count_is_capped():
    data = room_data()
    meta = data["puzzles"][-1]
    for index in range(5):
        clone = copy.deepcopy(chart(data))
        clone["id"] = f"extra-{index}"
        clone.pop("gives")
        data["puzzles"].insert(0, clone)
    with pytest.raises(RoomValidationError, match="no more than 5 word_search"):
        validate_room(data, ROOM_DIR)
    assert meta["type"] == "meta"


# ---------------------------------------------------------------- generation

WORDS = ["SEXTANT", "COMPASS", "LANTERN", "QUADRANT", "TELESCOPE"]


@pytest.mark.parametrize("seed", range(8))
@pytest.mark.parametrize("directions", ["all", "straight"])
def test_generation_places_every_word_once(seed, directions):
    grid = generate_grid(10, WORDS, directions=directions, rng=random.Random(seed))
    assert len(grid.rows) == 10 and all(len(row) == 10 for row in grid.rows)
    for word, cells in grid.placements.items():
        assert "".join(grid.rows[r][c] for r, c in cells) == word
        if directions == "straight":
            (r0, c0), (r1, c1) = cells[0], cells[1]
            assert (r1 - r0, c1 - c0) in {(0, 1), (1, 0)}
    assert set(grid.placements) == set(WORDS)
    assert all(count_occurrences(grid.rows, word) == 1 for word in WORDS)


def test_leftover_generation_fills_unused_cells_with_the_answer_in_order():
    words = ["VEGA", "RIGEL", "ALTAIR", "SIRIUS", "SPICA", "DENEB", "MIRA"]
    grid = generate_grid(6, words, leftover="SKY", rng=random.Random(4))
    used = {cell for cells in grid.placements.values() for cell in cells}
    unused = [(r, c) for r in range(6) for c in range(6) if (r, c) not in used]
    assert "".join(grid.rows[r][c] for r, c in unused) == "SKY"


def test_generation_gives_up_cleanly():
    with pytest.raises(WordSearchError):
        generate_grid(
            5, ["ABCDE", "FGHIJ", "KLMNO", "PQRST", "UVWXY", "ZABCD"],
            rng=random.Random(1),
        )


# ---------------------------------------------------------------- line check

@pytest.mark.parametrize(
    "cells",
    [
        [[2, 2], [2, 3], [2, 4]],  # right
        [[2, 4], [2, 2], [2, 3]],  # any tap order
        [[1, 1], [2, 1], [3, 1]],  # down
        [[1, 1], [2, 2], [3, 3]],  # diagonal
        [[3, 1], [1, 3], [2, 2]],  # anti-diagonal, shuffled
    ],
)
def test_line_check_accepts_straight_unbroken_lines(cells):
    assert selection_line(cells, 6) is not None


def test_line_check_straight_only_rejects_diagonals_but_reads_both_ways():
    assert selection_line([[1, 1], [2, 2]], 6, straight_only=True) is None
    assert selection_line([[1, 3], [1, 2]], 6, straight_only=True) == [(1, 2), (1, 3)]


@pytest.mark.parametrize(
    "cells",
    [
        [[2, 2], [2, 4]],  # gap
        [[2, 2], [2, 3], [3, 3]],  # bend
        [[2, 2], [2, 2]],  # duplicate
        [[2, 5], [2, 6]],  # out of range
        [[-1, 0], [0, 0]],  # negative
        [[1.0, 1], [1, 2]],  # float
        [[True, 1], [1, 2]],  # bool
        [["1", 1], [1, 2]],  # string
        [[1, 1]],  # too few
        [[0, c] for c in range(7)],  # too many for size 6
        [[1, 1, 1], [1, 2, 1]],  # wrong shape
        "1,1",
        None,
        [[1, 1], [3, 2]],  # knight move
    ],
)
def test_line_check_rejects_malformed_selections(cells):
    assert selection_line(cells, 6) is None


# ---------------------------------------------------------------- engine

def make_word_engine(*, teams=2):
    config = make_config()
    rooms = RoomStore(config)
    rooms.load_bundled_rooms()
    games = GameRegistry(config)
    lobbies = LobbyManager(config)
    game = games.create("ws-host-player", "star-chart")
    lobby = lobbies.create_game(game)
    players = ["ws-host-player", "ws-mate-player", "ws-rival-player"]
    for player_id in players[1:]:
        games.join(game.code, player_id)
        lobbies.add_player(game, player_id)
    for player_id, name in zip(players, ["Host", "Maya", "Rex"], strict=True):
        lobby.players[player_id].name = name
    lobby.teams["team-a"] = LobbyTeam("team-a", "Owls")
    lobby.teams["team-b"] = LobbyTeam("team-b", "Foxes")
    lobby.players["ws-host-player"].team_id = "team-a"
    lobby.players["ws-mate-player"].team_id = "team-a"
    lobby.players["ws-rival-player"].team_id = "team-b" if teams == 2 else "team-a"
    engine = EscapeEngine(rooms, lobbies)
    engine.start(game, now=100)
    return game, engine, games, lobbies, rooms


def cells_for(engine, game, puzzle_id, word, *, shuffle=True):
    cells = [list(cell) for cell in engine.games[game.game_id].word_grids[puzzle_id].placements[word]]
    if shuffle:
        random.Random(len(word)).shuffle(cells)
    return cells


def test_grid_is_shared_by_teams_and_differs_between_games():
    game, engine, *_ = make_word_engine()
    host_view = engine.open_puzzle(game, "ws-host-player", "chart-room", now=101)
    rival_view = engine.open_puzzle(game, "ws-rival-player", "chart-room", now=101)
    assert host_view["grid"] == rival_view["grid"]
    grids = {tuple(host_view["grid"])}
    for _ in range(3):
        other, other_engine, *_ = make_word_engine()
        grids.add(tuple(other_engine.games[other.game_id].word_grids["chart-room"].rows))
    assert len(grids) > 1


def test_public_puzzle_never_includes_unfound_placements_or_hidden_words():
    game, engine, *_ = make_word_engine()
    visible = engine.open_puzzle(game, "ws-host-player", "chart-room", now=101)
    assert visible["words"] == WORDS
    assert visible["found"] == []
    assert "placements" not in json.dumps(visible)
    assert "answer" not in visible

    hidden = engine.open_puzzle(game, "ws-host-player", "night-names", now=101)
    assert "words" not in hidden
    assert hidden["word_count"] == 7
    assert "leftover_answer" not in hidden
    # The grid holds the letters and the author's prompt may give a starter
    # word; nothing the server adds may name a word or the leftover answer.
    authored = {"grid", "prompt", "prestory", "title", "id"}
    serialized = json.dumps({k: v for k, v in hidden.items() if k not in authored})
    for word in ("VEGA", "RIGEL", "ALTAIR", "SIRIUS", "SPICA", "DENEB", "MIRA", "SKY"):
        assert word not in serialized.upper()

    engine.select_word(
        game, "ws-host-player", "night-names",
        cells_for(engine, game, "night-names", "VEGA"), now=102,
    )
    hidden = engine.open_puzzle(game, "ws-mate-player", "night-names", now=103)
    assert [find["word"] for find in hidden["found"]] == ["VEGA"]
    assert hidden["found"][0]["name"] == "Host"
    assert "RIGEL" not in json.dumps(hidden["found"])

    snapshot = engine.snapshot(game, recipient_id="ws-host-player", now=103)
    assert all("answer" not in puzzle for puzzle in snapshot["puzzles"])


def test_finds_are_recorded_once_in_any_order_and_scoped_to_the_team():
    game, engine, *_ = make_word_engine()
    cells = cells_for(engine, game, "chart-room", "SEXTANT")
    result = engine.select_word(game, "ws-mate-player", "chart-room", cells, now=105)
    assert result["ok"] is True and result["word"] == "SEXTANT"
    # Returned cells are in reading order for drawing.
    placement = engine.games[game.game_id].word_grids["chart-room"].placements["SEXTANT"]
    assert result["cells"] == [list(cell) for cell in placement]

    again = engine.select_word(game, "ws-host-player", "chart-room", cells[::-1], now=106)
    assert again == {"ok": False, "reason": "already_found"}

    # The rival team has found nothing and can find the same word itself.
    rival_view = engine.open_puzzle(game, "ws-rival-player", "chart-room", now=106)
    assert rival_view["found"] == []
    rival_activity = engine.snapshot(game, recipient_id="ws-rival-player", now=106)["activity"]
    assert all(event["type"] != "word_found" for event in rival_activity)
    assert engine.select_word(game, "ws-rival-player", "chart-room", cells, now=107)["ok"]

    team_activity = engine.snapshot(game, recipient_id="ws-host-player", now=107)["activity"]
    assert {"type": "word_found", "word": "SEXTANT"}.items() <= next(
        event for event in team_activity if event["type"] == "word_found"
    ).items()
    event = next(e for e in engine.games[game.game_id].events if e["type"] == "word_found")
    assert set(event) == {
        "type", "timestamp", "player_id", "team_id", "puzzle_id", "word", "elapsed_sec",
    }


def test_wrong_selections_get_a_generic_result():
    game, engine, *_ = make_word_engine()
    grid = engine.games[game.game_id].word_grids["chart-room"]
    used = {cell for cells in grid.placements.values() for cell in cells}
    # Two adjacent cells that are not a word.
    assert engine.select_word(game, "ws-host-player", "chart-room", [[0, 0], [0, 1]], now=101) == {"ok": False}
    assert engine.select_word(game, "ws-host-player", "chart-room", [[0, 0], [2, 2]], now=101) == {"ok": False}
    assert engine.select_word(game, "ws-host-player", "chart-room", "junk", now=101) == {"ok": False}
    assert used  # sanity
    with pytest.raises(EscapeEngineError, match="puzzle_not_found"):
        engine.select_word(game, "ws-host-player", "the-map", [[0, 0], [0, 1]], now=101)
    with pytest.raises(EscapeEngineError, match="puzzle_not_found"):
        engine.select_word(game, "ws-host-player", "nope", [[0, 0], [0, 1]], now=101)
    with pytest.raises(EscapeEngineError, match="invalid_answer"):
        engine.submit_answer(game, "ws-host-player", "chart-room", "SEXTANT", now=101)


def test_last_word_solves_through_the_normal_path_and_unlocks_the_meta():
    game, engine, *_ = make_word_engine()
    for index, word in enumerate(WORDS):
        result = engine.select_word(
            game, "ws-mate-player", "chart-room",
            cells_for(engine, game, "chart-room", word), now=110 + index,
        )
    assert result["solved"] is True and result["leftover_phase"] is False
    team = engine.games[game.game_id].teams["team-a"]
    assert "chart-room" in team.solved
    assert team.solves_by_player["ws-mate-player"] == 1
    snapshot = engine.snapshot(game, recipient_id="ws-host-player", now=120)
    chart_entry = next(p for p in snapshot["puzzles"] if p["id"] == "chart-room")
    assert chart_entry["state"] == "solved" and chart_entry["gives"] == "chart"
    assert next(p for p in snapshot["puzzles"] if p["id"] == "the-map")["fragments_found"] == 1
    with pytest.raises(EscapeEngineError, match="puzzle_already_solved"):
        engine.select_word(game, "ws-mate-player", "chart-room", [[0, 0], [0, 1]], now=121)


def test_leftover_phase_then_text_answer_solves_and_finishes():
    game, engine, *_ = make_word_engine(teams=1)
    words = ["VEGA", "RIGEL", "ALTAIR", "SIRIUS", "SPICA", "DENEB", "MIRA"]
    for index, word in enumerate(words):
        result = engine.select_word(
            game, "ws-host-player", "night-names",
            cells_for(engine, game, "night-names", word), now=110 + index,
        )
    assert result["solved"] is False and result["leftover_phase"] is True
    team = engine.games[game.game_id].teams["team-a"]
    assert "night-names" not in team.solved
    view = engine.open_puzzle(game, "ws-host-player", "night-names", now=120)
    assert view["leftover_phase"] is True
    assert engine.submit_answer(game, "ws-host-player", "night-names", "sky?", now=121)["correct"]
    assert "night-names" in team.solved

    for index, word in enumerate(WORDS):
        engine.select_word(
            game, "ws-mate-player", "chart-room",
            cells_for(engine, game, "chart-room", word), now=130 + index,
        )
    assert engine.submit_answer(game, "ws-rival-player", "the-map", "Star Chart", now=140)["correct"]
    state = engine.games[game.game_id]
    assert team.finished_at is not None and state.end_reason == "finished"


def test_selections_rejected_while_paused_or_ended():
    game, engine, *_ = make_word_engine()
    cells = cells_for(engine, game, "chart-room", "SEXTANT")
    engine.set_paused(game, True, now=101)
    with pytest.raises(EscapeEngineError, match="game_paused"):
        engine.select_word(game, "ws-host-player", "chart-room", cells, now=102)
    engine.set_paused(game, False, now=103)
    engine.end_early(game, now=104)
    with pytest.raises(EscapeEngineError, match="game_over"):
        engine.select_word(game, "ws-host-player", "chart-room", cells, now=105)


def test_playtest_host_answer_lists_words_and_placements():
    config = make_config()
    rooms = RoomStore(config)
    rooms.load_bundled_rooms()
    games = GameRegistry(config)
    game = games.create("ws-host-player", "star-chart", is_playtest=True)
    lobbies = LobbyManager(config)
    lobbies.create_game(game)
    engine = EscapeEngine(rooms, lobbies)
    engine.start(game, now=100)
    snapshot = engine.snapshot(game, recipient_id="ws-host-player", now=100)
    answer = next(p for p in snapshot["puzzles"] if p["id"] == "night-names")["answer"]
    assert answer["leftover_answer"] == "SKY"
    assert set(answer["placements"]) == set(answer["words"])


# ---------------------------------------------------------------- websocket

def _receive_until(websocket, message_type):
    seen = []
    while True:
        message = websocket.receive_json()
        seen.append(message)
        if message.get("type") == message_type:
            return seen


def _start_two_player_game(client, prefix):
    origin = {"origin": "http://testserver"}
    host = client.websocket_connect(f"/ws?player_id={prefix}-host-player", headers=origin)
    mate = client.websocket_connect(f"/ws?player_id={prefix}-mate-player", headers=origin)
    host = host.__enter__()
    mate = mate.__enter__()
    host.send_json({"type": "game.create", "admin_key": "test-admin-key", "room_id": "star-chart"})
    created = _receive_until(host, "game.created")[-1]
    host.send_json({"type": "lobby.set_name", "name": "Host"})
    host.send_json({"type": "lobby.create_team", "name": "Owls"})
    lobby = _receive_until(host, "lobby.snapshot")
    while not lobby[-1]["teams"]:
        lobby = _receive_until(host, "lobby.snapshot")
    team_id = lobby[-1]["teams"][0]["team_id"]
    mate.send_json({"type": "game.join", "code": created["code"]})
    mate.send_json({"type": "lobby.set_name", "name": "Maya"})
    mate.send_json({"type": "lobby.join_team", "team_id": team_id})
    mate.send_json({"type": "ping"})
    _receive_until(mate, "pong")
    host.send_json({"type": "lobby.start"})
    _receive_until(host, "game.snapshot")
    _receive_until(mate, "game.snapshot")
    return host, mate, created


def test_websocket_find_is_broadcast_and_rate_limited_per_player():
    config = make_config()
    config = replace(
        config,
        limits=LimitsConfig(500, 10, 20, word_select_per_sec=3, word_select_per_min=60),
    )
    app = create_app(config)
    with TestClient(app) as client:
        host, mate, created = _start_two_player_game(client, "wsearch")
        try:
            state = app.state.escape_engine.games[created["game_id"]]
            placement = state.word_grids["chart-room"].placements["SEXTANT"]
            cells = [list(cell) for cell in reversed(placement)]
            host.send_json({"type": "puzzle.word_select", "puzzle_id": "chart-room", "cells": cells})
            found_host = _receive_until(host, "game.word_found")[-1]
            found_mate = _receive_until(mate, "game.word_found")[-1]
            assert found_host == found_mate
            assert found_mate["word"] == "SEXTANT"
            assert found_mate["name"] == "Host"
            assert found_mate["cells"] == [list(cell) for cell in placement]

            # Same word again: already_found, only to the selecting player.
            mate.send_json({"type": "puzzle.word_select", "puzzle_id": "chart-room", "cells": cells})
            assert _receive_until(mate, "game.word_result")[-1] == {
                "type": "game.word_result", "puzzle_id": "chart-room",
                "ok": False, "reason": "already_found",
            }
            # Two more from the mate exhaust their 3/sec allowance.
            for _ in range(2):
                mate.send_json({"type": "puzzle.word_select", "puzzle_id": "chart-room", "cells": [[0, 0], [0, 1]]})
                result = _receive_until(mate, "game.word_result")[-1]
                assert result.get("reason") != "rate_limited"
                assert set(result) <= {"type", "puzzle_id", "ok", "reason"}
            mate.send_json({"type": "puzzle.word_select", "puzzle_id": "chart-room", "cells": [[0, 0], [0, 1]]})
            assert _receive_until(mate, "game.word_result")[-1]["reason"] == "rate_limited"
            # The host is a different player: not blocked by the mate's spam.
            host.send_json({"type": "puzzle.word_select", "puzzle_id": "chart-room", "cells": [[0, 0], [0, 1]]})
            result = _receive_until(host, "game.word_result")[-1]
            assert result.get("reason") != "rate_limited"
        finally:
            mate.__exit__(None, None, None)
            host.__exit__(None, None, None)
