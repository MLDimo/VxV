-- A raid night's own Discord channel (owner's request of 8 December): asked for by the officer who creates the event,
-- opened with its Discord message, seen only by the event's role, deleted at the end of the raid.
alter table events
  add column channel_wanted boolean not null default false,
  add column discord_channel_id text,
  add column channel_closed_at timestamptz;

-- A channel only for an event that asked for one; once closed, it is gone from Discord.
alter table events
  add constraint events_channel check (
    (channel_wanted or (discord_channel_id is null and channel_closed_at is null))
    and (channel_closed_at is null or discord_channel_id is null)
  );
