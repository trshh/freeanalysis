import { CLASSIFICATIONS } from "../lib/classification.js";
import { t } from "../lib/i18n.js";
import { formatScore, whiteWinChance } from "../lib/score.js";
import { h, svg } from "./dom.js";

const WIDTH = 1000;
const HEIGHT = 100;
const MARKED = new Set(["brilliant", "great", "mistake", "miss", "blunder"]);

export class EvaluationGraph {
  #root;
  #plot = svg("svg", { viewBox: `0 0 ${WIDTH} ${HEIGHT}`, preserveAspectRatio: "none" });
  #markers = h("div", { class: "graph-markers" });
  #cursor = h("div", { class: "graph-cursor" });
  #tooltip = h("div", { class: "graph-tooltip", hidden: true });
  #count = 1;
  #describe = () => null;

  constructor(root, { onSeek }) {
    this.#root = root;
    root.append(this.#plot, this.#markers, this.#cursor, this.#tooltip);
    const seek = (event) => onSeek(this.#indexAt(event));
    root.addEventListener("pointerdown", (event) => {
      root.setPointerCapture(event.pointerId);
      seek(event);
    });
    root.addEventListener("pointermove", (event) => {
      this.#showTooltip(event);
      if (event.buttons === 1) seek(event);
    });
    root.addEventListener("pointerleave", () => {
      this.#tooltip.hidden = true;
    });
  }

  #indexAt({ clientX }) {
    const { left, width } = this.#root.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - left) / width));
    return Math.round(ratio * (this.#count - 1));
  }

  #position(index) {
    return this.#count > 1 ? index / (this.#count - 1) : 0;
  }

  #showTooltip(event) {
    const index = this.#indexAt(event);
    const text = this.#describe(index);
    this.#tooltip.hidden = !text;
    if (!text) return;
    this.#tooltip.textContent = text;
    this.#tooltip.style.left = `${Math.max(12, Math.min(88, this.#position(index) * 100))}%`;
  }

  render({ evaluations, moves, plies }) {
    this.#count = evaluations.length;
    this.#describe = (index) => {
      if (!evaluations[index]) return null;
      const san = index > 0 ? `${Math.ceil(index / 2)}${index % 2 ? "." : "…"} ${plies[index - 1].san}` : t("startPosition");
      return `${san}  ${formatScore(evaluations[index].score)}`;
    };

    const known = evaluations.flatMap((evaluation, index) => (evaluation ? [{ index, chance: whiteWinChance(evaluation.score) }] : []));
    const points = known.map(({ index, chance }) => `${this.#position(index) * WIDTH},${(1 - chance) * HEIGHT}`);
    const start = known.length ? this.#position(known[0].index) * WIDTH : 0;
    const end = known.length ? this.#position(known.at(-1).index) * WIDTH : 0;
    this.#plot.replaceChildren(
      svg("polygon", { class: "graph-area", points: `${start},${HEIGHT} ${points.join(" ")} ${end},${HEIGHT}` }),
      svg("line", { class: "graph-middle", x1: 0, x2: WIDTH, y1: HEIGHT / 2, y2: HEIGHT / 2 }),
    );

    const markers = (moves ?? []).flatMap(({ classification }, index) =>
      MARKED.has(classification)
        ? [h("i", {
            style: {
              left: `${this.#position(index + 1) * 100}%`,
              top: `${(1 - whiteWinChance(evaluations[index + 1].score)) * 100}%`,
              background: CLASSIFICATIONS[classification].color,
            },
          })]
        : [],
    );
    this.#markers.replaceChildren(...markers);
  }

  moveCursor(index) {
    this.#cursor.style.left = `${this.#position(index) * 100}%`;
  }
}
