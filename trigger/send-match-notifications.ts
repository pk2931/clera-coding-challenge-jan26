import { task } from "@trigger.dev/sdk";
import { matchDatabase } from "../supabase/functions/_shared/match-data.ts";
import { sendNotifications } from "../supabase/functions/_shared/notifications.ts";

const getEnv = (name: string) => process.env[name];

export const sendMatchNotifications = task({
  id: "send-match-notifications",
  run: async ({ key }: { key: string }) => {
    const run = await matchDatabase(getEnv).getRun(key);
    if (!run) throw new Error(`Conversation ${key} does not exist.`);
    await sendNotifications(run, getEnv);
  },
  onFailure: async ({ payload }) => {
    await matchDatabase(getEnv).saveNotification(
      payload.key,
      null,
      "The notification job failed. Check the Trigger.dev run logs.",
    );
  },
});
