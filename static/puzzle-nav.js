// Compact, grouped puzzle list for the game view. Pure helpers are exported
// for tests; renderPuzzleNav() builds the DOM. All room and player text is
// inserted with textContent.

import { puzzleRowIcon } from "./icons.js?v=53";

export const AVATAR_COLORS = 6;
const MAX_AVATARS = 3;

const TYPE_LABELS = {
  text: "text answer",
  multiple_choice: "multiple choice",
  lock: "lock",
  split_clue: "split clue",
  cipher: "cipher",
  ordering: "ordering",
  matching: "matching",
  pick_all: "pick all",
  image_hotspot: "image search",
  word_search: "word search",
  drawing: "drawing",
  meta: "final puzzle",
};

export const GROUPS = [
  { key: "todo", label: "To solve" },
  { key: "solved", label: "Solved" },
  { key: "locked", label: "Locked" },
  { key: "final", label: "Final puzzle" },
];

/** Split puzzles into display groups, keeping room order within each. */
export function groupPuzzles(puzzles) {
  const groups = { todo: [], solved: [], locked: [], final: [] };
  for (const puzzle of puzzles) {
    if (puzzle.type === "meta") {
      groups.final.push(puzzle);
    } else if (puzzle.state === "open") {
      groups.todo.push(puzzle);
    } else if (puzzle.state === "solved" || puzzle.state === "skipped") {
      groups.solved.push(puzzle);
    } else {
      groups.locked.push(puzzle);
    }
  }
  return groups;
}

/** One or two uppercase initials from a display name. */
export function initials(name) {
  const words = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return "?";
  }
  const first = Array.from(words[0])[0] || "";
  const last = words.length > 1 ? Array.from(words.at(-1))[0] || "" : "";
  return (first + last).toUpperCase();
}

/** Stable palette index for a player ID (FNV-1a hash). */
export function colorIndex(playerId) {
  let hash = 0x811c9dc5;
  for (const character of String(playerId)) {
    hash ^= character.codePointAt(0);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash % AVATAR_COLORS;
}

/** "Maya is on this puzzle", "Maya and Jordan are on this puzzle", … */
export function presenceSentence(names) {
  if (names.length === 0) {
    return "";
  }
  if (names.length === 1) {
    return `${names[0]} is on this puzzle`;
  }
  const list = `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
  return `${list} are on this puzzle`;
}

/** Teammates (never yourself) currently on a puzzle. */
export function visibleViewers(presence, puzzleId, selfId) {
  return (presence?.[puzzleId] || []).filter(
    (viewer) => viewer && viewer.player_id !== selfId,
  );
}

export function formatAnswer(answer) {
  if (Array.isArray(answer)) {
    return answer
      .map((item) => (Array.isArray(item) ? item.join(" → ") : formatAnswer(item)))
      .join(" / ");
  }
  if (answer && typeof answer === "object" && Array.isArray(answer.words)) {
    // word_search (playtest host only): words, then the leftover phrase.
    return answer.words.join(", ")
      + (answer.leftover_answer ? `; leftover: ${answer.leftover_answer}` : "");
  }
  if (answer && typeof answer === "object") {
    return JSON.stringify(answer);
  }
  return String(answer);
}

/** Accessible name for a row; state is always spelled out in words. */
export function rowLabel(puzzle, viewerNames = []) {
  const parts = [puzzle.title];
  if (puzzle.type === "meta") {
    parts.push("final puzzle");
  }
  if (puzzle.state === "solved") {
    parts.push("solved");
    if (puzzle.gives) {
      parts.push(`gives ${puzzle.gives}`);
    }
  } else if (puzzle.state === "skipped") {
    parts.push("skipped");
  } else if (puzzle.state === "locked") {
    parts.push("locked");
  } else {
    if (puzzle.type !== "meta") {
      parts.push(TYPE_LABELS[puzzle.type] || "puzzle");
    }
    parts.push("to solve");
  }
  if (puzzle.type === "meta" && puzzle.state !== "solved" && Number.isInteger(puzzle.fragments_total)) {
    parts.push(`${puzzle.fragments_found} of ${puzzle.fragments_total} fragments found`);
  }
  let label = parts.join(", ");
  if (viewerNames.length) {
    label += `. ${presenceSentence(viewerNames)}`;
  }
  return label;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) {
    node.className = className;
  }
  if (text !== undefined) {
    node.textContent = text;
  }
  return node;
}

function renderAvatars(viewers) {
  const names = viewers.map((viewer) => viewer.name || "Player");
  const group = el("span", "presence");
  group.title = presenceSentence(names);
  group.setAttribute("role", "img");
  group.setAttribute("aria-label", presenceSentence(names));
  for (const viewer of viewers.slice(0, MAX_AVATARS)) {
    group.append(
      el(
        "span",
        `presence-avatar presence-avatar--c${colorIndex(viewer.player_id)}`,
        initials(viewer.name),
      ),
    );
  }
  if (viewers.length > MAX_AVATARS) {
    group.append(
      el("span", "presence-avatar presence-avatar--more", `+${viewers.length - MAX_AVATARS}`),
    );
  }
  return group;
}

function renderSlots(found, total) {
  const slots = el("span", "fragment-slots");
  for (let index = 0; index < total; index += 1) {
    slots.append(
      el("span", index < found ? "fragment-slot fragment-slot--filled" : "fragment-slot"),
    );
  }
  return slots;
}

function renderRow(puzzle, options) {
  const viewers = puzzle.state === "open"
    ? visibleViewers(options.presence, puzzle.id, options.selfId)
    : [];
  const clickable = puzzle.state !== "locked";
  const row = el(clickable ? "button" : "div", "puzzle-row");
  if (clickable) {
    row.type = "button";
    row.addEventListener("click", () => options.onSelect(puzzle));
  }
  row.dataset.puzzleId = puzzle.id;
  row.dataset.state = puzzle.state;
  if (puzzle.type === "meta") {
    row.dataset.meta = "true";
  }
  if (options.justSolved?.has(puzzle.id)) {
    row.classList.add("puzzle-row--just-solved");
  }
  if (options.highlight?.has(puzzle.id)) {
    row.classList.add("puzzle-row--highlight");
  }

  const label = rowLabel(puzzle, viewers.map((viewer) => viewer.name || "Player"));
  const answerText = options.isPlaytest && Object.hasOwn(puzzle, "answer")
    ? `Answer: ${formatAnswer(puzzle.answer)}`
    : "";
  row.append(el("span", "visually-hidden", answerText ? `${label}. ${answerText}` : label));

  const visual = el("span", "puzzle-row-visual");
  visual.setAttribute("aria-hidden", "true");
  const iconWrap = el("span", "puzzle-row-icon");
  iconWrap.append(puzzleRowIcon(puzzle));
  const body = el("span", "puzzle-row-body");
  const title = el("span", "puzzle-row-title", puzzle.title);
  title.title = puzzle.title;
  body.append(title);
  const hasProgress = puzzle.type === "meta"
    && puzzle.state !== "solved"
    && Number.isInteger(puzzle.fragments_total)
    && puzzle.fragments_total > 0;
  if (hasProgress) {
    body.append(renderSlots(puzzle.fragments_found, puzzle.fragments_total));
  }
  if (answerText) {
    body.append(el("span", "puzzle-row-answer", answerText));
  }
  const aside = el("span", "puzzle-row-aside");
  if (viewers.length) {
    aside.append(renderAvatars(viewers));
  }
  if (puzzle.state === "solved" && puzzle.gives) {
    const chip = el("span", "fragment-chip", puzzle.gives);
    chip.title = puzzle.gives;
    aside.append(chip);
  } else if (puzzle.state === "skipped") {
    aside.append(el("span", "fragment-chip fragment-chip--skipped", "Skipped"));
  } else if (puzzle.state === "solved" && puzzle.type === "meta") {
    aside.append(el("span", "fragment-chip", "Solved"));
  } else if (hasProgress) {
    aside.append(
      el(
        "span",
        "fragment-progress",
        `${puzzle.fragments_found} of ${puzzle.fragments_total} fragments`,
      ),
    );
  }
  visual.append(iconWrap, body, aside);
  row.append(visual);
  if (puzzle.state === "solved" && puzzle.solve_text) {
    row.title = puzzle.solve_text;
  }
  return row;
}

/**
 * Rebuild the puzzle list inside ``nav``.
 * options: { presence, selfId, selectedId, isPlaytest, onSelect,
 *            justSolved: Set, highlight: Set }
 * Keeps keyboard focus on the same row if it still exists.
 */
export function renderPuzzleNav(nav, puzzles, options) {
  const focusedId = nav.contains(document.activeElement)
    ? document.activeElement.closest("[data-puzzle-id]")?.dataset.puzzleId
    : undefined;
  const groups = groupPuzzles(puzzles);
  const fragment = document.createDocumentFragment();
  for (const group of GROUPS) {
    const items = groups[group.key];
    if (!items.length) {
      continue;
    }
    const section = el("section", "puzzle-group");
    section.dataset.group = group.key;
    const headingId = `puzzle-group-${group.key}`;
    const heading = el("h3", "puzzle-group-heading", group.label);
    heading.id = headingId;
    const list = el("ul", "puzzle-group-list");
    list.setAttribute("aria-labelledby", headingId);
    for (const puzzle of items) {
      const item = el("li", "puzzle-group-item");
      item.append(renderRow(puzzle, options));
      list.append(item);
    }
    section.append(heading, list);
    fragment.append(section);
  }
  nav.replaceChildren(fragment);
  markSelected(nav, options.selectedId);
  if (focusedId) {
    nav.querySelector(`button[data-puzzle-id="${CSS.escape(focusedId)}"]`)?.focus({
      preventScroll: true,
    });
  }
}

/** Highlight the open puzzle's row (every screen size). */
export function markSelected(nav, selectedId) {
  for (const row of nav.querySelectorAll(".puzzle-row")) {
    const selected = selectedId !== undefined && row.dataset.puzzleId === selectedId;
    row.classList.toggle("puzzle-row--selected", selected);
    if (selected) {
      row.setAttribute("aria-current", "true");
    } else {
      row.removeAttribute("aria-current");
    }
  }
}

/** Up/Down/Home/End move focus between clickable rows. */
export function enableArrowKeys(nav) {
  nav.addEventListener("keydown", (event) => {
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
      return;
    }
    const rows = [...nav.querySelectorAll("button.puzzle-row")];
    const index = rows.indexOf(document.activeElement);
    if (index === -1 || rows.length === 0) {
      return;
    }
    event.preventDefault();
    const next = event.key === "Home"
      ? 0
      : event.key === "End"
        ? rows.length - 1
        : (index + (event.key === "ArrowDown" ? 1 : -1) + rows.length) % rows.length;
    rows[next].focus();
  });
}
