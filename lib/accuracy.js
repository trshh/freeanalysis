const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function standardDeviation(values) {
  const average = mean(values);
  return Math.sqrt(mean(values.map((value) => (value - average) ** 2)));
}

export function moveAccuracy(loss) {
  return clamp(103.1668 * Math.exp(-4.354 * loss) - 3.1669 + 1, 0, 100);
}

function volatilityWeights(winPercents) {
  const moveCount = winPercents.length - 1;
  const size = clamp(Math.floor(moveCount / 10), 2, 8);
  return Array.from({ length: moveCount }, (_, index) => {
    const start = clamp(index + 2 - size, 0, Math.max(0, winPercents.length - size));
    return clamp(standardDeviation(winPercents.slice(start, start + size)), 0.5, 12);
  });
}

export function playerAccuracy(color, moves, winChances) {
  const weights = volatilityWeights(winChances.map((chance) => chance * 100));
  const own = moves.map((move, index) => ({ ...move, weight: weights[index] })).filter((move) => move.color === color);
  if (own.length === 0) return null;

  const totalWeight = own.reduce((sum, { weight }) => sum + weight, 0);
  const weighted = own.reduce((sum, { accuracy, weight }) => sum + accuracy * weight, 0) / totalWeight;
  const harmonic = own.length / own.reduce((sum, { accuracy }) => sum + 1 / Math.max(accuracy, 1), 0);
  return (weighted + harmonic) / 2;
}
