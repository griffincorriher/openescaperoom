import { addPrompt, element, textAnswer } from "./common.js?v=48";
import {
  capsuleGeometry,
  colorIndexFor,
  matchWord,
} from "./word_search_core.js?v=48";

const SVG_NS = "http://www.w3.org/2000/svg";
const TAP_SLOP_PX = 8;
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

// Only one puzzle is open at a time; client.js routes live messages here.
let active;

/**
 * render(root, puzzle, submit, { send, playerId })
 * Words are found by selecting letters (sent with ``send``); ``submit`` is
 * only used for the leftover-letters phrase.
 */
export function render(root, puzzle, submit, options = {}) {
  active?.destroy();
  active = createWordSearch(root, puzzle, submit, options);
}

/** Called by client.js with game.word_found / game.word_result messages. */
export function update(message) {
  if (active && message.puzzle_id === active.puzzleId) {
    active.update(message);
  }
}

function createWordSearch(root, puzzle, submit, { send, playerId } = {}) {
  const size = puzzle.size;
  const grid = puzzle.grid;
  const words = puzzle.show_words ? puzzle.words : null;
  const totalWords = words ? words.length : puzzle.word_count;
  const straightOnly = puzzle.directions === "straight";
  const found = (puzzle.found || []).map((find) => ({ ...find }));
  const selected = new Set();
  let pending = false;
  let leftoverPhase = puzzle.leftover_phase === true;
  let statusTimer;
  let pointerStart;
  let suppressClick = false;

  addPrompt(root, puzzle);

  const toolbar = element("div", undefined, "ws-toolbar");
  const status = element("p", "", "ws-status");
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  const layout = root.closest(".game-layout");
  const expandButton = element("button", "Expand", "ws-expand");
  expandButton.type = "button";
  expandButton.setAttribute("aria-pressed", "false");
  expandButton.addEventListener("click", () => {
    const expanded = !layout?.classList.contains("is-expanded");
    layout?.classList.toggle("is-expanded", expanded);
    expandButton.setAttribute("aria-pressed", String(expanded));
    expandButton.textContent = expanded ? "Shrink" : "Expand";
    window.requestAnimationFrame(drawCapsules);
  });
  toolbar.append(status, expandButton);

  const wrapper = element("div", undefined, "ws-layout");
  const board = element("div", undefined, "ws-board");
  // Never read the grid out on updates; finds are announced in ``status``.
  board.setAttribute("aria-live", "off");
  const gridWrap = element("div", undefined, "ws-grid-wrap");
  gridWrap.style.setProperty("--ws-size", String(size));
  const gridElement = element("div", undefined, "ws-grid");
  gridElement.setAttribute("role", "grid");
  gridElement.setAttribute("aria-label", `Letter grid, ${size} by ${size}`);
  gridElement.setAttribute("aria-rowcount", String(size));
  gridElement.setAttribute("aria-colcount", String(size));
  const cells = [];
  for (let row = 0; row < size; row += 1) {
    const rowElement = element("div", undefined, "ws-row");
    rowElement.setAttribute("role", "row");
    rowElement.setAttribute("aria-rowindex", String(row + 1));
    const rowCells = [];
    for (let col = 0; col < size; col += 1) {
      const cell = element("button", grid[row][col], "ws-cell");
      cell.type = "button";
      cell.setAttribute("role", "gridcell");
      cell.setAttribute("aria-colindex", String(col + 1));
      cell.dataset.row = String(row);
      cell.dataset.col = String(col);
      cell.tabIndex = row === 0 && col === 0 ? 0 : -1;
      rowElement.append(cell);
      rowCells.push(cell);
    }
    gridElement.append(rowElement);
    cells.push(rowCells);
  }
  const overlay = document.createElementNS(SVG_NS, "svg");
  overlay.setAttribute("class", "ws-overlay");
  overlay.setAttribute("aria-hidden", "true");
  gridWrap.append(gridElement, overlay);
  board.append(gridWrap);

  const side = element("div", undefined, "ws-side");
  const heading = element("h4", words ? "Words" : "", "ws-heading");
  const list = element("ul", undefined, "ws-words");
  const actions = element("div", undefined, "ws-actions");
  const checkButton = element("button", "Check word", "ws-check");
  checkButton.type = "button";
  checkButton.hidden = Boolean(words);
  checkButton.disabled = true;
  checkButton.addEventListener("click", () => sendSelection());
  const clearButton = element("button", "Clear", "ws-clear");
  clearButton.type = "button";
  clearButton.addEventListener("click", () => clearSelection());
  actions.append(checkButton, clearButton);
  const leftover = element("div", undefined, "ws-leftover");
  leftover.hidden = true;
  side.append(heading, list, actions, leftover);
  wrapper.append(board, side);
  root.append(toolbar, wrapper);

  // ---- selection ------------------------------------------------------
  function key(row, col) {
    return `${row},${col}`;
  }

  function selectedCells() {
    return [...selected].map((value) => value.split(",").map(Number));
  }

  function foundCells() {
    return new Set(found.flatMap((find) => find.cells.map(([r, c]) => key(r, c))));
  }

  // Playtest host only: dashed marks on every word's cells.
  const answerCells = new Set(
    Object.values(puzzle.playtest_answer?.placements || {}).flatMap((placement) =>
      Array.isArray(placement) ? placement.map(([r, c]) => key(r, c)) : []
    ),
  );

  function refreshCells() {
    const foundSet = foundCells();
    for (let row = 0; row < size; row += 1) {
      for (let col = 0; col < size; col += 1) {
        const cell = cells[row][col];
        const isSelected = selected.has(key(row, col));
        const isFound = foundSet.has(key(row, col));
        cell.classList.toggle("ws-cell--selected", isSelected);
        cell.classList.toggle("ws-cell--found", isFound);
        cell.classList.toggle("ws-cell--unused", leftoverPhase && !isFound);
        cell.classList.toggle("ws-cell--answer", answerCells.has(key(row, col)));
        cell.setAttribute("aria-selected", String(isSelected));
        cell.setAttribute(
          "aria-label",
          `${grid[row][col]}, row ${row + 1}, column ${col + 1}` +
            `${isSelected ? ", selected" : ""}${isFound ? ", found" : ""}`,
        );
        cell.disabled = leftoverPhase;
      }
    }
    checkButton.disabled = leftoverPhase || pending || selected.size < 2;
    clearButton.disabled = leftoverPhase || selected.size === 0;
  }

  function clearSelection() {
    selected.clear();
    refreshCells();
  }

  function showStatus(text, { transient = false } = {}) {
    window.clearTimeout(statusTimer);
    status.textContent = text;
    if (transient) {
      statusTimer = window.setTimeout(() => {
        status.textContent = "";
      }, 2200);
    }
  }

  function sendSelection() {
    if (pending || selected.size < 2 || typeof send !== "function") {
      return;
    }
    pending = true;
    refreshCells();
    send({ type: "puzzle.word_select", puzzle_id: puzzle.id, cells: selectedCells() });
  }

  function toggle(row, col) {
    if (leftoverPhase || pending) {
      return;
    }
    const value = key(row, col);
    if (selected.has(value)) {
      selected.delete(value);
    } else {
      selected.add(value);
    }
    refreshCells();
    if (words) {
      // Visible words: send as soon as the selection spells an unfound word.
      // Hidden words wait for the Check button so taps can't probe the server.
      const foundWords = new Set(found.map((find) => find.word));
      if (matchWord(grid, selectedCells(), words, foundWords, straightOnly)) {
        sendSelection();
      }
    }
  }

  function shakeAndClear() {
    const shaking = selectedCells().map(([r, c]) => cells[r][c]);
    selected.clear();
    refreshCells();
    if (reducedMotion.matches) {
      return;
    }
    for (const cell of shaking) {
      cell.classList.remove("ws-cell--shake");
      // Restart the animation.
      void cell.offsetWidth;
      cell.classList.add("ws-cell--shake");
      cell.addEventListener("animationend", () => cell.classList.remove("ws-cell--shake"), {
        once: true,
      });
    }
  }

  gridElement.addEventListener("pointerdown", (event) => {
    pointerStart = { x: event.clientX, y: event.clientY };
    suppressClick = false;
  });
  gridElement.addEventListener("pointerup", (event) => {
    if (
      pointerStart
      && Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y) > TAP_SLOP_PX
    ) {
      // A drag or scroll, not a tap.
      suppressClick = true;
    }
    pointerStart = undefined;
  });
  gridElement.addEventListener("click", (event) => {
    const cell = event.target.closest(".ws-cell");
    if (!cell) {
      return;
    }
    if (suppressClick) {
      suppressClick = false;
      return;
    }
    toggle(Number(cell.dataset.row), Number(cell.dataset.col));
  });
  gridElement.addEventListener("keydown", (event) => {
    const cell = event.target.closest(".ws-cell");
    if (!cell) {
      return;
    }
    const moves = {
      ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1],
    };
    let row = Number(cell.dataset.row);
    let col = Number(cell.dataset.col);
    if (moves[event.key]) {
      row = Math.min(size - 1, Math.max(0, row + moves[event.key][0]));
      col = Math.min(size - 1, Math.max(0, col + moves[event.key][1]));
    } else if (event.key === "Home") {
      col = 0;
    } else if (event.key === "End") {
      col = size - 1;
    } else {
      return;
    }
    event.preventDefault();
    cell.tabIndex = -1;
    cells[row][col].tabIndex = 0;
    cells[row][col].focus();
  });

  // ---- found words: list and capsules ---------------------------------
  function renderList() {
    list.replaceChildren();
    if (words) {
      for (const word of words) {
        const find = found.find((item) => item.word === word);
        const item = element("li", undefined, "ws-word");
        const swatch = element("span", undefined, `ws-swatch ws-color-${colorIndexFor(word, words, found)}`);
        swatch.setAttribute("aria-hidden", "true");
        item.append(swatch, element("span", word, "ws-word-text"));
        if (find) {
          item.classList.add("ws-word--found");
          item.append(element("span", `found by ${find.name || "Player"}`, "ws-word-finder"));
        }
        list.append(item);
      }
      heading.textContent = `Words · ${found.length} of ${totalWords} found`;
    } else {
      heading.textContent = `${found.length} of ${totalWords} found`;
      for (const find of found) {
        const item = element("li", undefined, "ws-word ws-word--found");
        const swatch = element("span", undefined, `ws-swatch ws-color-${colorIndexFor(find.word, null, found)}`);
        swatch.setAttribute("aria-hidden", "true");
        item.append(
          swatch,
          element("span", find.word, "ws-word-text"),
          element("span", `found by ${find.name || "Player"}`, "ws-word-finder"),
        );
        list.append(item);
      }
    }
  }

  // Always drawn from ``found`` data and measured cell positions.
  function drawCapsules(animateWord) {
    if (!gridWrap.isConnected || size < 2) {
      return;
    }
    const wrapRect = gridWrap.getBoundingClientRect();
    const first = cells[0][0].getBoundingClientRect();
    const second = cells[0][1].getBoundingClientRect();
    const pitch = second.left - first.left;
    const cellSize = first.width;
    const origin = { x: first.left - wrapRect.left, y: first.top - wrapRect.top };
    overlay.setAttribute("width", String(wrapRect.width));
    overlay.setAttribute("height", String(wrapRect.height));
    overlay.setAttribute("viewBox", `0 0 ${wrapRect.width} ${wrapRect.height}`);
    overlay.replaceChildren();
    for (const find of found) {
      const geometry = capsuleGeometry(find.cells[0], find.cells.at(-1), pitch, cellSize, origin);
      const rect = document.createElementNS(SVG_NS, "rect");
      rect.setAttribute("x", String(geometry.cx - geometry.width / 2));
      rect.setAttribute("y", String(geometry.cy - geometry.height / 2));
      rect.setAttribute("width", String(geometry.width));
      rect.setAttribute("height", String(geometry.height));
      rect.setAttribute("rx", String(geometry.rx));
      rect.setAttribute("ry", String(geometry.rx));
      rect.setAttribute(
        "transform",
        `rotate(${geometry.angle} ${geometry.cx} ${geometry.cy})`,
      );
      let className = `ws-capsule ws-color-${colorIndexFor(find.word, words, found)}`;
      if (find.word === animateWord && !reducedMotion.matches) {
        className += " ws-capsule--new";
      }
      rect.setAttribute("class", className);
      overlay.append(rect);
    }
  }

  const resizeObserver = typeof ResizeObserver === "function"
    ? new ResizeObserver(() => drawCapsules())
    : undefined;
  resizeObserver?.observe(gridWrap);

  function enterLeftover() {
    leftoverPhase = true;
    selected.clear();
    root.classList.add("ws--leftover");
    leftover.hidden = false;
    if (!leftover.childElementCount) {
      leftover.append(
        element(
          "p",
          "Every word is found. The highlighted letters nobody used spell one more answer, read left to right and top to bottom.",
          "ws-leftover-help",
        ),
      );
      textAnswer(leftover, submit, { label: "Leftover letters answer", buttonLabel: "Submit" });
    }
    refreshCells();
  }

  function update(message) {
    if (message.type === "game.word_found") {
      if (!found.some((find) => find.word === message.word)) {
        found.push({
          word: message.word,
          cells: message.cells,
          player_id: message.player_id,
          name: message.name,
        });
      }
      if (message.player_id === playerId) {
        selected.clear();
      } else {
        for (const [row, col] of message.cells) {
          selected.delete(key(row, col));
        }
      }
      pending = false;
      renderList();
      drawCapsules(message.player_id === playerId ? undefined : message.word);
      showStatus(
        `${message.word} found by ${message.player_id === playerId ? "you" : message.name || "a teammate"}. ` +
          `${found.length} of ${totalWords} found.`,
      );
      if (message.leftover_phase) {
        enterLeftover();
      } else {
        refreshCells();
      }
    } else if (message.type === "game.word_result") {
      pending = false;
      if (message.reason === "already_found") {
        clearSelection();
      } else if (message.reason === "rate_limited") {
        showStatus("Slow down", { transient: true });
        refreshCells();
      } else if (!message.ok) {
        shakeAndClear();
        if (!words) {
          showStatus("Not a hidden word.", { transient: true });
        }
      }
    }
  }

  renderList();
  if (leftoverPhase) {
    enterLeftover();
  }
  refreshCells();
  window.requestAnimationFrame(() => drawCapsules());

  return {
    puzzleId: puzzle.id,
    update,
    destroy() {
      resizeObserver?.disconnect();
      window.clearTimeout(statusTimer);
    },
  };
}

