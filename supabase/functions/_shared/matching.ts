import type { Fruit, FruitAttributes, FruitPreferences } from "./generateFruit.ts";

export type StoredFruit = Fruit & { id: string };

export type PreferenceCheck = {
  trait: keyof FruitPreferences;
  wanted: NonNullable<FruitPreferences[keyof FruitPreferences]>;
  actual: FruitAttributes[keyof FruitAttributes];
  status: "met" | "unmet" | "unknown";
};

export type Direction = {
  score: number;
  checks: PreferenceCheck[];
};

export type Candidate = {
  fruit: StoredFruit;
  incomingFit: Direction;
  partnerFit: Direction;
  mutualScore: number;
};

export const minimumDirectionalFit = 0.6;

export function preferenceFit(preferences: FruitPreferences, attributes: FruitAttributes): Direction {
  const checks: PreferenceCheck[] = [];
  for (const trait of Object.keys(preferences) as (keyof FruitPreferences)[]) {
    const wanted = preferences[trait];
    if (wanted === undefined) continue;
    const actual = attributes[trait];

    let status: PreferenceCheck["status"];
    if (actual == null) {
      status = "unknown";
    } else if (typeof wanted === "object" && !Array.isArray(wanted)) {
      const inRange = typeof actual === "number" &&
        (wanted.min === undefined || actual >= wanted.min) &&
        (wanted.max === undefined || actual <= wanted.max);
      status = inRange ? "met" : "unmet";
    } else {
      const matches = Array.isArray(wanted)
        ? wanted.some((value) => value === actual)
        : wanted === actual;
      status = matches ? "met" : "unmet";
    }
    checks.push({ trait, wanted, actual, status });
  }

  const met = checks.filter((check) => check.status === "met").length;
  return { score: checks.length === 0 ? 1 : met / checks.length, checks };
}

export function rankCandidates(incoming: Fruit, pool: StoredFruit[]): Candidate[] {
  return pool.filter((fruit) => fruit.type !== incoming.type).map((fruit) => {
    const incomingFit = preferenceFit(incoming.preferences, fruit.attributes);
    const partnerFit = preferenceFit(fruit.preferences, incoming.attributes);
    const total = incomingFit.score + partnerFit.score;
    const mutualScore = total === 0 ? 0 : 2 * incomingFit.score * partnerFit.score / total;
    return { fruit, incomingFit, partnerFit, mutualScore };
  }).sort((a, b) =>
    Number(qualifies(b)) - Number(qualifies(a)) ||
    b.mutualScore - a.mutualScore ||
    a.fruit.id.localeCompare(b.fruit.id)
  );
}

export function qualifies(candidate: Candidate): boolean {
  return candidate.incomingFit.score >= minimumDirectionalFit &&
    candidate.partnerFit.score >= minimumDirectionalFit;
}
