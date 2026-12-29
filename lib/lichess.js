const ANALYSIS_URL = "https://lichess.org/analysis";
const STANDARD_PLACEMENT = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR";
const MAX_PGN_LENGTH = 4500;

function gamePath(sans) {
  const moves = sans.map((san) => san.replace(/[+#]/g, "")).join("_");
  return moves.length <= MAX_PGN_LENGTH ? `pgn/${encodeURIComponent(moves)}` : null;
}

function positionPath(fen) {
  return `standard/${fen.split(" ").join("_").split("/").map(encodeURIComponent).join("/")}`;
}

export function lichessUrl({ startFen, sans, ply, fen, orientation }) {
  const isStandardStart = !startFen || startFen.startsWith(STANDARD_PLACEMENT);
  const path = isStandardStart && sans.length > 0 ? gamePath(sans) : null;
  const color = orientation === "b" ? "black" : "white";
  return path ? `${ANALYSIS_URL}/${path}?color=${color}#${ply}` : `${ANALYSIS_URL}/${positionPath(fen)}?color=${color}`;
}
