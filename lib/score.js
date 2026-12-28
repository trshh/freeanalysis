const WIN_CHANCE_GRADIENT = 0.00368208;
const CENTIPAWN_LIMIT = 1000;

export const checkmateScore = (winner) => ({ type: "checkmate", value: winner === "w" ? 1 : -1 });
export const drawScore = () => ({ type: "draw", value: 0 });

export function fromEngine(type, value, turn) {
  return { type, value: turn === "w" ? value : -value };
}

export function whiteWinChance({ type, value }) {
  if (type === "mate" || type === "checkmate") return value > 0 ? 1 : 0;
  const clamped = Math.max(-CENTIPAWN_LIMIT, Math.min(CENTIPAWN_LIMIT, value));
  return 1 / (1 + Math.exp(-WIN_CHANCE_GRADIENT * clamped));
}

export function winChance(score, color) {
  const chance = whiteWinChance(score);
  return color === "w" ? chance : 1 - chance;
}

export function mateDistanceFor(score, color) {
  if (score.type !== "mate") return null;
  return color === "w" ? score.value : -score.value;
}

export function formatScore({ type, value }) {
  if (type === "checkmate") return value > 0 ? "1-0" : "0-1";
  if (type === "draw") return "½-½";
  if (type === "mate") return `${value > 0 ? "" : "-"}M${Math.abs(value)}`;
  return `${value > 0 ? "+" : ""}${(value / 100).toFixed(2)}`;
}

export function formatShortScore(score) {
  if (score.type !== "cp") return formatScore(score).replace("-M", "M");
  return Math.abs(score.value / 100).toFixed(1);
}
