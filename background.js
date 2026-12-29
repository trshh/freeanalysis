import { toGame } from "./lib/chesscom.js";
import { lichessUrl } from "./lib/lichess.js";
import { PRESETS } from "./lib/presets.js";
import { saveGame } from "./lib/storage.js";

function openNextTo(sourceTab, url) {
  return chrome.tabs.create({ url, index: sourceTab.index + 1, openerTabId: sourceTab.id });
}

async function openReview(payload, sourceTab) {
  const game = toGame(payload);
  await saveGame(game, Object.keys(PRESETS));
  await openNextTo(sourceTab, chrome.runtime.getURL(`review/index.html?game=${encodeURIComponent(game.key)}`));
}

async function openLichess(position, sourceTab) {
  await openNextTo(sourceTab, lichessUrl(position));
}

const HANDLERS = {
  "open-review": openReview,
  "open-lichess": openLichess,
};

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  const handle = HANDLERS[message.type];
  if (!handle) return false;
  handle(message.payload, sender.tab).then(
    () => respond({ ok: true }),
    (error) => respond({ ok: false, error: error.message }),
  );
  return true;
});

chrome.action.onClicked.addListener(() => {
  chrome.tabs.create({ url: chrome.runtime.getURL("start/index.html") });
});
