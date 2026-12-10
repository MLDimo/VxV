-- What the website shows of an item as the game does, from data/raids: its icon (the game's icon file name), its
-- quality (0 poor to 7 heirloom) and the lines of its tooltip under its name. Unknown until the raid files have them.
alter table items
  add column icon text check (icon ~ '^[a-z0-9_]+$'),
  add column quality smallint check (quality between 0 and 7),
  add column tooltip jsonb check (jsonb_typeof(tooltip) = 'array');
