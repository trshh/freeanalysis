import { localizeDocument, t, timeClassLabel } from "../lib/i18n.js";
import { gameFromPgn } from "../lib/pgn.js";
import { PRESETS } from "../lib/presets.js";
import { withProfiles } from "../lib/profiles.js";
import { loadSetting, saveGame, saveSetting } from "../lib/storage.js";
import { byId, h } from "../ui/dom.js";

const API_URL = "https://api.chess.com/pub/player";
const LISTED_GAMES = 25;
const DRAWS = new Set(["agreed", "repetition", "stalemate", "insufficient", "50move", "timevsinsufficient"]);
const dateFormat = new Intl.DateTimeFormat("en", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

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
  await saveGame(await withProfiles(game), Object.keys(PRESETS));
  location.href = `../review/index.html?game=${encodeURIComponent(game.key)}`;
}

function outcomeOf(result) {
  if (result === "win") return { label: t("win"), className: "is-win" };
  return DRAWS.has(result) ? { label: t("draw"), className: "" } : { label: t("loss"), className: "is-loss" };
}

function renderGame(entry, username) {
  const isWhite = entry.white.username.toLowerCase() === username.toLowerCase();
  const [player, opponent] = isWhite ? [entry.white, entry.black] : [entry.black, entry.white];
  const { label, className } = outcomeOf(player.result);
  const key = `${entry.time_class === "daily" ? "daily" : "live"}-${entry.url.split("/").at(-1)}`;
  return h(
    "li",
    {},
    h(
      "button",
      { type: "button", class: "game", on: { click: () => openGame(gameFromPgn(entry.pgn, { key, username })) } },
      h("span", { class: `game-outcome ${className}` }, label),
      h("span", { class: `game-opponent${isWhite ? " plays-black" : ""}` }, h("span", {}, opponent.username), h("small", {}, opponent.rating)),
      h("small", {}, `${timeClassLabel(entry.time_class)} · ${dateFormat.format(entry.end_time * 1000)}`),
    ),
  );
}

function setStatus(id, text, isError = false) {
  byId(id).textContent = text;
  byId(id).classList.toggle("is-error", isError);
}

let latestRequest = 0;

async function showGames(username) {
  const request = ++latestRequest;
  byId("games").replaceChildren();
  setStatus("player-status", t("loadingGames"));
  try {
    const games = await fetchRecentGames(username);
    if (request !== latestRequest) return;
    byId("games").replaceChildren(...games.map((entry) => renderGame(entry, username)));
    setStatus("player-status", games.length ? "" : t("noGames"));
    await saveSetting("username", username);
  } catch (error) {
    if (request === latestRequest) setStatus("player-status", error.message, true);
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
