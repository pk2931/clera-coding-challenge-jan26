import { matchDatabase } from "../_shared/match-data.ts";
import { edgeEnv } from "../_shared/edge-env.ts";

Deno.serve(async (request) => {
  if (request.method !== "GET") {
    return Response.json({ error: "Use GET to read matchmaking data." }, { status: 405 });
  }

  try {
    const database = matchDatabase(edgeEnv);
    const key = new URL(request.url).searchParams.get("run");
    if (key === null) return Response.json(await database.dashboard());

    const run = await database.getRun(key);
    return run ? Response.json(run) : Response.json({ error: "Conversation not found." }, { status: 404 });
  } catch (error) {
    console.error("Could not load matchmaking data", error);
    return Response.json({ error: "Could not load matchmaking data from SurrealDB." }, { status: 502 });
  }
});
