import type { FruitType } from "./generateFruit.ts";
import type { Candidate, StoredFruit } from "./matching.ts";
import { surreal } from "./surreal.ts";
import { formatSavedNotification, notificationContexts } from "./notification-copy.ts";

export type NotificationMessages = {
  incoming: string;
  partner: string | null;
};

export type MatchRun = {
  key: string;
  createdAt: string;
  incoming: StoredFruit;
  introduction: string;
  preferences: string;
  candidateCount: number;
  ranked: Candidate[];
  matched: boolean;
  score: number | null;
  notificationStatus: "pending" | "sent" | "failed";
  messages: NotificationMessages | null;
  notificationError: string | null;
};

export type DashboardData = {
  fruitCounts: { type: FruitType; count: number }[];
  totalRuns: number;
  matchedRuns: number;
  averageScore: number | null;
  messagesSent: number;
  recent: MatchRun[];
};

function withReadableMessages(run: MatchRun): MatchRun {
  if (!run.messages) return run;
  const contexts = notificationContexts(run);
  return {
    ...run,
    messages: {
      incoming: formatSavedNotification(run.messages.incoming, contexts.incoming, contexts.partner),
      partner: run.messages.partner && contexts.partner
        ? formatSavedNotification(run.messages.partner, contexts.partner, contexts.incoming)
        : null,
    },
  };
}

export function matchDatabase(getEnv: (name: string) => string | undefined) {
  const query = surreal(getEnv);

  return {
    async getPool(type: FruitType) {
      const [pool] = await query<[StoredFruit[]]>(
        "SELECT * FROM fruit WHERE type = $type;",
        { type },
      );
      return pool;
    },

    async saveRun(run: MatchRun) {
      const { id: _id, ...fruit } = run.incoming;
      await query(`
        BEGIN TRANSACTION;
        CREATE type::thing("fruit", $key) CONTENT $fruit;
        CREATE type::thing("match_run", $key) CONTENT $run;
        COMMIT TRANSACTION;
      `, { key: run.key, fruit, run });
    },

    async getRun(key: string) {
      const [rows] = await query<[MatchRun[]]>(
        "SELECT * FROM type::thing('match_run', $key);",
        { key },
      );
      return rows[0] ? withReadableMessages(rows[0]) : null;
    },

    async saveNotification(key: string, messages: NotificationMessages | null, error: string | null) {
      await query(`
        UPDATE type::thing("match_run", $key)
        SET messages = $messages, notificationError = $error, notificationStatus = $status
        WHERE notificationStatus != "sent";
      `, { key, messages, error, status: messages ? "sent" : "failed" });
    },

    async dashboard(): Promise<DashboardData> {
      type CountRow = { count: number };
      const [fruitCounts, totals, matched, sent, recent] = await query<[
        DashboardData["fruitCounts"], CountRow[], (CountRow & { average: number })[], CountRow[], MatchRun[],
      ]>(`
        SELECT type, count() AS count FROM fruit GROUP BY type;
        SELECT count() AS count FROM match_run GROUP ALL;
        SELECT count() AS count, math::mean(score) AS average FROM match_run WHERE matched = true GROUP ALL;
        SELECT count() AS count FROM match_run WHERE notificationStatus = "sent" GROUP ALL;
        SELECT * FROM match_run ORDER BY createdAt DESC LIMIT 12;
      `);
      return {
        fruitCounts,
        totalRuns: totals[0]?.count ?? 0,
        matchedRuns: matched[0]?.count ?? 0,
        averageScore: matched[0]?.average ?? null,
        messagesSent: sent[0]?.count ?? 0,
        recent: recent.map(withReadableMessages),
      };
    },
  };
}
