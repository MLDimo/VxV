import { isEventOpen, type GuildEvent } from "../domain/events.ts";
import type { EventAnnouncer } from "./discordPorts.ts";
import type { EventChannels } from "./eventChannels.ts";
import type { Clock, UnitOfWork } from "./ports.ts";

export function createRaidAnnouncements({
  unitOfWork,
  announcer,
  channels,
  clock,
}: {
  unitOfWork: UnitOfWork;
  announcer: EventAnnouncer;
  /** The raid nights' own channels, opened with their sign-up message. */
  channels: EventChannels;
  clock: Clock;
}) {
  /**
   * Publishes the event's sign-up message on Discord the first time (or again if deleted), then updates it; the
   * channel the event asked for opens with it. A night of the raid calendar not opened yet stays off Discord.
   */
  async function announce(eventId: string): Promise<void> {
    const found = await unitOfWork.run(async ({ events, signups }) => {
      const event = await events.findById(eventId);
      return event && { event, signups: await signups.listByEvent(eventId) };
    });
    if (found === undefined || !isEventOpen(found.event, clock())) {
      return;
    }
    const raid = { ...found, event: await channels.openQuietly(found.event) };
    if (raid.event.discordMessageId !== undefined && (await announcer.update(raid.event.discordMessageId, raid))) {
      return;
    }
    const messageId = await announcer.publish(raid);
    await unitOfWork.run(({ events }) => events.setDiscordMessage(eventId, messageId));
  }

  /** The same, never failing: false when Discord could not be reached. */
  async function announceQuietly(eventId: string): Promise<boolean> {
    try {
      await announce(eventId);
      return true;
    } catch (error) {
      console.error("Discord raid announcement failed", error);
      return false;
    }
  }

  return {
    announce,

    /**
     * The same, after an event or a sign-up is saved: never fails, whatever Discord answers.
     * False when Discord could not be reached; the next change publishes or updates the message.
     */
    announceQuietly,

    /**
     * Publishes the events opened without their Discord message or the channel they asked for: the raid calendar's
     * nights the day after the previous one, and any event or channel Discord missed (a bot without the rights it
     * needs, for one). Run every 5 minutes; returns how many were published.
     */
    async publishOpened(): Promise<number> {
      const opened = await unitOfWork.run(({ events }) => events.listOpenedToAnnounce(clock()));
      let published = 0;
      for (const event of opened) {
        published += (await announceQuietly(event.id)) ? 1 : 0;
      }
      return published;
    },

    /**
     * Deletes the sign-up message and the channel of an event an officer deleted: never fails, whatever Discord
     * answers.
     */
    async withdrawQuietly(event: GuildEvent): Promise<void> {
      await channels.closeQuietly(event);
      const { discordMessageId, kind } = event;
      if (discordMessageId === undefined) {
        return;
      }
      try {
        await announcer.withdraw(discordMessageId, kind);
      } catch (error) {
        console.error("Discord raid announcement withdrawal failed", error);
      }
    },
  };
}
