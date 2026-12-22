export function edgeEnv(name: string) {
  if (name === "SURREAL_URL") {
    return Deno.env.get("SURREAL_EDGE_URL") || Deno.env.get(name) || "http://host.docker.internal:8000";
  }
  return Deno.env.get(name);
}
