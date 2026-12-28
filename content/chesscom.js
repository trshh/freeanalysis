(() => {
  const GAME_PATH = /\/(?:(live|daily)\/)?game\/(?:(live|daily)\/)?(\d+)/;
  const GAME_OVER_SELECTOR = ".game-over-modal-shell-content, .game-review-buttons-component";
  const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
  const MAGNIFIER_PATH = "M10.500 18a7.500 7.500 0 1 0 0-15 7.500 7.500 0 0 0 0 15ZM21 21l-5.200-5.200";
  const BUTTON_CLASS = "freeanalysis-button";
  const MOUNTS = [
    {
      variant: "is-modal",
      findAnchor: () => document.querySelector(".game-over-modal-shell-buttons"),
      insert: (anchor, button) => anchor.append(button),
    },
    {
      variant: "is-sidebar",
      findAnchor: () => document.querySelector(".game-review-buttons-component")?.closest(".game-tab-scrollable"),
      insert: (anchor, button) => anchor.after(button),
    },
    {
      variant: "is-floating",
      findAnchor: () => (document.querySelector(`.${BUTTON_CLASS}:not(.is-floating)`) ? null : document.body),
      insert: (anchor, button) => anchor.append(button),
    },
  ];
  const TEXTS = {
    analyze: chrome.i18n.getMessage("analyzeButton"),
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

  async function openReview(button) {
    const { kind, raw } = current;
    button.disabled = true;
    try {
      await saveTheme();
      const response = await chrome.runtime.sendMessage({
        type: "open-review",
        payload: { kind, raw, flipped: isBoardFlipped() },
      });
      if (!response.ok) throw new Error(response.error);
    } catch (error) {
      button.title = error.message;
      button.lastElementChild.textContent = chrome.runtime?.id ? TEXTS.unavailable : TEXTS.reload;
      return;
    }
    button.disabled = false;
  }

  function createButton(variant) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `${BUTTON_CLASS} ${variant}`;
    const icon = document.createElementNS(SVG_NAMESPACE, "svg");
    icon.setAttribute("viewBox", "0 0 24 24");
    const lens = document.createElementNS(SVG_NAMESPACE, "path");
    lens.setAttribute("d", MAGNIFIER_PATH);
    icon.append(lens);
    const label = document.createElement("span");
    label.textContent = TEXTS.analyze;
    button.append(icon, label);
    button.addEventListener("click", () => openReview(button));
    return button;
  }

  function removeButtons() {
    document.querySelectorAll(`.${BUTTON_CLASS}`).forEach((button) => button.remove());
  }

  function mountButtons() {
    for (const { variant, findAnchor, insert } of MOUNTS) {
      const anchor = findAnchor();
      const existing = document.querySelector(`.${BUTTON_CLASS}.${variant}`);
      if (!anchor) existing?.remove();
      else if (!existing) insert(anchor, createButton(variant));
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
    if (!current) return;
    const game = current;
    await refresh(game);
    if (game === current && game.raw) mountButtons();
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
