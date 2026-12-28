import { Chess } from "../vendor/chess.js/chess.js";
import { classificationVerdict, t } from "../lib/i18n.js";
import { captureGain, pieceValue } from "../lib/material.js";
import { mateDistanceFor } from "../lib/score.js";
import { parseUci } from "../lib/timeline.js";
import { figurine } from "../ui/dom.js";

const NOTABLE_MATERIAL = 2;
const PUNISHABLE = new Set(["inaccuracy", "mistake", "blunder", "miss"]);

export function toSan(fen, uci) {
  return new Chess(fen).move(parseUci(uci)).san;
}

function consequence({ move, after, fenAfter }) {
  const mateAgainst = mateDistanceFor(after.score, move.color);
  if (mateAgainst < 0) return t("coachAllowsMate", -mateAgainst);
  const reply = after.lines[0]?.pv[0];
  const materialLost = reply ? captureGain(fenAfter, parseUci(reply)) - pieceValue(move.captured) : 0;
  if (materialLost >= NOTABLE_MATERIAL) {
    return t("coachLosesMaterial", figurine(toSan(fenAfter, reply)));
  }
  return t("coachLosesChance", Math.round(move.loss * 100));
}

function improvement({ move, before, fenBefore }) {
  const best = figurine(toSan(fenBefore, before.lines[0].pv[0]));
  const missedMate = mateDistanceFor(before.score, move.color);
  return missedMate > 0 ? t("coachMissedMate", best, missedMate) : t("coachBetter", best);
}

function explain(context) {
  const { move, before, after } = context;
  if (after.score.type === "checkmate") return t("coachCheckmate");
  switch (move.classification) {
    case "brilliant":
      return t("coachSacrifice");
    case "great":
      return t("coachOnlyMove");
    case "book":
      return move.opening ?? t("coachTheory");
    case "forced":
      return t("coachForced");
    case "best": {
      const mate = mateDistanceFor(after.score, move.color);
      return mate > 0 ? t("coachForcesMate", mate) : t("coachAgrees");
    }
    default:
      return PUNISHABLE.has(move.classification)
        ? `${consequence(context)} ${improvement(context)}`
        : t("coachSlightlyBetter", figurine(toSan(context.fenBefore, before.lines[0].pv[0])));
  }
}

export function describeMove(context) {
  const { move } = context;
  return {
    title: classificationVerdict(move.classification, figurine(move.san)),
    text: explain(context),
  };
}
