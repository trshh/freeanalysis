const DATA_URL = new URL("../data/openings.json", import.meta.url);

const positionKey = (fen) => fen.split(" ").slice(0, 2).join(" ");

export async function loadOpenings() {
  const { names, positions } = await (await fetch(DATA_URL)).json();
  return {
    trace(fens) {
      const nameIndexes = fens.slice(1).map((fen) => positions[positionKey(fen)]);
      const lastBookPly = nameIndexes.findLastIndex((index) => index !== undefined);
      let name = null;
      const openingNames = nameIndexes.map((index) => (name = names[index] ?? name));
      return { openingNames, isBook: (ply) => ply <= lastBookPly };
    },
  };
}
