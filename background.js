import { toGame } from "./lib/chesscom.js";
import { PRESETS } from "./lib/presets.js";
import { saveGame } from "./lib/storage.js";

async function openReview(payload, sourceTab) {
  const game = toGame(payload);
  await saveGame(game, Object.keys(PRESETS));
  await chrome.tabs.create({
    url: chrome.runtime.getURL(`review/index.html?game=${encodeURIComponent(game.key)}`),
    index: sourceTab.index + 1,
    openerTabId: sourceTab.id,
  });
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message.type !== "open-review") return false;
  openReview(message.payload, sender.tab).then(
    () => respond({ ok: true }),
    (error) => respond({ ok: false, error: error.message }),
  );
  return true;
});

chrome.action.onClicked.addListener(() => {
  chrome.tabs.create({ url: chrome.runtime.getURL("start/index.html") });
});
