from __future__ import annotations

import string
import time
from dataclasses import dataclass, field
from typing import Any
from random import SystemRandom

from app.escape.checkers import check_answer, selection_line
from app.escape.word_search import WordGrid, game_grid
from app.escape.store import RoomStore
from app.games import Game
from app.lobby import LobbyManager


ACTIVITY_TYPES = {"wrong", "solve", "hint", "skip", "word_found"}
ACTIVITY_LIMIT = 50
MAX_GUESS_CHARS = 60


def guess_text(answer: object) -> str:
    """A short, single-line, plain-text summary of a wrong guess."""
    if isinstance(answer, dict):
        return "a spot on the image"
    if isinstance(answer, list):
        text = ", ".join(item for item in answer if isinstance(item, str))
    elif isinstance(answer, str):
        text = answer
    else:
        return ""
    text = " ".join(
        "".join(" " if ord(character) < 32 or ord(character) == 127 else character
                for character in text).split()
    )
    if len(text) > MAX_GUESS_CHARS:
        text = text[: MAX_GUESS_CHARS - 1].rstrip() + "…"
    return text


class EscapeEngineError(ValueError):
    def __init__(self, code: str) -> None:
        self.code = code
        super().__init__(code)


@dataclass
class TeamProgress:
    team_id: str
    name: str
    members: set[str]
    solved: set[str] = field(default_factory=set)
    skipped: set[str] = field(default_factory=set)
    opened: dict[str, set[str]] = field(default_factory=dict)
    hints_used: dict[str, int] = field(default_factory=dict)
    hint_penalty_sec: int = 0
    skip_penalty_sec: int = 0
    wrong_attempts: dict[str, int] = field(default_factory=dict)
    solves_by_player: dict[str, int] = field(default_factory=dict)
    solve_times: dict[str, float] = field(default_factory=dict)
    unlock_times: dict[str, float] = field(default_factory=dict)
    cooldowns: dict[str, float] = field(default_factory=dict)
    # Who is looking at which puzzle right now (player_id -> puzzle_id).
    # Unlike ``opened`` this is current, not cumulative, and never logged.
    viewing: dict[str, str] = field(default_factory=dict)
    # word_search finds: puzzle_id -> [{word, cells, player_id, elapsed_sec}]
    words_found: dict[str, list[dict[str, Any]]] = field(default_factory=dict)
    finished_at: float | None = None


@dataclass
class EscapeGameState:
    game_id: str
    room_id: str
    started_at: float
    time_limit_sec: int
    teams: dict[str, TeamProgress]
    events: list[dict[str, Any]] = field(default_factory=list)
    ended_at: float | None = None
    end_reason: str | None = None
    paused_at: float | None = None
    elapsed_before_pause: float = 0
    # One grid per word_search puzzle, shared by every team in this game so
    # the race is fair. Memory only.
    word_grids: dict[str, WordGrid] = field(default_factory=dict)


def encode_cipher(text: str, method: str, shift: int = 0) -> str:
    if method == "reverse":
        return text[::-1]
    if method == "atbash":
        return text.translate(
            str.maketrans(
                string.ascii_lowercase + string.ascii_uppercase,
                string.ascii_lowercase[::-1] + string.ascii_uppercase[::-1],
            )
        )
    if method == "caesar":
        def shift_character(character: str) -> str:
            if "a" <= character <= "z":
                return chr((ord(character) - ord("a") + shift) % 26 + ord("a"))
            if "A" <= character <= "Z":
                return chr((ord(character) - ord("A") + shift) % 26 + ord("A"))
            return character

        return "".join(shift_character(character) for character in text)
    raise EscapeEngineError("invalid_cipher_method")


class EscapeEngine:
    def __init__(self, rooms: RoomStore, lobbies: LobbyManager) -> None:
        self.rooms = rooms
        self.lobbies = lobbies
        self.games: dict[str, EscapeGameState] = {}

    def start(self, game: Game, *, now: float | None = None) -> EscapeGameState:
        if game.game_id in self.games:
            raise EscapeEngineError("game_already_started")
        room = self._room_for(game)
        lobby = self.lobbies.states.get(game.game_id)
        if lobby is None:
            raise EscapeEngineError("lobby_not_found")
        teams: dict[str, TeamProgress] = {}
        for team_id, team in lobby.teams.items():
            members = {
                player.player_id
                for player in lobby.players.values()
                if player.team_id == team_id
            }
            if members:
                teams[team_id] = TeamProgress(team_id, team.name, members)
        if not teams:
            raise EscapeEngineError("no_teams")
        current_time = time.monotonic() if now is None else now
        state = EscapeGameState(
            game_id=game.game_id,
            room_id=game.room_id or "",
            started_at=current_time,
            time_limit_sec=room["settings"]["time_limit_min"] * 60,
            teams=teams,
        )
        for puzzle_id, grid_settings in room.get("word_searches", {}).items():
            state.word_grids[puzzle_id] = game_grid(
                grid_settings["size"],
                grid_settings["words"],
                directions=grid_settings["directions"],
                leftover=grid_settings["leftover"],
                fallback=grid_settings["trial"],
            )
        self.games[game.game_id] = state
        for team in teams.values():
            for puzzle_id in self._unlocked_ids(room, team):
                team.unlock_times[puzzle_id] = 0
                self._record(
                    state,
                    "unlock",
                    current_time,
                    team_id=team.team_id,
                    puzzle_id=puzzle_id,
                    elapsed_sec=0,
                )
        return state

    def snapshot(
        self, game: Game, *, recipient_id: str, now: float | None = None
    ) -> dict[str, Any]:
        state = self._state(game)
        room = self._room_for(game)
        self._sync_members(game, state)
        team = self._team_for_player(state, recipient_id)
        current_time = time.monotonic() if now is None else now
        elapsed = self._elapsed(state, current_time)
        remaining = max(0, state.time_limit_sec - int(elapsed))
        team_snapshots = []
        for progress in state.teams.values():
            team_elapsed = self._team_elapsed(state, progress, current_time)
            team_snapshots.append(
                {
                    "team_id": progress.team_id,
                    "name": progress.name,
                    "solved_count": len(progress.solved) - len(progress.skipped),
                    "skipped_count": len(progress.skipped),
                    "total_puzzles": len(room["puzzles"]),
                    "hints_used": sum(progress.hints_used.values()),
                    "finished": progress.finished_at is not None,
                    "elapsed_sec": int(team_elapsed),
                    "adjusted_sec": (
                        int(team_elapsed)
                        + progress.hint_penalty_sec
                        + progress.skip_penalty_sec
                    ),
                }
            )
        solved_puzzles = []
        for event in state.events:
            if (
                event["type"] == "solve"
                and event["team_id"] == team.team_id
            ):
                solved_puzzles.append(
                    {
                        "puzzle_id": event["puzzle_id"],
                        "puzzle_title": room["puzzle_by_id"][event["puzzle_id"]]["title"],
                        "player_id": event["player_id"],
                        "player_name": (
                            self.lobbies.states[game.game_id].players[event["player_id"]].name
                            or "Player"
                            if event["player_id"] in self.lobbies.states[game.game_id].players
                            else "Player"
                        ),
                        "elapsed_sec": event["elapsed_sec"],
                    }
                )
        viewers = self._presence(game, team)
        team_puzzles = []
        for puzzle in room["puzzles"]:
            puzzle_id = puzzle["id"]
            unlocked = puzzle_id in self._unlocked_ids(room, team)
            entry: dict[str, Any] = {}
            # A puzzle's ``gives`` is part of the meta answer, so it is only
            # sent once the team has it (the meta already lists it then).
            if puzzle_id in team.solved and "gives" in puzzle:
                entry["gives"] = puzzle["gives"]
            if puzzle["type"] == "meta":
                fragment_ids = [
                    required_id
                    for required_id in puzzle["requires"]
                    if "gives" in room["puzzle_by_id"].get(required_id, {})
                ]
                entry["fragments_total"] = len(fragment_ids)
                entry["fragments_found"] = sum(
                    1 for required_id in fragment_ids if required_id in team.solved
                )
            if puzzle_id in viewers:
                entry["viewers"] = viewers[puzzle_id]
            team_puzzles.append(
                {
                    **entry,
                    "id": puzzle_id,
                    "title": puzzle["title"],
                    "type": puzzle["type"],
                    "state": (
                        "skipped"
                        if puzzle_id in team.skipped
                        else "solved"
                        if puzzle_id in team.solved
                        else "open"
                        if unlocked
                        else "locked"
                    ),
                    "hints_used": team.hints_used.get(puzzle_id, 0),
                    "solve_text": (
                        puzzle["solve_text"] if puzzle_id in team.solved else None
                    ),
                    **(
                        {
                            "answer": (
                                self._word_search_answer(state, room, puzzle_id)
                                if puzzle["type"] == "word_search"
                                else f"Drawing of: {puzzle['question']}"
                                if puzzle["type"] == "drawing"
                                else list(
                                    zip(puzzle["left"], puzzle["right"], strict=True)
                                )
                                if puzzle["type"] == "matching"
                                else puzzle.get(
                                    "answers",
                                    puzzle.get("answer", puzzle.get("regions")),
                                )
                            )
                        }
                        if game.is_playtest and recipient_id == game.host_player_id
                        else {}
                    ),
                }
            )

        game_snapshot: dict[str, Any] = {
            "type": "game.snapshot",
            "game_id": game.game_id,
            "code": game.code,
            "room_id": state.room_id,
            "room_title": room["meta"]["title"],
            "phase": "results" if state.ended_at is not None else "playing",
            "end_reason": state.end_reason,
            "elapsed_sec": int(elapsed),
            "remaining_sec": remaining,
            "paused": state.paused_at is not None,
            "intro": room["story"]["intro"],
            "intro_image": room["story"].get("intro_image"),
            "outro": room["story"]["outro"],
            "outro_image": room["story"].get("outro_image"),
            "player_id": recipient_id,
            "is_host": recipient_id == game.host_player_id,
            "is_playtest": game.is_playtest,
            "team_id": team.team_id,
            "team_name": team.name,
            "team_solved": len(team.solved) - len(team.skipped),
            "team_skipped": len(team.skipped),
            "teams": team_snapshots,
            "puzzles": team_puzzles,
            "solves": solved_puzzles,
            "activity": self._activity_for_team(state, team, room),
        }
        if state.ended_at is not None:
            results = self.results(game, now=current_time)
            lobby = self.lobbies.states.get(game.game_id)
            player_names = {
                player_id: player.name or "Player"
                for player_id, player in lobby.players.items()
            } if lobby else {}
            team_names = {
                team_id: progress.name for team_id, progress in state.teams.items()
            }
            for player in results["player_stats"]:
                player["name"] = player_names.get(player["player_id"], "Player")
            for event in results["race"]:
                event["team_name"] = team_names.get(event["team_id"], "Team")
                event["player_name"] = player_names.get(
                    event["player_id"], "Player"
                )
            for award in results["awards"]:
                recipient = (
                    player_names.get(award["player_id"])
                    if "player_id" in award
                    else team_names.get(award.get("team_id"), "Team")
                )
                award["label"] = f'{award["name"]}: {recipient or "Player"}'
            if game.is_playtest:
                results = {"player_stats": results["player_stats"]}
            game_snapshot["results"] = results
        return game_snapshot

    def _activity_for_team(
        self, state: EscapeGameState, team: TeamProgress, room: dict[str, Any]
    ) -> list[dict[str, Any]]:
        """The team's recent feed: what was tried, solved, hinted or found.

        Opens are left out (presence on the puzzle list shows who is where),
        but stay in the event log for awards. Everything here is already
        known to this team; nothing comes from other teams.
        """
        feed = []
        for event in state.events:
            if event.get("team_id") != team.team_id or event["type"] not in ACTIVITY_TYPES:
                continue
            entry: dict[str, Any] = {
                "type": event["type"],
                "puzzle_id": event.get("puzzle_id"),
                "elapsed_sec": int(
                    max(0, event.get("elapsed_sec", event["timestamp"] - state.started_at))
                ),
                "player_id": event.get("player_id"),
            }
            if event["type"] == "word_found":
                entry["word"] = event["word"]
            elif event["type"] == "wrong" and "guess" in event:
                entry["guess"] = event["guess"]
            elif event["type"] == "hint":
                hints = room["puzzle_by_id"].get(event.get("puzzle_id"), {}).get("hints", [])
                index = event.get("hint_index")
                if isinstance(index, int) and 0 <= index < len(hints):
                    entry["hint"] = hints[index]
                    entry["hint_number"] = index + 1
            feed.append(entry)
        return feed[-ACTIVITY_LIMIT:]

    def open_puzzle(
        self, game: Game, player_id: str, puzzle_id: str, *, now: float | None = None
    ) -> dict[str, Any]:
        state, room, team, current_time = self._active_context(
            game, player_id, now=now
        )
        puzzle = room["puzzle_by_id"].get(puzzle_id)
        if puzzle is None:
            raise EscapeEngineError("puzzle_not_found")
        if puzzle_id not in self._unlocked_ids(room, team):
            raise EscapeEngineError("puzzle_locked")
        team.opened.setdefault(puzzle_id, set()).add(player_id)
        team.viewing[player_id] = puzzle_id
        self._record(
            state,
            "open",
            current_time,
            player_id=player_id,
            team_id=team.team_id,
            puzzle_id=puzzle_id,
            elapsed_sec=round(self._elapsed(state, current_time), 3),
        )
        return self._public_puzzle(puzzle, team, player_id, room, state, game)

    def submit_answer(
        self,
        game: Game,
        player_id: str,
        puzzle_id: str,
        answer: object,
        *,
        now: float | None = None,
    ) -> dict[str, Any]:
        state, room, team, current_time = self._active_context(
            game, player_id, now=now
        )
        puzzle = room["puzzle_by_id"].get(puzzle_id)
        if puzzle is None:
            raise EscapeEngineError("puzzle_not_found")
        if puzzle_id not in self._unlocked_ids(room, team):
            raise EscapeEngineError("puzzle_locked")
        if puzzle_id in team.solved:
            raise EscapeEngineError("puzzle_already_solved")
        if puzzle["type"] == "drawing":
            # Drawings are checked through the drawing endpoint, never as text.
            raise EscapeEngineError("invalid_answer")
        if puzzle["type"] == "word_search" and not self._leftover_phase(
            room, team, puzzle_id
        ):
            # Words are found by selection; text is only for the leftover phrase.
            raise EscapeEngineError("invalid_answer")
        cooldown = team.cooldowns.get(puzzle_id, 0)
        if current_time < cooldown:
            raise EscapeEngineError("answer_cooldown")
        valid_hotspot_answer = (
            puzzle["type"] == "image_hotspot"
            and isinstance(answer, dict)
            and set(answer) == {"x", "y"}
            and all(
                type(answer[key]) in {int, float}
                and 0 <= answer[key] <= 100
                for key in ("x", "y")
            )
        )
        valid_text_answer = (
            isinstance(answer, str) and bool(answer.strip()) and len(answer) <= 512
        )
        valid_order_answer = (
            isinstance(answer, list)
            and len(answer) <= 20
            and all(isinstance(item, str) and len(item) <= 200 for item in answer)
        )
        valid_pick_answer = (
            puzzle["type"] == "pick_all"
            and isinstance(answer, list)
            and len(answer) <= 10
            and all(isinstance(item, str) and len(item) <= 200 for item in answer)
        )
        if not (
            valid_hotspot_answer
            or valid_text_answer
            or valid_order_answer
            or valid_pick_answer
        ):
            raise EscapeEngineError("invalid_answer")

        correct = check_answer(puzzle, answer)
        if correct:
            self._mark_solved(state, room, team, puzzle, player_id, current_time)
        else:
            team.wrong_attempts[player_id] = team.wrong_attempts.get(player_id, 0) + 1
            cooldown_seconds = room["settings"]["wrong_answer_cooldown_sec"]
            team.cooldowns[puzzle_id] = current_time + cooldown_seconds
            self._record(
                state,
                "wrong",
                current_time,
                player_id=player_id,
                team_id=team.team_id,
                puzzle_id=puzzle_id,
                elapsed_sec=round(self._elapsed(state, current_time), 3),
                # Shown to teammates so nobody repeats a failed guess. It is
                # player input, never the correct answer.
                guess=guess_text(answer),
            )
        result = {
            "correct": correct,
            "cooldown_sec": room["settings"]["wrong_answer_cooldown_sec"],
        }
        if not correct:
            # Sent to this team only, so the player and teammates on the same
            # puzzle see what was tried. Image clicks have no text to show.
            result["guess"] = "" if isinstance(answer, dict) else guess_text(answer)
        return result

    def _mark_solved(
        self,
        state: EscapeGameState,
        room: dict[str, Any],
        team: TeamProgress,
        puzzle: dict[str, Any],
        player_id: str,
        current_time: float,
    ) -> None:
        """The one solve path: credit, unlocks, meta finish and game end."""
        puzzle_id = puzzle["id"]
        team.solved.add(puzzle_id)
        self._clear_viewers(team, puzzle_id)
        elapsed = self._elapsed(state, current_time)
        team.solve_times[puzzle_id] = elapsed
        team.solves_by_player[player_id] = team.solves_by_player.get(player_id, 0) + 1
        self._record(
            state,
            "solve",
            current_time,
            player_id=player_id,
            team_id=team.team_id,
            puzzle_id=puzzle_id,
            elapsed_sec=round(elapsed, 3),
            solve_text=puzzle["solve_text"],
        )
        for newly_unlocked in self._unlocked_ids(room, team):
            if newly_unlocked not in team.unlock_times:
                team.unlock_times[newly_unlocked] = elapsed
                self._record(
                    state,
                    "unlock",
                    current_time,
                    team_id=team.team_id,
                    puzzle_id=newly_unlocked,
                    elapsed_sec=round(elapsed, 3),
                )
        meta_id = next(
            item["id"] for item in room["puzzles"] if item["type"] == "meta"
        )
        if puzzle_id == meta_id:
            team.finished_at = current_time
            self._record(
                state,
                "finish",
                current_time,
                player_id=player_id,
                team_id=team.team_id,
                puzzle_id=puzzle_id,
                elapsed_sec=round(self._elapsed(state, current_time), 3),
            )
            if all(
                progress.finished_at is not None for progress in state.teams.values()
            ):
                self._end(state, current_time, "finished")

    def begin_drawing_check(
        self,
        game: Game,
        player_id: str,
        puzzle_id: str,
        *,
        now: float | None = None,
        check_cooldown: bool = True,
    ) -> dict[str, Any]:
        """Validate a drawing check before calling the model; returns the puzzle."""
        _, room, team, current_time = self._active_context(game, player_id, now=now)
        puzzle = room["puzzle_by_id"].get(puzzle_id)
        if puzzle is None or puzzle["type"] != "drawing":
            raise EscapeEngineError("puzzle_not_found")
        if puzzle_id not in self._unlocked_ids(room, team):
            raise EscapeEngineError("puzzle_locked")
        if puzzle_id in team.solved:
            raise EscapeEngineError("puzzle_already_solved")
        if check_cooldown and current_time < team.cooldowns.get(puzzle_id, 0):
            raise EscapeEngineError("answer_cooldown")
        return puzzle

    def finish_drawing_check(
        self,
        game: Game,
        player_id: str,
        puzzle_id: str,
        probability: float,
        *,
        now: float | None = None,
    ) -> dict[str, Any]:
        """Record the model's verdict. Re-validates first: during the call a
        teammate may have solved it, or the game may have paused or ended. A
        teammate's wrong guess meanwhile doesn't void this drawing."""
        puzzle = self.begin_drawing_check(
            game, player_id, puzzle_id, now=now, check_cooldown=False
        )
        state, room, team, current_time = self._active_context(game, player_id, now=now)
        correct = probability >= puzzle.get("threshold", 0.6)
        cooldown_seconds = room["settings"]["wrong_answer_cooldown_sec"]
        if correct:
            self._mark_solved(state, room, team, puzzle, player_id, current_time)
        else:
            team.wrong_attempts[player_id] = team.wrong_attempts.get(player_id, 0) + 1
            team.cooldowns[puzzle_id] = current_time + cooldown_seconds
            self._record(
                state,
                "wrong",
                current_time,
                player_id=player_id,
                team_id=team.team_id,
                puzzle_id=puzzle_id,
                elapsed_sec=round(self._elapsed(state, current_time), 3),
            )
        result: dict[str, Any] = {"correct": correct, "cooldown_sec": cooldown_seconds}
        if not correct:
            result["guess"] = ""
        return result

    def select_word(
        self,
        game: Game,
        player_id: str,
        puzzle_id: str,
        cells: object,
        *,
        now: float | None = None,
    ) -> dict[str, Any]:
        """Check a word search selection. Cells may be in any order.

        Returns {"ok": True, "word", "cells", "solved", "leftover_phase",
        "elapsed_sec"} on a new find, {"ok": False, "reason": "already_found"}
        for a word this team already has, and {"ok": False} for anything
        else (no further detail is ever given).
        """
        state, room, team, current_time = self._active_context(
            game, player_id, now=now
        )
        puzzle = room["puzzle_by_id"].get(puzzle_id)
        if puzzle is None or puzzle["type"] != "word_search":
            raise EscapeEngineError("puzzle_not_found")
        if puzzle_id not in self._unlocked_ids(room, team):
            raise EscapeEngineError("puzzle_locked")
        if puzzle_id in team.solved:
            raise EscapeEngineError("puzzle_already_solved")
        settings = room["word_searches"][puzzle_id]
        grid = state.word_grids[puzzle_id]
        line = selection_line(
            cells, settings["size"], straight_only=settings["directions"] == "straight"
        )
        if line is None:
            return {"ok": False}
        forward = "".join(grid.rows[row][col] for row, col in line)
        found_words = {find["word"] for find in team.words_found.get(puzzle_id, [])}
        word = None
        ordered = line
        for candidate, candidate_cells in ((forward, line), (forward[::-1], line[::-1])):
            if candidate in settings["words"]:
                if candidate in found_words:
                    return {"ok": False, "reason": "already_found"}
                word, ordered = candidate, candidate_cells
                break
        if word is None:
            return {"ok": False}
        elapsed = round(self._elapsed(state, current_time), 3)
        find = {
            "word": word,
            "cells": [[row, col] for row, col in ordered],
            "player_id": player_id,
            "elapsed_sec": elapsed,
        }
        team.words_found.setdefault(puzzle_id, []).append(find)
        self._record(
            state,
            "word_found",
            current_time,
            player_id=player_id,
            team_id=team.team_id,
            puzzle_id=puzzle_id,
            word=word,
            elapsed_sec=elapsed,
        )
        all_found = len(team.words_found[puzzle_id]) == len(settings["words"])
        solved = all_found and settings["leftover"] is None
        if solved:
            self._mark_solved(state, room, team, puzzle, player_id, current_time)
        return {
            "ok": True,
            **find,
            "solved": solved,
            "leftover_phase": all_found and not solved,
        }

    @staticmethod
    def _leftover_phase(room: dict[str, Any], team: TeamProgress, puzzle_id: str) -> bool:
        settings = room.get("word_searches", {}).get(puzzle_id)
        return (
            settings is not None
            and settings["leftover"] is not None
            and puzzle_id not in team.solved
            and len(team.words_found.get(puzzle_id, [])) == len(settings["words"])
        )

    @staticmethod
    def _word_search_answer(
        state: EscapeGameState, room: dict[str, Any], puzzle_id: str
    ) -> dict[str, Any]:
        """Playtest-host only: every word with its placement."""
        settings = room["word_searches"][puzzle_id]
        grid = state.word_grids.get(puzzle_id)
        return {
            "words": list(settings["words"]),
            "placements": grid.placement_lists() if grid is not None else {},
            "leftover_answer": settings["leftover"],
        }

    def set_paused(
        self, game: Game, paused: bool, *, now: float | None = None
    ) -> dict[str, Any]:
        state = self._state(game)
        current_time = time.monotonic() if now is None else now
        if state.ended_at is not None:
            raise EscapeEngineError("game_over")
        if paused:
            if state.paused_at is None:
                state.elapsed_before_pause = self._elapsed(state, current_time)
                state.paused_at = current_time
        elif state.paused_at is not None:
            pause_duration = current_time - state.paused_at
            state.started_at += pause_duration
            for team in state.teams.values():
                if team.finished_at is not None:
                    team.finished_at += pause_duration
            state.paused_at = None
        return self.clock(game, now=current_time)

    def add_time(
        self, game: Game, seconds: int, *, now: float | None = None
    ) -> dict[str, Any]:
        state = self._state(game)
        if state.ended_at is not None:
            raise EscapeEngineError("game_over")
        if type(seconds) is not int or not 1 <= seconds <= 7200:
            raise EscapeEngineError("invalid_time_amount")
        state.time_limit_sec += seconds
        current_time = time.monotonic() if now is None else now
        self._record(state, "time_added", current_time, seconds=seconds)
        return self.clock(game, now=current_time)

    def end_early(self, game: Game, *, now: float | None = None) -> None:
        state = self._state(game)
        if state.ended_at is not None:
            raise EscapeEngineError("game_over")
        current_time = time.monotonic() if now is None else now
        self._end(state, current_time, "host_ended")

    def skip_puzzle(
        self,
        game: Game,
        team_id: str,
        puzzle_id: str,
        *,
        now: float | None = None,
    ) -> dict[str, Any]:
        state = self._state(game)
        room = self._room_for(game)
        team = state.teams.get(team_id)
        puzzle = room["puzzle_by_id"].get(puzzle_id)
        if team is None:
            raise EscapeEngineError("team_not_found")
        if puzzle is None:
            raise EscapeEngineError("puzzle_not_found")
        if state.ended_at is not None:
            raise EscapeEngineError("game_over")
        if puzzle_id in team.solved:
            raise EscapeEngineError("puzzle_already_solved")
        if puzzle_id not in self._unlocked_ids(room, team):
            raise EscapeEngineError("puzzle_locked")
        current_time = time.monotonic() if now is None else now
        team.solved.add(puzzle_id)
        team.skipped.add(puzzle_id)
        self._clear_viewers(team, puzzle_id)
        team.solve_times[puzzle_id] = self._elapsed(state, current_time)
        team.skip_penalty_sec += game.skip_penalty_sec
        self._record(
            state,
            "skip",
            current_time,
            team_id=team_id,
            puzzle_id=puzzle_id,
            elapsed_sec=round(self._elapsed(state, current_time), 3),
        )
        for newly_unlocked in self._unlocked_ids(room, team):
            if newly_unlocked not in team.unlock_times:
                team.unlock_times[newly_unlocked] = self._elapsed(state, current_time)
                self._record(
                    state,
                    "unlock",
                    current_time,
                    team_id=team.team_id,
                    puzzle_id=newly_unlocked,
                    elapsed_sec=round(team.unlock_times[newly_unlocked], 3),
                )
        if puzzle["type"] == "meta":
            team.finished_at = (
                state.started_at + state.elapsed_before_pause
                if state.paused_at is not None
                else current_time
            )
        if all(progress.finished_at is not None for progress in state.teams.values()):
            self._end(state, current_time, "finished")
        return {"team_id": team_id, "puzzle_id": puzzle_id}

    def remove_player(self, game: Game, player_id: str) -> None:
        state = self._state(game)
        for team in state.teams.values():
            team.members.discard(player_id)
            team.wrong_attempts.pop(player_id, None)
            team.solves_by_player.pop(player_id, None)
            team.viewing.pop(player_id, None)
            for opened in team.opened.values():
                opened.discard(player_id)

    def close_puzzle(self, game: Game, player_id: str, puzzle_id: str) -> bool:
        """Clear this player's presence on ``puzzle_id``.

        Unknown puzzle ids are rejected with a generic error. A known puzzle
        the player is not currently viewing changes nothing and returns False.
        Closing is allowed while paused or after the game ends: it only ever
        removes presence.
        """
        state = self._state(game)
        room = self._room_for(game)
        self._sync_members(game, state)
        if puzzle_id not in room["puzzle_by_id"]:
            raise EscapeEngineError("puzzle_not_found")
        team = self._team_for_player(state, player_id)
        if team.viewing.get(player_id) != puzzle_id:
            return False
        team.viewing.pop(player_id)
        return True

    def clear_presence(self, game_id: str, player_id: str) -> str | None:
        """Drop a player's presence (e.g. on disconnect). Returns the team id
        whose presence changed, or None if nothing changed."""
        state = self.games.get(game_id)
        if state is None:
            return None
        for team in state.teams.values():
            if team.viewing.pop(player_id, None) is not None:
                return team.team_id
        return None

    def presence_event(self, game: Game, team_id: str) -> dict[str, Any] | None:
        state = self.games.get(game.game_id)
        team = state.teams.get(team_id) if state is not None else None
        if team is None:
            return None
        self._sync_members(game, state)
        return {"type": "game.presence", "viewers": self._presence(game, team)}

    def _presence(
        self, game: Game, team: TeamProgress
    ) -> dict[str, list[dict[str, str]]]:
        lobby = self.lobbies.states.get(game.game_id)
        players = lobby.players if lobby is not None else {}
        viewers: dict[str, list[dict[str, str]]] = {}
        for player_id, puzzle_id in team.viewing.items():
            # Members can change (host moves, kicks); only report current ones.
            if player_id not in team.members:
                continue
            player = players.get(player_id)
            name = (player.name if player is not None else None) or "Player"
            viewers.setdefault(puzzle_id, []).append(
                {"player_id": player_id, "name": name}
            )
        for entries in viewers.values():
            entries.sort(key=lambda item: (item["name"].casefold(), item["player_id"]))
        return viewers

    @staticmethod
    def _clear_viewers(team: TeamProgress, puzzle_id: str) -> None:
        for player_id in [
            viewer for viewer, viewed in team.viewing.items() if viewed == puzzle_id
        ]:
            team.viewing.pop(player_id)

    def take_hint(
        self, game: Game, player_id: str, puzzle_id: str, *, now: float | None = None
    ) -> dict[str, Any]:
        state, room, team, current_time = self._active_context(
            game, player_id, now=now
        )
        puzzle = room["puzzle_by_id"].get(puzzle_id)
        if puzzle is None:
            raise EscapeEngineError("puzzle_not_found")
        if puzzle_id not in self._unlocked_ids(room, team):
            raise EscapeEngineError("puzzle_locked")
        if puzzle_id in team.solved:
            raise EscapeEngineError("puzzle_already_solved")
        hint_index = team.hints_used.get(puzzle_id, 0)
        hints = puzzle["hints"]
        if hint_index >= len(hints):
            raise EscapeEngineError("no_hints_left")
        team.hints_used[puzzle_id] = hint_index + 1
        penalty = room["settings"]["hint_penalty_sec"]
        team.hint_penalty_sec += penalty
        self._record(
            state,
            "hint",
            current_time,
            player_id=player_id,
            team_id=team.team_id,
            puzzle_id=puzzle_id,
            hint_index=hint_index,
            penalty_sec=penalty,
            elapsed_sec=round(self._elapsed(state, current_time), 3),
        )
        return {
            "hint": hints[hint_index],
            "hint_index": hint_index,
            "hints_remaining": len(hints) - hint_index - 1,
        }

    def tick(self, *, now: float | None = None) -> list[str]:
        current_time = time.monotonic() if now is None else now
        expired: list[str] = []
        for state in self.games.values():
            if (
                state.ended_at is None
                and self._elapsed(state, current_time) >= state.time_limit_sec
            ):
                self._end(state, current_time, "time_up")
                expired.append(state.game_id)
        return expired

    def clock(self, game: Game, *, now: float | None = None) -> dict[str, Any]:
        state = self._state(game)
        current_time = time.monotonic() if now is None else now
        elapsed = int(self._elapsed(state, current_time))
        return {
            "type": "game.clock",
            "game_id": game.game_id,
            "phase": "results" if state.ended_at is not None else "playing",
            "elapsed_sec": elapsed,
            "remaining_sec": max(0, state.time_limit_sec - elapsed),
            "paused": state.paused_at is not None,
        }

    def prune(self, active_game_ids: set[str]) -> None:
        for game_id in self.games.keys() - active_game_ids:
            self.games.pop(game_id)

    def results(self, game: Game, *, now: float | None = None) -> dict[str, Any]:
        state = self._state(game)
        current_time = time.monotonic() if now is None else now
        standings = []
        for team in state.teams.values():
            elapsed = int(self._team_elapsed(state, team, current_time))
            skipped = sum(
                1
                for event in state.events
                if event.get("team_id") == team.team_id and event["type"] == "skip"
            )
            solved = sum(
                1
                for event in state.events
                if event.get("team_id") == team.team_id and event["type"] == "solve"
            )
            standings.append(
                {
                    "team_id": team.team_id,
                    "name": team.name,
                    "solved": solved,
                    "skipped": skipped,
                    "time_sec": elapsed,
                    "hint_penalty_sec": team.hint_penalty_sec,
                    "skip_penalty_sec": team.skip_penalty_sec,
                    "adjusted_sec": (
                        elapsed + team.hint_penalty_sec + team.skip_penalty_sec
                    ),
                    "hints_used": sum(team.hints_used.values()),
                    "finished": team.finished_at is not None,
                }
            )
        standings.sort(key=lambda result: (-result["solved"], result["adjusted_sec"]))
        for rank, result in enumerate(standings, start=1):
            result["rank"] = rank
        stats: dict[str, dict[str, Any]] = {}
        for team in state.teams.values():
            for player_id in team.members:
                stats[player_id] = {
                    "player_id": player_id,
                    "solves": team.solves_by_player.get(player_id, 0),
                    "wrong_answers": team.wrong_attempts.get(player_id, 0),
                    "solve_speeds_sec": [],
                    "awards": [],
                }
        race = [
            {
                "team_id": event["team_id"],
                "puzzle_id": event["puzzle_id"],
                "elapsed_sec": event["elapsed_sec"],
                "player_id": event["player_id"],
            }
            for event in state.events
            if event["type"] == "solve"
        ]
        for team in state.teams.values():
            for event in state.events:
                if event.get("team_id") == team.team_id and event["type"] == "solve":
                    player_stats = stats.get(event.get("player_id"))
                    if player_stats is not None:
                        player_stats["solve_speeds_sec"].append(
                            event["elapsed_sec"]
                            - team.unlock_times.get(event["puzzle_id"], 0)
                        )
        speed_entries = [
            (speed, player_id)
            for player_id, player_stats in stats.items()
            for speed in player_stats["solve_speeds_sec"]
        ]
        awards: list[dict[str, Any]] = []
        if speed_entries:
            fastest = min(speed for speed, _ in speed_entries)
            awards.extend(
                {"name": "Speed Demon", "player_id": player_id}
                for speed, player_id in speed_entries
                if speed == fastest
            )
        for player_id, player_stats in stats.items():
            player_stats["average_solve_speed_sec"] = (
                round(sum(player_stats["solve_speeds_sec"]) / len(player_stats["solve_speeds_sec"]), 1)
                if player_stats["solve_speeds_sec"]
                else None
            )
        max_solves = max((item["solves"] for item in stats.values()), default=0)
        max_wrong = max((item["wrong_answers"] for item in stats.values()), default=0)
        if max_solves:
            awards.extend(
                {"name": "Workhorse", "player_id": player_id}
                for player_id, item in stats.items()
                if item["solves"] == max_solves
            )
        if max_wrong >= 5:
            awards.extend(
                {"name": "Brute Forcer", "player_id": player_id}
                for player_id, item in stats.items()
                if item["wrong_answers"] == max_wrong
            )
        max_hints = max((team.hint_penalty_sec for team in state.teams.values()), default=0)
        if max_hints:
            awards.extend(
                {"name": "Hint Hoarder", "team_id": team.team_id}
                for team in state.teams.values()
                if team.hint_penalty_sec == max_hints
            )
        finished_teams = [
            team for team in state.teams.values() if team.finished_at is not None
        ]
        for team in finished_teams:
            meta_id = next(
                item["id"]
                for item in self._room_for(game)["puzzles"]
                if item["type"] == "meta"
            )
            clutch_solvers = [
                event["player_id"]
                for event in state.events
                if event["type"] == "solve"
                and event["team_id"] == team.team_id
                and event["puzzle_id"] == meta_id
            ]
            awards.extend(
                {"name": "Clutch", "player_id": player_id}
                for player_id in clutch_solvers
            )
        for award in awards:
            player_id = award.get("player_id")
            if player_id in stats:
                stats[player_id]["awards"].append(award["name"])
        return {
            "standings": standings,
            "race": race,
            "awards": awards,
            "player_stats": list(stats.values()),
        }

    def _active_context(
        self,
        game: Game,
        player_id: str,
        *,
        now: float | None = None,
    ) -> tuple[EscapeGameState, dict[str, Any], TeamProgress, float]:
        state = self._state(game)
        room = self._room_for(game)
        self._sync_members(game, state)
        team = self._team_for_player(state, player_id)
        current_time = time.monotonic() if now is None else now
        if state.ended_at is not None:
            raise EscapeEngineError("game_over")
        if state.paused_at is not None:
            raise EscapeEngineError("game_paused")
        if self._elapsed(state, current_time) >= state.time_limit_sec:
            self._end(state, current_time, "time_up")
            raise EscapeEngineError("game_over")
        if team.finished_at is not None:
            raise EscapeEngineError("team_finished")
        return state, room, team, current_time

    def _room_for(self, game: Game) -> dict[str, Any]:
        room = self.rooms.get(game.room_id or "")
        if room is None:
            raise EscapeEngineError("room_not_found")
        return room

    def _state(self, game: Game) -> EscapeGameState:
        state = self.games.get(game.game_id)
        if state is None:
            raise EscapeEngineError("game_not_started")
        return state

    @staticmethod
    def _team_for_player(state: EscapeGameState, player_id: str) -> TeamProgress:
        for team in state.teams.values():
            if player_id in team.members:
                return team
        raise EscapeEngineError("player_not_on_team")

    @staticmethod
    def _unlocked_ids(room: dict[str, Any], team: TeamProgress) -> set[str]:
        return {
            puzzle["id"]
            for puzzle in room["puzzles"]
            if set(puzzle["requires"]).issubset(team.solved)
        }

    def _public_puzzle(
        self,
        puzzle: dict[str, Any],
        team: TeamProgress,
        player_id: str,
        room: dict[str, Any],
        state: EscapeGameState,
        game: Game,
    ) -> dict[str, Any]:
        fields = (
            "id",
            "title",
            "type",
            "prompt",
            "image",
            "overlay_text",
            "prestory",
            "solve_text",
            "format",
            "length",
            "options",
            "items",
            "left",
            "right",
            "method",
            "shift",
            "fragments",
        )
        public = {key: puzzle[key] for key in fields if key in puzzle}
        public.pop("solve_text", None)
        public["hints_used"] = team.hints_used.get(puzzle["id"], 0)
        public["revealed_hints"] = puzzle["hints"][: public["hints_used"]]
        if puzzle["type"] == "meta":
            public["collected_fragments"] = [
                {"title": candidate["title"], "gives": candidate["gives"]}
                for candidate in room["puzzles"]
                if candidate["id"] in team.solved and "gives" in candidate
            ]
        if puzzle["type"] == "cipher":
            public["encoded_text"] = encode_cipher(
                puzzle["plaintext"], puzzle["method"], puzzle.get("shift", 0)
            )
            public.pop("shift", None)
        if puzzle["type"] == "split_clue":
            fragments = puzzle["fragments"]
            player_index = sorted(team.members).index(player_id)
            public["fragment"] = fragments[player_index % len(fragments)]
            public.pop("fragments", None)
        if puzzle["type"] == "ordering":
            public["items"] = list(puzzle["items"])
            SystemRandom().shuffle(public["items"])
        if puzzle["type"] == "word_search":
            settings = room["word_searches"][puzzle["id"]]
            grid = state.word_grids[puzzle["id"]]
            lobby = self.lobbies.states.get(game.game_id)
            players = lobby.players if lobby is not None else {}
            public["size"] = settings["size"]
            public["grid"] = grid.public_rows()
            public["directions"] = settings["directions"]
            public["show_words"] = settings["show_words"]
            if settings["show_words"]:
                public["words"] = list(settings["words"])
            else:
                public["word_count"] = len(settings["words"])
            # Only this team's finds; placements of unfound words never leave.
            public["found"] = [
                {
                    **find,
                    "name": (
                        players[find["player_id"]].name
                        if find["player_id"] in players
                        and players[find["player_id"]].name
                        else "Player"
                    ),
                }
                for find in team.words_found.get(puzzle["id"], [])
            ]
            public["leftover_phase"] = self._leftover_phase(room, team, puzzle["id"])
            public["has_leftover"] = settings["leftover"] is not None
        if puzzle["type"] == "matching":
            public["left"] = list(puzzle["left"])
            public["right"] = list(puzzle["right"])
            while public["right"] == puzzle["right"]:
                SystemRandom().shuffle(public["right"])
        return public

    @staticmethod
    def _record(
        state: EscapeGameState,
        event_type: str,
        timestamp: float,
        **details: Any,
    ) -> None:
        state.events.append(
            {"type": event_type, "timestamp": timestamp, **details}
        )

    def _sync_members(self, game: Game, state: EscapeGameState) -> None:
        lobby = self.lobbies.states.get(game.game_id)
        if lobby is None:
            return
        for team_id, progress in state.teams.items():
            lobby_team = lobby.teams.get(team_id)
            if lobby_team is not None:
                progress.name = lobby_team.name
            progress.members = {
                player.player_id
                for player in lobby.players.values()
                if player.team_id == team_id
            }

    @staticmethod
    def _elapsed(state: EscapeGameState, now: float) -> float:
        if state.paused_at is not None:
            return state.elapsed_before_pause
        end = state.ended_at if state.ended_at is not None else now
        return max(0, min(state.time_limit_sec, end - state.started_at))

    def _team_elapsed(
        self, state: EscapeGameState, team: TeamProgress, now: float
    ) -> float:
        if team.finished_at is not None:
            return max(0, team.finished_at - state.started_at)
        return self._elapsed(state, now)

    def _end(self, state: EscapeGameState, now: float, reason: str) -> None:
        if state.ended_at is None:
            if state.paused_at is not None:
                pause_duration = now - state.paused_at
                state.started_at += pause_duration
                for team in state.teams.values():
                    if team.finished_at is not None:
                        team.finished_at += pause_duration
                state.paused_at = None
            state.ended_at = now
            state.end_reason = reason
            self._record(state, "end", now, reason=reason)
