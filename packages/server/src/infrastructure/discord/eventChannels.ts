import type { EventChannelGateway } from "../../application/discordPorts.ts";
import { createDiscordRest, DiscordApiError, type DiscordRestOptions } from "./rest.ts";

const HTTP_NOT_FOUND = 404;
const REASON = "VXV : salon d'une soirée de raid";
const GUILD_TEXT = 0;
/** Discord's permission overwrites: on a role (@everyone included), or on a member. */
const OVERWRITE_ROLE = 0;
const OVERWRITE_MEMBER = 1;
const VIEW_CHANNEL = 1 << 10;
const MANAGE_CHANNELS = 1 << 4;

/**
 * The raid nights' channels through the REST API, acting as the bot: in the raid channel's category, hidden from
 * @everyone and shown to the role, the bot keeping the right to see and delete it.
 */
export function createDiscordEventChannels({
  guildId,
  raidChannelId,
  ...options
}: DiscordRestOptions & { guildId: string; raidChannelId: string }): EventChannelGateway {
  const request = createDiscordRest(options);
  return {
    async open(name, role) {
      const raidChannel = await request<{ parent_id?: string | null }>("GET", `/channels/${raidChannelId}`);
      const body: Record<string, unknown> = { name, type: GUILD_TEXT, parent_id: raidChannel.parent_id ?? null };
      // For everybody, the channel keeps the category's permissions.
      if (role !== undefined) {
        const bot = await request<{ id: string }>("GET", "/users/@me");
        body.permission_overwrites = [
          { id: guildId, type: OVERWRITE_ROLE, deny: String(VIEW_CHANNEL) },
          { id: role.id, type: OVERWRITE_ROLE, allow: String(VIEW_CHANNEL) },
          { id: bot.id, type: OVERWRITE_MEMBER, allow: String(VIEW_CHANNEL | MANAGE_CHANNELS) },
        ];
      }
      return (await request<{ id: string }>("POST", `/guilds/${guildId}/channels`, { body, reason: REASON })).id;
    },

    async close(channelId) {
      try {
        await request("DELETE", `/channels/${channelId}`, { reason: REASON });
      } catch (error) {
        if (!(error instanceof DiscordApiError && error.status === HTTP_NOT_FOUND)) {
          throw error;
        }
      }
    },
  };
}
