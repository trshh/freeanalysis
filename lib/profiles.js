const API_URL = "https://api.chess.com/pub/player";
const CHESSCOM_URL = "https://www.chess.com/";

async function withProfile(player) {
  if (player.avatar) return player;
  try {
    const response = await fetch(`${API_URL}/${encodeURIComponent(player.name.toLowerCase())}`);
    if (!response.ok) return player;
    const { avatar, title } = await response.json();
    return { ...player, avatar: avatar ?? null, title: player.title ?? title ?? null };
  } catch {
    return player;
  }
}

export async function withProfiles(game) {
  if (!game.url?.startsWith(CHESSCOM_URL)) return game;
  const [white, black] = await Promise.all([withProfile(game.white), withProfile(game.black)]);
  return { ...game, white, black };
}
