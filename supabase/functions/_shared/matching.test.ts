import { assertEquals } from "std/assert";
import type { Fruit } from "./generateFruit.ts";
import { preferenceFit, qualifies, rankCandidates } from "./matching.ts";

const apple: Fruit = {
  type: "apple",
  attributes: { size: 7, weight: null, hasStem: true, hasLeaf: false, hasWorm: false, shineFactor: "shiny", hasChemicals: null },
  preferences: { size: { min: 7, max: 9 }, hasWorm: false, shineFactor: ["shiny", "extraShiny"] },
};

Deno.test("score handles inclusive bounds, explicit false, enums and unknowns", () => {
  const fit = preferenceFit({ ...apple.preferences, weight: { min: 150 } }, apple.attributes);
  assertEquals(fit.score, 0.75);
  assertEquals(fit.checks.map(({ status }) => status), ["met", "met", "met", "unknown"]);
  assertEquals(preferenceFit({}, apple.attributes).score, 1);
  assertEquals(preferenceFit({ size: { max: 6 } }, apple.attributes).score, 0);
});

Deno.test("ranking checks reciprocity and excludes same-type fruit", () => {
  const oneSided = { ...apple, type: "orange" as const, id: "fruit:one", preferences: { weight: { min: 150 } } };
  const mutual = { ...apple, type: "orange" as const, id: "fruit:two", preferences: { hasStem: true } };
  const ranked = rankCandidates(apple, [oneSided, mutual, { ...apple, id: "fruit:three" }]);
  assertEquals(ranked.map(({ fruit }) => fruit.id), ["fruit:two", "fruit:one"]);
  assertEquals(ranked.map(qualifies), [true, false]);
  assertEquals(ranked.map(({ mutualScore }) => mutualScore), [1, 0]);
});
