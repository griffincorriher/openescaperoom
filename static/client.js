import {
  getHotspotEdits,
  renderHotspotEditors,
} from "./puzzles/hotspot-editor.js?v=53";
import {
  enableArrowKeys,
  markSelected,
  renderPuzzleNav,
} from "./puzzle-nav.js?v=53";

const statusElement = document.querySelector("#connection-status");
const gameStatusElement = document.querySelector("#game-status");
const createForm = document.querySelector("#create-game-form");
const joinForm = document.querySelector("#join-game-form");
const joinCodeInput = document.querySelector("#join-code");
const joinCodeDigits = [...document.querySelectorAll("[data-join-code-digit]")];
const adminKeyInput = document.querySelector("#admin-key");
const roomSelect = document.querySelector("#room-select");
const playtestButton = document.querySelector("#playtest-button");
const roomUploadTools = document.querySelector("#room-upload-tools");
const uploadRoomForm = document.querySelector("#upload-room-form");
const roomArchiveInput = document.querySelector("#room-archive");
const roomUploadDropzone = document.querySelector("#room-upload-dropzone");
const roomUploadFileName = document.querySelector("#room-upload-file-name");
const browseRoomFileButton = document.querySelector("#browse-room-file");
const roomPublishTools = document.querySelector("#room-publish-tools");
const publishRoomButton = document.querySelector("#publish-room-button");
const hostGuidePreview = document.querySelector("#host-guide-preview");
const hostGuideText = document.querySelector("#host-guide-text");
const hotspotValidationPanel = document.querySelector("#hotspot-validation");
const lobbyView = document.querySelector("#lobby-view");
const gameView = document.querySelector("#game-view");
const gameLayout = document.querySelector("#game-layout");
const activityDialog = document.querySelector("#activity-dialog");
const openActivityButton = document.querySelector("#open-activity");
const closeActivityButton = document.querySelector("#close-activity");
const teamActivityEmpty = document.querySelector("#team-activity-empty");
const activityDot = document.querySelector("#activity-dot");
const gameAnnouncer = document.querySelector("#game-announcer");
const playtestBadge = document.querySelector("#playtest-badge");
const timerCard = document.querySelector("#timer-card");
const backToPuzzlesButton = document.querySelector("#back-to-puzzles");
const closePuzzleButton = document.querySelector("#close-puzzle-button");
const puzzleSolveTextElement = document.querySelector("#puzzle-solve-text");
const puzzleFeedback = document.querySelector("#puzzle-feedback");
const puzzleFeedbackText = document.querySelector("#puzzle-feedback-text");
const puzzleFeedbackCountdown = document.querySelector("#puzzle-feedback-countdown");
// Wrong answers start a team-wide cooldown per puzzle: puzzle_id -> ms time.
const answerCooldowns = new Map();
let feedbackTimer;
const mobileQuery = window.matchMedia("(max-width: 56rem)");
const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
const lobbyCodeElement = document.querySelector("#lobby-code");
const lobbyPhaseElement = document.querySelector("#lobby-phase");
const appToastElement = document.querySelector("#app-toast");
const teamListElement = document.querySelector("#team-list");
const playerListElement = document.querySelector("#player-list");
const hostDragHelp = document.querySelector("#host-drag-help");
const hostControls = document.querySelector("#host-controls");
const nameForm = document.querySelector("#player-name-form");
const nameInput = document.querySelector("#player-name");
const createTeamForm = document.querySelector("#create-team-form");
const teamNameInput = document.querySelector("#team-name");
const createTeamButton = document.querySelector("#create-team-button");
const teamNameHelp = document.querySelector("#team-name-help");
const lockTeamsButton = document.querySelector("#lock-teams-button");
const autoBalanceButton = document.querySelector("#auto-balance-button");
const startGameButton = document.querySelector("#start-game-button");
const cancelGameButton = document.querySelector("#cancel-game-button");
const roomTitleElement = document.querySelector("#room-title");
const gameCodeElement = document.querySelector("#game-code");
const resultsView = document.querySelector("#results-view");
const resultsRoomTitleElement = document.querySelector("#results-room-title");
const resultsGameCodeElement = document.querySelector("#results-game-code");
const resultsHomeButton = document.querySelector("#results-home-button");
const lobbyCodeCopyButton = document.querySelector("#copy-lobby-code");
const gameCodeCopyButton = document.querySelector("#copy-game-code");
const resultsCodeCopyButton = document.querySelector("#copy-results-game-code");
const roomIntroElement = document.querySelector("#room-intro");
const roomIntroImageElement = document.querySelector("#room-intro-image");
const teamProgressElement = document.querySelector("#team-progress");
const gameClockElement = document.querySelector("#game-clock");
const gameToastElement = document.querySelector("#game-toast");
const pausedOverlay = document.querySelector("#paused-overlay");
const gameHostControls = document.querySelector("#game-host-controls");
const openHostControlsButton = document.querySelector("#open-host-controls");
const hostControlsModal = document.querySelector("#host-controls-modal");
const closeHostControlsButton = document.querySelector("#close-host-controls");
const pauseGameButton = document.querySelector("#pause-game-button");
const addTimeForm = document.querySelector("#add-time-form");
const addTimeMinutes = document.querySelector("#add-time-minutes");
const skipPuzzleForm = document.querySelector("#skip-puzzle-form");
const skipTeamSelect = document.querySelector("#skip-team");
const skipPuzzleSelect = document.querySelector("#skip-puzzle");
const hostMessageForm = document.querySelector("#host-message-form");
const hostMessageTeamSelect = document.querySelector("#host-message-team");
const hostMessageInput = document.querySelector("#host-message-text");
const kickPlayerList = document.querySelector("#kick-player-list");
const teamActivityList = document.querySelector("#team-activity");
const leaderboardResults = document.querySelector("#leaderboard-results");
const raceChartCanvas = document.querySelector("#race-chart-canvas");
const hostTeamProgress = document.querySelector("#host-team-progress");
const themeToggle = document.querySelector("#theme-toggle");
const soundToggle = document.querySelector("#sound-toggle");
const confettiLayer = document.querySelector("#confetti-layer");
const homeHero = document.querySelector("#home-hero");
const connectionStrip = document.querySelector("#connection-strip");
const homeGrid = document.querySelector("#home-grid");
const showCreateButton = document.querySelector("#show-create");
const showJoinButton = document.querySelector("#show-join");
const createCard = document.querySelector("#create-card");
const joinCard = document.querySelector("#join-card");
const puzzleMapElement = document.querySelector("#puzzle-map");
const puzzlePanel = document.querySelector("#puzzle-panel");
const puzzleTitleElement = document.querySelector("#puzzle-title");
const puzzlePrestoryElement = document.querySelector("#puzzle-prestory");
const puzzleModuleRoot = document.querySelector("#puzzle-module-root");
const puzzleChallenge = document.querySelector("#puzzle-challenge");
const beginPuzzleButton = document.querySelector("#begin-puzzle-button");
const puzzleHintElement = document.querySelector("#puzzle-hint");
const hintButton = document.querySelector("#hint-button");
const resultsPanel = document.querySelector("#results-panel");
const roomOutroElement = document.querySelector("#room-outro");
const roomOutroImageElement = document.querySelector("#room-outro-image");
const standingsListElement = document.querySelector("#standings-list");
const awardsListElement = document.querySelector("#awards-list");
const playerStatsListElement = document.querySelector("#player-stats-list");
const playerIdKey = "party-games-player-id";
const activeGameKey = "party-games-active-game";
const themeKey = "party-games-theme";
const mutedKey = "party-games-muted";
const roomTokensKey = "party-games-room-tokens";
let reconnectDelay = 1000;
let heartbeat;
let socket;
let reconnectPending = false;
let lobbySnapshot;
let gameSnapshot;
let currentPuzzle;
let availableRoomCount = 0;
let roomCatalog = [];
let canPublishRooms = false;
let confirmStart = false;
let muted = localStorage.getItem(mutedKey) === "true";
let audioContext;
let pausedControlStates;
let raceChart;
let pendingLobbyAction;
let renderedResultsGameId;
let appToastTimer;
// Home page: "none" shows just the two buttons; "create" or "join" opens
// that card underneath.
let homeMode = "none";
// Teammate presence: { puzzle_id: [{player_id, name}] } for this team only.
let puzzlePresence = {};
let lastActivityKey;
let scrollToPuzzleId;
const rowEffects = { justSolved: new Set(), highlight: new Set() };
let rowEffectsTimer;
const codeCopyResetTimers = new WeakMap();
const puzzleModules = {
  text: () => import("./puzzles/text.js?v=53"),
  multiple_choice: () => import("./puzzles/multiple_choice.js?v=53"),
  lock: () => import("./puzzles/lock.js?v=53"),
  split_clue: () => import("./puzzles/split_clue.js?v=53"),
  cipher: () => import("./puzzles/cipher.js?v=53"),
  ordering: () => import("./puzzles/ordering.js?v=53"),
  matching: () => import("./puzzles/matching.js?v=53"),
  pick_all: () => import("./puzzles/pick_all.js?v=53"),
  meta: () => import("./puzzles/meta.js?v=53"),
  image_hotspot: () => import("./puzzles/image_hotspot.js?v=53"),
  word_search: () => import("./puzzles/word_search.js?v=53"),
  drawing: () => import("./puzzles/drawing.js?v=53"),
};
// The open puzzle's module, for live updates (e.g. word search finds).
let currentModule;
const pageUrl = new URL(window.location.href);
let joinOnConnect = pageUrl.searchParams.get("join");
if (joinOnConnect) {
  // A shared join link: show the join card (it fills in and joins on connect).
  homeMode = "join";
}

if (pageUrl.searchParams.has("admin-key")) {
  pageUrl.searchParams.delete("admin-key");
  window.history.replaceState(null, "", pageUrl);
}

function createPlayerId() {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function getPlayerId() {
  let playerId = localStorage.getItem(playerIdKey);
  if (!playerId) {
    playerId = createPlayerId();
    localStorage.setItem(playerIdKey, playerId);
  }
  return playerId;
}

function getRoomTokens() {
  const saved = localStorage.getItem(roomTokensKey);
  if (!saved) {
    return {};
  }
  const tokens = JSON.parse(saved);
  if (
    !tokens
    || typeof tokens !== "object"
    || Array.isArray(tokens)
    || Object.entries(tokens).some(
      ([roomId, token]) =>
        !roomId || typeof token !== "string" || token.length < 16,
    )
  ) {
    throw new Error("Stored room access tokens are invalid.");
  }
  return tokens;
}

function saveRoomToken(roomId, token) {
  const tokens = getRoomTokens();
  tokens[roomId] = token;
  localStorage.setItem(roomTokensKey, JSON.stringify(tokens));
}

function getActiveGame() {
  const saved = localStorage.getItem(activeGameKey);
  if (!saved) {
    return null;
  }
  try {
    const activeGame = JSON.parse(saved);
    if (
      typeof activeGame.gameId === "string" &&
      typeof activeGame.code === "string"
    ) {
      return activeGame;
    }
    throw new Error("Stored game session is invalid.");
  } catch {
    localStorage.removeItem(activeGameKey);
    return null;
  }
}

function send(payload) {
  if (!socket || socket.readyState !== WebSocket.OPEN) {
    gameStatusElement.textContent = "Not connected. Please wait and try again.";
    return;
  }
  socket.send(JSON.stringify(payload));
}

function saveGameSession(message, isHost) {
  const activeGame = {
    gameId: message.game_id,
    code: message.code,
    isHost,
    isPlaytest: message.is_playtest === true,
  };
  if (isHost) {
    activeGame.hostToken = message.host_token;
  }
  localStorage.setItem(activeGameKey, JSON.stringify(activeGame));
  setJoinCode(message.code || "");
  if (isHost) {
    adminKeyInput.value = "";
    gameStatusElement.textContent = message.is_playtest
      ? "Private playtest created. Host access is saved in this browser."
      : `Game created. Share code ${message.code} with players. ` +
        "Host access is saved in this browser.";
  } else {
    gameStatusElement.textContent = `Joined game ${message.code}.`;
  }
  setFormsDisabled(true);
}

function setFormsDisabled(disabled) {
  createForm.querySelector("button").disabled = disabled || availableRoomCount === 0;
  playtestButton.disabled = disabled || availableRoomCount === 0;
  roomSelect.disabled = disabled;
  joinForm.querySelector("button").disabled = disabled;
  for (const digit of joinCodeDigits) {
    digit.disabled = disabled;
  }
  adminKeyInput.disabled = disabled;
}

function makeElement(tag, text, className) {
  const element = document.createElement(tag);
  if (text !== undefined) {
    element.textContent = text;
  }
  if (className) {
    element.className = className;
  }
  return element;
}

function normalizeJoinCode(value) {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5);
}

function setJoinCode(value) {
  const code = normalizeJoinCode(value);
  joinCodeDigits.forEach((digit, index) => {
    digit.value = code[index] || "";
  });
  joinCodeInput.value = code;
}

function updateJoinCodeValue() {
  joinCodeInput.value = joinCodeDigits.map((digit) => digit.value).join("");
}

function fillJoinCode(value) {
  setJoinCode(value);
  const nextEmpty = joinCodeDigits.find((digit) => !digit.value);
  (nextEmpty || joinCodeDigits.at(-1)).focus();
}

joinCodeDigits.forEach((digit, index) => {
  digit.addEventListener("input", () => {
    const code = normalizeJoinCode(digit.value);
    if (code.length > 1) {
      fillJoinCode(code);
      return;
    }
    digit.value = code;
    updateJoinCodeValue();
    if (code && index < joinCodeDigits.length - 1) {
      joinCodeDigits[index + 1].focus();
    }
  });
  digit.addEventListener("paste", (event) => {
    event.preventDefault();
    fillJoinCode(normalizeJoinCode(event.clipboardData.getData("text")));
  });
  digit.addEventListener("keydown", (event) => {
    if (event.key === "Backspace" && !digit.value && index > 0) {
      joinCodeDigits[index - 1].focus();
    } else if (event.key === "ArrowLeft" && index > 0) {
      event.preventDefault();
      joinCodeDigits[index - 1].focus();
    } else if (event.key === "ArrowRight" && index < joinCodeDigits.length - 1) {
      event.preventDefault();
      joinCodeDigits[index + 1].focus();
    }
  });
});

function updateCodeCopyButton(button, code) {
  const canCopy = Boolean(code);
  window.clearTimeout(codeCopyResetTimers.get(button));
  button.removeAttribute("data-copy-state");
  button.disabled = !canCopy;
  button.querySelector(".code-copy-label").textContent = canCopy
    ? "Copy"
    : "No code";
  button.setAttribute(
    "aria-label",
    canCopy ? `Copy join code ${code}` : "No join code available",
  );
}

async function writeClipboardText(text) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // Fall through to the selection-based copy for non-secure or restricted contexts.
    }
  }

  const input = document.createElement("textarea");
  input.value = text;
  input.setAttribute("readonly", "");
  input.style.position = "fixed";
  input.style.opacity = "0";
  document.body.append(input);
  input.select();
  const copied = document.execCommand("copy");
  input.remove();
  if (!copied) {
    throw new Error("The browser denied clipboard access.");
  }
}

async function copyJoinCode(button, codeElement) {
  const code = codeElement.textContent.trim();
  if (!code) {
    return;
  }
  try {
    await writeClipboardText(code);
    button.setAttribute("aria-label", `Join code ${code} copied`);
    showToast("Join code copied to clipboard.", "success");
  } catch (error) {
    console.error("Could not copy join code.", error);
    button.setAttribute("aria-label", "Could not copy join code");
    showToast("Could not copy join code.", "error");
  }
  window.clearTimeout(codeCopyResetTimers.get(button));
  codeCopyResetTimers.set(button, window.setTimeout(() => {
    button.setAttribute("aria-label", `Copy join code ${code}`);
  }, 2200));
}

function showToast(message, type = "warning") {
  window.clearTimeout(appToastTimer);
  appToastElement.textContent = message;
  appToastElement.dataset.type = type;
  appToastElement.setAttribute("role", type === "error" ? "alert" : "status");
  appToastElement.setAttribute(
    "aria-live",
    type === "error" ? "assertive" : "polite",
  );
  appToastElement.hidden = false;
  appToastTimer = window.setTimeout(() => {
    appToastElement.hidden = true;
    appToastElement.textContent = "";
    delete appToastElement.dataset.type;
  }, 4500);
}

function sendLobbyAction(type, values = {}) {
  send({ type, ...values });
}

// A player who joined after the start and hasn't picked a team yet. They see
// the lobby's team list (with each team's progress) instead of a blank page.
function isLateJoinerWithoutTeam(snapshot) {
  if (!snapshot || snapshot.phase !== "playing" || snapshot.game_ended) {
    return false;
  }
  const me = snapshot.players.find((player) => player.player_id === snapshot.player_id);
  return !me?.team_id;
}

function updateLobbyVisibility() {
  const active = Boolean(lobbySnapshot);
  lobbyView.hidden = !active || !(
    lobbySnapshot.phase === "lobby" || isLateJoinerWithoutTeam(lobbySnapshot)
  );
  homeHero.hidden = active;
  connectionStrip.hidden = !active || !lobbySnapshot?.is_host;
  gameStatusElement.hidden = active;
  applyHomeMode();
  if (active) {
    setFormsDisabled(true);
  }
}

function applyHomeMode() {
  const active = Boolean(lobbySnapshot);
  homeGrid.hidden = active || homeMode === "none";
  createCard.hidden = active || homeMode !== "create";
  joinCard.hidden = active || homeMode !== "join";
  setHomeExpanded();
}

// Ease-in-out: starts gently, speeds up, then settles. Quick enough not to
// feel slow (about a quarter of a second).
const PANEL_EASE = "cubic-bezier(0.5, 0, 0.2, 1)";
const homeGridInner = homeGrid.firstElementChild;

function setHomeExpanded() {
  showCreateButton.setAttribute("aria-expanded", String(homeMode === "create"));
  showJoinButton.setAttribute("aria-expanded", String(homeMode === "join"));
}

// Clicking a button opens its card; clicking it again closes it; clicking the
// other one switches. The panel's height animates between the measured
// before and after sizes, and its content fades and slides a few pixels.
function setHomeMode(mode) {
  const previous = homeMode;
  homeMode = homeMode === mode ? "none" : mode;
  const animate = !reducedMotionQuery.matches && typeof homeGrid.animate === "function";
  // Measure before cancelling, so a click mid-animation reverses smoothly
  // from wherever the panel is right now.
  const fromHeight = homeGrid.hidden ? 0 : homeGrid.getBoundingClientRect().height;
  const fromOpacity = homeGrid.hidden ? 0 : Number(getComputedStyle(homeGridInner).opacity);
  for (const running of [...homeGrid.getAnimations(), ...homeGridInner.getAnimations()]) {
    running.cancel();
  }

  if (homeMode === "none") {
    setHomeExpanded();
    if (!animate || fromHeight === 0) {
      homeGrid.classList.remove("is-animating");
      applyHomeMode();
      return;
    }
    // Keep the current card on screen while the panel closes over it.
    homeGrid.classList.add("is-animating");
    homeGridInner.animate(
      [{ opacity: fromOpacity, transform: "none" }, { opacity: 0, transform: "translateY(-6px)" }],
      { duration: 170, easing: "cubic-bezier(0.4, 0, 1, 1)", fill: "forwards" },
    );
    const closing = homeGrid.animate(
      [{ height: `${fromHeight}px` }, { height: "0px" }],
      { duration: 200, easing: PANEL_EASE },
    );
    closing.onfinish = () => {
      homeGrid.classList.remove("is-animating");
      applyHomeMode();
      for (const done of homeGridInner.getAnimations()) {
        done.cancel();
      }
    };
    return;
  }

  applyHomeMode();
  const card = homeMode === "create" ? createCard : joinCard;
  const field = homeMode === "create"
    ? roomSelect
    : joinCodeDigits.find((digit) => !digit.value) || joinCodeDigits[0];
  if (!field.disabled) {
    field.focus({ preventScroll: true });
  }
  const reveal = () => card.scrollIntoView({ block: "nearest", behavior: "smooth" });
  if (!animate) {
    reveal();
    return;
  }
  const toHeight = homeGrid.getBoundingClientRect().height;
  homeGrid.classList.add("is-animating");
  homeGridInner.animate(
    [
      { opacity: previous === "none" ? fromOpacity : 0, transform: "translateY(-8px)" },
      { opacity: 1, transform: "none" },
    ],
    { duration: 260, delay: 30, easing: "cubic-bezier(0.2, 0, 0, 1)", fill: "backwards" },
  );
  const opening = homeGrid.animate(
    [{ height: `${fromHeight}px` }, { height: `${toHeight}px` }],
    { duration: previous === "none" ? 260 : 220, easing: PANEL_EASE },
  );
  opening.onfinish = () => {
    homeGrid.classList.remove("is-animating");
    reveal();
  };
}

function renderTeamControls(team, currentPlayer, canHostControl) {
  const teamCard = makeElement(
    "article",
    undefined,
    "team-card",
  );
  if (canHostControl && lobbySnapshot.phase === "lobby") {
    teamCard.addEventListener("dragover", (event) => {
      event.preventDefault();
    });
    teamCard.addEventListener("drop", (event) => {
      event.preventDefault();
      const playerId = event.dataTransfer.getData("text/plain");
      if (playerId) {
        sendLobbyAction("lobby.move_player", {
          player_id: playerId,
          team_id: team.team_id,
        });
      }
    });
  }
  const header = makeElement("div", undefined, "team-header");
  const teamSize = lobbySnapshot.phase === "playing"
    ? `${team.player_count} players · ${team.solved} solved`
    : `${team.player_count} / ${team.max_team_size} players`;
  header.append(
    makeElement("h4", team.name),
    makeElement("span", teamSize),
  );
  teamCard.append(header);

  const members = makeElement("ul");
  for (const playerId of team.player_ids) {
    const player = lobbySnapshot.players.find(
      (candidate) => candidate.player_id === playerId,
    );
    if (player) {
      members.append(makeElement("li", player.name));
    }
  }
  teamCard.append(members);

  const canJoin = currentPlayer.team_id !== team.team_id &&
    (lobbySnapshot.phase === "playing" || !lobbySnapshot.teams_locked) &&
    (lobbySnapshot.phase === "playing" ||
      team.player_count < team.max_team_size);
  if (canJoin) {
    const joinButton = makeElement(
      "button",
      currentPlayer.team_id ? "Change to this team" : "Join this team",
      "button button-secondary",
    );
    joinButton.type = "button";
    joinButton.addEventListener("click", () => {
      sendLobbyAction("lobby.join_team", { team_id: team.team_id });
    });
    teamCard.append(joinButton);
  }

  if (
    currentPlayer.team_id === team.team_id &&
    lobbySnapshot.phase === "lobby" &&
    !lobbySnapshot.teams_locked &&
    !lobbySnapshot.is_playtest
  ) {
    const leaveButton = makeElement("button", "Leave team", "button button-quiet");
    leaveButton.type = "button";
    leaveButton.addEventListener("click", () => {
      sendLobbyAction("lobby.leave_team");
    });
    teamCard.append(leaveButton);
  }

  if (canHostControl) {
    const renameForm = document.createElement("form");
    renameForm.className = "inline-form";
    const renameInput = document.createElement("input");
    renameInput.type = "text";
    renameInput.maxLength = 30;
    renameInput.value = team.name;
    renameInput.setAttribute("aria-label", `Rename ${team.name}`);
    renameInput.dataset.focusKey = `team-rename-${team.team_id}`;
    renameInput.required = true;
    const renameButton = makeElement("button", "Rename", "button button-secondary");
    renameButton.type = "submit";
    renameForm.append(renameInput, renameButton);
    renameForm.addEventListener("submit", (event) => {
      event.preventDefault();
      sendLobbyAction("lobby.rename_team", {
        team_id: team.team_id,
        name: renameInput.value,
      });
    });
    teamCard.append(renameForm);

    if (team.player_count === 0 && lobbySnapshot.phase === "lobby") {
      const deleteButton = makeElement(
        "button",
        "Delete empty team",
        "button button-quiet",
      );
      deleteButton.type = "button";
      deleteButton.addEventListener("click", () => {
        sendLobbyAction("lobby.delete_team", { team_id: team.team_id });
      });
      teamCard.append(deleteButton);
    }
  }
  return teamCard;
}

function captureFocusedControl() {
  const control = document.activeElement;
  if (
    !control ||
    !["INPUT", "SELECT", "TEXTAREA"].includes(control.tagName)
  ) {
    return undefined;
  }

  return {
    control,
    focusKey: control.dataset.focusKey,
    id: control.id,
    ariaLabel: control.getAttribute("aria-label"),
    value: control.value,
    selectionStart: control instanceof HTMLInputElement ||
        control instanceof HTMLTextAreaElement
      ? control.selectionStart
      : null,
    selectionEnd: control instanceof HTMLInputElement ||
        control instanceof HTMLTextAreaElement
      ? control.selectionEnd
      : null,
  };
}

function restoreFocusedControl(state) {
  if (!state) {
    return;
  }

  let control = state.control;
  if (!control.isConnected) {
    control = [...document.querySelectorAll("input, select, textarea")].find(
      (candidate) =>
        candidate.tagName === state.control.tagName &&
        (state.focusKey
          ? candidate.dataset.focusKey === state.focusKey
          : state.id
          ? candidate.id === state.id
          : candidate.getAttribute("aria-label") === state.ariaLabel),
    );
    if (!control) {
      return;
    }

    if (control instanceof HTMLSelectElement) {
      if ([...control.options].some((option) => option.value === state.value)) {
        control.value = state.value;
      }
    } else {
      control.value = state.value;
    }
  }

  control.focus({ preventScroll: true });
  if (
    state.selectionStart !== null &&
    state.selectionEnd !== null &&
    (control instanceof HTMLInputElement ||
      control instanceof HTMLTextAreaElement)
  ) {
    control.setSelectionRange(state.selectionStart, state.selectionEnd);
  }
}

function renderLobby(snapshot) {
  const me = snapshot.players.find((player) => player.player_id === snapshot.player_id);
  if (snapshot.game_ended && !me?.team_id) {
    // The game ended before this player joined a team: nothing to show.
    send({ type: "game.leave" });
    resetToHome("That game has ended. Join another game or start your own.");
    setJoinCode("");
    showToast("That game has ended.", "warning");
    return;
  }
  const focusedControl = captureFocusedControl();
  const pendingAction = pendingLobbyAction;
  lobbySnapshot = snapshot;
  updateLobbyVisibility();
  lobbyCodeElement.textContent = snapshot.is_playtest
    ? "Private playtest · no join code"
    : snapshot.code;
  updateCodeCopyButton(
    lobbyCodeCopyButton,
    snapshot.is_playtest ? "" : snapshot.code,
  );
  lobbyPhaseElement.textContent = snapshot.phase === "playing"
    ? isLateJoinerWithoutTeam(snapshot)
      ? "Game in progress: pick a team to jump in"
      : "Game started"
    : "Waiting for players";
  hostControls.hidden = !snapshot.is_host;
  hostDragHelp.hidden = !snapshot.is_host || snapshot.phase !== "lobby";

  const currentPlayer = snapshot.players.find(
    (player) => player.player_id === snapshot.player_id,
  );
  const hasPlayerName = Boolean(
    currentPlayer?.name && currentPlayer.name !== "Choosing a name",
  );
  if (focusedControl?.control !== nameInput) {
    nameInput.value = currentPlayer?.name === "Choosing a name"
      ? ""
      : currentPlayer?.name || "";
  }
  nameForm.hidden = false;
  createTeamForm.hidden =
    snapshot.phase !== "lobby" || snapshot.teams_locked || snapshot.is_playtest;
  lockTeamsButton.hidden = snapshot.phase !== "lobby" || snapshot.is_playtest;
  autoBalanceButton.hidden = snapshot.phase !== "lobby" || snapshot.is_playtest;
  startGameButton.hidden = snapshot.phase !== "lobby";
  cancelGameButton.hidden = snapshot.phase !== "lobby";
  createTeamButton.disabled =
    snapshot.phase !== "lobby" || snapshot.teams_locked;
  teamNameHelp.hidden = hasPlayerName;
  lockTeamsButton.textContent = snapshot.teams_locked
    ? "Unlock teams"
    : "Lock teams";
  startGameButton.textContent = confirmStart
    ? "Confirm start anyway"
    : "Start game";
  if (
    pendingAction?.type === "set_name" &&
    currentPlayer?.name === pendingAction.value
  ) {
    pendingLobbyAction = undefined;
  } else if (
    pendingAction?.type === "create_team" &&
    snapshot.teams.some(
      (team) => team.team_id === currentPlayer?.team_id &&
        team.name === pendingAction.value,
    )
  ) {
    pendingLobbyAction = undefined;
    teamNameInput.value = "";
  }

  teamListElement.replaceChildren();
  for (const team of snapshot.teams) {
    teamListElement.append(
      renderTeamControls(
        team,
        currentPlayer,
        snapshot.is_host && !snapshot.is_playtest,
      ),
    );
  }

  playerListElement.replaceChildren();
  for (const player of snapshot.players) {
    const row = makeElement(
      "li",
      undefined,
      "player-row",
    );
    if (snapshot.is_host) {
      row.draggable = snapshot.phase === "lobby";
      row.addEventListener("dragstart", (event) => {
        event.dataTransfer.setData("text/plain", player.player_id);
      });
    }
    const team = snapshot.teams.find(
      (candidate) => candidate.team_id === player.team_id,
    );
    const hostTag = player.is_host ? " · Host" : "";
    const connectionTag = player.connected ? "" : " · disconnected";
    row.append(
      makeElement(
        "span",
        `${player.name}${hostTag}${connectionTag} · ${team?.name || "Unassigned"}`,
      ),
    );
    if (snapshot.is_host) {
      const teamSelect = document.createElement("select");
      teamSelect.setAttribute("aria-label", `Move ${player.name} to a team`);
      teamSelect.dataset.focusKey = `player-team-${player.player_id}`;
      teamSelect.className = "team-player-select";
      const unassignedOption = makeElement("option", "Unassigned");
      unassignedOption.value = "";
      teamSelect.append(unassignedOption);
      for (const optionTeam of snapshot.teams) {
        const option = makeElement("option", optionTeam.name);
        option.value = optionTeam.team_id;
        teamSelect.append(option);
      }
      teamSelect.value = player.team_id || "";
      teamSelect.addEventListener("change", () => {
        sendLobbyAction("lobby.move_player", {
          player_id: player.player_id,
          team_id: teamSelect.value || null,
        });
      });
      row.append(teamSelect);
    }
    playerListElement.append(row);
  }

  if (snapshot.phase === "playing") {
    createTeamForm.hidden = true;
  }
  restoreFocusedControl(focusedControl);
}

function renderRoomList(rooms, canUpload, canPublish, preferredRoomId = "") {
  const previousRoomId = preferredRoomId || roomSelect.value;
  const placeholder = makeElement("option", "Choose a room");
  placeholder.value = "";
  placeholder.disabled = true;
  placeholder.selected = true;
  roomSelect.replaceChildren(placeholder);
  roomCatalog = rooms;
  canPublishRooms = canPublish;
  availableRoomCount = rooms.length;
  for (const room of rooms) {
    const option = makeElement(
      "option",
      `${room.title}${room.uploaded ? " · Uploaded" : ""}${room.uploaded && canPublish && !room.published ? " · Not published" : ""} · ${room.difficulty} · about ${room.est_minutes} min`,
    );
    option.value = room.id;
    roomSelect.append(option);
  }
  if (rooms.some((room) => room.id === previousRoomId)) {
    roomSelect.value = previousRoomId;
  }
  roomUploadTools.hidden = !canUpload;
  // Two cards side by side ("Choose a room" or "Add a custom room") only
  // when this person may upload; otherwise just the room chooser.
  roomUploadTools.parentElement.classList.toggle("has-upload", canUpload);
  updateRoomPublishTools();
  createForm.querySelector("button").disabled = rooms.length === 0;
  playtestButton.disabled = rooms.length === 0;
  if (rooms.length === 0) {
    roomSelect.firstElementChild.textContent = "No valid rooms are available";
  }
}

function updateRoomPublishTools() {
  const selectedRoom = roomCatalog.find((room) => room.id === roomSelect.value);
  roomPublishTools.hidden = !(
    canPublishRooms
    && selectedRoom?.uploaded
    && !selectedRoom.published
    && getRoomTokens()[selectedRoom.id]
  );
}

async function loadRoomList(preferredRoomId = "") {
  try {
    const response = await fetch(
      new URL("api/rooms", window.location.href),
      {
        headers: {
          Accept: "application/json",
          "X-Room-Tokens": JSON.stringify(getRoomTokens()),
        },
      },
    );
    if (!response.ok) {
      throw new Error(`Room catalog request failed with status ${response.status}.`);
    }
    const catalog = await response.json();
    if (!Array.isArray(catalog.rooms)) {
      throw new Error("Room catalog response was invalid.");
    }
    if (typeof catalog.can_upload !== "boolean") {
      throw new Error("Room catalog upload permissions were invalid.");
    }
    if (typeof catalog.can_publish !== "boolean") {
      throw new Error("Room catalog publication permissions were invalid.");
    }
    renderRoomList(
      catalog.rooms,
      catalog.can_upload,
      catalog.can_publish,
      preferredRoomId,
    );
  } catch (error) {
    availableRoomCount = 0;
    createForm.querySelector("button").disabled = true;
    roomSelect.replaceChildren(
      makeElement("option", "Could not load rooms; reload to retry"),
    );
    roomSelect.firstElementChild.value = "";
    roomSelect.firstElementChild.disabled = true;
    gameStatusElement.textContent =
      error instanceof Error ? error.message : "Could not load the room catalog.";
  }
}

function formatClock(seconds) {
  seconds = Math.floor(seconds);
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;
}

function renderPuzzleMap(snapshot) {
  renderPuzzleNav(puzzleMapElement, snapshot.puzzles, {
    presence: puzzlePresence,
    selfId: snapshot.player_id,
    selectedId: currentPuzzle?.id,
    isPlaytest: snapshot.is_playtest,
    onSelect: selectPuzzleRow,
    justSolved: rowEffects.justSolved,
    highlight: rowEffects.highlight,
  });
  if (scrollToPuzzleId) {
    puzzleMapElement
      .querySelector(`[data-puzzle-id="${CSS.escape(scrollToPuzzleId)}"]`)
      ?.scrollIntoView({ block: "nearest" });
    scrollToPuzzleId = undefined;
  }
}

function presenceFromSnapshot(snapshot) {
  const presence = {};
  for (const puzzle of snapshot.puzzles) {
    if (Array.isArray(puzzle.viewers) && puzzle.viewers.length) {
      presence[puzzle.id] = puzzle.viewers;
    }
  }
  return presence;
}

// Briefly mark rows that just changed group (solved) or just opened (meta).
function flashRows(kind, puzzleIds) {
  if (!puzzleIds.length || reducedMotionQuery.matches) {
    return;
  }
  for (const puzzleId of puzzleIds) {
    rowEffects[kind].add(puzzleId);
  }
  window.clearTimeout(rowEffectsTimer);
  rowEffectsTimer = window.setTimeout(() => {
    rowEffects.justSolved.clear();
    rowEffects.highlight.clear();
    for (const row of puzzleMapElement.querySelectorAll(
      ".puzzle-row--just-solved, .puzzle-row--highlight",
    )) {
      row.classList.remove("puzzle-row--just-solved", "puzzle-row--highlight");
    }
  }, 1600);
}

function announce(text) {
  // Clear first so repeating the same sentence is still read out.
  gameAnnouncer.textContent = "";
  window.setTimeout(() => {
    gameAnnouncer.textContent = text;
  }, 50);
}

// Compare the previous and new snapshot to animate and announce changes once.
function noteSnapshotChanges(previous, snapshot) {
  if (!previous || previous.game_id !== snapshot.game_id) {
    return;
  }
  const before = new Map(previous.puzzles.map((puzzle) => [puzzle.id, puzzle]));
  const newlySolved = [];
  const newlyOpened = [];
  for (const puzzle of snapshot.puzzles) {
    const old = before.get(puzzle.id);
    if (!old) {
      continue;
    }
    const wasDone = old.state === "solved" || old.state === "skipped";
    const isDone = puzzle.state === "solved" || puzzle.state === "skipped";
    if (!wasDone && isDone) {
      newlySolved.push(puzzle);
    }
    if (old.state === "locked" && puzzle.state === "open") {
      newlyOpened.push(puzzle);
    }
  }
  flashRows("justSolved", newlySolved.map((puzzle) => puzzle.id));
  flashRows("highlight", newlyOpened.map((puzzle) => puzzle.id));
  const messages = [];
  for (const puzzle of newlySolved) {
    if (puzzle.state === "skipped") {
      messages.push(`${puzzle.title} was skipped by the host.`);
      continue;
    }
    const solve = (snapshot.solves || []).findLast(
      (entry) => entry.puzzle_id === puzzle.id,
    );
    const solver = solve?.player_id === snapshot.player_id
      ? "You"
      : solve?.player_name || "Your team";
    messages.push(
      `${solver} solved ${puzzle.title}${puzzle.gives ? `, giving ${puzzle.gives}` : ""}.`,
    );
  }
  const meta = newlyOpened.find((puzzle) => puzzle.type === "meta");
  if (meta) {
    showToast(`${meta.title} is open`, "success");
  } else if (messages.length) {
    announce(messages.join(" "));
  }
}

function openActivity() {
  if (!activityDialog.open) {
    activityDialog.showModal();
  }
  activityDot.hidden = true;
}

function closeActivity() {
  if (activityDialog.open) {
    activityDialog.close();
  }
}

function setPuzzleOpen(open) {
  gameLayout.dataset.puzzleOpen = String(open);
}

function selectPuzzleRow(puzzle) {
  if (puzzle.state === "solved" || puzzle.state === "skipped") {
    showSolvedPuzzle(puzzle);
    return;
  }
  send({ type: "puzzle.open", puzzle_id: puzzle.id });
}

// Solved rows open a read-only summary locally; nothing is sent to the server
// except closing whatever live puzzle this player had open.
function showSolvedPuzzle(puzzle) {
  if (currentPuzzle && !currentPuzzle.review && currentPuzzle.id !== puzzle.id) {
    send({ type: "puzzle.close", puzzle_id: currentPuzzle.id });
  }
  setPuzzlePaused(false);
  currentPuzzle = { id: puzzle.id, title: puzzle.title, review: true };
  currentModule = undefined;
  gameLayout.classList.remove("is-expanded");
  puzzlePanel.hidden = false;
  puzzlePanel.dataset.review = "true";
  setPuzzleOpen(true);
  puzzleTitleElement.textContent = puzzle.title;
  puzzlePrestoryElement.textContent = puzzle.state === "skipped"
    ? "The host skipped this puzzle for your team."
    : puzzle.gives
      ? `Solved. It gave your team: ${puzzle.gives}`
      : "Solved.";
  puzzleModuleRoot.replaceChildren();
  puzzleChallenge.hidden = true;
  beginPuzzleButton.hidden = true;
  hintButton.hidden = true;
  puzzleSolveTextElement.textContent = puzzle.solve_text || "";
  markSelected(puzzleMapElement, puzzle.id);
  revealPuzzlePanel();
}

function revealPuzzlePanel() {
  if (mobileQuery.matches) {
    gameView.scrollIntoView({ block: "start" });
    backToPuzzlesButton.focus({ preventScroll: true });
  } else {
    puzzlePanel.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }
}

// Close the panel. ``notifyServer`` sends puzzle.close so teammates stop
// seeing this player on the puzzle (not needed after a solve or skip, which
// the server already cleared).
function closePuzzlePanel({ notifyServer = true, returnFocus = false } = {}) {
  const closing = currentPuzzle;
  if (notifyServer && closing && !closing.review) {
    send({ type: "puzzle.close", puzzle_id: closing.id });
  }
  puzzlePanel.hidden = true;
  delete puzzlePanel.dataset.review;
  currentPuzzle = undefined;
  currentModule = undefined;
  clearAnswerFeedback();
  gameLayout.classList.remove("is-expanded");
  setPuzzleOpen(false);
  setPuzzlePaused(gameSnapshot?.paused === true);
  markSelected(puzzleMapElement, undefined);
  if (closing) {
    const row = puzzleMapElement.querySelector(
      `[data-puzzle-id="${CSS.escape(closing.id)}"]`,
    );
    row?.scrollIntoView({ block: "nearest" });
    if (returnFocus && row?.matches("button")) {
      row.focus({ preventScroll: true });
    }
    scrollToPuzzleId = closing.id;
  }
}

function roomAssetUrl(roomId, path) {
  const safePath = path.split("/").map(encodeURIComponent).join("/");
  const assetUrl = new URL(
    `rooms/${encodeURIComponent(roomId)}/assets/${safePath}`,
    window.location.href,
  );
  const activeGame = getActiveGame();
  const gameId = gameSnapshot?.game_id || activeGame?.gameId;
  if (gameId) {
    assetUrl.searchParams.set("game_id", gameId);
    assetUrl.searchParams.set("player_id", getPlayerId());
  }
  return assetUrl.href;
}

function cooldownSecondsLeft(puzzleId) {
  return Math.max(0, Math.ceil(((answerCooldowns.get(puzzleId) || 0) - Date.now()) / 1000));
}

// Feedback right under the answer controls: what was wrong, and a countdown
// until the team may guess again. The countdown is aria-hidden so screen
// readers hear the message once, then "Ready for another try".
function showAnswerFeedback(puzzleId, text) {
  if (currentPuzzle?.id !== puzzleId) {
    return;
  }
  window.clearInterval(feedbackTimer);
  puzzleFeedback.hidden = false;
  puzzleFeedback.dataset.state = "wrong";
  puzzleFeedbackText.textContent = text;
  puzzleModuleRoot.classList.add("is-wrong");
  if (!reducedMotionQuery.matches) {
    puzzleModuleRoot.classList.remove("is-shaking");
    void puzzleModuleRoot.offsetWidth;
    puzzleModuleRoot.classList.add("is-shaking");
  }
  const counting = cooldownSecondsLeft(puzzleId) > 0;
  const tick = () => {
    if (currentPuzzle?.id !== puzzleId) {
      clearAnswerFeedback();
      return;
    }
    const left = cooldownSecondsLeft(puzzleId);
    if (left > 0) {
      puzzleFeedbackCountdown.textContent = `Try again in ${left}s.`;
      return;
    }
    window.clearInterval(feedbackTimer);
    puzzleFeedbackCountdown.textContent = "";
    if (counting) {
      puzzleFeedback.dataset.state = "ready";
      puzzleFeedbackText.textContent = "Ready for another try.";
      puzzleModuleRoot.classList.remove("is-wrong");
    }
  };
  tick();
  if (counting) {
    feedbackTimer = window.setInterval(tick, 250);
  }
}

function clearAnswerFeedback() {
  window.clearInterval(feedbackTimer);
  puzzleFeedback.hidden = true;
  puzzleFeedbackText.textContent = "";
  puzzleFeedbackCountdown.textContent = "";
  puzzleModuleRoot.classList.remove("is-wrong", "is-shaking");
}

puzzleModuleRoot.addEventListener("animationend", (event) => {
  if (event.target === puzzleModuleRoot || event.animationName === "answer-shake") {
    puzzleModuleRoot.classList.remove("is-shaking");
  }
});
// Typing a new guess clears the red ring (the message stays until ready).
puzzleModuleRoot.addEventListener("input", () => {
  puzzleModuleRoot.classList.remove("is-wrong");
});

const drawingErrors = {
  blank_drawing: "Draw something first.",
  drawing_too_large: "That drawing is too large to check.",
  invalid_drawing: "Couldn't read your drawing. Try again.",
  drawing_rate_limited: "Slow down a little, then try again.",
  answer_cooldown: "Too soon. Wait for the countdown.",
  puzzle_already_solved: "Your team already solved this one.",
  game_paused: "The game is paused.",
  check_failed: "Couldn't check your drawing right now. Try again.",
};

// Send a drawing (PNG) to be checked. The verdict comes back over the
// WebSocket as a normal answer result; this only reports transport errors.
async function uploadDrawing(blob) {
  if (!currentPuzzle || !gameSnapshot) {
    throw new Error("Open the puzzle again and retry.");
  }
  if (cooldownSecondsLeft(currentPuzzle.id) > 0) {
    showAnswerFeedback(currentPuzzle.id, "Too soon.");
    return { blocked: true };
  }
  const url = new URL("api/drawing", window.location.href);
  url.searchParams.set("game_id", gameSnapshot.game_id);
  url.searchParams.set("player_id", getPlayerId());
  url.searchParams.set("puzzle_id", currentPuzzle.id);
  let response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "image/png" },
      body: blob,
    });
  } catch {
    throw new Error("Couldn't reach the server. Check your connection.");
  }
  let body = {};
  try {
    body = await response.json();
  } catch {
    // Fall through to the generic message.
  }
  if (!response.ok) {
    throw new Error(drawingErrors[body.detail] || "Couldn't check your drawing. Try again.");
  }
  return body;
}

function submitPuzzleAnswer(answer) {
  if (currentPuzzle && cooldownSecondsLeft(currentPuzzle.id) > 0) {
    // The server would refuse it; say so here instead of an error toast.
    showAnswerFeedback(currentPuzzle.id, "Too soon.");
    return false;
  }
  if (currentPuzzle) {
    send({
      type: "puzzle.submit",
      puzzle_id: currentPuzzle.id,
      answer,
    });
  }
}

async function renderPuzzle(puzzle) {
  setPuzzlePaused(false);
  currentPuzzle = puzzle;
  currentModule = undefined;
  puzzlePanel.hidden = false;
  delete puzzlePanel.dataset.review;
  setPuzzleOpen(true);
  markSelected(puzzleMapElement, puzzle.id);
  puzzleTitleElement.textContent = puzzle.title;
  puzzlePrestoryElement.textContent = puzzle.prestory;
  puzzleSolveTextElement.textContent = "";
  hintButton.hidden = true;
  if (puzzle.image) {
    puzzle.image_url = roomAssetUrl(gameSnapshot.room_id, puzzle.image);
  }
  puzzleModuleRoot.replaceChildren();
  puzzleModuleRoot.className = "";
  clearAnswerFeedback();
  puzzleChallenge.hidden = true;
  beginPuzzleButton.hidden = false;
  puzzleHintElement.textContent = (puzzle.revealed_hints || []).join(" ");
  hintButton.disabled = puzzle.hints_used >= 3;
  const loadModule = puzzleModules[puzzle.type];
  if (!loadModule) {
    gameStatusElement.textContent = "This puzzle type is not supported.";
    return;
  }
  let module;
  try {
    module = await loadModule();
  } catch (error) {
    console.error("Failed to load puzzle module.", error);
    gameStatusElement.textContent =
      "Puzzle controls could not be loaded. Reload the page to try again.";
    return;
  }
  if (currentPuzzle?.id !== puzzle.id) {
    return;
  }
  currentModule = module;
  // Playtest host only: the snapshot carries the answer (for word search,
  // every word's placement), so the module can show where words are.
  const snapshotEntry = gameSnapshot?.is_playtest
    ? gameSnapshot.puzzles.find((entry) => entry.id === puzzle.id)
    : undefined;
  if (snapshotEntry && Object.hasOwn(snapshotEntry, "answer")) {
    puzzle.playtest_answer = snapshotEntry.answer;
  }
  // Modules that need more than submit (word search) get an action sender.
  module.render(puzzleModuleRoot, puzzle, submitPuzzleAnswer, {
    send,
    playerId: gameSnapshot?.player_id,
    uploadDrawing,
  });
  setPuzzlePaused(gameSnapshot?.paused === true);
  revealPuzzlePanel();
}

function renderResults(snapshot) {
  const results = snapshot.results;
  resultsPanel.hidden = !results;
  if (!results) {
    renderedResultsGameId = undefined;
    return;
  }
  if (snapshot.game_id === renderedResultsGameId) {
    return;
  }
  renderedResultsGameId = snapshot.game_id;
  leaderboardResults.hidden = snapshot.is_playtest;
  roomOutroElement.textContent = snapshot.outro;
  roomOutroImageElement.hidden = !snapshot.outro_image;
  if (snapshot.outro_image) {
    roomOutroImageElement.src = roomAssetUrl(
      snapshot.room_id,
      snapshot.outro_image,
    );
  } else {
    roomOutroImageElement.removeAttribute("src");
  }
  standingsListElement.replaceChildren();
  for (const team of results.standings || []) {
    standingsListElement.append(
      makeElement(
        "li",
        `${team.name}: ${team.solved} solved${team.skipped ? ` · ${team.skipped} skipped` : ""} · ${formatClock(team.adjusted_sec)} adjusted${team.finished ? " · finished" : ""}`,
      ),
    );
  }
  raceChart?.destroy();
  const darkTheme = document.documentElement.dataset.theme === "dark";
  Chart.defaults.color = darkTheme ? "#c2c7b6" : "#626b5d";
  const teamNames = new Map(snapshot.teams.map((team) => [team.team_id, team.name]));
  const teamIds = [...new Set([
    ...snapshot.teams.map((team) => team.team_id),
    ...(results.race || []).map((event) => event.team_id),
  ])];
  const maxElapsedMinutes = Math.max(
    0,
    ...(results.race || []).map((event) => event.elapsed_sec / 60),
  );
  const xAxisBuffer = Math.max(0.03, maxElapsedMinutes * 0.015);
  const xAxisMax = Math.ceil((maxElapsedMinutes + xAxisBuffer) * 10) / 10;
  const colors = ["#39704d", "#cf7442", "#427d91", "#a9502a", "#8a9b48", "#735d46"];
  const puzzleNames = new Map(
    snapshot.puzzles.map((puzzle) => [puzzle.id, puzzle.title]),
  );
  const datasets = teamIds.map((teamId, index) => {
    const events = (results.race || [])
      .filter((event) => event.team_id === teamId)
      .sort((left, right) => left.elapsed_sec - right.elapsed_sec);
    const color = colors[index % colors.length];
    return {
      label: teamNames.get(teamId) || events[0]?.team_name || "Team",
      data: [
        { x: 0, y: 0 },
        ...events.map((event, eventIndex) => ({
          x: event.elapsed_sec / 60,
          y: eventIndex + 1,
          puzzle_title: puzzleNames.get(event.puzzle_id) || event.puzzle_id,
          player_name: event.player_name || "Player",
        })),
      ],
      borderColor: color,
      backgroundColor: color,
      pointBackgroundColor: color,
      pointRadius: 4,
      pointHoverRadius: 6,
      borderWidth: 2,
      stepped: "after",
      fill: false,
    };
  });
  raceChart = new Chart(raceChartCanvas, {
    type: "line",
    data: { datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 250 },
      interaction: { intersect: false, mode: "nearest" },
      plugins: {
        legend: { position: "bottom", labels: { usePointStyle: true, padding: 18 } },
        tooltip: {
          callbacks: {
            title: (items) =>
              `${items[0]?.dataset.label || "Team"} · ${formatClock(Math.round(items[0]?.parsed.x * 60 || 0))}`,
            label: (context) => {
              const point = context.raw;
              return point.puzzle_title
                ? `${point.puzzle_title} solved by ${point.player_name}`
                : `${point.y} puzzles solved`;
            },
          },
        },
      },
      scales: {
        x: {
          type: "linear",
          title: { display: true, text: "Minutes elapsed" },
          min: -xAxisBuffer,
          max: xAxisMax,
          ticks: {
            precision: 1,
            callback: (value) =>
              value < 0 ? "" : Number(value).toFixed(1).replace(/\.0$/, ""),
          },
          grid: {
            color: darkTheme
              ? "rgba(194, 199, 182, 0.16)"
              : "rgba(98, 107, 93, 0.14)",
          },
        },
        y: {
          title: { display: true, text: "Puzzles solved" },
          min: -0.2,
          max: snapshot.puzzles.length + 0.2,
          afterBuildTicks: (scale) => {
            scale.ticks = Array.from(
              { length: snapshot.puzzles.length + 1 },
              (_, value) => ({ value }),
            );
          },
          ticks: {
            autoSkip: false,
            stepSize: 1,
            callback: (value) => String(value),
          },
          grid: {
            color: darkTheme
              ? "rgba(194, 199, 182, 0.16)"
              : "rgba(98, 107, 93, 0.14)",
          },
        },
      },
    },
  });
  awardsListElement.replaceChildren();
  for (const award of results.awards || []) {
    awardsListElement.append(makeElement("li", award.label));
  }
  playerStatsListElement.replaceChildren();
  for (const player of results.player_stats || []) {
    playerStatsListElement.append(
      makeElement(
        "li",
        `${player.name}: ${player.solves} solved · ${player.wrong_answers} wrong answers · ${player.average_solve_speed_sec ?? "—"} sec average`,
      ),
    );
  }
}

function renderHostDashboard(snapshot) {
  const canControl = snapshot.is_host && snapshot.phase === "playing";
  if (!canControl && hostControlsModal.classList.contains("flex")) {
    closeHostControlsButton.click();
  }
  gameHostControls.hidden = !canControl;
  openHostControlsButton.hidden = !canControl;
  if (!canControl) {
    return;
  }
  pauseGameButton.textContent = snapshot.paused ? "Resume game" : "Pause game";
  pauseGameButton.dataset.action = snapshot.paused ? "host.resume" : "host.pause";

  const teams = snapshot.teams || [];
  for (const select of [skipTeamSelect, hostMessageTeamSelect]) {
    const previousValue = select.value;
    const allOptions = [];
    if (select === hostMessageTeamSelect) {
      const option = makeElement("option", "All teams");
      option.value = "all";
      allOptions.push(option);
    }
    const options = teams.map((team) => {
      const option = makeElement("option", team.name);
      option.value = team.team_id;
      return option;
    });
    select.replaceChildren(...allOptions, ...options);
    if ([...select.options].some((option) => option.value === previousValue)) {
      select.value = previousValue;
    }
  }

  const previousPuzzle = skipPuzzleSelect.value;
  skipPuzzleSelect.replaceChildren(
    ...snapshot.puzzles.map((puzzle) => {
      const option = makeElement("option", puzzle.title);
      option.value = puzzle.id;
      return option;
    }),
  );
  if ([...skipPuzzleSelect.options].some((option) => option.value === previousPuzzle)) {
    skipPuzzleSelect.value = previousPuzzle;
  }
  kickPlayerList.replaceChildren();
  for (const player of lobbySnapshot?.players || []) {
    if (player.is_host) {
      continue;
    }
    const row = makeElement("li", undefined, "player-row");
    row.append(makeElement("span", player.name));
    const kickButton = makeElement("button", "Remove", "button button-quiet");
    kickButton.type = "button";
    kickButton.addEventListener("click", () => {
      send({ type: "host.kick", player_id: player.player_id });
    });
    row.append(kickButton);
    kickPlayerList.append(row);
  }

  hostTeamProgress.replaceChildren();
  const rankedTeams = [...teams].sort(
    (left, right) =>
      right.solved_count - left.solved_count ||
      left.adjusted_sec - right.adjusted_sec,
  );
  for (const team of rankedTeams) {
    hostTeamProgress.append(
      makeElement(
        "li",
        `${team.name}: ${team.solved_count} solved${team.skipped_count ? ` · ${team.skipped_count} skipped` : ""} · ${formatClock(team.adjusted_sec)} adjusted`,
      ),
    );
  }
}

// One feed entry as plain DOM (all text via textContent).
function activityEntry(event, snapshot, players, puzzleNames) {
  const item = makeElement("li", undefined, "activity-item");
  item.dataset.type = event.type;
  const who = event.player_id === snapshot.player_id
    ? "You"
    : players.get(event.player_id) || "A teammate";
  const puzzleName = puzzleNames.get(event.puzzle_id) || "a puzzle";
  const text = makeElement("p", undefined, "activity-text");
  const quoted = (value) => makeElement("span", value, "activity-quote");
  const puzzleType = snapshot.puzzles.find((puzzle) => puzzle.id === event.puzzle_id)?.type;
  if (event.type === "wrong" && puzzleType === "drawing") {
    text.append(`${who} tried a drawing on ${puzzleName}`);
    const mark = makeElement("span", " ✗", "activity-mark activity-mark--wrong");
    mark.setAttribute("aria-label", ", not a match");
    text.append(mark);
  } else if (event.type === "wrong") {
    text.append(`${who} tried `);
    if (event.guess) {
      text.append(quoted(event.guess), " ");
    } else {
      text.append("an answer ");
    }
    text.append(`on ${puzzleName}`);
    const mark = makeElement("span", " ✗", "activity-mark activity-mark--wrong");
    mark.setAttribute("aria-label", ", wrong");
    text.append(mark);
  } else if (event.type === "solve") {
    text.append(`${who} solved ${puzzleName}`);
    const mark = makeElement("span", " ✓", "activity-mark activity-mark--solved");
    mark.setAttribute("aria-hidden", "true");
    text.append(mark);
  } else if (event.type === "hint") {
    text.append(
      event.hint_number
        ? `${who} took hint ${event.hint_number} on ${puzzleName}`
        : `${who} took a hint on ${puzzleName}`,
    );
  } else if (event.type === "skip") {
    text.append(`The host skipped ${puzzleName} for your team`);
  } else if (event.type === "word_found") {
    text.append(`${who} found `, quoted(event.word || "a word"), ` in ${puzzleName}`);
  } else {
    text.append(`${who} updated ${puzzleName}`);
  }
  item.append(makeElement("span", formatClock(event.elapsed_sec), "activity-time"), text);
  if (event.type === "hint" && event.hint) {
    item.append(makeElement("p", event.hint, "activity-detail"));
  }
  return item;
}

function renderTeamActivity(snapshot) {
  const players = new Map(
    (lobbySnapshot?.players || []).map((player) => [
      player.player_id,
      player.name,
    ]),
  );
  const puzzleNames = new Map(
    snapshot.puzzles.map((puzzle) => [puzzle.id, puzzle.title]),
  );
  const events = (snapshot.activity || []).filter((event) => event.type !== "open");
  const latest = events.at(-1);
  const latestKey = latest
    ? `${latest.type}|${latest.player_id}|${latest.puzzle_id}|${latest.elapsed_sec}|${events.length}`
    : "";
  if (
    lastActivityKey !== undefined
    && latestKey !== lastActivityKey
    && latest
    && latest.player_id !== snapshot.player_id
    && !activityDialog.open
  ) {
    activityDot.hidden = false;
  }
  lastActivityKey = latestKey;
  teamActivityEmpty.hidden = events.length > 0;
  // Newest first: the most recent guesses are what teammates need.
  teamActivityList.replaceChildren(
    ...events.slice().reverse().map((event) =>
      activityEntry(event, snapshot, players, puzzleNames)
    ),
  );
}

function setPuzzlePaused(paused) {
  pausedOverlay.hidden = !paused;
  // Back and Close stay usable while paused so nobody gets stuck in a puzzle.
  const controls = [...puzzlePanel.querySelectorAll("button, input, select")]
    .filter((control) => control !== backToPuzzlesButton && control !== closePuzzleButton);
  if (paused) {
    pausedControlStates ||= new Map();
    for (const control of controls) {
      if (!pausedControlStates.has(control)) {
        pausedControlStates.set(control, control.disabled);
      }
      control.disabled = true;
    }
  } else if (pausedControlStates) {
    for (const [control, wasDisabled] of pausedControlStates) {
      control.disabled = wasDisabled;
    }
    pausedControlStates = undefined;
  }
}

function updateTimer(remainingSec, paused) {
  gameClockElement.textContent = formatClock(remainingSec);
  timerCard.dataset.state = paused
    ? "paused"
    : remainingSec <= 60
      ? "low"
      : "running";
}

function renderGame(snapshot) {
  const focusedControl = captureFocusedControl();
  const previousSnapshot = gameSnapshot;
  const previousPhase = gameSnapshot?.phase;
  gameSnapshot = snapshot;
  puzzlePresence = presenceFromSnapshot(snapshot);
  noteSnapshotChanges(previousSnapshot, snapshot);
  // The host skipped (or a teammate solved) the puzzle this player has open,
  // and no answer result closed it: close it here so the panel isn't stale.
  if (currentPuzzle && !currentPuzzle.review) {
    const open = snapshot.puzzles.find((puzzle) => puzzle.id === currentPuzzle.id);
    if (!open || open.state !== "open" || snapshot.phase !== "playing") {
      closePuzzlePanel({ notifyServer: false });
    }
  }
  const hasResults = snapshot.phase === "results" && Boolean(snapshot.results);
  gameView.hidden = hasResults;
  resultsView.hidden = !hasResults;
  lobbyView.hidden = true;
  roomTitleElement.textContent = snapshot.room_title;
  resultsRoomTitleElement.textContent = snapshot.room_title;
  const activeGame = getActiveGame();
  const displayedCode = snapshot.is_playtest
    ? "Private playtest · no join code"
    : snapshot.code || activeGame?.code || "Code unavailable";
  gameCodeElement.textContent = snapshot.is_playtest ? "" : displayedCode;
  gameCodeCopyButton.hidden = snapshot.is_playtest;
  playtestBadge.hidden = !snapshot.is_playtest;
  resultsGameCodeElement.textContent = displayedCode;
  const copyableCode = snapshot.is_playtest
    ? ""
    : snapshot.code || activeGame?.code || "";
  updateCodeCopyButton(gameCodeCopyButton, copyableCode);
  updateCodeCopyButton(resultsCodeCopyButton, copyableCode);
  resultsHomeButton.textContent = snapshot.is_host
    ? "Start another game"
    : "Return home";
  roomIntroElement.textContent = snapshot.intro;
  roomIntroImageElement.hidden = !snapshot.intro_image;
  if (snapshot.intro_image) {
    roomIntroImageElement.src = roomAssetUrl(
      snapshot.room_id,
      snapshot.intro_image,
    );
  } else {
    roomIntroImageElement.removeAttribute("src");
  }
  const statusText = snapshot.phase === "results"
    ? snapshot.end_reason === "time_up" ? " · Time is up" : " · Game ended"
    : snapshot.paused ? " · Paused" : "";
  teamProgressElement.textContent =
    `${snapshot.team_name} · ${snapshot.team_solved} of ${snapshot.puzzles.length} solved` +
    `${snapshot.team_skipped ? ` · ${snapshot.team_skipped} skipped` : ""}${statusText}`;
  updateTimer(snapshot.remaining_sec, snapshot.paused);
  setPuzzlePaused(snapshot.paused);
  renderPuzzleMap(snapshot);
  renderHostDashboard(snapshot);
  renderTeamActivity(snapshot);
  renderResults(snapshot);
  if (snapshot.phase === "results") {
    hintButton.disabled = true;
  }
  if (
    previousPhase === "playing" &&
    snapshot.phase === "results" &&
    snapshot.end_reason === "finished"
  ) {
    celebrate(true);
  }
  restoreFocusedControl(focusedControl);
}

function returnHomeFromResults() {
  send({ type: "game.leave" });
  resetToHome("Game ended. Start another game or join one.");
}

// Forget the current game in this browser and show the home page again.
function resetToHome(statusText) {
  localStorage.removeItem(activeGameKey);
  lobbySnapshot = undefined;
  gameSnapshot = undefined;
  currentPuzzle = undefined;
  homeMode = "none";
  puzzlePresence = {};
  lastActivityKey = undefined;
  activityDot.hidden = true;
  setPuzzleOpen(false);
  closeActivity();
  confirmStart = false;
  gameView.hidden = true;
  lobbyView.hidden = true;
  resultsView.hidden = true;
  resultsPanel.hidden = true;
  puzzlePanel.hidden = true;
  setPuzzlePaused(false);
  setFormsDisabled(false);
  updateLobbyVisibility();
  gameToastElement.textContent = "";
  gameStatusElement.textContent = statusText;
  raceChart?.destroy();
  raceChart = undefined;
  renderedResultsGameId = undefined;
  window.scrollTo(0, 0);
}

function celebrate(isFinish) {
  if (!muted && typeof AudioContext !== "undefined") {
    audioContext ||= new AudioContext();
    void audioContext.resume();
    const frequencies = isFinish ? [523.25, 659.25, 783.99] : [659.25, 783.99];
    frequencies.forEach((frequency, index) => {
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      const start = audioContext.currentTime + index * 0.12;
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.08, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.18);
      oscillator.connect(gain);
      gain.connect(audioContext.destination);
      oscillator.start(start);
      oscillator.stop(start + 0.18);
    });
  }
  const count = isFinish ? 28 : 14;
  for (let index = 0; index < count; index += 1) {
    const piece = makeElement("span", undefined, "confetti-piece");
    piece.style.setProperty("--confetti-x", `${Math.random() * 100}%`);
    piece.style.setProperty("--confetti-hue", `${Math.floor(Math.random() * 360)}`);
    piece.addEventListener("animationend", () => piece.remove(), { once: true });
    confettiLayer.append(piece);
  }
}

function applyPreferences() {
  const savedTheme = localStorage.getItem(themeKey);
  const dark = savedTheme
    ? savedTheme === "dark"
    : window.matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  themeToggle.querySelector("span").textContent = dark
    ? "Use light mode"
    : "Use dark mode";
  themeToggle.setAttribute("aria-pressed", String(dark));
  soundToggle.querySelector("span").textContent = muted
    ? "Unmute sounds"
    : "Mute sounds";
  soundToggle.setAttribute("aria-pressed", String(muted));
  if (raceChart) {
    const textColor = dark ? "#c2c7b6" : "#626b5d";
    const gridColor = dark
      ? "rgba(194, 199, 182, 0.16)"
      : "rgba(98, 107, 93, 0.14)";
    raceChart.options.color = textColor;
    raceChart.options.scales.x.grid.color = gridColor;
    raceChart.options.scales.y.grid.color = gridColor;
    raceChart.update("none");
  }
}

const errorMessages = {
  invalid_admin_key: "That admin key is not valid.",
  game_limit_reached: "The server is at its game limit. Try again later.",
  game_full: "That game is full.",
  game_not_found: "No active game has that code.",
  invalid_join_code: "Enter a valid 5-character game code.",
  invalid_host_token: "Could not restore host access in this browser.",
  player_not_found: "This player is not part of that game.",
  player_kicked: "This player was removed from the game.",
  invalid_time_amount: "Choose an amount of time from 1 to 120 minutes.",
  invalid_host_action: "The host action was invalid.",
  invalid_host_message: "Enter a message of up to 200 characters.",
  invalid_player_id: "That player cannot be removed.",
  already_in_game: "This browser is already connected to a game.",
  game_in_progress: "The game is still in progress.",
  invalid_room_id: "The selected room identifier is invalid.",
  room_not_found: "That room is not available on this server.",
  no_rooms_available: "There are no valid rooms available.",
  room_required: "Choose an escape room before creating a game.",
  not_in_game: "Join or create a game before using lobby actions.",
  host_only: "Only the host can use that control.",
  player_not_found: "That player could not be found.",
  name_required: "Choose your name before joining a team.",
  invalid_player_name: "Names must be 1–24 characters with no control characters.",
  invalid_team_name: "Team names must be 1–30 characters with no control characters.",
  duplicate_team_name: "That team name is already in use.",
  max_teams_reached: "This game has reached its team limit.",
  team_full: "That team is full.",
  team_not_found: "That team could not be found.",
  team_not_empty: "Only empty teams can be deleted.",
  playtest_solo_only: "Team and player changes are disabled in a solo playtest.",
  teams_locked: "Teams are locked; ask the host to move you.",
  game_already_started: "The game has already started.",
  no_teams: "Create a team before starting the game.",
  team_capacity: "There is not enough team capacity for unassigned players.",
  names_required: "Every player must choose a name before the game starts.",
  invalid_lock_state: "Invalid team lock setting.",
  game_ended: "This game has ended and cannot accept new players.",
  game_not_started: "The game has not started yet.",
  game_over: "The game has ended.",
  game_paused: "The game is paused.",
  player_not_on_team: "Join a team to take part in the game.",
  puzzle_not_found: "That puzzle could not be found.",
  puzzle_locked: "That puzzle is still locked.",
  puzzle_already_solved: "Your team has already solved that puzzle.",
  answer_cooldown: "Wait for the answer cooldown before trying again.",
  invalid_answer: "Enter a valid answer.",
  no_hints_left: "There are no hints remaining for this puzzle.",
  team_finished: "Your team has already finished.",
};

function handleMessage(event) {
  let message;
  try {
    message = JSON.parse(event.data);
  } catch {
    gameStatusElement.textContent = "Received an invalid server response.";
    return;
  }

  if (message.type === "lobby.snapshot") {
    renderLobby(message);
  } else if (message.type === "game.snapshot") {
    renderGame(message);
  } else if (message.type === "game.clock") {
    updateTimer(message.remaining_sec, message.paused);
    if (gameSnapshot) {
      gameSnapshot.paused = message.paused;
      pauseGameButton.dataset.action = message.paused ? "host.resume" : "host.pause";
      pauseGameButton.textContent = message.paused ? "Resume game" : "Pause game";
      setPuzzlePaused(message.paused);
    }
  } else if (message.type === "game.created") {
    saveGameSession(message, true);
  } else if (message.type === "game.joined") {
    saveGameSession(message, false);
  } else if (message.type === "game.reconnected") {
    reconnectPending = false;
    const activeGame = getActiveGame();
    gameStatusElement.textContent = message.is_host
      ? activeGame?.isPlaytest
        ? "Reconnected to your private playtest as host."
        : `Reconnected to game ${message.code} as host.`
      : `Reconnected to game ${message.code}.`;
    setFormsDisabled(true);
  } else if (message.type === "lobby.start_warning") {
    confirmStart = true;
    startGameButton.textContent = "Confirm start anyway";
    const teamNames = message.undersized_teams
      .map((team) => team.name)
      .join(", ");
    showToast(
      `Some teams are below the minimum size: ${teamNames}. ` +
      "Start anyway or add players.",
      "warning",
    );
  } else if (message.type === "lobby.started") {
    confirmStart = false;
  } else if (message.type === "game.puzzle") {
    renderPuzzle(message.puzzle);
  } else if (message.type === "game.hint") {
    if (currentPuzzle?.id === message.puzzle_id) {
      puzzleHintElement.textContent +=
        `${puzzleHintElement.textContent ? " " : ""}${message.hint}`;
      currentPuzzle.hints_used = message.hint_index + 1;
      hintButton.disabled = message.hints_remaining === 0;
    }
  } else if (message.type === "game.answer_result") {
    // Results are broadcast to the whole team. Only react to the puzzle this
    // player has open; a teammate solving a different puzzle must not close it.
    const isMine = message.player_id === gameSnapshot?.player_id;
    const isOpenPuzzle = currentPuzzle?.id === message.puzzle_id;
    if (message.correct) {
      celebrate(false);
      if (isOpenPuzzle && !currentPuzzle.review) {
        // The server already cleared presence for this puzzle. On phones this
        // returns to the list, scrolled to the row that just moved to Solved.
        closePuzzlePanel({ notifyServer: false });
        gameStatusElement.textContent = isMine
          ? "Correct! Your team has solved the puzzle."
          : "A teammate just solved the puzzle you had open.";
      } else if (isMine) {
        gameStatusElement.textContent = "Correct! Your team has solved the puzzle.";
      }
    } else {
      // The cooldown is team-wide, so track it even for teammates' guesses.
      answerCooldowns.set(
        message.puzzle_id,
        Date.now() + Math.max(0, Number(message.cooldown_sec) || 0) * 1000,
      );
      if (isOpenPuzzle && !currentPuzzle.review) {
        const guess = typeof message.guess === "string" ? message.guess : "";
        const name = (lobbySnapshot?.players || []).find(
          (player) => player.player_id === message.player_id,
        )?.name || "A teammate";
        showAnswerFeedback(
          message.puzzle_id,
          isMine
            ? guess
              ? `Not quite: “${guess}”.`
              : currentPuzzle.type === "drawing"
                ? "Not a match yet. Try adding detail, or draw it bigger."
                : "Not quite."
            : guess
              ? `${name} tried “${guess}”. Not quite.`
              : currentPuzzle.type === "drawing"
                ? `${name}'s drawing wasn't a match.`
                : `${name}'s guess wasn't right.`,
        );
      }
    }
  } else if (
    message.type === "game.word_found" || message.type === "game.word_result"
  ) {
    if (
      currentPuzzle?.id === message.puzzle_id
      && typeof currentModule?.update === "function"
    ) {
      currentModule.update(message);
    }
    if (message.type === "game.word_found" && gameSnapshot) {
      gameSnapshot.activity.push({
        type: "word_found",
        word: message.word,
        puzzle_id: message.puzzle_id,
        elapsed_sec: message.elapsed_sec,
        player_id: message.player_id,
      });
      gameSnapshot.activity = gameSnapshot.activity.slice(-50);
      renderTeamActivity(gameSnapshot);
    }
  } else if (message.type === "game.presence") {
    if (gameSnapshot && message.viewers && typeof message.viewers === "object") {
      puzzlePresence = message.viewers;
      renderPuzzleMap(gameSnapshot);
    }
  } else if (message.type === "game.host_message") {
    gameToastElement.textContent = `Host: ${message.text}`;
  } else if (message.type === "game.cancelled") {
    const wasHost = lobbySnapshot?.is_host === true;
    const text = wasHost
      ? "Game cancelled. Start another game or join one."
      : "The host cancelled the game. Join another game or start your own.";
    resetToHome(text);
    setJoinCode("");
    showToast(wasHost ? "Game cancelled." : "The host cancelled the game.", "warning");
  } else if (message.type === "game.kicked") {
    localStorage.removeItem(activeGameKey);
    gameView.hidden = true;
    lobbyView.hidden = true;
    setFormsDisabled(false);
    gameStatusElement.textContent = "The host removed you from this game.";
  } else if (message.type === "error") {
    pendingLobbyAction = undefined;
    showToast(
      errorMessages[message.error] || "The request could not be completed.",
      "error",
    );
    if (
      reconnectPending &&
      ["game_not_found", "invalid_host_token", "player_not_found", "player_kicked"].includes(
        message.error,
      )
    ) {
      // The game is gone (ended and cleaned up, or the server restarted).
      // Don't leave the old screen up: every button on it would fail.
      resetToHome(
        message.error === "game_not_found"
          ? "That game has ended or is no longer on the server. Join another game or start your own."
          : errorMessages[message.error] || "Could not rejoin that game.",
      );
      setJoinCode("");
    }
    reconnectPending = false;
  } else if (message.type === "pong") {
    return;
  }
}

function connect() {
  let playerId;
  try {
    playerId = getPlayerId();
  } catch {
    statusElement.textContent = "Browser storage is unavailable.";
    return;
  }

  const socketUrl = new URL("ws", window.location.href);
  socketUrl.protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  socketUrl.searchParams.set("player_id", playerId);
  socket = new WebSocket(socketUrl);

  socket.addEventListener("open", () => {
    reconnectDelay = 1000;
    statusElement.textContent = "Connected";
    statusElement.parentElement.dataset.status = "connected";
    const activeGame = getActiveGame();
    if (activeGame) {
      reconnectPending = true;
      send({
        type: "game.reconnect",
        game_id: activeGame.gameId,
        host_token: activeGame.hostToken,
      });
    } else if (joinOnConnect) {
      const code = normalizeJoinCode(joinOnConnect);
      setJoinCode(code);
      send({ type: "game.join", code });
      joinOnConnect = null;
    }
    heartbeat = window.setInterval(() => {
      if (socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type: "ping" }));
      }
    }, 30000);
  });

  socket.addEventListener("close", (event) => {
    window.clearInterval(heartbeat);
    statusElement.parentElement.dataset.status = "disconnected";
    if (event.code === 4001) {
      // Another tab or window in this browser took over this player session.
      // Reconnecting here would kick that tab off and loop forever.
      statusElement.textContent = "Disconnected: open in another tab";
      gameStatusElement.textContent =
        "This game is now open in another tab or window. Close that tab and reload this page to continue here.";
      setFormsDisabled(true);
      return;
    }
    statusElement.textContent = "Disconnected; reconnecting…";
    window.setTimeout(connect, reconnectDelay);
    reconnectDelay = Math.min(reconnectDelay * 2, 10000);
  });

  socket.addEventListener("message", handleMessage);
  socket.addEventListener("error", () => socket.close());
}

createForm.addEventListener("submit", (event) => {
  event.preventDefault();
  gameStatusElement.textContent = "Creating game…";
  send({
    type: "game.create",
    admin_key: adminKeyInput.value,
    room_id: roomSelect.value,
    room_token: getRoomTokens()[roomSelect.value] || "",
  });
});

function showSelectedRoomFile(file) {
  if (file && !file.name.toLowerCase().endsWith(".zip")) {
    roomArchiveInput.value = "";
    roomUploadFileName.textContent = "ZIP only · maximum 50 MB";
    showToast("Choose a room ZIP file.", "warning");
    return false;
  }
  roomUploadFileName.textContent =
    file?.name || "ZIP only · maximum 50 MB";
  return true;
}

browseRoomFileButton.addEventListener("click", () => {
  roomArchiveInput.click();
});

roomArchiveInput.addEventListener("change", () => {
  renderHotspotEditors(hotspotValidationPanel, []);
  uploadRoomForm.querySelector('button[type="submit"]').textContent =
    "Validate and add room";
  showSelectedRoomFile(roomArchiveInput.files?.[0]);
});

roomUploadDropzone.addEventListener("dragenter", (event) => {
  event.preventDefault();
  roomUploadDropzone.classList.add("is-dragging");
});

roomUploadDropzone.addEventListener("dragover", (event) => {
  event.preventDefault();
  event.dataTransfer.dropEffect = "copy";
  roomUploadDropzone.classList.add("is-dragging");
});

roomUploadDropzone.addEventListener("dragleave", (event) => {
  if (!roomUploadDropzone.contains(event.relatedTarget)) {
    roomUploadDropzone.classList.remove("is-dragging");
  }
});

roomUploadDropzone.addEventListener("drop", (event) => {
  event.preventDefault();
  roomUploadDropzone.classList.remove("is-dragging");
  const file = event.dataTransfer.files?.[0];
  if (!file || !showSelectedRoomFile(file)) {
    return;
  }
  renderHotspotEditors(hotspotValidationPanel, []);
  uploadRoomForm.querySelector('button[type="submit"]').textContent =
    "Validate and add room";
  const files = new DataTransfer();
  files.items.add(file);
  roomArchiveInput.files = files.files;
});

uploadRoomForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const archive = roomArchiveInput.files?.[0];
  if (!archive) {
    showToast("Choose a room ZIP file first.", "warning");
    return;
  }
  const submitButton = uploadRoomForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  try {
    const formData = new FormData(uploadRoomForm);
    formData.set("admin_key", adminKeyInput.value);
    if (!hotspotValidationPanel.hidden) {
      formData.set("hotspot_regions", JSON.stringify(getHotspotEdits(hotspotValidationPanel)));
    }
    const response = await fetch(new URL("api/uploads", window.location.href), {
      method: "POST",
      headers: {
        "X-Room-Tokens": JSON.stringify(getRoomTokens()),
      },
      body: formData,
    });
    const result = await response.json();
    if (!response.ok) {
      const detail = result.detail;
      renderHotspotEditors(hotspotValidationPanel, detail?.hotspots || []);
      if (!hotspotValidationPanel.hidden) {
        submitButton.textContent = "Submit regions and add room";
      }
      const message = Array.isArray(detail?.errors)
        ? detail.errors.join(" ")
        : typeof detail === "string"
          ? {
            invalid_admin_key: "The admin key is incorrect.",
            room_id_conflicts_with_bundled: "That room ID is already in use.",
            room_id_already_uploaded: "That room ID belongs to another uploader.",
            room_in_use: "That room cannot be replaced while a game is using it.",
            upload_rate_limited: "Upload limit reached. Try again later.",
          }[detail] || detail
          : `Room upload failed (${response.status}).`;
      throw new Error(message);
    }
    if (
      typeof result.room?.id !== "string"
      || typeof result.room_token !== "string"
      || result.room_token.length < 16
    ) {
      throw new Error("The server returned an invalid upload response.");
    }
    saveRoomToken(result.room.id, result.room_token);
    renderHotspotEditors(hotspotValidationPanel, []);
    hostGuidePreview.hidden = typeof result.host_guide !== "string";
    hostGuideText.textContent = result.host_guide || "";
    roomArchiveInput.value = "";
    submitButton.textContent = "Validate and add room";
    showSelectedRoomFile(null);
    await loadRoomList(result.room.id);
    showToast(
      result.room.published === false
        ? "Room validated. It is private until you publish it."
        : result.warnings?.length
        ? `Room added with warnings: ${result.warnings.join(" ")}`
        : "Room validated and added.",
      result.room.published === false || result.warnings?.length
        ? "warning"
        : "success",
    );
  } catch (error) {
    showToast(
      error instanceof Error ? error.message : "Room upload failed.",
      "error",
    );
  } finally {
    submitButton.disabled = false;
  }
});

roomSelect.addEventListener("change", updateRoomPublishTools);

publishRoomButton.addEventListener("click", async () => {
  const roomId = roomSelect.value;
  const tokens = getRoomTokens();
  const roomToken = tokens[roomId];
  if (!roomId || !roomToken) {
    showToast("Select one of your unpublished rooms first.", "warning");
    return;
  }
  publishRoomButton.disabled = true;
  try {
    const response = await fetch(
      new URL(
        `api/uploads/${encodeURIComponent(roomId)}/publish`,
        window.location.href,
      ),
      {
        method: "POST",
        headers: {
          "X-Room-Tokens": JSON.stringify({ [roomId]: roomToken }),
        },
      },
    );
    const result = await response.json();
    if (!response.ok || result.room_id !== roomId || result.published !== true) {
      throw new Error(
        typeof result.detail === "string"
          ? result.detail
          : `Room publication failed (${response.status}).`,
      );
    }
    await loadRoomList(roomId);
    showToast("Room published and available to everyone.", "success");
  } catch (error) {
    showToast(
      error instanceof Error ? error.message : "Room publication failed.",
      "error",
    );
  } finally {
    publishRoomButton.disabled = false;
  }
});

themeToggle.addEventListener("click", () => {
  const currentlyDark = document.documentElement.dataset.theme === "dark";
  const theme = currentlyDark ? "light" : "dark";
  localStorage.setItem(themeKey, theme);
  applyPreferences();
});

soundToggle.addEventListener("click", () => {
  muted = !muted;
  localStorage.setItem(mutedKey, String(muted));
  applyPreferences();
});

playtestButton.addEventListener("click", () => {
  gameStatusElement.textContent = "Creating private playtest…";
  send({
    type: "game.playtest",
    admin_key: adminKeyInput.value,
    room_id: roomSelect.value,
    room_token: getRoomTokens()[roomSelect.value] || "",
  });
});

pauseGameButton.addEventListener("click", () => {
  send({ type: pauseGameButton.dataset.action });
});

addTimeForm.addEventListener("submit", (event) => {
  event.preventDefault();
  send({
    type: "host.add_time",
    minutes: Number.parseInt(addTimeMinutes.value, 10),
  });
});

document.querySelector("#confirm-cancel-game-button").addEventListener("click", () => {
  send({ type: "host.cancel" });
});

document.querySelector("#confirm-end-game-button").addEventListener("click", () => {
  send({ type: "host.end_early" });
});

resultsHomeButton.addEventListener("click", returnHomeFromResults);
lobbyCodeCopyButton.addEventListener("click", () => {
  void copyJoinCode(lobbyCodeCopyButton, lobbyCodeElement);
});
gameCodeCopyButton.addEventListener("click", () => {
  void copyJoinCode(gameCodeCopyButton, gameCodeElement);
});
resultsCodeCopyButton.addEventListener("click", () => {
  void copyJoinCode(resultsCodeCopyButton, resultsGameCodeElement);
});

skipPuzzleForm.addEventListener("submit", (event) => {
  event.preventDefault();
  send({
    type: "host.skip",
    team_id: skipTeamSelect.value,
    puzzle_id: skipPuzzleSelect.value,
  });
});

hostMessageForm.addEventListener("submit", (event) => {
  event.preventDefault();
  send({
    type: "host.message",
    team_id: hostMessageTeamSelect.value,
    text: hostMessageInput.value,
  });
  hostMessageInput.value = "";
});

beginPuzzleButton.addEventListener("click", () => {
  beginPuzzleButton.hidden = true;
  puzzleChallenge.hidden = false;
  hintButton.hidden = false;
});

hintButton.addEventListener("click", () => {
  if (currentPuzzle) {
    send({ type: "puzzle.hint", puzzle_id: currentPuzzle.id });
  }
});

closePuzzleButton.addEventListener("click", () => {
  closePuzzlePanel({ returnFocus: true });
});

backToPuzzlesButton.addEventListener("click", () => {
  closePuzzlePanel({ returnFocus: true });
});

openActivityButton.addEventListener("click", openActivity);
closeActivityButton.addEventListener("click", closeActivity);
// Clicking the dimmed backdrop (outside the sheet) closes it too.
activityDialog.addEventListener("click", (event) => {
  if (event.target === activityDialog) {
    closeActivity();
  }
});

enableArrowKeys(puzzleMapElement);

nameForm.addEventListener("submit", (event) => {
  event.preventDefault();
  pendingLobbyAction = { type: "set_name", value: nameInput.value.trim() };
  sendLobbyAction("lobby.set_name", { name: nameInput.value });
});

createTeamForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const currentPlayer = lobbySnapshot?.players.find(
    (player) => player.player_id === lobbySnapshot.player_id,
  );
  if (!currentPlayer?.name || currentPlayer.name === "Choosing a name") {
    showToast("Save your player name before creating a team.", "warning");
    nameInput.focus();
    return;
  }
  pendingLobbyAction = { type: "create_team", value: teamNameInput.value.trim() };
  sendLobbyAction("lobby.create_team", { name: teamNameInput.value });
});

lockTeamsButton.addEventListener("click", () => {
  sendLobbyAction("lobby.lock_teams", {
    locked: !lobbySnapshot.teams_locked,
  });
});

autoBalanceButton.addEventListener("click", () => {
  sendLobbyAction("lobby.auto_balance");
});

startGameButton.addEventListener("click", () => {
  sendLobbyAction("lobby.start", { override_minimum: confirmStart });
});

joinForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const code = normalizeJoinCode(joinCodeInput.value);
  if (code.length !== joinCodeDigits.length) {
    showToast("Enter all 5 characters of the game code.", "warning");
    joinCodeDigits.find((digit) => !digit.value)?.focus();
    return;
  }
  send({ type: "game.join", code });
});

const currentGame = getActiveGame();
if (currentGame) {
  setJoinCode(currentGame.code);
  setFormsDisabled(true);
  gameStatusElement.textContent = `Reconnecting to game ${currentGame.code}…`;
}

showCreateButton.addEventListener("click", () => setHomeMode("create"));
showJoinButton.addEventListener("click", () => setHomeMode("join"));
applyHomeMode();

connect();
loadRoomList();
applyPreferences();
