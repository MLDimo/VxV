-- The raid calendar (owner's request of 30 November): an officer plans a raid night every week, from a first one,
-- until they stop it. Its nights are kept as events weeks ahead; each opens (Discord message, sign-ups, soft
-- reserves) the day after the previous one, and until then the members only say whether they will come.
create table raid_series (
  id uuid primary key default gen_random_uuid(),
  first_starts_at timestamptz not null,
  soft_reserves_per_player smallint not null check (soft_reserves_per_player between 0 and 10),
  role_id text,
  role_name text,
  -- The start of the latest night kept as an event: a night an officer deleted is not planned again.
  planned_until timestamptz,
  created_by uuid not null references members (id),
  created_at timestamptz not null default now(),
  stopped_at timestamptz,
  constraint raid_series_role_named check ((role_id is null) = (role_name is null))
);

create table raid_series_raids (
  series_id uuid not null references raid_series (id) on delete cascade,
  raid_id text not null references raids (id),
  primary key (series_id, raid_id)
);

-- When the event opens: at its creation for an event planned alone, the day after the previous night of its series.
alter table events add column opens_at timestamptz;
update events set opens_at = created_at;
alter table events alter column opens_at set not null, alter column opens_at set default now();

alter table events add column series_id uuid references raid_series (id);
alter table events add constraint events_series_night unique (series_id, starts_at);

-- Whether a member will come to a night not opened yet: no character, no role, only for the officers to plan.
create table event_availabilities (
  event_id uuid not null references events (id) on delete cascade,
  member_id uuid not null references members (id),
  available boolean not null,
  changed_at timestamptz not null,
  primary key (event_id, member_id)
);

alter table raid_series enable row level security;
alter table raid_series_raids enable row level security;
alter table event_availabilities enable row level security;
