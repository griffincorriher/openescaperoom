// Small inline SVG icons for the puzzle list. Built with createElementNS so
// they work under the strict CSP (no innerHTML, no icon font).

const SVG_NS = "http://www.w3.org/2000/svg";

// Each icon is a list of [tag, attributes] drawn in a 20×20 box with
// currentColor strokes.
const ICONS = {
  // Puzzle types
  text: [
    ["path", { d: "M4 15.5 5 12l7.5-7.5 2.5 2.5L7.5 14.5 4 15.5Z" }],
    ["path", { d: "M11 6l2.5 2.5" }],
  ],
  multiple_choice: [
    ["circle", { cx: "5", cy: "6", r: "1.6" }],
    ["circle", { cx: "5", cy: "14", r: "1.6" }],
    ["path", { d: "M9 6h7M9 14h7" }],
  ],
  lock: [
    ["circle", { cx: "10", cy: "10", r: "6.5" }],
    ["path", { d: "M10 10V5.8M10 3.5v.5M16 10h-.5M4 10h.5M10 16.5V16" }],
  ],
  split_clue: [
    ["path", { d: "M3.5 5h5v10h-5zM11.5 5h5v10h-5z" }],
    ["path", { d: "M8.5 8.5h3M8.5 11.5h3" }],
  ],
  cipher: [
    ["circle", { cx: "6.5", cy: "10", r: "3" }],
    ["path", { d: "M9.5 10h7M14 10v2.5M16.5 10v2" }],
  ],
  ordering: [
    ["path", { d: "M5 4v12M2.8 6.2 5 4l2.2 2.2M2.8 13.8 5 16l2.2-2.2" }],
    ["path", { d: "M10 6h6M10 10h6M10 14h6" }],
  ],
  matching: [
    ["path", { d: "M3.5 7h12l-3-3M16.5 13h-12l3 3" }],
  ],
  pick_all: [
    ["rect", { x: "3.5", y: "3.5", width: "13", height: "13", rx: "2.5" }],
    ["path", { d: "m6.8 10.2 2.2 2.2 4.4-4.6" }],
  ],
  meta: [
    ["path", { d: "M10 3.2l2 4.3 4.6.5-3.4 3.1.9 4.6-4.1-2.3-4.1 2.3.9-4.6L3.4 8l4.6-.5L10 3.2Z" }],
  ],
  image_hotspot: [
    ["circle", { cx: "10", cy: "10", r: "5.5" }],
    ["circle", { cx: "10", cy: "10", r: "1.4" }],
    ["path", { d: "M10 2v3M10 15v3M2 10h3M15 10h3" }],
  ],
  drawing: [
    ["path", { d: "M4 16c2.5-.2 3.6-1.6 3.6-3.4a2.1 2.1 0 1 1 4.2 0c0 2.2-2.1 3.6-4.6 3.4" }],
    ["path", { d: "m11.2 10.4 5.3-6.1a1.4 1.4 0 0 1 2 2l-6.1 5.3" }],
  ],
  word_search: [
    ["circle", { cx: "8.5", cy: "8.5", r: "4.8" }],
    ["path", { d: "m12 12 4.5 4.5" }],
  ],
  // States
  solved: [
    ["circle", { cx: "10", cy: "10", r: "7" }],
    ["path", { d: "m6.8 10.2 2.2 2.2 4.4-4.6" }],
  ],
  locked: [
    ["rect", { x: "4.5", y: "9", width: "11", height: "8", rx: "1.8" }],
    ["path", { d: "M7 9V6.8a3 3 0 0 1 6 0V9" }],
  ],
  skipped: [
    ["path", { d: "M4.5 5l6 5-6 5zM10.5 5l5 5-5 5" }],
  ],
  fallback: [["circle", { cx: "10", cy: "10", r: "3" }]],
};

/** Return a decorative (aria-hidden) SVG icon element. */
export function icon(name, className = "puzzle-icon") {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 20 20");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.6");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  svg.setAttribute("class", className);
  for (const [tag, attributes] of ICONS[name] || ICONS.fallback) {
    const shape = document.createElementNS(SVG_NS, tag);
    for (const [key, value] of Object.entries(attributes)) {
      shape.setAttribute(key, value);
    }
    svg.append(shape);
  }
  return svg;
}

/** Icon for a puzzle row: its state when finished or locked, else its type. */
export function puzzleRowIcon(puzzle) {
  if (puzzle.state === "solved" || puzzle.state === "skipped" || puzzle.state === "locked") {
    return icon(puzzle.state);
  }
  return icon(puzzle.type);
}
