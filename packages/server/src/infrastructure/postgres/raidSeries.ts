import type { RaidSeriesRepository, StoredRaidSeries } from "../../application/ports.ts";
import type { RaidSummary } from "../../domain/events.ts";
import type { SqlClient } from "../sql.ts";
import { expectRow } from "./rows.ts";
import { isUuid } from "./uuid.ts";

interface SeriesRow {
  id: string;
  first_starts_at: Date;
  soft_reserves_per_player: number;
  role_id: string | null;
  role_name: string | null;
  planned_until: Date | null;
  created_by: string;
  raids: RaidSummary[];
}

const SELECT_ACTIVE = `
  select raid_series.id, raid_series.first_starts_at, raid_series.soft_reserves_per_player, raid_series.role_id,
         raid_series.role_name, raid_series.planned_until, raid_series.created_by,
         coalesce(json_agg(json_build_object('id', raids.id, 'name', raids.name) order by raids.name)
                  filter (where raids.id is not null), '[]') as raids
  from raid_series
  left join raid_series_raids on raid_series_raids.series_id = raid_series.id
  left join raids on raids.id = raid_series_raids.raid_id
  where raid_series.stopped_at is null`;

function toSeries(row: SeriesRow): StoredRaidSeries {
  return {
    id: row.id,
    firstStartsAt: row.first_starts_at,
    raids: row.raids,
    softReservesPerPlayer: row.soft_reserves_per_player,
    role: row.role_id === null || row.role_name === null ? undefined : { id: row.role_id, name: row.role_name },
    plannedUntil: row.planned_until ?? undefined,
    createdBy: row.created_by,
  };
}

export function raidSeriesRepository(sql: SqlClient): RaidSeriesRepository {
  return {
    async create(series, createdBy) {
      const rows = await sql.query<{ id: string }>(
        `insert into raid_series (first_starts_at, soft_reserves_per_player, role_id, role_name, created_by)
         values ($1, $2, $3, $4, $5) returning id`,
        [
          series.firstStartsAt,
          series.softReservesPerPlayer,
          series.role?.id ?? null,
          series.role?.name ?? null,
          createdBy,
        ],
      );
      const { id } = expectRow(rows, "create raid series");
      await sql.query("insert into raid_series_raids (series_id, raid_id) select $1, unnest($2::text[])", [
        id,
        series.raidIds,
      ]);
      return id;
    },

    async listActive() {
      const rows = await sql.query<SeriesRow>(
        `${SELECT_ACTIVE} group by raid_series.id order by raid_series.created_at`,
      );
      return rows.map(toSeries);
    },

    async findActive(seriesId) {
      if (!isUuid(seriesId)) {
        return undefined;
      }
      const [row] = await sql.query<SeriesRow>(`${SELECT_ACTIVE} and raid_series.id = $1 group by raid_series.id`, [
        seriesId,
      ]);
      return row && toSeries(row);
    },

    async setPlannedUntil(seriesId, startsAt) {
      await sql.query("update raid_series set planned_until = $2 where id = $1", [seriesId, startsAt]);
    },

    async stop(seriesId, at) {
      await sql.query("update raid_series set stopped_at = $2 where id = $1", [seriesId, at]);
    },
  };
}
