import { assertEquals, assertStringIncludes } from "std/assert";
import type { Fruit } from "./generateFruit.ts";
import { rankCandidates } from "./matching.ts";
import { formatSavedNotification, notificationContexts, renderNotification } from "./notification-copy.ts";

const apple: Fruit = {
  type: "apple",
  attributes: { size: 7, weight: 155, hasStem: true, hasLeaf: false, hasWorm: false, shineFactor: "shiny", hasChemicals: false },
  preferences: { weight: { min: 180, max: 200 }, hasStem: true, shineFactor: ["extraShiny"], hasWorm: false, hasLeaf: false },
};
const orange: Fruit = {
  type: "orange",
  attributes: { ...apple.attributes, weight: 188, hasLeaf: null, shineFactor: "extraShiny" },
  preferences: { hasChemicals: false },
};
const ranked = rankCandidates(apple, [{ ...orange, id: "fruit:orange" }]);
const { incoming, partner } = notificationContexts({ incoming: apple, ranked, matched: true, candidateCount: 1 });

Deno.test("the prompt receives all four verified facts and separate scores for each fruit", () => {
  assertEquals(incoming.verifiedPartnerTraits.map(({ phrase }) => phrase), ["188 g", "a stem", "an extra shiny finish", "worm-free"]);
  assertEquals(incoming.preferenceFit, { met: 4, total: 5, percent: 80 });
  assertEquals(partner?.verifiedPartnerTraits.map(({ phrase }) => phrase), ["free of chemical treatment"]);
  assertEquals(partner?.preferenceFit, { met: 1, total: 1, percent: 100 });
  assertEquals(incoming.mutualCompatibility, 89);
  assertEquals(partner?.mutualCompatibility, 89);
});

Deno.test("complete model prose is returned intact, including when read from history", () => {
  const opening = "I found an orange I think you'll get along with!";
  const explanation = "Your match comes in at 188 g, right in your preferred range, and is worm-free, with a stem and an extra shiny finish. That covers 80% of your preferences, with 89% mutual compatibility overall.";
  const message = renderNotification({ opening, explanation }, incoming);
  assertEquals(message, `${opening}\n\n${explanation}`);
  assertEquals(formatSavedNotification(message, incoming), message);
});

Deno.test("an incomplete or incorrectly scored model explanation is replaced rather than extended", () => {
  const opening = "I found an orange for you!";
  const fallback = "Your match weighs 188 g within your preferred range of 180–200, has a stem, has an extra shiny finish, and is worm-free. That covers 4 of your 5 stated preferences (80%). Together, you scored 89% for mutual compatibility.";
  for (const explanation of [
    "Your match is worm-free. They met 80% of your preferences, with 89% mutual compatibility.",
    "Your match weighs 188 g, has a stem, has an extra shiny finish, and is worm-free. Your preference fit is 89%, with 80% mutual compatibility.",
    "Your match weighs 188 g, has a stem, and has an extra shiny finish, as you wanted. They're worm-free, as you wanted. They meet 80% of your preferences, with 89% mutual compatibility.",
    "You weigh 188 g, have a stem and an extra shiny finish, and are worm-free. They meet 80% of your preferences, with 89% mutual compatibility.",
  ]) {
    assertEquals(renderNotification({ opening, explanation }, incoming), `${opening}\n\n${fallback}`);
  }
});

Deno.test("notification rejects a trait from the other recipient's evidence", () => {
  const opening = "I found an orange for you!";
  const explanation = "Your match weighs 188 g, has a stem and an extra shiny finish, is worm-free, and is free of chemical treatment. They meet 80% of your preferences, with 89% mutual compatibility.";
  const output = renderNotification({ opening, explanation }, incoming, partner);
  assertEquals(output.includes("free of chemical treatment"), false);
  assertStringIncludes(output, "4 of your 5 stated preferences (80%)");
});

Deno.test("old transcripts display the combined explanation instead of raw labels", () => {
  const message = formatSavedNotification("Your preference for hasStem was met.", incoming);
  assertStringIncludes(message, "has a stem, has an extra shiny finish, and is worm-free");
  assertEquals(message.includes("hasStem"), false);
});

Deno.test("open preferences and no-match messages do not invent directional or match scores", () => {
  const openApple = { ...apple, preferences: {} };
  const open = notificationContexts({
    incoming: openApple,
    ranked: rankCandidates(openApple, [{ ...orange, id: "fruit:orange" }]),
    matched: true,
    candidateCount: 1,
  });
  assertEquals(open.incoming.preferenceFit, null);
  assertEquals(open.incoming.verifiedPartnerTraits, []);
  const noMatch = notificationContexts({ incoming: apple, ranked: [], matched: false, candidateCount: 0 });
  assertEquals(renderNotification({ opening: "", explanation: "" }, noMatch.incoming),
    "We didn't find a match this round.\n\nThere are no potential partners in the pool yet.");
  assertEquals(noMatch.partner, null);
});
