import {
  eventRoleChoices,
  eventRoleRefusal,
  reservedRole,
  ROLE_NOT_OFFERED,
  type EventRole,
  type EventRoleChoice,
} from "../domain/eventRoles.ts";
import type { Member } from "../domain/members.ts";
import type { GuildGateway } from "./discordPorts.ts";
import { ValidationError } from "./errors.ts";

const DISCORD_UNREACHABLE = "Discord ne répond pas : ton rôle ne peut pas être vérifié, réessaie dans un instant.";

/**
 * Refuses a member without the event's role, as Discord tells now: a role given a minute ago counts. Checked when a
 * member first answers an event (sign-up, or whether they come to a night of the calendar).
 */
export async function checkEventRole(guild: GuildGateway, member: Member, role: EventRole | undefined): Promise<void> {
  if (role === undefined) {
    return;
  }
  let held: string[] | undefined;
  try {
    held = await guild.fetchRoleIds(member.discordId);
  } catch (error) {
    console.error("Discord roles check of an event's answer failed", error);
    throw new ValidationError(DISCORD_UNREACHABLE);
  }
  const refusal = eventRoleRefusal(role, held);
  if (refusal !== undefined) {
    throw new ValidationError(refusal);
  }
}

/** The roles an officer may reserve an event to, as Discord lists them now. */
export async function listEventRoleChoices(guild: GuildGateway): Promise<EventRoleChoice[]> {
  return eventRoleChoices(await guild.listRoles());
}

/** The role the officer chose among the ones offered now: none when the event is open to everybody. */
export async function chooseEventRole(guild: GuildGateway, roleId: string): Promise<EventRole | undefined> {
  const chosen = (await listEventRoleChoices(guild)).find((choice) => choice.id === roleId);
  if (chosen === undefined) {
    throw new ValidationError(ROLE_NOT_OFFERED);
  }
  return reservedRole(chosen);
}
