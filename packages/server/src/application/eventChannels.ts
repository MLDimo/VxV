import { EVENT_LISTED_AFTER_START_MS, eventChannelName, type GuildEvent } from "../domain/events.ts";
import type { EventChannelGateway } from "./discordPorts.ts";
import type { Clock, UnitOfWork } from "./ports.ts";

/**
 * The raid nights' own Discord channels (owner's request of 8 December): opened with the event's Discord message,
 * closed when an officer ends the raid in game, else the morning after it. Discord being down never fails the caller.
 */
export function createEventChannels({
  unitOfWork,
  channels,
  clock,
}: {
  unitOfWork: UnitOfWork;
  channels: EventChannelGateway;
  clock: Clock;
}) {
  /** Deletes the event's channel from Discord if it is open, and marks it closed; false when Discord failed. */
  async function closeQuietly(event: Pick<GuildEvent, "id" | "channel">): Promise<boolean> {
    if (event.channel === undefined || event.channel.status === "closed") {
      return true;
    }
    try {
      if (event.channel.status === "open") {
        await channels.close(event.channel.id);
      }
      await unitOfWork.run(({ events }) => events.closeChannel(event.id, clock()));
      return true;
    } catch (error) {
      console.error("Discord event channel closing failed", error);
      return false;
    }
  }

  return {
    /**
     * Opens the channel the event asked for, if not yet: returns the event, with its channel open when Discord
     * created it (the next announcement retries otherwise).
     */
    async openQuietly(event: GuildEvent): Promise<GuildEvent> {
      if (event.channel?.status !== "wanted") {
        return event;
      }
      try {
        const id = await channels.open(eventChannelName(event.startsAt), event.role);
        await unitOfWork.run(({ events }) => events.setDiscordChannel(event.id, id));
        return { ...event, channel: { status: "open", id } };
      } catch (error) {
        console.error("Discord event channel opening failed", error);
        return event;
      }
    },

    closeQuietly,

    /**
     * Closes the channels of the raids over (their events no longer listed) that no officer ended in game: run each
     * morning. Returns how many were closed.
     */
    async closeEnded(): Promise<number> {
      const startedBefore = new Date(clock().getTime() - EVENT_LISTED_AFTER_START_MS);
      const ended = await unitOfWork.run(({ events }) => events.listChannelsToClose(startedBefore));
      let closed = 0;
      for (const event of ended) {
        closed += (await closeQuietly(event)) ? 1 : 0;
      }
      return closed;
    },
  };
}

export type EventChannels = ReturnType<typeof createEventChannels>;
