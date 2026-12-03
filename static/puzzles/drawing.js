import { addPrompt, element } from "./common.js?v=53";

// Strokes are stored as points in 0..1 canvas units, so the drawing can be
// redrawn crisply at any size (resizes, device pixel ratio) and exported to
// a fixed-size image for checking.
const EXPORT_SIZE = 512;
const PEN = 0.014; // pen width as a fraction of the canvas side

let active;

/**
 * render(root, puzzle, submit, { uploadDrawing })
 * uploadDrawing(blob) sends the PNG for checking; the verdict arrives over
 * the WebSocket like any other answer (client.js shows it).
 */
export function render(root, puzzle, _submit, options = {}) {
  active?.destroy();
  active = createDrawing(root, puzzle, options.uploadDrawing);
}

function drawStrokes(context, strokes, size, color) {
  context.lineCap = "round";
  context.lineJoin = "round";
  context.strokeStyle = color;
  context.fillStyle = color;
  context.lineWidth = Math.max(2, size * PEN);
  for (const stroke of strokes) {
    const points = stroke.map(([x, y]) => [x * size, y * size]);
    if (points.length === 1) {
      context.beginPath();
      context.arc(points[0][0], points[0][1], context.lineWidth / 2, 0, Math.PI * 2);
      context.fill();
      continue;
    }
    // Smooth curve through the midpoints between samples.
    context.beginPath();
    context.moveTo(points[0][0], points[0][1]);
    for (let index = 1; index < points.length - 1; index += 1) {
      const [x, y] = points[index];
      const [nextX, nextY] = points[index + 1];
      context.quadraticCurveTo(x, y, (x + nextX) / 2, (y + nextY) / 2);
    }
    const last = points.at(-1);
    context.lineTo(last[0], last[1]);
    context.stroke();
  }
}

function createDrawing(root, puzzle, uploadDrawing) {
  addPrompt(root, puzzle);
  const strokes = [];
  let current;
  let checking = false;

  const pad = element("div", undefined, "draw-pad");
  const canvas = document.createElement("canvas");
  canvas.className = "draw-canvas";
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", "Drawing area. Draw with your finger, a pen or the mouse.");
  pad.append(canvas);

  const status = element("p", "", "draw-status");
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  const actions = element("div", undefined, "draw-actions");
  const undoButton = element("button", "Undo");
  undoButton.type = "button";
  const clearButton = element("button", "Clear");
  clearButton.type = "button";
  const checkButton = element("button", "Check drawing", "button button-primary draw-check");
  checkButton.type = "button";
  actions.append(undoButton, clearButton, checkButton);
  root.append(pad, actions, status);

  const ink = () => getComputedStyle(canvas).color || "#29352f";

  function resize() {
    const side = canvas.getBoundingClientRect().width;
    if (!side) {
      return;
    }
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(side * ratio);
    canvas.height = Math.round(side * ratio);
    redraw();
  }

  function redraw() {
    const context = canvas.getContext("2d");
    context.clearRect(0, 0, canvas.width, canvas.height);
    drawStrokes(context, current ? [...strokes, current] : strokes, canvas.width, ink());
    const empty = strokes.length === 0;
    undoButton.disabled = empty || checking;
    clearButton.disabled = empty || checking;
    checkButton.disabled = empty || checking;
    pad.classList.toggle("is-empty", empty && !current);
  }

  function point(event) {
    const box = canvas.getBoundingClientRect();
    return [
      Math.min(1, Math.max(0, (event.clientX - box.left) / box.width)),
      Math.min(1, Math.max(0, (event.clientY - box.top) / box.height)),
    ];
  }

  canvas.addEventListener("pointerdown", (event) => {
    if (checking || event.button > 0) {
      return;
    }
    event.preventDefault();
    canvas.setPointerCapture(event.pointerId);
    current = [point(event)];
    redraw();
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!current) {
      return;
    }
    // Use every sample the browser coalesced, for smooth fast strokes.
    const samples = event.getCoalescedEvents ? event.getCoalescedEvents() : [event];
    for (const sample of samples.length ? samples : [event]) {
      current.push(point(sample));
    }
    redraw();
  });
  const endStroke = () => {
    if (current) {
      strokes.push(current);
      current = undefined;
      status.textContent = "";
      redraw();
    }
  };
  canvas.addEventListener("pointerup", endStroke);
  canvas.addEventListener("pointercancel", endStroke);

  undoButton.addEventListener("click", () => {
    strokes.pop();
    redraw();
  });
  clearButton.addEventListener("click", () => {
    strokes.length = 0;
    status.textContent = "";
    redraw();
  });
  checkButton.addEventListener("click", async () => {
    if (!strokes.length || checking || typeof uploadDrawing !== "function") {
      return;
    }
    const exportCanvas = document.createElement("canvas");
    exportCanvas.width = EXPORT_SIZE;
    exportCanvas.height = EXPORT_SIZE;
    const context = exportCanvas.getContext("2d");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, EXPORT_SIZE, EXPORT_SIZE);
    drawStrokes(context, strokes, EXPORT_SIZE, "#111111");
    const blob = await new Promise((resolve) => exportCanvas.toBlob(resolve, "image/png"));
    if (!blob) {
      status.textContent = "Couldn't read your drawing. Try again.";
      return;
    }
    checking = true;
    root.classList.add("is-checking");
    checkButton.textContent = "Checking…";
    status.textContent = "Checking your drawing…";
    redraw();
    try {
      const result = await uploadDrawing(blob);
      // Right or wrong, the answer box under the canvas says what happened.
      status.textContent = result?.blocked ? "" : result?.correct ? "Looks right!" : "";
    } catch (error) {
      status.textContent = error instanceof Error ? error.message : "Couldn't check your drawing.";
    } finally {
      checking = false;
      root.classList.remove("is-checking");
      checkButton.textContent = "Check drawing";
      redraw();
    }
  });

  const observer = typeof ResizeObserver === "function" ? new ResizeObserver(resize) : undefined;
  observer?.observe(canvas);
  window.requestAnimationFrame(resize);

  return {
    destroy() {
      observer?.disconnect();
    },
  };
}
