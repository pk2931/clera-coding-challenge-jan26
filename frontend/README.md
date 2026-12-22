# Matchmaking Dashboard

This Next.js app provides the conversation, candidate ranking, and admin metrics UI. See the [root README](../README.md) for the full local setup.

```bash
pnpm install
pnpm dev
```

Open [localhost:3000/dashboard](http://localhost:3000/dashboard). Its same-origin API forwards requests to local Supabase Edge Functions by default. To use a different instance, set `SUPABASE_FUNCTIONS_URL` and, if JWT verification is enabled, `SUPABASE_ANON_KEY` in `frontend/.env.local`.
