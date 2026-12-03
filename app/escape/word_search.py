"""Word search grid generation (server only; grids never touch disk)."""

from __future__ import annotations

import random
import string
import time
from dataclasses import dataclass

ALL_DIRECTIONS = (
    (0, 1), (1, 0), (1, 1), (-1, 1), (0, -1), (-1, 0), (-1, -1), (1, -1),
)
STRAIGHT_DIRECTIONS = ((0, 1), (1, 0))
# Every straight-line reading direction, used to scan for accidental copies.
SCAN_DIRECTIONS = ALL_DIRECTIONS
MAX_GRID_RESTARTS = 200
MAX_REFILLS = 30
# Hard CPU budget per generation, so a hostile uploaded room can't stall
# the server at load time or game start.
GENERATION_BUDGET_SEC = 2.0
# Seed used by the load-time trial generation (and as a last-resort fallback
# at game start, so a room that loaded can always be played).
TRIAL_SEED = 0


class WordSearchError(ValueError):
    pass


@dataclass(frozen=True)
class WordGrid:
    rows: tuple[str, ...]
    # word -> its cells in reading order, as (row, col)
    placements: dict[str, tuple[tuple[int, int], ...]]

    def public_rows(self) -> list[str]:
        return list(self.rows)

    def placement_lists(self) -> dict[str, list[list[int]]]:
        return {
            word: [[row, col] for row, col in cells]
            for word, cells in self.placements.items()
        }


def _candidates(
    word: str,
    grid: list[list[str | None]],
    directions: tuple[tuple[int, int], ...],
) -> list[tuple[tuple[tuple[int, int], ...], int]]:
    """All legal placements of ``word`` with how many cells they reuse."""
    size = len(grid)
    found = []
    for d_row, d_col in directions:
        for row in range(size):
            end_row = row + d_row * (len(word) - 1)
            if not 0 <= end_row < size:
                continue
            for col in range(size):
                end_col = col + d_col * (len(word) - 1)
                if not 0 <= end_col < size:
                    continue
                cells = []
                overlap = 0
                for index, letter in enumerate(word):
                    r, c = row + d_row * index, col + d_col * index
                    existing = grid[r][c]
                    if existing is None:
                        pass
                    elif existing == letter:
                        overlap += 1
                    else:
                        break
                    cells.append((r, c))
                else:
                    # A word lying entirely on top of another adds nothing.
                    if overlap < len(word):
                        found.append((tuple(cells), overlap))
    return found


def _lines(rows: list[str] | tuple[str, ...]) -> list[str]:
    """Every row, column, diagonal and anti-diagonal as a string."""
    size = len(rows)
    lines = list(rows)
    lines += ["".join(rows[r][c] for r in range(size)) for c in range(size)]
    for start in range(-(size - 1), size):
        lines.append("".join(rows[r][r - start] for r in range(size) if 0 <= r - start < size))
        lines.append("".join(rows[r][start + size - 1 - r] for r in range(size)
                             if 0 <= start + size - 1 - r < size))
    return lines


def _count_in(text: str, word: str) -> int:
    count, index = 0, text.find(word)
    while index != -1:
        count += 1
        index = text.find(word, index + 1)
    return count


def occurrence_counts(
    rows: list[str] | tuple[str, ...], words: list[str]
) -> dict[str, int]:
    """Distinct cell runs spelling each word, forwards or backwards, in any
    of the 8 directions. A palindrome read both ways counts once. Cells that
    are not letters (e.g. '.') never match."""
    lines = _lines(rows)
    counts = {}
    for word in words:
        forward = sum(_count_in(line, word) for line in lines)
        reverse = word[::-1]
        backward = 0 if reverse == word else sum(_count_in(line, reverse) for line in lines)
        counts[word] = forward + backward
    return counts


def count_occurrences(rows: list[str] | tuple[str, ...], word: str) -> int:
    return occurrence_counts(rows, [word])[word]


def _unique(rows: list[str] | tuple[str, ...], words: list[str]) -> bool:
    return all(count == 1 for count in occurrence_counts(rows, words).values())


def generate_grid(
    size: int,
    words: list[str],
    *,
    directions: str = "all",
    leftover: str | None = None,
    rng: random.Random | None = None,
    max_restarts: int = MAX_GRID_RESTARTS,
    budget_sec: float = GENERATION_BUDGET_SEC,
) -> WordGrid:
    """Place ``words`` (A–Z, already normalized) in a size×size grid.

    Without ``leftover`` the empty cells get random letters. With it, the
    number of empty cells must equal len(leftover) exactly and they are
    filled with it in reading order. Raises WordSearchError if no grid is
    found within the retry limits.
    """
    rng = rng or random.SystemRandom()
    allowed = STRAIGHT_DIRECTIONS if directions == "straight" else ALL_DIRECTIONS
    ordered = sorted(words, key=lambda word: (-len(word), word))
    total_letters = sum(len(word) for word in ordered)
    cell_count = size * size
    target_crossings = (
        total_letters - (cell_count - len(leftover)) if leftover is not None else None
    )
    if target_crossings is not None and target_crossings < 0:
        raise WordSearchError("too few letters to fill the grid")

    deadline = time.monotonic() + budget_sec
    for _ in range(max_restarts):
        if time.monotonic() > deadline:
            break
        grid: list[list[str | None]] = [[None] * size for _ in range(size)]
        placements: dict[str, tuple[tuple[int, int], ...]] = {}
        crossings = 0
        failed = False
        for position, word in enumerate(ordered):
            options = _candidates(word, grid, allowed)
            if target_crossings is not None:
                remaining = target_crossings - crossings
                letters_after = sum(len(w) - 1 for w in ordered[position + 1:])
                is_last = position == len(ordered) - 1
                options = [
                    option
                    for option in options
                    if option[1] <= remaining
                    and (not is_last or option[1] == remaining)
                    # Later words can cross at most len-1 cells each.
                    and remaining - option[1] <= letters_after
                ]
                if remaining > 0 and not is_last:
                    crossing = [option for option in options if option[1] > 0]
                    # Lean towards crossing while crossings are still owed.
                    if crossing and rng.random() < 0.6:
                        options = crossing
            if not options:
                failed = True
                break
            cells, overlap = rng.choice(options)
            for (row, col), letter in zip(cells, word, strict=True):
                grid[row][col] = letter
            placements[word] = cells
            crossings += overlap
        if failed:
            continue

        empty = [
            (row, col) for row in range(size) for col in range(size)
            if grid[row][col] is None
        ]
        if leftover is not None:
            if len(empty) != len(leftover):
                continue
            for (row, col), letter in zip(empty, leftover, strict=True):
                grid[row][col] = letter
            rows = tuple("".join(row) for row in grid)  # type: ignore[arg-type]
            if _unique(rows, ordered):
                return WordGrid(rows, placements)
            continue

        # Copies made only of placed letters can't be fixed by refilling.
        placed_rows = tuple("".join(cell or "." for cell in row) for row in grid)
        if not _unique(placed_rows, ordered):
            continue
        for _ in range(MAX_REFILLS):
            if time.monotonic() > deadline:
                break
            for row, col in empty:
                grid[row][col] = rng.choice(string.ascii_uppercase)
            rows = tuple("".join(row) for row in grid)  # type: ignore[arg-type]
            if _unique(rows, ordered):
                return WordGrid(rows, placements)
    raise WordSearchError("could not place every word")


def trial_grid(
    size: int, words: list[str], *, directions: str, leftover: str | None
) -> WordGrid:
    return generate_grid(
        size,
        words,
        directions=directions,
        leftover=leftover,
        rng=random.Random(TRIAL_SEED),
    )


GAME_START_BUDGET_SEC = 0.5


def game_grid(
    size: int,
    words: list[str],
    *,
    directions: str,
    leftover: str | None,
    fallback: WordGrid,
) -> WordGrid:
    """Fresh random grid for a game. If none is found quickly, use the grid
    the loader already validated, so a game never fails to start."""
    try:
        return generate_grid(
            size, words, directions=directions, leftover=leftover,
            rng=random.SystemRandom(), budget_sec=GAME_START_BUDGET_SEC,
        )
    except WordSearchError:
        return fallback
