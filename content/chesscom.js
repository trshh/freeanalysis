(() => {
  const GAME_PATH = /\/(?:(live|daily)\/)?game\/(?:(live|daily)\/)?(\d+)/;
  const GAME_OVER_SELECTOR = ".game-over-modal-shell-content, .game-review-buttons-component";
  const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
  const BUTTON_CLASS = "freeanalysis-button";
  const GROUP_CLASS = "freeanalysis-group";
  const POSITION_REQUEST_EVENT = "freeanalysis:request-position";
  const POSITION_RESPONSE_EVENT = "freeanalysis:position";
  const ANALYSIS_PATH = /^\/analysis(\/|$)/;
  const BOT_GAME_PATH = /^\/(play|game)\/computer(\/|$)/;
  const MOUNTS = [
    {
      variant: "is-modal",
      findAnchor: () => document.querySelector(".game-over-modal-shell-buttons"),
      insert: (anchor, group) => anchor.append(group),
    },
    {
      variant: "is-sidebar",
      findAnchor: () =>
        document.querySelector(".game-review-buttons-component")?.closest(".game-tab-scrollable") ??
        document.querySelector(".analysis-view-scrollable"),
      insert: (anchor, group) => anchor.after(group),
    },
    {
      variant: "is-floating",
      findAnchor: () => (document.querySelector(`.${GROUP_CLASS}:not(.is-floating)`) ? null : document.body),
      insert: (anchor, group) => anchor.append(group),
    },
  ];
  const TEXTS = {
    analyze: chrome.i18n.getMessage("analyzeButton"),
    lichess: chrome.i18n.getMessage("openLichess"),
    unavailable: chrome.i18n.getMessage("analyzeUnavailable"),
    reload: chrome.i18n.getMessage("reloadPage"),
  };
  const SYNC_DELAY_MS = 250;
  const RECHECK_AFTER_GAME_OVER_MS = 3000;
  const RECHECK_WHILE_PLAYING_MS = 30000;

  const PIECES = ["wp", "wn", "wb", "wr", "wq", "wk", "bp", "bn", "bb", "br", "bq", "bk"];

  let current = null;
  let syncTimer = null;

  function parseLocation() {
    const match = location.pathname.match(GAME_PATH);
    if (!match) return null;
    const [, prefix, suffix, id] = match;
    return { kind: suffix ?? prefix ?? "live", id };
  }

  async function fetchGame({ kind, id }) {
    const response = await fetch(`/callback/${kind}/game/${id}`);
    if (!response.ok) throw new Error(chrome.i18n.getMessage("requestFailed", String(response.status)));
    return response.json();
  }

  function isAnalyzable({ game }) {
    return game.isFinished === true && (game.type ?? "chess") === "chess" && Boolean(game.moveList);
  }

  function readTheme() {
    const style = getComputedStyle(document.documentElement);
    const read = (name) => style.getPropertyValue(`--theme-${name}`).trim();
    const readUrl = (name) => read(name).match(/^url\(["']?(.*?)["']?\)$/)?.[1] || null;
    const boardImage = readUrl("board-style-image");
    if (!boardImage) return null;

    const board = document.querySelector("wc-chess-board, chess-board");
    const isFlatBoard = !board || getComputedStyle(board).backgroundImage.includes(boardImage);
    return {
      board: {
        image: boardImage,
        labelOnLight: read("board-style-coordinate-color-dark"),
        labelOnDark: read("board-style-coordinate-color-light"),
        highlight: read("board-style-highlight-color"),
      },
      pieces: isFlatBoard ? Object.fromEntries(PIECES.map((piece) => [piece, readUrl(`piece-set-${piece}`)])) : null,
      background: { color: read("background-color"), image: readUrl("background-image") },
    };
  }

  async function saveTheme() {
    const theme = readTheme();
    if (theme) await chrome.storage.local.set({ "setting:theme": theme });
  }

  function isBoardFlipped() {
    return document.querySelector("wc-chess-board, chess-board")?.classList.contains("flipped") ?? false;
  }

  function readPosition() {
    let position = null;
    const receive = ({ detail }) => {
      position = JSON.parse(detail);
    };
    document.addEventListener(POSITION_RESPONSE_EVENT, receive, { once: true });
    document.dispatchEvent(new CustomEvent(POSITION_REQUEST_EVENT));
    document.removeEventListener(POSITION_RESPONSE_EVENT, receive);
    return position;
  }

  async function sendMessage(type, payload) {
    const response = await chrome.runtime.sendMessage({ type, payload });
    if (!response.ok) throw new Error(response.error);
  }

  async function openReview() {
    const { kind, raw } = current;
    await saveTheme();
    await sendMessage("open-review", { kind, raw, flipped: isBoardFlipped() });
  }

  async function openLichess() {
    await sendMessage("open-lichess", { ...readPosition(), orientation: isBoardFlipped() ? "b" : "w" });
  }

  const ACTIONS = {
    review: {
      label: TEXTS.analyze,
      viewBox: "0 0 24 24",
      path: "M10.500 18a7.500 7.500 0 1 0 0-15 7.500 7.500 0 0 0 0 15ZM21 21l-5.200-5.200",
      run: openReview,
    },
    lichess: {
      label: TEXTS.lichess,
      viewBox: "0 0 50 50",
      path: "M38.956.5c-3.53.418-6.452.902-9.286 2.984C5.534 1.786-.692 18.533.68 29.364 3.493 50.214 31.918 55.785 41.329 41.7c-7.444 7.696-19.276 8.752-28.323 3.084S-.506 27.392 4.683 17.567C9.873 7.742 18.996 4.535 29.03 6.405c2.43-1.418 5.225-3.22 7.655-3.187l-1.694 4.86 12.752 21.37c-.439 5.654-5.459 6.112-5.459 6.112-.574-1.47-1.634-2.942-4.842-6.036-3.207-3.094-17.465-10.177-15.788-16.207-2.001 6.967 10.311 14.152 14.04 17.663 3.73 3.51 5.426 6.04 5.795 6.756 0 0 9.392-2.504 7.838-8.927L37.4 7.171z",
      run: openLichess,
    },
  };

  function canOpenLichess() {
    const position = readPosition();
    if (position?.variant !== "chess") return false;
    if (current) return current.raw !== null;
    if (ANALYSIS_PATH.test(location.pathname)) return true;
    return BOT_GAME_PATH.test(location.pathname) && !position.isPlaying && position.sans.length > 0;
  }

  function availableActions() {
    return [...(current?.raw ? ["review"] : []), ...(canOpenLichess() ? ["lichess"] : [])];
  }

  async function runAction(button, run) {
    button.disabled = true;
    try {
      await run();
    } catch (error) {
      button.title = error.message;
      button.lastElementChild.textContent = chrome.runtime?.id ? TEXTS.unavailable : TEXTS.reload;
      return;
    }
    button.disabled = false;
  }

  function createButton(name) {
    const { label, viewBox, path, run } = ACTIONS[name];
    const button = document.createElement("button");
    button.type = "button";
    button.className = `${BUTTON_CLASS} is-${name}`;
    button.title = label;
    const icon = document.createElementNS(SVG_NAMESPACE, "svg");
    icon.setAttribute("viewBox", viewBox);
    const shape = document.createElementNS(SVG_NAMESPACE, "path");
    shape.setAttribute("d", path);
    icon.append(shape);
    const text = document.createElement("span");
    text.textContent = label;
    button.append(icon, text);
    button.addEventListener("click", () => runAction(button, run));
    return button;
  }

  function createGroup(variant, actions) {
    const group = document.createElement("div");
    group.className = `${GROUP_CLASS} ${variant}`;
    group.dataset.actions = actions.join(" ");
    group.append(...actions.map(createButton));
    return group;
  }

  function removeButtons() {
    document.querySelectorAll(`.${GROUP_CLASS}`).forEach((group) => group.remove());
  }

  function mountButtons() {
    const actions = availableActions();
    if (actions.length === 0) {
      removeButtons();
      return;
    }
    for (const { variant, findAnchor, insert } of MOUNTS) {
      const anchor = findAnchor();
      const existing = document.querySelector(`.${GROUP_CLASS}.${variant}`);
      if (anchor && existing?.dataset.actions === actions.join(" ")) continue;
      existing?.remove();
      if (anchor) insert(anchor, createGroup(variant, actions));
    }
  }

  async function refresh(game) {
    const isGameOverVisible = document.querySelector(GAME_OVER_SELECTOR) !== null;
    const interval = isGameOverVisible ? RECHECK_AFTER_GAME_OVER_MS : RECHECK_WHILE_PLAYING_MS;
    if (game.raw || game.isLoading || Date.now() - game.checkedAt < interval) return;
    game.isLoading = true;
    try {
      const raw = await fetchGame(game);
      if (isAnalyzable(raw)) game.raw = raw;
    } catch (error) {
      console.warn("FreeAnalysis:", error);
    } finally {
      game.isLoading = false;
      game.checkedAt = Date.now();
    }
  }

  async function sync() {
    const target = parseLocation();
    if (target?.id !== current?.id || target?.kind !== current?.kind) {
      removeButtons();
      current = target && { ...target, raw: null, isLoading: false, checkedAt: 0 };
    }
    const game = current;
    if (game) await refresh(game);
    if (game === current) mountButtons();
  }

  function scheduleSync() {
    syncTimer ??= setTimeout(() => {
      syncTimer = null;
      sync();
    }, SYNC_DELAY_MS);
  }

  new MutationObserver(scheduleSync).observe(document.body, { childList: true, subtree: true });
  setInterval(scheduleSync, RECHECK_AFTER_GAME_OVER_MS);
  scheduleSync();
  saveTheme();
})();
