import type { AvailabilityRepository } from "../../application/ports.ts";
import type { Availability } from "../../domain/raidCalendar.ts";
import type { SqlClient } from "../sql.ts";

interface AvailabilityRow {
  event_id: string;
  member_id: string;
  member_name: string;
  member_class: string | null;
  available: boolean;
}

export function availabilityRepository(sql: SqlClient): AvailabilityRepository {
  return {
    async save(eventId, memberId, available, at) {
      await sql.query(
        `insert into event_availabilities (event_id, member_id, available, changed_at) values ($1, $2, $3, $4)
         on conflict (event_id, member_id) do update set available = excluded.available, changed_at = excluded.changed_at`,
        [eventId, memberId, available, at],
      );
    },

    async listByEvents(eventIds) {
      // A member is shown by their main character, else by their Discord name.
      const rows = await sql.query<AvailabilityRow>(
        `select event_availabilities.event_id, event_availabilities.member_id, event_availabilities.available,
                coalesce(main.first_name || ' ' || main.last_name, members.discord_name) as member_name,
                main.class as member_class
         from event_availabilities
         join members on members.id = event_availabilities.member_id
         left join characters main on main.member_id = event_availabilities.member_id and main.is_main
         where event_availabilities.event_id = any($1::uuid[])
         order by member_name`,
        [eventIds],
      );
      return rows.map((row): Availability => ({
        eventId: row.event_id,
        memberId: row.member_id,
        memberName: row.member_name,
        memberClass: row.member_class ?? undefined,
        available: row.available,
      }));
    },
  };
}
