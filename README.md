# Coding Challenge - Matchmaking System

Pearings is a Next.js dashboard for inspecting two-sided apple and orange matches. See [Run Pearings locally](#run-pearings-locally) for the reviewer walkthrough, configuration, and tests.

## Introduction

Hey! Welcome to our little take home challenge. We won't force Leetcode problems down your throat. Instead, what we do here at Clera is build, so therefore, we expect you to build cool stuff too!

But what and why are we building? Well, a lot of the world revolves around matchmaking. The fact that you and I exist is proof of that. A not so insignificant portion of what shapes a person's life is determined by matchmaking: friends, love, jobs. I mean hell, what we're doing right now at this very moment is matchmaking. Despite its prevalence, it is still quite the difficult task. So let's tackle it together—on a small scale at least. Our goal is to connect apples to oranges. Just because we shouldn't compare apples to oranges, doesn't mean we can't try to create a perfect pear… pair.

## Problem Statement

The abstract idea of the project is simple. In one basket we have apples, each apple has preferences that it wishes its orange to fulfill. In another basket we have oranges, each orange obviously also has preferences that it wishes a potential apple to meet. Our job is to:

1. Match them based on their joint preferences
2. Communicate to both parties that we've found them a match

We're going to be creating a small fullstack application that will encompass everything from frontend, edge functions as our backend and a bit of creative problem solving on your end to make this come to life.

## Tech Stack

Let me lay out the tech stack real quick before I get into more specifics.

### Frontend
- React
- Next.js
- Tailwind CSS
- Zustand
- Effect

### Backend
- Trigger.dev
- Supabase Edge Functions
- SurrealDB

### Agentic Components
- AI SDK

## Implementation Details

### Data Setup

In the `data` folder you will find a JSON file called `raw_apples_and_oranges.json`. It contains an array of apples and oranges with relevant attributes and their preferences. The first task is to create a SurrealDB instance that will hold this data. All design decisions regarding data storage are up to you, whatever helps achieve the goal best. This gives us our main pool of apples and oranges to draw from during the system's core cycle.

### Core System

Now that we have our data and access to it, we need to implement the core of our system. Two edge functions are provided: `get-incoming-apple` and `get-incoming-orange`. Both follow the same task flow:

#### Task Flow

1. **Generate a new fruit instance** ✅ *Implemented*
   - Uses `generateApple()` or `generateOrange()` from `_shared/generateFruit.ts`
   - Attributes are randomly generated using a normal distribution
   - Preferences are generated with relaxed constraints (not too strict)

2. **Capture the fruit's communication** ✅ *Implemented*
   - `communicateAttributes(fruit)` - Returns a human-readable description of the fruit's physical characteristics
   - `communicatePreferences(fruit)` - Returns a human-readable description of what the fruit is looking for in a match
   - Both functions have extensive variability with multiple templates and phrasings

3. **Store the new fruit in SurrealDB** ✅ *Implemented*
   - Connect to SurrealDB through its HTTP RPC interface
   - Persist the fruit record and matchmaking results within a single database transaction

4. **Match the fruit to potential partners** ✅ *Implemented*
   - Query existing fruits of the opposite type from SurrealDB
   - Calculate bidirectional preference satisfaction scores
   - Compute mutual compatibility using the harmonic mean
   - Apply a minimum directional threshold of 60% and return the top five ranked candidates

5. **Communicate matching results via LLM** ✅ *Implemented*
   - Generate personalized messages for both matched fruits through a single structured LLM request using the AI SDK
   - Include match explanations and compatibility scores
   - Apply rule-based validation and handle incomplete responses using verified matchmaking results

#### Running the app locally

See [Run Pearings locally](#run-pearings-locally) for the working app setup.

### Visualization

To tie it all together, you will create a visualization (you may choose the medium) of this flow. In other words, it should be possible for us to "start a new conversation" and visualize the resulting "conversation".

### Metrics & Analytics

Our goal is to match as best we can, but how do I know if our solution is any good? You tell me! In the frontend application, include an admin dashboard with metrics that you can track and help convince me that the system is performing well and we are creating great pears.

## Hard Requirements

- The data must be loaded into and queried from SurrealDB
- The communication between the system and the fruits need to be visualized in a medium of your choosing
- You must communicate the matchmaking results through an LLM

## Additional Notes

- You may serve the edge functions locally.

- We encourage you to utilize AI as you see fit throughout this challenge; seeing as you will need to build many aspects of the solution quickly. Regardless of how the code is created, you will be expected to own it. This ownership includes:
  - Explaining all generated code
  - Justifying all design decisions
  - Displaying creativity in your solution

- Also feel free to change anything and everything in the template. Just because someone wrote it, doesn't mean it is right or perfect. So let's hold each other accountable and call out anything we see to keep the collective quality up and solve the problem together.

## File Structure

```
Root
├── frontend/                          # Next.js application
│   ├── app/
│   │   ├── dashboard/                 # Admin dashboard with metrics
│   │   └── page.tsx                   # Main entry point
│   └── lib/
│       ├── store.ts                   # Zustand state management
│       └── utils.ts                   # Utility functions
│
├── supabase/
│   ├── config.toml                    # Supabase local configuration
│   └── functions/
│       ├── _shared/
│       │   ├── generateFruit.ts       # Fruit generation & communication
│       │   ├── generateFruit.test.ts  # Deno tests
│       │   └── deno.json              # Shared dependencies
│       ├── get-incoming-apple/
│       │   ├── index.ts               # Apple edge function
│       │   └── deno.json
│       └── get-incoming-orange/
│           ├── index.ts               # Orange edge function
│           └── deno.json
│
├── data/
│   ├── README.md                      # Data schema documentation
│   └── raw_apples_and_oranges.json    # Seed data (40 fruits)
│
├── package.json                       # Root dependencies (supabase CLI)
└── README.md                          # This file
```

## Run Pearings locally

You need Node.js 22 or later, pnpm 11, and a running Docker daemon. An OpenRouter API key enables the match messages.

1. Install dependencies from the repository root.

   ```bash
   pnpm install
   pnpm --dir frontend install
   test -f .env || cp .env.example .env
   ```

   Set `SURREAL_PASSWORD` in `.env` to a password for your local SurrealDB. Set `OPENAI_API_KEY` to your OpenRouter key to enable match messages. The example config uses the OpenRouter API and `nvidia/nemotron-3.5-super-vl:free`. Keep your local values in `.env`. The checked-in template contains placeholders.

2. Start SurrealDB and seed the fruit pool. Replace `YOUR_LOCAL_PASSWORD` with the same value you set in `.env`.

   ```bash
   docker run -d --name clera-matchmaking-surreal \
     --user 0:0 -p 127.0.0.1:8000:8000 -v clera-matchmaking-db-data:/data \
     surrealdb/surrealdb:v2.6.3 start --user root --pass 'YOUR_LOCAL_PASSWORD' surrealkv:/data/demo
   pnpm db:seed
   ```

   The seed command can be rerun safely. For subsequent sessions, start the existing container with `docker start clera-matchmaking-surreal`.

3. Start Supabase, then serve the Edge Functions in a terminal.

   ```bash
   pnpm supabase:start
   pnpm supabase:functions:serve --no-verify-jwt --env-file .env
   ```

   These commands target a local demo. The default edge database host is `host.docker.internal`. On Linux, configure `SURREAL_EDGE_URL` with a database URL reachable from the Edge Runtime's container.

4. Open another terminal and run the frontend.

   ```bash
   pnpm --dir frontend dev
   ```

   Open `/dashboard` on the port shown by Next.js. Choose **Apple**, click **New conversation**, and expand a candidate to inspect the checks for both sides. Repeat with **Orange**, then select either conversation in the history to revisit its transcript. The overview shows the match rate, average mutual fit, and number of runs with saved messages.

### Environment variables

| Variable | Where it is used |
| --- | --- |
| `SURREAL_URL` | Database URL for the seed script and local Trigger.dev worker. |
| `SURREAL_EDGE_URL` | Database URL as seen by the Supabase Edge Runtime. |
| `SURREAL_USER`, `SURREAL_PASSWORD`, `SURREAL_NS`, `SURREAL_DB` | Credentials and data location shared by the seed script, Edge Functions, and worker. |
| `OPENAI_API_KEY`, `OPENAI_BASE_URL`, `OPENAI_MODEL` | OpenAI-compatible configuration for the AI SDK. The supplied URL is OpenRouter’s. |
| `TRIGGER_PROJECT_REF`, `TRIGGER_SECRET_KEY` | Optional Trigger.dev development project and task-trigger credentials. |
| `SUPABASE_FUNCTIONS_URL`, `SUPABASE_ANON_KEY` | Optional proxy overrides in `frontend/.env.local` for a different Supabase gateway. |

With an empty `TRIGGER_SECRET_KEY`, the Edge Functions generate messages directly. If the model is unavailable, the conversation and its scores are still saved and the dashboard shows a notification error.

### Trigger.dev development worker

The Edge Functions can write messages directly through the AI SDK for a local run. To run message generation as a background job:

1. Create a Trigger.dev project and use its Development environment. Add the project reference and a Development API key with task-trigger access as `TRIGGER_PROJECT_REF` and `TRIGGER_SECRET_KEY` in `.env`.
2. Run `pnpm exec trigger login`, then `pnpm trigger:dev` from the root. Keep the worker running. It needs the same `OPENAI_API_KEY` and access to the same SurrealDB namespace and database.
3. Restart the function server so it reads the trigger key. The dashboard polls SurrealDB through the read function and displays the messages when the worker saves them.

## How it works

- **Storage.** SurrealDB holds the seed pool, incoming fruits, and conversation outcomes. A transaction saves the new fruit and its run together. Both Edge Functions use the same matcher and take their candidates from the opposite-type pool.
- **Preference checks.** Each fruit scores the fraction of its stated preferences that the other fruit satisfies. Ranges include their bounds. Unspecified preferences are ignored, and a fruit with no preferences gets full fit in that direction. Unknown traits get no credit and appear as unknown in the checks.
- **Ranking.** A pair qualifies when both directions reach 60%. Qualified pairs come first and are ranked by the harmonic mean of their two scores, which penalizes imbalance. Ties break by candidate ID. The best qualifying candidate is recommended, and the top five candidates are shown for inspection.
- **Notifications.** One structured AI SDK request writes both complete match messages using the verified preference checks and scores. The app checks that each explanation covers the recipient’s satisfied preferences and includes the correct scores, with a plain-language fallback for incomplete replies. In Trigger.dev mode, a background task generates and stores those messages with retries. Scores and the transcript stay visible if message generation fails.
- **Metrics.** Match rate uses all conversation starts as the denominator. Average mutual fit uses only recommended pairs. Results delivered counts runs whose model-generated messages were saved.

## Checks

```bash
pnpm test
pnpm --dir frontend lint
pnpm --dir frontend build
```

The Deno tests cover fruit generation, two-sided scoring, and recipient-specific explanations. A live demo uses the local Supabase gateway, SurrealDB, and the configured OpenRouter model.
