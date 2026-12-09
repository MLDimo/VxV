import { getApplication } from "@/server/application";
import { cronTask } from "@/server/cron";

/**
 * Daily task: publishes on Discord the recap of the raids over, from the companions' records, and deletes the channels
 * of the raids over that no officer ended in game.
 */
export const GET = cronTask(async () => {
  const { raidLogs, eventChannels } = getApplication();
  return { published: await raidLogs.publishDueRecaps(), closed: await eventChannels.closeEnded() };
});
