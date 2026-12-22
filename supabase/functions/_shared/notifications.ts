import { createOpenAI } from "@ai-sdk/openai";
import { generateText, Output } from "ai";
import { z } from "zod";
import type { FruitType } from "./generateFruit.ts";
import { matchDatabase, type MatchRun } from "./match-data.ts";
import { completeNotification, notificationReasons } from "./notification-copy.ts";

const notificationSchema = z.object({
  message: z.string().describe("Ready-to-send match result with an explanation addressed to the recipient."),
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
  const partnerType = run.matched ? run.ranked[0]?.fruit.type : undefined;
  const reasons = notificationReasons(run);
  const model = openai.chat(modelId);
  const abortSignal = AbortSignal.timeout(25_000);

  async function writeMessage(recipient: FruitType, partner: FruitType | undefined, facts: string[]) {
    const { output } = await generateText({
      model,
      output: Output.object({ schema: notificationSchema }),
      maxOutputTokens: 350,
      maxRetries: 1,
      abortSignal,
      system: [
        "Write a warm, brief matchmaker note addressed directly to the recipient.",
        "Give the outcome in your own words, then include at least one supplied reason sentence exactly as written.",
        "Use only the supplied facts.",
      ].join(" "),
      prompt: [
        `You are writing to an ${recipient}. ${partner ? `Their match is an ${partner}.` : "No candidate qualified for a match."}`,
        "Available reasons for this recipient:",
        ...facts,
      ].join("\n"),
    });
    if (!output.message.trim()) throw new Error("The model returned an empty notification.");
    return completeNotification(output.message, facts);
  }

  const [incoming, partner] = await Promise.all([
    writeMessage(run.incoming.type, partnerType, reasons.incoming),
    partnerType ? writeMessage(partnerType, run.incoming.type, reasons.partner) : null,
  ]);
  await matchDatabase(getEnv).saveNotification(run.key, { incoming, partner }, null);
}
