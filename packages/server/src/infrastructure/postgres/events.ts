import type { EventRepository } from "../../application/ports.ts";
import type { EventChannel, EventKind, GuildEvent, RaidSummary } from "../../domain/events.ts";
import type { SqlClient } from "../sql.ts";
import { expectRow } from "./rows.ts";
import { isUuid } from "./uuid.ts";

interface EventRow {
  id: string;
  kind: EventKind;
  title: string | null;
  starts_at: Date;
  opens_at: Date;
  soft_reserves_per_player: number;
  raids: RaidSummary[];
  role_id: string | null;
  role_name: string | null;
  discord_message_id: string | null;
  channel_wanted: boolean;
  discord_channel_id: string | null;
  channel_closed_at: Date | null;
}

const SELECT_EVENTS = `
  select events.id, events.kind, events.title, events.starts_at, events.opens_at, events.soft_reserves_per_player, events.role_id, events.role_name,
         events.discord_message_id, events.channel_wanted, events.discord_channel_id, events.channel_closed_at,
         coalesce(json_agg(json_build_object('id', raids.id, 'name', raids.name) order by raids.name)
                  filter (where raids.id is not null), '[]') as raids
  from events
  left join event_raids on event_raids.event_id = events.id
  left join raids on raids.id = event_raids.raid_id`;

function toChannel(row: EventRow): EventChannel | undefined {
  if (!row.channel_wanted) {
    return undefined;
  }
  if (row.channel_closed_at !== null) {
    return { status: "closed" };
  }
  return row.discord_channel_id === null ? { status: "wanted" } : { status: "open", id: row.discord_channel_id };
}

function toEvent(row: EventRow): GuildEvent {
  return {
    id: row.id,
    kind: row.kind,
    title: row.title ?? undefined,
    startsAt: row.starts_at,
    opensAt: row.opens_at,
    softReservesPerPlayer: row.soft_reserves_per_player,
    raids: row.raids,
    role: row.role_id === null || row.role_name === null ? undefined : { id: row.role_id, name: row.role_name },
    discordMessageId: row.discord_message_id ?? undefined,
    channel: toChannel(row),
  };
}

export function eventRepository(sql: SqlClient): EventRepository {
  return {
    async create(event, createdBy) {
      const rows = await sql.query<{ id: string }>(
        `insert into events (kind, title, starts_at, opens_at, series_id, soft_reserves_per_player, role_id, role_name,
                             channel_wanted, created_by)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) returning id`,
        [
          event.kind,
          event.title ?? null,
          event.startsAt,
          event.opensAt,
          event.seriesId ?? null,
          event.softReservesPerPlayer,
          event.role?.id ?? null,
          event.role?.name ?? null,
          event.withChannel ?? false,
          createdBy,
        ],
      );
      const { id } = expectRow(rows, "create event");
      await sql.query("insert into event_raids (event_id, raid_id) select $1, unnest($2::text[])", [id, event.raidIds]);
      return id;
    },

    async findById(eventId) {
      if (!isUuid(eventId)) {
        return undefined;
      }
      const [row] = await sql.query<EventRow>(`${SELECT_EVENTS} where events.id = $1 group by events.id`, [eventId]);
      return row && toEvent(row);
    },

    async setDiscordMessage(eventId, messageId) {
      await sql.query("update events set discord_message_id = $2 where id = $1", [eventId, messageId]);
    },

    async setDiscordChannel(eventId, channelId) {
      await sql.query("update events set discord_channel_id = $2 where id = $1", [eventId, channelId]);
    },

    async closeChannel(eventId, at) {
      await sql.query(
        "update events set discord_channel_id = null, channel_closed_at = $2 where id = $1 and channel_wanted",
        [eventId, at],
      );
    },

    async listChannelsToClose(startedBefore) {
      const rows = await sql.query<EventRow>(
        `${SELECT_EVENTS} where events.channel_wanted and events.channel_closed_at is null
           and events.starts_at <= $1
         group by events.id order by events.starts_at`,
        [startedBefore],
      );
      return rows.map(toEvent);
    },

    async setOpensAt(eventId, opensAt) {
      await sql.query("update events set opens_at = $2 where id = $1", [eventId, opensAt]);
    },

    async hasHistory(eventId) {
      const [row] = await sql.query<{ exists: boolean }>(
        `select exists (select 1 from event_attendance where event_id = $1)
             or exists (select 1 from loots where event_id = $1)
             or exists (select 1 from legend_exploits where event_id = $1) as exists`,
        [eventId],
      );
      return row?.exists === true;
    },

    async delete(eventId) {
      await sql.query("delete from events where id = $1", [eventId]);
    },

    async listToRemind(from, until) {
      const rows = await sql.query<EventRow>(
        `${SELECT_EVENTS} where events.starts_at > $1 and events.starts_at <= $2 and events.reminded_at is null
         group by events.id order by events.starts_at`,
        [from, until],
      );
      return rows.map(toEvent);
    },

    async markReminded(eventId, at) {
      await sql.query("update events set reminded_at = $2 where id = $1", [eventId, at]);
    },

    async listSoftReservesToRemind(from, until) {
      const rows = await sql.query<EventRow>(
        `${SELECT_EVENTS} where events.starts_at > $1 and events.starts_at <= $2
           and events.soft_reserves_reminded_at is null and events.kind = 'raid'
           and events.soft_reserves_per_player > 0
         group by events.id order by events.starts_at`,
        [from, until],
      );
      return rows.map(toEvent);
    },

    async markSoftReservesReminded(eventId, at) {
      await sql.query("update events set soft_reserves_reminded_at = $2 where id = $1", [eventId, at]);
    },

    async isRecapPosted(eventId) {
      const rows = await sql.query<{ posted: boolean }>(
        "select recap_posted_at is not null as posted from events where id = $1",
        [eventId],
      );
      return rows[0]?.posted ?? false;
    },

    async markRecapPosted(eventId, at) {
      await sql.query("update events set recap_posted_at = $2 where id = $1", [eventId, at]);
    },

    async listOpenedToAnnounce(now) {
      const rows = await sql.query<EventRow>(
        `${SELECT_EVENTS} where events.opens_at <= $1 and events.starts_at > $1
           and (events.discord_message_id is null
                or (events.channel_wanted and events.discord_channel_id is null and events.channel_closed_at is null))
         group by events.id order by events.starts_at`,
        [now],
      );
      return rows.map(toEvent);
    },

    async deleteUnopenedOfSeries(seriesId, now) {
      const rows = await sql.query<{ id: string }>(
        "delete from events where series_id = $1 and opens_at > $2 returning id",
        [seriesId, now],
      );
      return rows.length;
    },

    async listStartingAfter(instant, kind) {
      const rows = await sql.query<EventRow>(
        `${SELECT_EVENTS} where events.starts_at > $1 and events.kind = $2 group by events.id order by events.starts_at`,
        [instant, kind],
      );
      return rows.map(toEvent);
    },
  };
}
