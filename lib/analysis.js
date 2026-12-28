import { playerAccuracy, moveAccuracy } from "./accuracy.js";
import { classifyMove, moveLoss } from "./classification.js";
import { runOnPool } from "./engine.js";
import { PRESETS } from "./presets.js";
import { whiteWinChance } from "./score.js";

const COMPARED_LINES = 2;
const STORED_PV_LENGTH = 12;

const turnOf = (fen) => fen.split(" ")[1];

function toEvaluation({ depth, lines }) {
  const trimmed = lines.map(({ score, pv }) => ({ score, pv: pv.slice(0, STORED_PV_LENGTH) }));
  return { depth, lines: trimmed, score: trimmed[0].score };
}

export async function evaluatePositions({ game, timeline, preset, onProgress, signal }) {
  const { fens, finalScore } = timeline;
  const evaluations = new Array(fens.length).fill(null);
  if (finalScore) evaluations[fens.length - 1] = { depth: 0, lines: [], score: finalScore };

  const jobs = fens.flatMap((fen, index) =>
    evaluations[index]
      ? []
      : [{
          index,
          request: {
            startFen: game.startFen,
            moves: game.moves.slice(0, index),
            turn: turnOf(fen),
            limit: PRESETS[preset].limit,
            multiPv: COMPARED_LINES,
          },
        }],
  );

  let completed = 0;
  await runOnPool(jobs, {
    signal,
    onResult(index, result) {
      evaluations[index] = toEvaluation(result);
      completed += 1;
      onProgress({ evaluations, completed, total: jobs.length });
    },
  });
  return evaluations;
}

export function buildReport({ timeline, evaluations, openings }) {
  const { fens, plies } = timeline;
  const { isBook, openingNames } = openings.trace(fens);
  let previousLoss = 0;

  const moves = plies.map((ply, index) => {
    const context = {
      ply,
      before: evaluations[index],
      after: evaluations[index + 1],
      fenBefore: fens[index],
      fenAfter: fens[index + 1],
      isBook: isBook(index),
      previousLoss,
    };
    const loss = moveLoss(context);
    previousLoss = loss;
    return {
      ...ply,
      loss,
      accuracy: moveAccuracy(loss),
      classification: classifyMove(context),
      opening: openingNames[index],
    };
  });

  const winChances = evaluations.map(({ score }) => whiteWinChance(score));
  return {
    moves,
    opening: openingNames.at(-1) ?? null,
    accuracy: {
      w: playerAccuracy("w", moves, winChances),
      b: playerAccuracy("b", moves, winChances),
    },
  };
}
