const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
const FIGURINES = { K: "♚", Q: "♛", R: "♜", B: "♝", N: "♞" };
const TEXT_PRESENTATION = "\uFE0E";

function assign(element, { dataset, style, on, ...attributes }, children) {
  Object.assign(element.dataset, dataset);
  for (const [name, value] of Object.entries(style ?? {})) element.style.setProperty(name, value);
  for (const [type, listener] of Object.entries(on ?? {})) element.addEventListener(type, listener);
  for (const [name, value] of Object.entries(attributes)) {
    if (value !== null && value !== undefined && value !== false) element.setAttribute(name, value === true ? "" : value);
  }
  element.append(...children.flat().filter((child) => child !== null && child !== undefined));
  return element;
}

export const h = (tag, attributes = {}, ...children) => assign(document.createElement(tag), attributes, children);
export const svg = (tag, attributes = {}, ...children) => assign(document.createElementNS(SVG_NAMESPACE, tag), attributes, children);

export const byId = (id) => document.getElementById(id);

export function figurine(san) {
  return san.replace(/[KQRBN]/g, (piece) => FIGURINES[piece] + TEXT_PRESENTATION);
}

export const classificationIcon = (classification) => `../assets/classifications/${classification}.png`;
export const pieceImage = (color, piece) => `../assets/pieces/${color}${piece.toUpperCase()}.svg`;
