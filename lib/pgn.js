import { Chess } from "../vendor/chess.js/chess.js";
import { t } from "./i18n.js";

const CLOCK_PATTERN = /\[%clk (\d+):(\d+):([\d.]+)\]/;

function parseClock(comment) {
  const match = comment?.match(CLOCK_PATTERN);
  if (!match) return null;
  const [, hours, minutes, seconds] = match;
  return Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds);
}

function hashText(text) {
  let hash = 0;
  for (const character of text) hash = (Math.imul(hash, 31) + character.codePointAt(0)) >>> 0;
  return hash.toString(36);
}

function headerPlayer(headers, side) {
  const rating = headers[`${side}Elo`];
  return {
    name: headers[side] && headers[side] !== "?" ? headers[side] : t(side.toLowerCase()),
    rating: rating && rating !== "?" ? Number(rating) : null,
    title: headers[`${side}Title`] ?? null,
    avatar: null,
  };
}

export function gameFromPgn(pgn, { key, username } = {}) {
  const chess = new Chess();
  chess.loadPgn(pgn.trim());
  const history = chess.history({ verbose: true });
  if (history.length === 0) throw new Error(t("pgnWithoutMoves"));

  const headers = chess.getHeaders();
  const comments = new Map(chess.getComments().map(({ fen, comment }) => [fen, comment]));
  const clocks = history.map((move) => parseClock(comments.get(move.after)));
  const isBlack = username && headers.Black?.toLowerCase() === username.toLowerCase();

  return {
    key: key ?? `pgn-${hashText(pgn)}`,
    url: headers.Link ?? null,
    startFen: headers.FEN ?? null,
    moves: history.map((move) => move.lan),
    clocks: clocks.includes(null) ? [] : clocks,
    result: headers.Result ?? "*",
    resultMessage: headers.Termination ?? "",
    date: headers.Date ?? "",
    white: headerPlayer(headers, "White"),
    black: headerPlayer(headers, "Black"),
    orientation: isBlack ? "b" : "w",
  };
}
