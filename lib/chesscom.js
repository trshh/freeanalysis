const TCN_ALPHABET = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!?{~}(^)[_]@#$,./&-*++=";
const TCN_PROMOTIONS = "qnrbkp";
const BOARD_SQUARES = 64;
const FILES = "abcdefgh";
const TENTHS_PER_SECOND = 10;

const squareName = (index) => `${FILES[index % 8]}${Math.floor(index / 8) + 1}`;

function decodeMove(pair) {
  const from = TCN_ALPHABET.indexOf(pair[0]);
  const target = TCN_ALPHABET.indexOf(pair[1]);
  if (target < BOARD_SQUARES) return squareName(from) + squareName(target);

  const code = target - BOARD_SQUARES;
  const forward = from < 16 ? -8 : 8;
  const to = from + forward + (code % 3) - 1;
  return squareName(from) + squareName(to) + TCN_PROMOTIONS[Math.floor(code / 3)];
}

export function decodeMoveList(moveList) {
  return (moveList.match(/../g) ?? []).map(decodeMove);
}

function parseClocks(timestamps) {
  if (!timestamps) return [];
  return String(timestamps)
    .split(",")
    .filter(Boolean)
    .map((tenths) => Number(tenths) / TENTHS_PER_SECOND);
}

function toPlayer(color, headers, players) {
  const profile = Object.values(players ?? {}).find((player) => player.color === color);
  const side = color === "white" ? "White" : "Black";
  return {
    name: profile?.username ?? headers[side] ?? side,
    rating: headers[`${side}Elo`] ?? profile?.rating ?? null,
    title: profile?.chessTitle ?? null,
    avatar: profile?.avatarUrl ?? null,
  };
}

export function toGame({ kind, raw, flipped }) {
  const { game, players } = raw;
  const headers = game.pgnHeaders ?? {};
  return {
    key: `${kind}-${game.id}`,
    url: `https://www.chess.com/game/${kind}/${game.id}`,
    startFen: game.initialSetup || headers.FEN || null,
    moves: decodeMoveList(game.moveList ?? ""),
    clocks: kind === "live" ? parseClocks(game.moveTimestamps) : [],
    result: headers.Result ?? "*",
    resultMessage: game.resultMessage ?? "",
    date: headers.Date ?? "",
    white: toPlayer("white", headers, players),
    black: toPlayer("black", headers, players),
    orientation: flipped ? "b" : "w",
  };
}
