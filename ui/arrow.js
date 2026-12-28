import { svg } from "./dom.js";

const SHAFT_HALF_WIDTH = 0.11;
const HEAD_HALF_WIDTH = 0.26;
const HEAD_LENGTH = 0.36;
const START_GAP = 0.36;

function straightOutline(length) {
  const neck = length - HEAD_LENGTH;
  return [
    [START_GAP, -SHAFT_HALF_WIDTH],
    [neck, -SHAFT_HALF_WIDTH],
    [neck, -HEAD_HALF_WIDTH],
    [length, 0],
    [neck, HEAD_HALF_WIDTH],
    [neck, SHAFT_HALF_WIDTH],
    [START_GAP, SHAFT_HALF_WIDTH],
  ];
}

function knightOutline(side) {
  const neck = 1 - HEAD_LENGTH;
  return [
    [START_GAP, -SHAFT_HALF_WIDTH],
    [2 + SHAFT_HALF_WIDTH, -SHAFT_HALF_WIDTH],
    [2 + SHAFT_HALF_WIDTH, neck],
    [2 + HEAD_HALF_WIDTH, neck],
    [2, 1],
    [2 - HEAD_HALF_WIDTH, neck],
    [2 - SHAFT_HALF_WIDTH, neck],
    [2 - SHAFT_HALF_WIDTH, SHAFT_HALF_WIDTH],
    [START_GAP, SHAFT_HALF_WIDTH],
  ].map(([x, y]) => [x, y * side]);
}

export function arrowShape(from, to, color) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const isKnightMove = Math.abs(dx * dy) === 2;
  const isHorizontal = Math.abs(dx) > Math.abs(dy);
  const direction = isKnightMove ? { x: isHorizontal ? Math.sign(dx) : 0, y: isHorizontal ? 0 : Math.sign(dy) } : { x: dx, y: dy };
  const side = Math.sign(direction.x * dy - direction.y * dx);
  const outline = isKnightMove ? knightOutline(side) : straightOutline(Math.hypot(dx, dy));
  const angle = (Math.atan2(direction.y, direction.x) * 180) / Math.PI;
  return svg("polygon", {
    points: outline.map((point) => point.join(",")).join(" "),
    fill: color,
    transform: `translate(${from.x + 0.5} ${from.y + 0.5}) rotate(${angle})`,
  });
}
