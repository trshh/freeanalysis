const RECENT_LIMIT = 40;
const RECENT_KEY = "recentGames";

const gameKey = (key) => `game:${key}`;
const evaluationsKey = (key, preset) => `evaluations:${key}:${preset}`;

async function read(key) {
  return (await chrome.storage.local.get(key))[key];
}

export async function saveGame(game, presets) {
  const recent = (await read(RECENT_KEY)) ?? [];
  const updated = [game.key, ...recent.filter((key) => key !== game.key)];
  const expired = updated.slice(RECENT_LIMIT);
  await chrome.storage.local.set({ [gameKey(game.key)]: game, [RECENT_KEY]: updated.slice(0, RECENT_LIMIT) });
  await chrome.storage.local.remove(expired.flatMap((key) => [gameKey(key), ...presets.map((preset) => evaluationsKey(key, preset))]));
}

export const loadGame = (key) => read(gameKey(key));
export const loadEvaluations = (key, preset) => read(evaluationsKey(key, preset));
export const saveEvaluations = (key, preset, evaluations) => chrome.storage.local.set({ [evaluationsKey(key, preset)]: evaluations });
export const loadSetting = async (name, fallback) => (await read(`setting:${name}`)) ?? fallback;
export const saveSetting = (name, value) => chrome.storage.local.set({ [`setting:${name}`]: value });
