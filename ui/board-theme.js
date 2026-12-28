import { usePieceImages } from "./dom.js";

const TRUSTED_IMAGE = /^https:\/\/([\w-]+\.)*(chess\.com|chesscomfiles\.com)\//;
const PIECE_COUNT = 12;
const LOAD_TIMEOUT_MS = 3000;

function loadImage(url) {
  if (!TRUSTED_IMAGE.test(url)) return Promise.reject(new Error(`Untrusted image: ${url}`));
  const image = new Image();
  image.src = url;
  return image.decode();
}

async function canLoad(urls) {
  const timeout = new Promise((resolve) => setTimeout(resolve, LOAD_TIMEOUT_MS, false));
  const loaded = Promise.all(urls.map(loadImage)).then(() => true, () => false);
  return Promise.race([loaded, timeout]);
}

function setColor(property, color) {
  if (CSS.supports("color", color)) document.documentElement.style.setProperty(property, color);
}

async function applyBoard({ image, labelOnLight, labelOnDark, highlight }) {
  if (!image || !(await canLoad([image]))) return;
  document.documentElement.style.setProperty("--board-image", `url("${image}")`);
  setColor("--label-on-light", labelOnLight);
  setColor("--label-on-dark", labelOnDark);
  setColor("--highlight", highlight);
}

async function applyPieces(pieces) {
  const urls = Object.values(pieces ?? {});
  if (urls.length === PIECE_COUNT && (await canLoad(urls))) usePieceImages(pieces);
}

async function applyBackground({ color, image }) {
  setColor("--page", color);
  if (image && (await canLoad([image]))) document.documentElement.style.setProperty("--page-image", `url("${image}")`);
}

export async function applyBoardTheme(theme) {
  if (!theme) return;
  await Promise.all([applyBoard(theme.board), applyPieces(theme.pieces), applyBackground(theme.background)]);
}
