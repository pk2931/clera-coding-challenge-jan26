import "server-only";

const localFunctionsUrl = "http://127.0.0.1:54321/functions/v1/";

export async function proxyMatchRequest(path: string, method: "GET" | "POST") {
  const base = process.env.SUPABASE_FUNCTIONS_URL || localFunctionsUrl;
  const key = process.env.SUPABASE_ANON_KEY;

  try {
    const response = await fetch(new URL(path, base.endsWith("/") ? base : `${base}/`), {
      method,
      cache: "no-store",
      headers: key ? { Authorization: `Bearer ${key}`, apikey: key } : undefined,
      signal: AbortSignal.timeout(method === "POST" ? 55_000 : 12_000),
    });

    if (!response.headers.get("content-type")?.includes("application/json")) {
      throw new Error(`Edge Function HTTP ${response.status}`);
    }
    return Response.json(await response.json(), { status: response.status });
  } catch (error) {
    console.error("Matchmaking backend request failed", error);
    return Response.json({
      error: "The matchmaking backend is unavailable. Check that Supabase Edge Functions are running.",
    }, { status: 502 });
  }
}
