import { Chess } from "../vendor/chess.js/chess.js";

const PIECE_VALUES = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };

export const pieceValue = (piece) => (piece ? PIECE_VALUES[piece] : 0);

function captures(chess, square) {
  return chess
    .moves({ verbose: true })
    .filter((move) => move.captured && (!square || move.to === square))
    .sort((a, b) => pieceValue(a.piece) - pieceValue(b.piece));
}

function gainFromCapture(chess, move) {
  chess.move(move);
  const [recapture] = captures(chess, move.to);
  const reply = recapture ? Math.max(0, gainFromCapture(chess, recapture)) : 0;
  chess.undo();
  return pieceValue(move.captured) - reply;
}

export function captureGain(fen, { from, to, promotion }) {
  const chess = new Chess(fen);
  const move = captures(chess, to).find((candidate) => candidate.from === from && candidate.promotion === (promotion ?? undefined));
  return move ? gainFromCapture(chess, move) : 0;
}

function bestCaptureGain(chess) {
  return Math.max(0, ...captures(chess).map((move) => gainFromCapture(chess, move)));
}

export function offeredPieces(fen) {
  const chess = new Chess(fen);
  const offers = new Map();
  for (const move of captures(chess)) {
    if (move.captured === "p") continue;
    chess.move(move);
    const netLoss = pieceValue(move.captured) - bestCaptureGain(chess);
    chess.undo();
    if (netLoss > (offers.get(move.to) ?? 0)) offers.set(move.to, netLoss);
  }
  return offers;
}

export function withTurnPassed(fen) {
  const [placement, turn, castling, , halfmoves, fullmoves] = fen.split(" ");
  return [placement, turn === "w" ? "b" : "w", castling, "-", halfmoves, fullmoves].join(" ");
}
