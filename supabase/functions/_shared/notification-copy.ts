import type { ShineFactor } from "./generateFruit.ts";
import type { MatchRun } from "./match-data.ts";
import type { Direction, PreferenceCheck } from "./matching.ts";

const shineNames: Record<ShineFactor, string> = {
  dull: "matte",
  neutral: "standard",
  shiny: "shiny",
  extraShiny: "extra shiny",
};

const attributeLabels: Record<string, string> = {
  hasstem: "stem",
  hasleaf: "leaf",
  hasworm: "worms",
  shinefactor: "shine",
  haschemicals: "chemical treatment",
  extrashiny: "extra shiny",
};

function satisfiedPreference({ trait, wanted, actual }: PreferenceCheck): string {
  switch (trait) {
    case "size":
    case "weight": {
      const unit = trait === "weight" ? " g" : "";
      const value = `${actual}${unit}`;
      if (typeof wanted === "object" && !Array.isArray(wanted)) {
        const { min, max } = wanted;
        if (min !== undefined && max !== undefined) {
          return `Their ${trait} of ${value} is within your preferred range of ${min}–${max}${unit}.`;
        }
        if (min !== undefined) {
          return `Their ${trait} of ${value} meets your minimum of ${min}${unit}.`;
        }
        if (max !== undefined) {
          return `Their ${trait} of ${value} is at or below your limit of ${max}${unit}.`;
        }
      }
      return `Their ${trait} of ${value} fits your preference.`;
    }
    case "hasStem":
      return actual ? "They have the stem you wanted." : "They're stemless, as you wanted.";
    case "hasLeaf":
      return actual ? "They have the leaf you wanted." : "They're leafless, as you wanted.";
    case "hasWorm":
      return actual ? "They have a worm, as you requested." : "They're worm-free, as you wanted.";
    case "hasChemicals":
      return actual
        ? "They have been treated with chemicals, as you requested."
        : "They're free of chemical treatment, as you wanted.";
    case "shineFactor":
      return `Their ${shineNames[actual as ShineFactor]} finish fits your preference.`;
  }
}

function matchReasons(fit: Direction, reverseFit: Direction): string[] {
  const reasons = fit.checks.filter(({ status }) => status === "met").map(satisfiedPreference);
  if (reasons.length > 0) return reasons;

  const total = reverseFit.checks.length;
  if (total === 0) return ["You both left your preferences open."];
  const satisfied = reverseFit.checks.filter(({ status }) => status === "met").length;
  const coverage = satisfied === total ? "all" : `${satisfied} of ${total}`;
  return [`You left your preferences open, and you met ${coverage} of your partner’s preferences.`];
}

export function notificationReasons(run: Pick<MatchRun, "ranked" | "matched" | "candidateCount">) {
  const best = run.ranked[0];
  if (run.matched && best) {
    return {
      incoming: matchReasons(best.incomingFit, best.partnerFit),
      partner: matchReasons(best.partnerFit, best.incomingFit),
    };
  }
  return {
    incoming: [run.candidateCount
      ? "None of the candidates met enough preferences on both sides."
      : "There are no potential partners in the pool yet."],
    partner: [],
  };
}

export function completeNotification(message: string, reasons: string[]): string {
  const readable = message.trim().replace(
    /\b(?:hasStem|hasLeaf|hasWorm|shineFactor|hasChemicals|extraShiny)\b/gi,
    (field) => attributeLabels[field.toLowerCase()],
  );
  const normalized = readable.toLowerCase().replace(/’/g, "'");
  if (!reasons.length || reasons.some((reason) => normalized.includes(reason.toLowerCase().replace(/’/g, "'")))) {
    return readable;
  }
  const punctuation = /[.!?]$/.test(readable) ? "" : ".";
  return readable ? `${readable}${punctuation} ${reasons[0]}` : reasons[0];
}
