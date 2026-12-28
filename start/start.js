import { localizeDocument, t, timeClassLabel } from "../lib/i18n.js";
import { gameFromPgn } from "../lib/pgn.js";
import { PRESETS } from "../lib/presets.js";
import { loadSetting, saveGame, saveSetting } from "../lib/storage.js";
import { byId, h } from "../ui/dom.js";

const API_URL = "https://api.chess.com/pub/player";
const LISTED_GAMES = 25;
const DRAWS = new Set(["agreed", "repetition", "stalemate", "insufficient", "50move", "timevsinsufficient"]);
const dateFormat = new Intl.DateTimeFormat("en", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

async function fetchJson(url) {
  const response = await fetch(url);
  if (response.status === 404) throw new Error(t("unknownUser"));
  if (!response.ok) throw new Error(t("requestFailed", response.status));
  return response.json();
}

async function fetchRecentGames(username) {
  const { archives } = await fetchJson(`${API_URL}/${encodeURIComponent(username.toLowerCase())}/games/archives`);
  const recent = [];
  for (const archive of archives.toReversed()) {
    const { games } = await fetchJson(archive);
    recent.push(...games.filter(({ rules, pgn }) => rules === "chess" && pgn).toReversed());
    if (recent.length >= LISTED_GAMES) break;
  }
  return recent.slice(0, LISTED_GAMES);
}

async function openGame(game) {
  await saveGame(game, Object.keys(PRESETS));
  location.href = `../review/index.html?game=${encodeURIComponent(game.key)}`;
}

function outcomeClass(result) {
  if (result === "win") return "is-win";
  return DRAWS.has(result) ? "" : "is-loss";
}

function renderGame(entry, username) {
  const isWhite = entry.white.username.toLowerCase() === username.toLowerCase();
  const player = isWhite ? entry.white : entry.black;
  const key = `${entry.time_class === "daily" ? "daily" : "live"}-${entry.url.split("/").at(-1)}`;
  return h(
    "li",
    {},
    h(
      "button",
      { type: "button", class: "game", on: { click: () => openGame(gameFromPgn(entry.pgn, { key, username })) } },
      h("span", { class: `game-outcome ${outcomeClass(player.result)}` }),
      h("span", { class: "game-players" }, `${entry.white.username} (${entry.white.rating}) – ${entry.black.username} (${entry.black.rating})`),
      h("small", {}, timeClassLabel(entry.time_class)),
      h("small", {}, dateFormat.format(entry.end_time * 1000)),
    ),
  );
}

function setStatus(id, text, isError = false) {
  byId(id).textContent = text;
  byId(id).classList.toggle("is-error", isError);
}

async function showGames(username) {
  byId("games").replaceChildren();
  setStatus("player-status", t("loadingGames"));
  try {
    const games = await fetchRecentGames(username);
    byId("games").replaceChildren(...games.map((entry) => renderGame(entry, username)));
    setStatus("player-status", games.length ? "" : t("noGames"));
    await saveSetting("username", username);
  } catch (error) {
    setStatus("player-status", error.message, true);
  }
}

byId("player-form").addEventListener("submit", (event) => {
  event.preventDefault();
  showGames(byId("username").value.trim());
});

byId("pgn-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    await openGame(gameFromPgn(byId("pgn").value));
  } catch (error) {
    setStatus("pgn-status", t("pgnUnreadable", error.message), true);
  }
});

localizeDocument();
const savedUsername = await loadSetting("username", "");
if (savedUsername) {
  byId("username").value = savedUsername;
  showGames(savedUsername);
}
