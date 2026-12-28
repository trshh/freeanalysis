import { captureGain, offeredPieces, pieceValue, withTurnPassed } from "./material.js";
import { mateDistanceFor, winChance } from "./score.js";

export const CLASSIFICATIONS = {
  brilliant: { color: "#26c2a3" },
  great: { color: "#749bbf" },
  best: { color: "#81b64c" },
  excellent: { color: "#81b64c" },
  good: { color: "#95b776" },
  book: { color: "#d5a47d" },
  forced: { color: "#96af8b" },
  inaccuracy: { color: "#f7c631" },
  mistake: { color: "#ffa459" },
  miss: { color: "#ff7769" },
  blunder: { color: "#fa412d" },
};

const LOSS_LIMITS = [
  [0.02, "excellent"],
  [0.05, "good"],
  [0.1, "inaccuracy"],
  [0.2, "mistake"],
];
const ERROR_LOSS = 0.1;
const ONLY_MOVE_MARGIN = 0.1;
const MISS_TOLERANCE = 0.05;
const ALREADY_WINNING = 0.93;
const STILL_PLAYABLE = 0.45;
const MIN_SACRIFICE = 2;

function classifyByLoss(loss) {
  return LOSS_LIMITS.find(([limit]) => loss <= limit)?.[1] ?? "blunder";
}

function isSacrifice({ ply, fenBefore, fenAfter }) {
  const offers = offeredPieces(fenAfter);
  const invested = Math.max(0, ...offers.values()) - pieceValue(ply.captured);
  if (invested < MIN_SACRIFICE) return false;

  const wasAlreadyLost = offeredPieces(withTurnPassed(fenBefore)).get(ply.from) >= MIN_SACRIFICE;
  return !(wasAlreadyLost && offers.has(ply.to));
}

function isHardToFind({ ply, before }) {
  const [, alternative] = before.lines;
  return Boolean(alternative) && !ply.wasInCheck && ply.promotion !== "q" && winChance(alternative.score, ply.color) < ALREADY_WINNING;
}

function isBrilliant(context, loss) {
  const { ply, after } = context;
  return (
    loss <= LOSS_LIMITS[0][0] &&
    !ply.promotion &&
    isHardToFind(context) &&
    winChance(after.score, ply.color) >= STILL_PLAYABLE &&
    isSacrifice(context)
  );
}

function isGreat(context) {
  const { ply, before, after, fenBefore } = context;
  if (!isHardToFind(context) || winChance(after.score, ply.color) < STILL_PLAYABLE) return false;
  if (mateDistanceFor(before.score, ply.color) > 0) return false;
  if (ply.captured && captureGain(fenBefore, ply) > 0) return false;

  const [best, alternative] = before.lines;
  return winChance(best.score, ply.color) - winChance(alternative.score, ply.color) >= ONLY_MOVE_MARGIN;
}

function isMiss({ ply, before, after, previousLoss }, loss) {
  if (loss < ERROR_LOSS) return false;
  const chanceAfter = winChance(after.score, ply.color);
  if (mateDistanceFor(before.score, ply.color) > 0) return chanceAfter >= 0.5;
  const chanceBeforeGift = winChance(before.score, ply.color) - previousLoss;
  return previousLoss >= ERROR_LOSS && chanceAfter >= chanceBeforeGift - MISS_TOLERANCE;
}

export function moveLoss({ ply, before, after }) {
  if (before.lines[0]?.pv[0] === ply.uci) return 0;
  return Math.max(0, winChance(before.score, ply.color) - winChance(after.score, ply.color));
}

export function classifyMove(context) {
  const { ply, before, after, isBook } = context;
  if (isBook) return "book";
  if (after.score.type === "checkmate") return "best";
  if (ply.isOnlyLegalMove) return "forced";

  const loss = moveLoss(context);
  const isTopMove = before.lines[0].pv[0] === ply.uci;
  if (isBrilliant(context, loss)) return "brilliant";
  if (isTopMove) return isGreat(context) ? "great" : "best";
  if (isMiss(context, loss)) return "miss";
  return classifyByLoss(loss);
}
