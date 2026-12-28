import { Chess } from "../vendor/chess.js/chess.js";
import { classificationIcon, h, pieceImage, svg } from "./dom.js";

const FILES = "abcdefgh";
const PROMOTION_PIECES = ["q", "n", "r", "b"];
const SELECTION_TINT = "var(--highlight, #f5f682)";
const ARROW_HEAD = 0.36;
const ARROW_WIDTH = 0.17;

function parsePlacement(fen) {
  const pieces = new Map();
  fen.split(" ")[0].split("/").forEach((row, rowIndex) => {
    let file = 0;
    for (const symbol of row) {
      if (/\d/.test(symbol)) {
        file += Number(symbol);
        continue;
      }
      const color = symbol === symbol.toUpperCase() ? "w" : "b";
      pieces.set(`${FILES[file]}${8 - rowIndex}`, `${color}${symbol.toLowerCase()}`);
      file += 1;
    }
  });
  return pieces;
}

function squareDistance(a, b) {
  return Math.hypot(a.charCodeAt(0) - b.charCodeAt(0), a.charCodeAt(1) - b.charCodeAt(1));
}

export class Board {
  #root;
  #onMove;
  #flipped = false;
  #position = null;
  #pieces = new Map();
  #selected = null;
  #drag = null;
  #labels = h("div", { class: "board-layer" });
  #decorations = h("div", { class: "board-layer" });
  #hints = h("div", { class: "board-layer" });
  #arrows = svg("svg", { class: "board-arrows", viewBox: "0 0 8 8" });
  #promotion = null;

  constructor(root, { onMove }) {
    this.#root = root;
    this.#onMove = onMove;
    root.classList.add("board");
    root.append(this.#labels, this.#decorations, this.#hints, this.#arrows);
    root.addEventListener("pointerdown", (event) => this.#startDrag(event));
    root.addEventListener("pointermove", (event) => this.#continueDrag(event));
    root.addEventListener("pointerup", (event) => this.#endDrag(event));
    root.addEventListener("pointercancel", () => this.#cancelDrag());
    this.#renderLabels();
  }

  set flipped(value) {
    this.#flipped = value;
    this.#renderLabels();
    for (const [square, { element }] of this.#pieces) this.#place(element, square);
    if (this.#position) this.show(this.#position);
  }

  set arrow(arrow) {
    this.#position = { ...this.#position, arrow };
    this.#renderArrow();
  }

  show(position) {
    this.#position = position;
    this.#cancelDrag();
    this.#closePromotion();
    this.#select(null);
    this.#syncPieces(parsePlacement(position.fen));
    this.#renderDecorations();
    this.#renderArrow();
  }

  #coordinates(square) {
    const file = FILES.indexOf(square[0]);
    const rank = Number(square[1]) - 1;
    return this.#flipped ? { x: 7 - file, y: rank } : { x: file, y: 7 - rank };
  }

  #squareAt({ clientX, clientY }) {
    const { left, top, width } = this.#root.getBoundingClientRect();
    const x = Math.floor(((clientX - left) / width) * 8);
    const y = Math.floor(((clientY - top) / width) * 8);
    if (x < 0 || x > 7 || y < 0 || y > 7) return null;
    return this.#flipped ? `${FILES[7 - x]}${y + 1}` : `${FILES[x]}${8 - y}`;
  }

  #place(element, square) {
    const { x, y } = this.#coordinates(square);
    element.style.setProperty("--x", x);
    element.style.setProperty("--y", y);
    return element;
  }

  #cell(square, className, attributes = {}, ...children) {
    return this.#place(h("div", { class: `board-cell ${className}`, ...attributes }, ...children), square);
  }

  #syncPieces(target) {
    const next = new Map();
    const orphans = [];
    for (const [square, piece] of this.#pieces) {
      if (target.get(square) === piece.code) next.set(square, piece);
      else orphans.push({ square, ...piece });
    }
    for (const [square, code] of target) {
      if (next.has(square)) continue;
      const [source] = orphans
        .filter((orphan) => orphan.code === code)
        .sort((a, b) => squareDistance(a.square, square) - squareDistance(b.square, square));
      if (source) {
        orphans.splice(orphans.indexOf(source), 1);
        next.set(square, { code, element: this.#place(source.element, square) });
      } else {
        const element = this.#cell(square, "board-piece");
        element.style.backgroundImage = `url(${pieceImage(code[0], code[1])})`;
        this.#root.append(element);
        next.set(square, { code, element });
      }
    }
    orphans.forEach(({ element }) => element.remove());
    this.#pieces = next;
  }

  #renderLabels() {
    const cells = [];
    for (let index = 0; index < 8; index += 1) {
      const rank = this.#flipped ? index + 1 : 8 - index;
      const file = this.#flipped ? FILES[7 - index] : FILES[index];
      const leftSquare = `${this.#flipped ? "h" : "a"}${rank}`;
      const bottomSquare = `${file}${this.#flipped ? 8 : 1}`;
      cells.push(this.#cell(leftSquare, `board-label${index % 2 ? " on-dark" : ""}`, {}, h("span", { class: "rank" }, String(rank))));
      cells.push(this.#cell(bottomSquare, `board-label${index % 2 ? "" : " on-dark"}`, {}, h("span", { class: "file" }, file)));
    }
    this.#labels.replaceChildren(...cells);
  }

  #renderDecorations() {
    const { lastMove, badge, tint } = this.#position;
    const cells = lastMove
      ? [lastMove.from, lastMove.to].map((square) => this.#cell(square, "board-highlight", { style: { "--tint": tint ?? SELECTION_TINT } }))
      : [];
    this.#decorations.replaceChildren(...cells);
    this.#root.querySelector(".board-badge")?.remove();
    if (!badge) return;

    const { x, y } = this.#coordinates(lastMove.to);
    const edges = `${x === 7 ? " at-right" : ""}${y === 0 ? " at-top" : ""}`;
    this.#root.append(this.#cell(lastMove.to, `board-badge${edges}`, {}, h("img", { src: classificationIcon(badge), alt: "" })));
  }

  #renderArrow() {
    const { arrow } = this.#position;
    if (!arrow) {
      this.#arrows.replaceChildren();
      return;
    }
    const from = this.#coordinates(arrow.from);
    const to = this.#coordinates(arrow.to);
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    const angle = (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;
    const neck = length - ARROW_HEAD;
    const half = ARROW_WIDTH / 2;
    const points = [[0.3, -half], [neck, -half], [neck, -ARROW_HEAD / 2 - 0.03], [length, 0], [neck, ARROW_HEAD / 2 + 0.03], [neck, half], [0.3, half]];
    this.#arrows.replaceChildren(
      svg("polygon", {
        points: points.map((point) => point.join(",")).join(" "),
        fill: arrow.color,
        stroke: arrow.color,
        "stroke-width": 0.06,
        "stroke-linejoin": "round",
        transform: `translate(${from.x + 0.5} ${from.y + 0.5}) rotate(${angle})`,
      }),
    );
  }

  #legalMoves(square) {
    return new Chess(this.#position.fen).moves({ square, verbose: true });
  }

  #select(square) {
    this.#selected = square;
    if (!square) {
      this.#hints.replaceChildren();
      return;
    }
    const targets = new Map(this.#legalMoves(square).map((move) => [move.to, Boolean(move.captured)]));
    this.#hints.replaceChildren(
      this.#cell(square, "board-highlight", { style: { "--tint": SELECTION_TINT } }),
      ...[...targets].map(([target, isCapture]) => this.#cell(target, `board-hint${isCapture ? " is-capture" : ""}`)),
    );
  }

  #tryMove(from, to) {
    const candidates = this.#legalMoves(from).filter((move) => move.to === to);
    if (candidates.length === 0) return false;
    if (candidates[0].promotion) this.#askPromotion(candidates);
    else this.#onMove(candidates[0]);
    return true;
  }

  #askPromotion(candidates) {
    const [{ color, to }] = candidates;
    const { y } = this.#coordinates(to);
    const buttons = PROMOTION_PIECES.map((piece) =>
      h("button", {
        type: "button",
        "aria-label": piece,
        style: { "background-image": `url(${pieceImage(color, piece)})` },
        on: { click: () => this.#onMove(candidates.find((move) => move.promotion === piece)) },
      }),
    );
    this.#promotion = this.#place(h("div", { class: `board-promotion${y === 7 ? " from-bottom" : ""}` }, buttons), to);
    this.#root.append(this.#promotion);
  }

  #closePromotion() {
    this.#promotion?.remove();
    this.#promotion = null;
  }

  #startDrag(event) {
    if (event.button !== 0 || !this.#position || this.#promotion?.contains(event.target)) return;
    this.#closePromotion();
    const square = this.#squareAt(event);
    if (!square) return;
    if (this.#selected && this.#selected !== square && this.#tryMove(this.#selected, square)) return;

    const piece = this.#pieces.get(square);
    const isMovable = piece?.code[0] === this.#position.fen.split(" ")[1];
    if (!isMovable) {
      this.#select(null);
      return;
    }
    this.#drag = { square, element: piece.element, wasSelected: this.#selected === square, moved: false };
    this.#select(square);
    this.#root.setPointerCapture(event.pointerId);
  }

  #continueDrag(event) {
    if (!this.#drag) return;
    const { left, top, width } = this.#root.getBoundingClientRect();
    const cell = width / 8;
    this.#drag.moved ||= this.#squareAt(event) !== this.#drag.square;
    this.#drag.element.classList.add("is-dragged");
    this.#drag.element.style.setProperty("--x", (event.clientX - left) / cell - 0.5);
    this.#drag.element.style.setProperty("--y", (event.clientY - top) / cell - 0.5);
  }

  #endDrag(event) {
    if (!this.#drag) return;
    const { square, wasSelected, moved } = this.#drag;
    this.#cancelDrag();
    const target = this.#squareAt(event);
    if (target && target !== square) this.#tryMove(square, target);
    else if (wasSelected && !moved) this.#select(null);
  }

  #cancelDrag() {
    if (!this.#drag) return;
    const { square, element } = this.#drag;
    element.classList.remove("is-dragged");
    this.#place(element, square);
    this.#drag = null;
  }
}
