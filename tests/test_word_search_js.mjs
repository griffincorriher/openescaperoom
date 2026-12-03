import assert from "node:assert/strict";
import test from "node:test";

import {
  capsuleGeometry,
  colorIndexFor,
  lineFromCells,
  matchWord,
} from "../static/puzzles/word_search_core.js";

test("line check accepts every direction in any tap order", () => {
  assert.deepEqual(lineFromCells([[2, 4], [2, 2], [2, 3]], 6), [[2, 2], [2, 3], [2, 4]]);
  assert.ok(lineFromCells([[1, 1], [3, 1], [2, 1]], 6));
  assert.ok(lineFromCells([[3, 3], [1, 1], [2, 2]], 6));
  assert.deepEqual(lineFromCells([[3, 1], [1, 3], [2, 2]], 6), [[1, 3], [2, 2], [3, 1]]);
  assert.equal(lineFromCells([[1, 1], [2, 2]], 6, true), null);
  assert.ok(lineFromCells([[1, 3], [1, 2]], 6, true));
});

test("line check rejects gaps, bends, duplicates and bad values", () => {
  for (const cells of [
    [[2, 2], [2, 4]],
    [[2, 2], [2, 3], [3, 3]],
    [[2, 2], [2, 2]],
    [[2, 5], [2, 6]],
    [[1.5, 1], [1, 2]],
    [[1, 1]],
    Array.from({ length: 7 }, (_, c) => [0, c]),
    "junk",
  ]) {
    assert.equal(lineFromCells(cells, 6), null, JSON.stringify(cells));
  }
});

test("matchWord reads both ways and skips found words", () => {
  const grid = ["STARX", "XXXXX", "XXXXX", "XXXXX", "XXXXX"];
  const cells = [[0, 3], [0, 0], [0, 2], [0, 1]];
  assert.equal(matchWord(grid, cells, ["STAR"], new Set()), "STAR");
  assert.equal(matchWord(grid, cells, ["RATS"], new Set()), "RATS");
  assert.equal(matchWord(grid, cells, ["STAR"], new Set(["STAR"])), null);
  assert.equal(matchWord(grid, [[0, 0], [0, 1]], ["STAR"], new Set()), null);
});

test("capsule runs centre to centre, padded, at the line's angle", () => {
  const horizontal = capsuleGeometry([0, 0], [0, 4], 30, 28);
  assert.equal(horizontal.angle, 0);
  assert.equal(horizontal.cx, 14 + 60);
  assert.equal(horizontal.cy, 14);
  assert.ok(Math.abs(horizontal.width - (120 + 28 * 0.9)) < 1e-9);
  assert.equal(horizontal.rx, horizontal.height / 2);

  const diagonal = capsuleGeometry([0, 0], [2, 2], 30, 30, { x: 5, y: 7 });
  assert.equal(diagonal.angle, 45);
  assert.equal(diagonal.cx, 5 + 15 + 30);
  assert.equal(diagonal.cy, 7 + 15 + 30);

  const backwardsUp = capsuleGeometry([3, 3], [0, 0], 30, 30);
  assert.equal(backwardsUp.angle, -135);
  const down = capsuleGeometry([0, 1], [3, 1], 30, 30);
  assert.equal(down.angle, 90);
});

test("colours are stable per word", () => {
  assert.equal(colorIndexFor("B", ["A", "B"], []), 1);
  assert.equal(colorIndexFor("Q", null, [{ word: "P" }, { word: "Q" }]), 1);
});
