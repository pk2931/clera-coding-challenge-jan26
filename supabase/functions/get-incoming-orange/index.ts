import { handleIncoming } from "../_shared/run-match.ts";

Deno.serve(handleIncoming("orange"));
