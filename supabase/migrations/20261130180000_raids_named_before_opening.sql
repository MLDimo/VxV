-- A raid announced before its opening is named only (owner's decision of 30 November): its instance comes once read
-- in game, with its bosses and loot.
alter table raids alter column instance_id drop not null;
