import { describe, expect, it } from "vitest";
import { wallClockToInstant } from "./dateTime.ts";
import { nightOpening, nightsToPlan, SERIES_WEEKS_AHEAD } from "./raidSeries.ts";

const paris = (wallClock: string) => wallClockToInstant(wallClock);

describe("nightsToPlan", () => {
  const firstStartsAt = paris("2026-12-09T21:00");
  const now = paris("2026-12-01T18:00");

  it("plans every week up to the horizon", () => {
    const nights = nightsToPlan({ firstStartsAt, plannedUntil: undefined }, now);
    expect(nights).toHaveLength(SERIES_WEEKS_AHEAD - 1);
    expect(nights.slice(0, 3)).toEqual([
      paris("2026-12-09T21:00"),
      paris("2026-12-16T21:00"),
      paris("2026-12-23T21:00"),
    ]);
  });

  it("keeps the time in Paris across a change of daylight saving time", () => {
    const nights = nightsToPlan(
      { firstStartsAt: paris("2027-03-24T21:00"), plannedUntil: undefined },
      paris("2027-03-20T12:00"),
    );
    expect(nights[1]?.toISOString()).toBe("2027-03-31T19:00:00.000Z");
  });

  it("plans only the nights after the latest kept and still to come", () => {
    const later = paris("2026-12-20T12:00");
    const nights = nightsToPlan({ firstStartsAt, plannedUntil: paris("2027-01-27T21:00") }, later);
    expect(nights).toEqual([paris("2027-02-03T21:00"), paris("2027-02-10T21:00")]);
    expect(nightsToPlan({ firstStartsAt, plannedUntil: paris("2027-02-10T21:00") }, later)).toEqual([]);
  });
});

describe("nightOpening", () => {
  const now = paris("2026-12-04T15:00");

  it("opens the day after the raid night before, at 9:00 in Paris", () => {
    expect(nightOpening(paris("2026-12-09T21:00"), now)).toEqual(paris("2026-12-10T09:00"));
    expect(nightOpening(paris("2027-03-27T21:00"), now)).toEqual(paris("2027-03-28T09:00"));
  });

  it("opens at once without a raid night before, or once that hour is past", () => {
    expect(nightOpening(undefined, now)).toEqual(now);
    expect(nightOpening(paris("2026-12-03T21:00"), now)).toEqual(now);
  });
});
