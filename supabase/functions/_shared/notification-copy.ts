import type { FruitType, ShineFactor } from "./generateFruit.ts";
import type { MatchRun } from "./match-data.ts";
import type { Direction, PreferenceCheck } from "./matching.ts";

type VerifiedFact = {
  predicate: string;
  phrase: string;
};

export type NotificationContext = {
  recipient: FruitType;
  matchedWith: FruitType | null;
  verifiedPartnerTraits: VerifiedFact[];
  preferenceFit: { met: number; total: number; percent: number } | null;
  mutualCompatibility: number | null;
  noMatchReason?: string;
};

export type NotificationDraft = {
  opening: string;
  explanation: string;
};

const shineFacts: Record<ShineFactor, string> = {
  dull: "a matte finish",
  neutral: "a neutral shine",
  shiny: "a shiny finish",
  extraShiny: "an extra shiny finish",
};

const internalAttributes = /\b(?:hasStem|hasLeaf|hasWorm|shineFactor|hasChemicals|extraShiny)\b/i;
const list = new Intl.ListFormat("en", { type: "conjunction" });

function satisfiedFact({ trait, wanted, actual }: PreferenceCheck): VerifiedFact {
  switch (trait) {
    case "size":
    case "weight": {
      const phrase = trait === "weight" ? `${actual} g` : `size of ${actual}`;
      const measurement = trait === "weight" ? `weighs ${phrase}` : `has a ${phrase}`;
      const range = typeof wanted === "object" && !Array.isArray(wanted) ? wanted : {};
      if (range.min !== undefined && range.max !== undefined) {
        return { predicate: `${measurement} within your preferred range of ${range.min}–${range.max}`, phrase };
      }
      if (range.min !== undefined) {
        return { predicate: `${measurement} (your minimum was ${range.min})`, phrase };
      }
      if (range.max !== undefined) {
        return { predicate: `${measurement} (your limit was ${range.max})`, phrase };
      }
      return { predicate: measurement, phrase };
    }
    case "hasStem":
      return actual ? { predicate: "has a stem", phrase: "a stem" } : { predicate: "is stemless", phrase: "stemless" };
    case "hasLeaf":
      return actual ? { predicate: "has a leaf", phrase: "a leaf" } : { predicate: "is leafless", phrase: "leafless" };
    case "hasWorm":
      return actual ? { predicate: "has a worm", phrase: "a worm" } : { predicate: "is worm-free", phrase: "worm-free" };
    case "hasChemicals":
      return actual
        ? { predicate: "has been treated with chemicals", phrase: "treated with chemicals" }
        : { predicate: "is free of chemical treatment", phrase: "free of chemical treatment" };
    case "shineFactor": {
      const phrase = shineFacts[actual as ShineFactor];
      return { predicate: `has ${phrase}`, phrase };
    }
  }
}

function matchedContext(
  recipient: FruitType,
  matchedWith: FruitType,
  fit: Direction,
  mutualScore: number,
): NotificationContext {
  const verifiedPartnerTraits = fit.checks.filter(({ status }) => status === "met").map(satisfiedFact);
  return {
    recipient,
    matchedWith,
    verifiedPartnerTraits,
    preferenceFit: fit.checks.length ? {
      met: verifiedPartnerTraits.length,
      total: fit.checks.length,
      percent: Math.round(fit.score * 100),
    } : null,
    mutualCompatibility: Math.round(mutualScore * 100),
  };
}

export function notificationContexts(
  run: Pick<MatchRun, "ranked" | "matched" | "candidateCount"> & { incoming: { type: FruitType } },
) {
  const type = run.incoming.type;
  const best = run.ranked[0];
  if (run.matched && best) {
    return {
      incoming: matchedContext(type, best.fruit.type, best.incomingFit, best.mutualScore),
      partner: matchedContext(best.fruit.type, type, best.partnerFit, best.mutualScore),
    };
  }

  const incoming: NotificationContext = {
    recipient: type,
    matchedWith: null,
    verifiedPartnerTraits: [],
    preferenceFit: null,
    mutualCompatibility: null,
    noMatchReason: run.candidateCount
      ? "None of the candidates met enough preferences on both sides."
      : "There are no potential partners in the pool yet.",
  };
  return { incoming, partner: null };
}

function fallbackExplanation(context: NotificationContext): string {
  if (context.noMatchReason) return context.noMatchReason;

  const { verifiedPartnerTraits, preferenceFit, mutualCompatibility } = context;
  const summary = preferenceFit
    ? `Your match ${list.format(verifiedPartnerTraits.map(({ predicate }) => predicate))}. That covers ${preferenceFit.met} of your ${preferenceFit.total} stated ${preferenceFit.total === 1 ? "preference" : "preferences"} (${preferenceFit.percent}%).`
    : "You left your preferences open, so we could consider a wider range of partners.";
  return `${summary} Together, you scored ${mutualCompatibility}% for mutual compatibility.`;
}

function coversOutcome(explanation: string, context: NotificationContext, other: NotificationContext | null): boolean {
  const text = explanation.toLowerCase().replace(/\s+/g, " ").replace(/\bgrams\b/g, "g").replace(/\b(\d{1,3}) percent\b/g, "$1%");
  if (internalAttributes.test(text) || (text.match(/\bas you wanted\b/g)?.length ?? 0) > 1) return false;
  if (!explanation) return false;

  const percentages = [...text.matchAll(/\b(\d{1,3})\s*%/g)].map((match) => Number(match[1]));
  if (context.noMatchReason) {
    const reasonPhrase = context.noMatchReason.includes("pool") ? "potential partners" : "both sides";
    return percentages.length === 0 && text.includes(reasonPhrase);
  }

  const describesPartner = !context.preferenceFit || /^(?:your match|your partner|the apple|the orange)\b/.test(text);
  const expectedScores = context.preferenceFit
    ? [context.preferenceFit.percent, context.mutualCompatibility]
    : [context.mutualCompatibility];
  const includesPhrase = (phrase: string) => {
    const literal = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`\\b${literal}\\b`, "i").test(text);
  };
  const ownPhrases = new Set(context.verifiedPartnerTraits.map(({ phrase }) => phrase));
  const crossed = other?.verifiedPartnerTraits.some(({ phrase }) => !ownPhrases.has(phrase) && includesPhrase(phrase));
  return !crossed && describesPartner && percentages.length === expectedScores.length &&
    percentages.every((score, index) => score === expectedScores[index]) &&
    /\b(?:mutual|overall|together|compatibility)\b/.test(text) &&
    (context.preferenceFit ? /\bpreferences?\b/.test(text) : /\bpreferences?\b.*\bopen\b/.test(text)) &&
    context.verifiedPartnerTraits.every(({ phrase }) => includesPhrase(phrase));
}

function stripTrailingLabels(text: string): string {
  const footer = /(?:^|(?<=[.!?])\s+|\r?\n[ \t]*)(?:Message ends|Apple|Orange)[.!?]?(?:\s+(?:Message ends|Apple|Orange)[.!?]?)*$/i;
  return text.trim().replace(footer, "").trimEnd();
}

export function requireNotificationDraft(draft: NotificationDraft | null): NotificationDraft {
  const opening = stripTrailingLabels(draft?.opening ?? "");
  const explanation = stripTrailingLabels(draft?.explanation ?? "");
  if (!opening && !explanation) {
    throw new Error("The model returned an empty notification.");
  }
  return { opening, explanation };
}

export function outcomeOpenings(context: NotificationContext): string[] {
  const partner = context.matchedWith;
  return partner
    ? [`I found an ${partner} for you!`, `I found an ${partner} I think you'll get along with!`]
    : ["We didn't find a match this round.", "I couldn't find a suitable match for you this time."];
}

export function renderNotification(
  draft: NotificationDraft,
  context: NotificationContext,
  other: NotificationContext | null = null,
): string {
  const allowedOpenings = outcomeOpenings(context);
  const proposedOpening = stripTrailingLabels(draft.opening);
  const opening = allowedOpenings.includes(proposedOpening) ? proposedOpening : allowedOpenings[0];
  const explanation = stripTrailingLabels(draft.explanation);
  return `${opening}\n\n${coversOutcome(explanation, context, other) ? explanation : fallbackExplanation(context)}`;
}

export function formatSavedNotification(
  message: string,
  context: NotificationContext,
  other: NotificationContext | null = null,
): string {
  const [opening, ...explanation] = message.trim().split(/\n\s*\n/);
  return renderNotification({
    opening: explanation.length ? opening : "",
    explanation: explanation.join("\n\n"),
  }, context, other);
}
