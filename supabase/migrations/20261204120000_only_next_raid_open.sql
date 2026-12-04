-- Only the next raid night of a Discord role is open (owner's request of 4 December). The raid nights opened together
-- until now, still without their Discord message, sign-up or soft reserve, open the day after the raid night of the
-- same role before them, at 9:00 in Paris.
with nights as (
  select id, lag(starts_at) over (partition by role_id order by starts_at) as previous
  from events
  where kind = 'raid'
),
openings as (
  select id,
    (date_trunc('day', previous at time zone 'Europe/Paris') + interval '1 day 9 hours') at time zone 'Europe/Paris'
      as opens_at
  from nights
  where previous is not null
)
update events
set opens_at = openings.opens_at
from openings
where events.id = openings.id
  and openings.opens_at > now()
  and openings.opens_at > events.opens_at
  and events.starts_at > now()
  and events.discord_message_id is null
  and not exists (select 1 from signups where signups.event_id = events.id)
  and not exists (select 1 from soft_reserves where soft_reserves.event_id = events.id);
