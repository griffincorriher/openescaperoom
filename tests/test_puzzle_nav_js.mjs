import assert from "node:assert/strict";
import test from "node:test";

import {
  AVATAR_COLORS,
  colorIndex,
  formatAnswer,
  groupPuzzles,
  initials,
  presenceSentence,
  rowLabel,
  visibleViewers,
} from "../static/puzzle-nav.js";

const puzzles = [
  { id: "a", title: "A", type: "text", state: "solved", gives: "east" },
  { id: "b", title: "B", type: "lock", state: "open" },
  { id: "m", title: "Beacon", type: "meta", state: "locked", fragments_found: 2, fragments_total: 6 },
  { id: "c", title: "C", type: "cipher", state: "locked" },
  { id: "d", title: "D", type: "ordering", state: "skipped" },
  { id: "e", title: "E", type: "matching", state: "open" },
];

test("groups keep room order and put the meta last", () => {
  const groups = groupPuzzles(puzzles);
  assert.deepEqual(groups.todo.map((p) => p.id), ["b", "e"]);
  assert.deepEqual(groups.solved.map((p) => p.id), ["a", "d"]);
  assert.deepEqual(groups.locked.map((p) => p.id), ["c"]);
  assert.deepEqual(groups.final.map((p) => p.id), ["m"]);
});

test("initials use first and last words", () => {
  assert.equal(initials("Maya"), "M");
  assert.equal(initials("maya  rose  jones"), "MJ");
  assert.equal(initials(""), "?");
  assert.equal(initials("Émile Zola"), "ÉZ");
});

test("colour index is stable and in range", () => {
  assert.equal(colorIndex("player-1"), colorIndex("player-1"));
  for (const id of ["a", "b", "player-xyz", "0123456789abcdef"]) {
    const index = colorIndex(id);
    assert.ok(Number.isInteger(index) && index >= 0 && index < AVATAR_COLORS);
  }
});

test("presence sentence and self exclusion", () => {
  assert.equal(presenceSentence(["Maya"]), "Maya is on this puzzle");
  assert.equal(presenceSentence(["Maya", "Jordan"]), "Maya and Jordan are on this puzzle");
  assert.equal(presenceSentence(["A", "B", "C"]), "A, B and C are on this puzzle");
  const presence = { b: [{ player_id: "me", name: "Me" }, { player_id: "x", name: "X" }] };
  assert.deepEqual(visibleViewers(presence, "b", "me").map((v) => v.name), ["X"]);
  assert.deepEqual(visibleViewers(presence, "zzz", "me"), []);
});

test("row labels spell out state, fragments and progress", () => {
  assert.equal(rowLabel(puzzles[0]), "A, solved, gives east");
  assert.equal(rowLabel(puzzles[3]), "C, locked");
  assert.equal(rowLabel(puzzles[4]), "D, skipped");
  assert.equal(rowLabel(puzzles[2]), "Beacon, final puzzle, locked, 2 of 6 fragments found");
  assert.equal(
    rowLabel(puzzles[1], ["Maya"]),
    "B, lock, to solve. Maya is on this puzzle",
  );
});

test("playtest answers format readably", () => {
  assert.equal(formatAnswer(["east"]), "east");
  assert.equal(formatAnswer([["a", "1"], ["b", "2"]]), "a → 1 / b → 2");
});
