import { assertEquals, assertStringIncludes } from "std/assert";
import type { Fruit } from "./generateFruit.ts";
import { rankCandidates } from "./matching.ts";
import { completeNotification, notificationReasons } from "./notification-copy.ts";

const apple: Fruit = {
  type: "apple",
  attributes: { size: 7, weight: 155, hasStem: true, hasLeaf: false, hasWorm: false, shineFactor: "shiny", hasChemicals: false },
  preferences: { weight: { min: 180, max: 200 }, hasStem: true, shineFactor: ["extraShiny"], hasLeaf: false },
};
const orange: Fruit = {
  type: "orange",
  attributes: { ...apple.attributes, weight: 188, hasLeaf: null, shineFactor: "extraShiny" },
  preferences: { hasChemicals: false },
};

Deno.test("match reasons include only verified preferences from the recipient's side", () => {
  const ranked = rankCandidates(apple, [{ ...orange, id: "fruit:orange" }]);
  const reasons = notificationReasons({ ranked, matched: true, candidateCount: 1 });
  assertEquals(reasons, {
    incoming: [
      "Their weight of 188 g is within your preferred range of 180–200 g.",
      "They have the stem you wanted.",
      "Their extra shiny finish fits your preference.",
    ],
    partner: ["They're free of chemical treatment, as you wanted."],
  });
});

Deno.test("notifications repair generic replies and old internal labels without duplicating evidence", () => {
  const reasons = ["They have the stem you wanted."];
  const repaired = completeNotification("Your preference for hasStem was met. You matched with an orange!", reasons);
  assertEquals(repaired, "Your preference for stem was met. You matched with an orange! They have the stem you wanted.");
  assertEquals(completeNotification(repaired, reasons), repaired);
  assertStringIncludes(
    completeNotification("You matched with an orange!", reasons),
    "They have the stem you wanted.",
  );
});

Deno.test("open preferences have a reason without inventing a trait", () => {
  const ranked = rankCandidates({ ...apple, preferences: {} }, [{ ...orange, id: "fruit:orange" }]);
  const reasons = notificationReasons({ ranked, matched: true, candidateCount: 1 });
  assertEquals(reasons.incoming, ["You left your preferences open, and you met all of your partner’s preferences."]);
});
