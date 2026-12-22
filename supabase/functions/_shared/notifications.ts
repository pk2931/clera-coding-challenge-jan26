import { createOpenAI } from "@ai-sdk/openai";
import { generateText, Output } from "ai";
import { z } from "zod";
import { matchDatabase, type MatchRun } from "./match-data.ts";
import {
  notificationContexts,
  outcomeOpenings,
  renderNotification,
  requireNotificationDraft,
  type NotificationContext,
} from "./notification-copy.ts";

const messageSchema = z.object({
  opening: z.string().describe("One friendly sentence announcing the outcome to the recipient."),
  explanation: z.string().describe("One natural paragraph covering every verified preference and the supplied scores."),
});

export type ReadEnvironment = (name: string) => string | undefined;

export async function sendNotifications(run: MatchRun, getEnv: ReadEnvironment) {
  if (run.notificationStatus === "sent") return;

  const apiKey = getEnv("OPENAI_API_KEY");
  if (!apiKey) throw new Error("Set OPENAI_API_KEY to generate match messages.");

  const modelId = getEnv("OPENAI_MODEL");
  if (!modelId) throw new Error("Set OPENAI_MODEL to generate match messages.");

  const baseURL = getEnv("OPENAI_BASE_URL") || undefined;
  const useOpenRouter = baseURL && new URL(baseURL).hostname === "openrouter.ai";
  const openai = createOpenAI({
    apiKey,
    baseURL,
    fetch: useOpenRouter ? async (input, init) => {
      if (typeof init?.body !== "string") return fetch(input, init);
      const request = JSON.parse(init.body);
      // OpenRouter exposes reasoning control separately from OpenAI's chat options.
      return fetch(input, {
        ...init,
        body: JSON.stringify({ ...request, reasoning: { enabled: false } }),
      });
    } : undefined,
  });
  const { incoming, partner } = notificationContexts(run);
  const apple = incoming.recipient === "apple" ? incoming : partner;
  const orange = incoming.recipient === "orange" ? incoming : partner;

  function describeRecipient(context: NotificationContext | null): string {
    if (!context) return "";
    const heading = `Message to the ${context.recipient}. Allowed openings: ${JSON.stringify(outcomeOpenings(context))}.`;
    if (context.noMatchReason) return `${heading}. No match this round. ${context.noMatchReason}`;

    const fit = context.preferenceFit
      ? `Preference fit for this recipient: ${context.preferenceFit.percent}%.`
      : "This recipient left their preferences open.";
    return [
      `${heading}. Their match is the ${context.matchedWith}.`,
      `Verified traits of the matched ${context.matchedWith}:`,
      ...context.verifiedPartnerTraits.map(({ predicate }) => `- ${predicate}`),
      fit,
      `Mutual compatibility: ${context.mutualCompatibility}%.`,
    ].join("\n");
  }

  const { output } = await generateText({
    model: openai.chat(modelId),
    output: Output.object({
      schema: z.object({
        apple: apple ? messageSchema.describe("Addressed to the apple.") : z.null(),
        orange: orange ? messageSchema.describe("Addressed to the orange.") : z.null(),
      }),
    }),
    maxOutputTokens: 500,
    maxRetries: 0,
    abortSignal: AbortSignal.timeout(25_000),
    system: [
      "Write one friendly matchmaker note for each recipient provided. The JSON keys name the recipients.",
      "Copy one allowed opening exactly. For a match, start the explanation with Your match and describe the supplied traits of their partner in flowing prose.",
      "Use each listed trait and measurement. Finish with the recipient's preference fit when supplied, then mutual compatibility. State each score once.",
      "For no match, explain the reason without scores. Return null for a recipient with no message.",
      "End the message after the last sentence addressed to the fruit. Omit end markers, sign-offs, and standalone fruit labels.",
    ].join(" "),
    prompt: [describeRecipient(apple), describeRecipient(orange)].filter(Boolean).join("\n\n"),
  });

  const incomingDraft = requireNotificationDraft(output[incoming.recipient]);
  const partnerDraft = partner ? requireNotificationDraft(output[partner.recipient]) : null;
  await matchDatabase(getEnv).saveNotification(run.key, {
    incoming: renderNotification(incomingDraft, incoming, partner),
    partner: partner && partnerDraft ? renderNotification(partnerDraft, partner, incoming) : null,
  }, null);
}
