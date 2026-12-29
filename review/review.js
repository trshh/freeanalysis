import { Chess } from "../vendor/chess.js/chess.js";
import { buildReport, evaluatePositions } from "../lib/analysis.js";
import { CLASSIFICATIONS } from "../lib/classification.js";
import { Engine } from "../lib/engine.js";
import { classificationLabel, localizeDocument, presetLabel, t } from "../lib/i18n.js";
import { lichessUrl } from "../lib/lichess.js";
import { loadOpenings } from "../lib/openings.js";
import { PRESETS } from "../lib/presets.js";
import { formatScore, formatShortScore, whiteWinChance } from "../lib/score.js";
import { loadEvaluations, loadGame, loadSetting, saveEvaluations, saveSetting } from "../lib/storage.js";
import { buildTimeline, parseUci, terminalScore } from "../lib/timeline.js";
import { Board } from "../ui/board.js";
import { applyBoardTheme } from "../ui/board-theme.js";
import { byId, classificationIcon, h, pieceImage } from "../ui/dom.js";
import { EvaluationGraph } from "../ui/graph.js";
import { describeMove, toSan } from "./coach.js";

const APP_ICON = "../assets/logo.svg";
const DEFAULT_PRESET = "standard";
const LIVE_LIMIT = "depth 24 movetime 10000";
const LIVE_LINES = 3;
const LIVE_HASH_MB = 64;
const AUTOPLAY_INTERVAL_MS = 1100;
const DISPLAYED_PV_LENGTH = 9;
const LISTED_ICONS = new Set(["brilliant", "great", "book", "inaccuracy", "mistake", "miss", "blunder"]);
const IMPROVABLE = new Set(["excellent", "good", "inaccuracy", "mistake", "miss", "blunder"]);
const KEY_MOMENTS = new Set(["brilliant", "great", "mistake", "miss", "blunder"]);
const STARTING_PIECES = { p: 8, n: 2, b: 2, r: 2, q: 1 };
const MATERIAL_VALUES = { p: 1, n: 3, b: 3, r: 5, q: 9 };
const BEST_MOVE_COLOR = "#a3d139";

const state = {
  game: null,
  timeline: null,
  evaluations: [],
  report: null,
  ply: 0,
  variation: [],
  flipped: false,
  progress: null,
  live: null,
  autoplay: null,
};

let analysis = null;
let liveEngine = null;
let openings = null;

const board = new Board(byId("board"), { onMove: playMove });
const graph = new EvaluationGraph(byId("graph"), { onSeek: goTo });

const currentFen = () => state.variation.at(-1)?.fen ?? state.timeline.fens[state.ply];
const isInVariation = () => state.variation.length > 0;
const currentMove = () => (isInVariation() ? null : state.report?.moves[state.ply - 1] ?? null);

function currentEvaluation() {
  const fen = currentFen();
  if (isInVariation()) {
    const terminal = terminalScore(new Chess(fen));
    if (terminal) return { score: terminal, lines: [], depth: 0 };
  }
  const stored = isInVariation() ? null : state.evaluations[state.ply];
  const live = state.live?.fen === fen ? state.live : null;
  return live && live.depth >= (stored?.depth ?? 0) ? live : stored;
}

function moveContext(index) {
  const { fens } = state.timeline;
  return {
    move: state.report.moves[index],
    before: state.evaluations[index],
    after: state.evaluations[index + 1],
    fenBefore: fens[index],
    fenAfter: fens[index + 1],
  };
}

function goTo(ply) {
  state.ply = Math.max(0, Math.min(state.timeline.plies.length, ply));
  state.variation = [];
  positionChanged();
}

function step(direction) {
  if (!isInVariation()) {
    goTo(state.ply + direction);
    return;
  }
  if (direction > 0) return;
  state.variation = state.variation.slice(0, -1);
  positionChanged();
}

function extendVariation(moves) {
  const chess = new Chess(currentFen());
  const added = moves.map((uci) => {
    const move = chess.move(parseUci(uci));
    return { uci: move.lan, san: move.san, from: move.from, to: move.to, fen: move.after };
  });
  state.variation = [...state.variation, ...added];
  positionChanged();
}

function playMove(move) {
  stopAutoplay();
  const nextPly = state.timeline.plies[state.ply];
  if (!isInVariation() && nextPly?.uci === move.lan) goTo(state.ply + 1);
  else extendVariation([move.lan]);
}

function showBestMove() {
  const best = state.evaluations[state.ply - 1].lines[0].pv[0];
  goTo(state.ply - 1);
  extendVariation([best]);
}

function nextKeyMoment() {
  const index = state.report?.moves.findIndex((move, ply) => ply >= state.ply && KEY_MOMENTS.has(move.classification)) ?? -1;
  return index < 0 ? null : index + 1;
}

function stopAutoplay() {
  clearInterval(state.autoplay);
  state.autoplay = null;
  document.querySelector("[data-action=play]").classList.remove("is-playing");
}

function toggleAutoplay() {
  if (state.autoplay) {
    stopAutoplay();
    return;
  }
  if (isInVariation() || state.ply === state.timeline.plies.length) goTo(isInVariation() ? state.ply : 0);
  document.querySelector("[data-action=play]").classList.add("is-playing");
  state.autoplay = setInterval(() => {
    goTo(state.ply + 1);
    if (state.ply === state.timeline.plies.length) stopAutoplay();
  }, AUTOPLAY_INTERVAL_MS);
}

function toggleOrientation() {
  state.flipped = !state.flipped;
  board.flipped = state.flipped;
  render();
}

function positionChanged() {
  state.live = null;
  render();
  startLiveAnalysis();
}

async function startLiveAnalysis() {
  if (state.progress) return;
  const fen = currentFen();
  if (new Chess(fen).isGameOver()) {
    liveEngine?.cancel();
    return;
  }
  liveEngine ??= new Engine({ hashMb: LIVE_HASH_MB });
  const show = ({ depth, lines }) => {
    if (fen !== currentFen() || !lines[0]) return;
    state.live = { fen, depth, lines: lines.filter(Boolean), score: lines[0].score };
    renderEvaluation();
  };
  await liveEngine.search({
    startFen: state.game.startFen,
    moves: [...state.game.moves.slice(0, state.ply), ...state.variation.map(({ uci }) => uci)],
    turn: fen.split(" ")[1],
    limit: LIVE_LIMIT,
    multiPv: LIVE_LINES,
    onUpdate: show,
  });
}

function bestAlternativeArrow() {
  const move = currentMove();
  if (isInVariation()) {
    const reply = currentEvaluation()?.lines[0]?.pv[0];
    return reply ? { ...parseUci(reply), color: BEST_MOVE_COLOR } : null;
  }
  if (!move || !IMPROVABLE.has(move.classification)) return null;
  return { ...parseUci(state.evaluations[state.ply - 1].lines[0].pv[0]), color: BEST_MOVE_COLOR };
}

function renderBoard() {
  const move = currentMove();
  const lastMove = state.variation.at(-1) ?? state.timeline.plies[state.ply - 1] ?? null;
  board.show({
    fen: currentFen(),
    lastMove,
    badge: move?.classification ?? null,
    tint: move ? CLASSIFICATIONS[move.classification].color : null,
    arrow: bestAlternativeArrow(),
  });
}

function capturedPieces(color) {
  const placement = state.variation.at(-1)?.fen ?? currentFen();
  const pieces = placement.split(" ")[0];
  const count = (symbol) => pieces.split(symbol).length - 1;
  const symbolFor = (piece, owner) => (owner === "w" ? piece.toUpperCase() : piece);
  const opponent = color === "w" ? "b" : "w";
  const kinds = Object.keys(STARTING_PIECES);
  const missing = kinds.flatMap((piece) => Array(Math.max(0, STARTING_PIECES[piece] - count(symbolFor(piece, opponent)))).fill(piece));
  const material = (owner) => kinds.reduce((sum, piece) => sum + MATERIAL_VALUES[piece] * count(symbolFor(piece, owner)), 0);
  return { missing, opponent, lead: material(color) - material(opponent) };
}

function formatClock(seconds) {
  if (seconds === undefined) return null;
  const whole = Math.floor(seconds);
  const pad = (value) => String(value).padStart(2, "0");
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor(whole / 60) % 60;
  if (hours) return `${hours}:${pad(minutes)}:${pad(whole % 60)}`;
  return seconds < 20 ? `${minutes}:${seconds.toFixed(1).padStart(4, "0")}` : `${minutes}:${pad(whole % 60)}`;
}

function clockFor(color) {
  const { plies } = state.timeline;
  for (let index = state.ply - 1; index >= 0; index -= 1) {
    if (plies[index].color === color) return formatClock(state.game.clocks[index]);
  }
  const first = plies.findIndex((ply) => ply.color === color);
  return formatClock(state.game.clocks[first]);
}

function playerAvatar({ avatar }, color) {
  const placeholder = () => h("img", { class: "player-avatar is-piece", src: pieceImage(color, "p"), alt: "" });
  if (!avatar) return placeholder();
  return h("img", { class: "player-avatar", src: avatar, alt: "", on: { error: ({ target }) => target.replaceWith(placeholder()) } });
}

function renderPlayer(container, color) {
  const player = color === "w" ? state.game.white : state.game.black;
  const { missing, opponent, lead } = capturedPieces(color);
  const clock = clockFor(color);
  container.replaceChildren(
    playerAvatar(player, color),
    h(
      "div",
      {},
      h(
        "div",
        { class: "player-name" },
        player.title ? h("span", { class: "player-title" }, player.title) : null,
        player.name,
        player.rating ? h("small", {}, player.rating) : null,
      ),
      h(
        "div",
        { class: "player-captures" },
        missing.map((piece, index) => h("img", { class: index > 0 && missing[index - 1] !== piece && "starts-group", src: pieceImage(opponent, piece), alt: "" })),
        lead > 0 ? h("span", {}, `+${lead}`) : null,
      ),
    ),
    ...(clock ? [h("div", { class: `player-clock${color === "w" ? " is-white" : ""}` }, clock)] : []),
  );
}

function scoreChip(score) {
  return h("span", { class: `score${whiteWinChance(score) < 0.5 ? " is-black" : ""}` }, formatScore(score));
}

function renderEvaluationBar(evaluation) {
  const bar = byId("evaluation-bar");
  const label = bar.querySelector("span");
  const chance = evaluation ? whiteWinChance(evaluation.score) : 0.5;
  const isWhiteAhead = chance >= 0.5;
  bar.classList.toggle("is-flipped", state.flipped);
  bar.style.setProperty("--share", Math.max(0.03, Math.min(0.97, chance)));
  label.textContent = evaluation ? formatShortScore(evaluation.score) : "";
  label.className = `${isWhiteAhead === state.flipped ? "is-top" : ""}${isWhiteAhead ? "" : " is-light"}`;
}

function renderLines(evaluation) {
  const fen = currentFen();
  const rows = (evaluation?.lines ?? []).map(({ score, pv }) => {
    const chess = new Chess(fen);
    const shown = pv.slice(0, DISPLAYED_PV_LENGTH);
    const buttons = shown.map((uci, index) => {
      const move = chess.move(parseUci(uci));
      return h("button", { type: "button", on: { click: () => extendVariation(shown.slice(0, index + 1)) } }, move.san);
    });
    return h("div", { class: "line" }, scoreChip(score), buttons);
  });
  byId("lines").replaceChildren(...rows);
}

function coachContent(evaluation) {
  if (isInVariation()) {
    const played = state.variation.map(({ san }) => san).join(" ");
    const best = evaluation?.lines[0]?.pv[0];
    const reply = best ? t("strongestReply", toSan(currentFen(), best)) : t(evaluation ? "gameOver" : "thinking");
    return { icon: APP_ICON, title: played, text: reply };
  }
  if (state.progress) {
    const { completed, total } = state.progress;
    return { icon: APP_ICON, title: t("analyzing"), text: t("analyzingProgress", completed, total) };
  }
  if (!currentMove()) {
    return { icon: APP_ICON, title: t("ready"), text: state.report.opening ?? t("readyHint") };
  }
  const context = moveContext(state.ply - 1);
  return { icon: classificationIcon(context.move.classification), tone: CLASSIFICATIONS[context.move.classification].color, ...describeMove(context) };
}

function renderCoach(evaluation) {
  const { icon, tone, title, text } = coachContent(evaluation);
  document.querySelector(".coach").style.setProperty("--tone", tone ?? "transparent");
  byId("coach-icon").src = icon;
  byId("coach-title").textContent = title;
  byId("coach-text").textContent = text;
  const chip = byId("coach-score");
  chip.hidden = !evaluation;
  if (evaluation) {
    chip.className = scoreChip(evaluation.score).className;
    chip.textContent = formatScore(evaluation.score);
  }
  const move = currentMove();
  const canBrowse = !state.progress && !isInVariation();
  byId("show-best").hidden = !canBrowse || !move || !IMPROVABLE.has(move.classification);
  byId("next-moment").hidden = !canBrowse || nextKeyMoment() === null;
  byId("start-over").hidden = !canBrowse || nextKeyMoment() !== null || state.ply === 0;
  byId("leave-variation").hidden = !isInVariation();
}

function renderEvaluation() {
  const evaluation = currentEvaluation();
  renderEvaluationBar(evaluation);
  renderLines(evaluation);
  renderCoach(evaluation);
  if (isInVariation()) board.arrow = bestAlternativeArrow();
}

function renderMoveList() {
  const { plies, fens } = state.timeline;
  const isBlackFirst = plies[0].color === "b";
  const firstNumber = Number(fens[0].split(" ")[5]);
  const slots = isBlackFirst ? [null, ...plies.keys()] : [...plies.keys()];
  const button = (index) => {
    if (index === null || index === undefined) return h("span", {}, index === null ? "…" : "");
    const classification = state.report?.moves[index].classification;
    const isListed = LISTED_ICONS.has(classification);
    return h(
      "button",
      {
        type: "button",
        dataset: { ply: index + 1 },
        style: isListed
          ? { "--move-icon": `url(${classificationIcon(classification)})`, "--move-color": CLASSIFICATIONS[classification].color }
          : {},
        on: { click: () => goTo(index + 1) },
      },
      plies[index].san,
    );
  };
  const rows = Array.from({ length: Math.ceil(slots.length / 2) }, (_, row) =>
    h("li", {}, `${firstNumber + row}.`, button(slots[row * 2]), button(slots[row * 2 + 1])),
  );
  byId("move-list").replaceChildren(...rows);
}

function markCurrentMove() {
  byId("move-list").querySelector("[aria-current]")?.removeAttribute("aria-current");
  const active = byId("move-list").querySelector(`[data-ply="${state.ply}"]`);
  active?.setAttribute("aria-current", "true");
  active?.scrollIntoView({ block: "nearest" });
  byId("opening").textContent = state.report?.moves[Math.max(0, state.ply - 1)].opening ?? "";
}

function jumpToNext(color, classification) {
  const matches = state.report.moves.flatMap((move, index) =>
    move.color === color && move.classification === classification ? [index + 1] : [],
  );
  goTo(matches.find((ply) => ply > state.ply) ?? matches[0]);
}

function renderSummary() {
  const { game, report } = state;
  const accuracy = (color) => {
    const value = report?.accuracy[color];
    const text = value === null || value === undefined ? "–" : value.toFixed(1);
    const { name } = color === "w" ? game.white : game.black;
    return h("div", { class: `accuracy${color === "w" ? " is-white" : ""}` }, h("span", {}, name), h("strong", {}, text), h("small", {}, t("accuracy")));
  };
  const countButton = (color, classification) => {
    const count = report?.moves.filter((move) => move.color === color && move.classification === classification).length ?? 0;
    return h(
      "button",
      {
        type: "button",
        disabled: count === 0,
        "aria-label": `${classificationLabel(classification)}, ${t(color === "w" ? "white" : "black")}: ${count}`,
        on: { click: () => jumpToNext(color, classification) },
      },
      String(count),
    );
  };
  const rows = Object.entries(CLASSIFICATIONS).map(([classification, { color }]) =>
    h(
      "div",
      { class: "summary-row", style: { "--count-color": color } },
      h("span", {}, classificationLabel(classification)),
      countButton("w", classification),
      h("img", { src: classificationIcon(classification), alt: "", width: 20, height: 20 }),
      countButton("b", classification),
    ),
  );
  byId("summary").replaceChildren(
    h("div", { class: "accuracies" }, accuracy("w"), accuracy("b")),
    ...rows,
  );
}

function renderReport() {
  renderMoveList();
  renderSummary();
  renderGraph();
}

function renderGraph() {
  graph.render({ evaluations: state.evaluations, moves: state.report?.moves, plies: state.timeline.plies });
}

function renderLichessLink() {
  const mainLine = state.timeline.plies.map(({ san }) => san);
  const variation = state.variation.map(({ san }) => san);
  byId("lichess").href = lichessUrl({
    startFen: state.game.startFen,
    sans: isInVariation() ? [...mainLine.slice(0, state.ply), ...variation] : mainLine,
    ply: state.ply + variation.length,
    fen: currentFen(),
    orientation: state.flipped ? "b" : "w",
  });
}

function render() {
  renderBoard();
  renderLichessLink();
  renderPlayer(byId("player-top"), state.flipped ? "w" : "b");
  renderPlayer(byId("player-bottom"), state.flipped ? "b" : "w");
  renderEvaluation();
  markCurrentMove();
  graph.moveCursor(state.ply);
}

function renderProgress() {
  const bar = byId("progress");
  bar.hidden = !state.progress;
  if (!state.progress) return;
  const share = state.progress.completed / state.progress.total;
  bar.firstElementChild.style.setProperty("--value", share);
  bar.setAttribute("aria-valuenow", Math.round(share * 100));
}

function selectTab(name) {
  for (const tab of document.querySelectorAll("[role=tab]")) {
    const isSelected = tab.dataset.tab === name;
    tab.setAttribute("aria-selected", String(isSelected));
    byId(tab.dataset.tab).hidden = !isSelected;
  }
  if (name === "moves") markCurrentMove();
}

function finishAnalysis(evaluations) {
  state.progress = null;
  state.evaluations = evaluations;
  state.report = buildReport({ timeline: state.timeline, evaluations, openings });
  renderProgress();
  renderReport();
  render();
  startLiveAnalysis();
}

async function analyze(preset) {
  analysis?.abort();
  liveEngine?.cancel();
  const controller = new AbortController();
  analysis = controller;

  const { game, timeline } = state;
  const cached = await loadEvaluations(game.key, preset);
  if (controller.signal.aborted) return;
  if (cached) {
    finishAnalysis(cached);
    return;
  }

  Object.assign(state, {
    report: null,
    live: null,
    evaluations: new Array(timeline.fens.length).fill(null),
    progress: { completed: 0, total: timeline.fens.length },
  });
  renderProgress();
  renderReport();
  render();

  try {
    const evaluations = await evaluatePositions({
      game,
      timeline,
      preset,
      signal: controller.signal,
      onProgress({ evaluations: partial, completed, total }) {
        if (controller.signal.aborted) return;
        state.evaluations = partial;
        state.progress = { completed, total };
        renderProgress();
        renderGraph();
        renderEvaluation();
      },
    });
    await saveEvaluations(game.key, preset, evaluations);
    finishAnalysis(evaluations);
  } catch (error) {
    if (!controller.signal.aborted) showNotice(t("analysisFailed"), error.message);
  }
}

function showNotice(title, text) {
  byId("review").hidden = true;
  const notice = byId("notice");
  notice.hidden = false;
  notice.querySelector("h1").textContent = title;
  notice.querySelector("p").textContent = text;
}

function bindControls() {
  const actions = {
    first: () => goTo(0),
    previous: () => step(-1),
    play: toggleAutoplay,
    next: () => step(1),
    last: () => goTo(state.timeline.plies.length),
    flip: toggleOrientation,
  };
  const keys = { ArrowLeft: "previous", ArrowRight: "next", ArrowUp: "first", ArrowDown: "last", " ": "play", f: "flip" };
  const perform = (name) => {
    if (name !== "play" && name !== "flip") stopAutoplay();
    actions[name]();
  };
  for (const button of document.querySelectorAll("[data-action]")) {
    button.addEventListener("click", () => perform(button.dataset.action));
  }
  document.addEventListener("keydown", (event) => {
    const name = keys[event.key];
    const isTyping = event.target.matches("select, input, textarea");
    const activatesButton = event.key === " " && event.target.matches("button, a");
    if (!name || isTyping || activatesButton || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    perform(name);
  });
  for (const tab of document.querySelectorAll("[role=tab]")) tab.addEventListener("click", () => selectTab(tab.dataset.tab));
  byId("show-best").addEventListener("click", showBestMove);
  byId("next-moment").addEventListener("click", () => goTo(nextKeyMoment()));
  byId("start-over").addEventListener("click", () => goTo(0));
  byId("leave-variation").addEventListener("click", () => goTo(state.ply));
}

async function bindPreset() {
  const saved = await loadSetting("preset", DEFAULT_PRESET);
  const select = byId("preset");
  select.append(...Object.keys(PRESETS).map((value) => h("option", { value }, presetLabel(value))));
  select.value = saved;
  select.addEventListener("change", () => {
    saveSetting("preset", select.value);
    analyze(select.value);
    select.blur();
  });
  return saved;
}

async function start() {
  const key = new URLSearchParams(location.search).get("game");
  const game = key && (await loadGame(key));
  if (!game) {
    showNotice(t("gameMissing"), t("gameMissingHint"));
    return;
  }
  if (game.moves.length === 0) {
    showNotice(t("gameEmpty"), t("gameEmptyHint"));
    return;
  }

  await applyBoardTheme(await loadSetting("theme", null));
  state.game = game;
  state.timeline = buildTimeline(game);
  state.flipped = game.orientation === "b";
  board.flipped = state.flipped;
  document.title = `${game.white.name} – ${game.black.name} · FreeAnalysis`;
  byId("review").hidden = false;
  selectTab("summary");
  bindControls();

  const [preset, loadedOpenings] = await Promise.all([bindPreset(), loadOpenings()]);
  openings = loadedOpenings;
  await analyze(preset);
}

localizeDocument();
start().catch((error) => showNotice(t("gameUnreadable"), error.message));
