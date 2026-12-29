(() => {
  const REQUEST_EVENT = "freeanalysis:request-position";
  const RESPONSE_EVENT = "freeanalysis:position";

  function readPosition() {
    const game = document.querySelector("wc-chess-board, chess-board")?.game;
    if (!game) return null;
    return {
      variant: game.getVariant(),
      isPlaying: game.getMode().name === "playing",
      startFen: game.getPGN().match(/\[FEN "([^"]+)"\]/)?.[1] ?? null,
      sans: game.getHistorySANs(),
      ply: game.getCurrentFullLine().length,
      fen: game.getFEN(),
    };
  }

  function readPositionSafely() {
    try {
      return readPosition();
    } catch {
      return null;
    }
  }

  document.addEventListener(REQUEST_EVENT, () => {
    document.dispatchEvent(new CustomEvent(RESPONSE_EVENT, { detail: JSON.stringify(readPositionSafely()) }));
  });
})();
