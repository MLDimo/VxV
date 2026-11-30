import { getApplication } from "@/server/application";
import { databaseTask } from "@/server/cron";

/**
 * Every 5 minutes, from the production database: keeps the raid calendar's nights weeks ahead, and publishes on
 * Discord each night the day after the previous one, as it opens.
 */
export const GET = databaseTask(async () => {
  const { raidCalendar, raidAnnouncements } = getApplication();
  const planned = await raidCalendar.planDue();
  return { planned, published: await raidAnnouncements.publishOpened() };
});
