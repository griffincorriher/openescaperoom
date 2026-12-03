// Pure helpers for the word search module (no DOM), shared with tests.

export const CAPSULE_COLORS = 6;

/**
 * Mirror of the server's selection check. Returns the cells sorted into line
 * order (top-to-bottom, then left-to-right) when they form one unbroken
 * straight line, else null. The server still decides; this only avoids
 * sending selections that can't be words.
 */
export function lineFromCells(cells, size, straightOnly = false) {
  if (!Array.isArray(cells) || cells.length < 2 || cells.length > size) {
    return null;
  }
  const seen = new Set();
  for (const cell of cells) {
    if (
      !Array.isArray(cell) || cell.length !== 2
      || !Number.isInteger(cell[0]) || !Number.isInteger(cell[1])
      || cell[0] < 0 || cell[1] < 0 || cell[0] >= size || cell[1] >= size
    ) {
      return null;
    }
    const key = `${cell[0]},${cell[1]}`;
    if (seen.has(key)) {
      return null;
    }
    seen.add(key);
  }
  const sorted = [...cells].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const step = [sorted[1][0] - sorted[0][0], sorted[1][1] - sorted[0][1]];
  const allowed = straightOnly
    ? [[0, 1], [1, 0]]
    : [[0, 1], [1, 0], [1, 1], [1, -1]];
  if (!allowed.some(([r, c]) => r === step[0] && c === step[1])) {
    return null;
  }
  for (let index = 0; index < sorted.length; index += 1) {
    if (
      sorted[index][0] !== sorted[0][0] + step[0] * index
      || sorted[index][1] !== sorted[0][1] + step[1] * index
    ) {
      return null;
    }
  }
  return sorted;
}

/** If the selection spells an unfound word either way, return it. */
export function matchWord(grid, cells, words, foundWords, straightOnly = false) {
  const line = lineFromCells(cells, grid.length, straightOnly);
  if (!line || !Array.isArray(words)) {
    return null;
  }
  const forward = line.map(([row, col]) => grid[row][col]).join("");
  const backward = [...forward].reverse().join("");
  for (const candidate of [forward, backward]) {
    if (words.includes(candidate) && !foundWords.has(candidate)) {
      return candidate;
    }
  }
  return null;
}

/**
 * Capsule outline for a found word, from cell coordinates.
 * pitch: distance between neighbouring cell origins (cell + gap), px.
 * cell: cell width, px. origin: {x, y} of cell (0,0)'s top-left, px.
 * Returns the rect's centre, width, height and rotation in degrees; the
 * capsule runs centre to centre, padded 0.45 of a cell at each end.
 */
export function capsuleGeometry(first, last, pitch, cell, origin = { x: 0, y: 0 }) {
  const center = ([row, col]) => ({
    x: origin.x + col * pitch + cell / 2,
    y: origin.y + row * pitch + cell / 2,
  });
  const a = center(first);
  const b = center(last);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const height = cell * 0.82;
  return {
    cx: (a.x + b.x) / 2,
    cy: (a.y + b.y) / 2,
    width: Math.hypot(dx, dy) + cell * 0.45 * 2,
    height,
    rx: height / 2,
    angle: (Math.atan2(dy, dx) * 180) / Math.PI,
  };
}

/** Stable colour index for a word: its list position, else find order. */
export function colorIndexFor(word, words, found) {
  const listed = Array.isArray(words) ? words.indexOf(word) : -1;
  const index = listed >= 0 ? listed : found.findIndex((find) => find.word === word);
  return Math.max(0, index) % CAPSULE_COLORS;
}
