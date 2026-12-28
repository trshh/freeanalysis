import { Chess, DEFAULT_POSITION } from "../vendor/chess.js/chess.js";
import { checkmateScore, drawScore } from "./score.js";

export function parseUci(uci) {
  return { from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] };
}

export function terminalScore(chess) {
  if (chess.isCheckmate()) return checkmateScore(chess.turn() === "w" ? "b" : "w");
  return chess.isDraw() ? drawScore() : null;
}

export function buildTimeline({ startFen, moves }) {
  const chess = new Chess(startFen ?? DEFAULT_POSITION);
  const fens = [chess.fen()];
  const plies = moves.map((uci) => {
    const legalMoveCount = chess.moves().length;
    const move = chess.move(parseUci(uci));
    fens.push(move.after);
    return {
      uci,
      san: move.san,
      color: move.color,
      piece: move.piece,
      captured: move.captured ?? null,
      promotion: move.promotion ?? null,
      from: move.from,
      to: move.to,
      isOnlyLegalMove: legalMoveCount === 1,
      wasInCheck: new Chess(move.before).inCheck(),
    };
  });
  return { fens, plies, finalScore: terminalScore(chess) };
}
