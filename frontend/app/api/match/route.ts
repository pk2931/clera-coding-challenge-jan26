import { proxyMatchRequest } from "../../dashboard/loader";

export async function GET(request: Request) {
  const search = new URL(request.url).searchParams;
  const run = search.get("run");
  return proxyMatchRequest(run ? `match-dashboard?${new URLSearchParams({ run })}` : "match-dashboard", "GET");
}

export async function POST(request: Request) {
  const type = new URL(request.url).searchParams.get("type");
  if (type !== "apple" && type !== "orange") {
    return Response.json({ error: "Choose an apple or orange." }, { status: 400 });
  }
  return proxyMatchRequest(`get-incoming-${type}`, "POST");
}
