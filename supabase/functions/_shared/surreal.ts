export function surreal(getEnv: (name: string) => string | undefined) {
  const url = getEnv("SURREAL_URL") ?? "http://127.0.0.1:8000";
  const user = getEnv("SURREAL_USER") ?? "root";
  const password = getEnv("SURREAL_PASSWORD");
  if (!password) throw new Error("Set SURREAL_PASSWORD to connect to SurrealDB.");
  const headers = {
    "Content-Type": "application/json",
    Accept: "application/json",
    Authorization: `Basic ${btoa(`${user}:${password}`)}`,
    "Surreal-NS": getEnv("SURREAL_NS") ?? "matchmaking",
    "Surreal-DB": getEnv("SURREAL_DB") ?? "demo",
  };

  return async function query<T extends unknown[]>(
    statement: string,
    variables: Record<string, unknown> = {},
  ): Promise<T> {
    const response = await fetch(new URL("/rpc", url), {
      method: "POST",
      headers,
      body: JSON.stringify({ id: 1, method: "query", params: [statement, variables] }),
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) throw new Error(`SurrealDB HTTP ${response.status}`);

    const body = await response.json();
    if (body.error || !Array.isArray(body.result)) {
      throw new Error(`SurrealDB RPC error: ${body.error?.message ?? "missing result"}`);
    }

    return body.result.map((entry: { status: string; result: unknown }) => {
      if (entry.status !== "OK") throw new Error(`SurrealDB query error: ${entry.result}`);
      return entry.result;
    }) as T;
  };
}
