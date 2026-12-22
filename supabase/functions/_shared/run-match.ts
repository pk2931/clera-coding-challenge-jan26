import { APICallError } from "ai";
import { edgeEnv } from "./edge-env.ts";
import { communicateAttributes, communicatePreferences, generateFruit, type FruitType } from "./generateFruit.ts";
import { matchDatabase, type MatchRun } from "./match-data.ts";
import { qualifies, rankCandidates } from "./matching.ts";
import { sendNotifications } from "./notifications.ts";

export const notificationTaskId = "send-match-notifications";

export async function runMatch(type: FruitType): Promise<MatchRun> {
  const database = matchDatabase(edgeEnv);
  const key = crypto.randomUUID();
  const fruit = generateFruit(type);
  const pool = await database.getPool(type === "apple" ? "orange" : "apple");
  const ranked = rankCandidates(fruit, pool);
  const best = ranked[0];

  const run: MatchRun = {
    key,
    createdAt: new Date().toISOString(),
    incoming: { ...fruit, id: `fruit:${key}` },
    introduction: communicateAttributes(fruit),
    preferences: communicatePreferences(fruit),
    candidateCount: pool.length,
    ranked: ranked.slice(0, 5),
    matched: best ? qualifies(best) : false,
    score: best?.mutualScore ?? null,
    notificationStatus: "pending",
    messages: null,
    notificationError: null,
  };
  await database.saveRun(run);

  const triggerKey = edgeEnv("TRIGGER_SECRET_KEY");
  try {
    if (triggerKey) {
      const triggerUrl = edgeEnv("TRIGGER_API_URL") || "https://api.trigger.dev";
      const response = await fetch(new URL(`/api/v1/tasks/${notificationTaskId}/trigger`, triggerUrl), {
        method: "POST",
        headers: { Authorization: `Bearer ${triggerKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ payload: { key }, options: { idempotencyKey: key } }),
        signal: AbortSignal.timeout(8_000),
      });
      if (!response.ok) throw new Error(`Trigger.dev HTTP ${response.status}`);
      return run;
    }

    await sendNotifications(run, edgeEnv);
  } catch (error) {
    const status = APICallError.isInstance(error) ? error.statusCode : undefined;
    console.error("Could not send match notifications", {
      status,
      message: error instanceof Error ? error.message : "Unknown error",
    });
    const message = triggerKey
      ? "Could not queue notifications. Check the Trigger.dev worker and API key."
      : !edgeEnv("OPENAI_API_KEY")
        ? "Set OPENAI_API_KEY to generate match messages."
        : status === 404
          ? "The configured model endpoint is unavailable. The match and its scores were saved."
          : status === 429
            ? "The model provider’s request limit was reached. The match and its scores were saved."
            : "Could not generate match messages. Check the model and API key.";
    await database.saveNotification(key, null, message);
  }

  return (await database.getRun(key)) ?? run;
}

export function handleIncoming(type: FruitType) {
  return async (request: Request) => {
    if (request.method !== "POST") {
      return Response.json({ error: "Use POST to start a conversation." }, { status: 405 });
    }

    try {
      return Response.json(await runMatch(type), { status: 201 });
    } catch (error) {
      console.error("Could not start conversation", error);
      return Response.json(
        { error: "Could not start the conversation. Check the Edge Functions and SurrealDB." },
        { status: 502 },
      );
    }
  };
}
