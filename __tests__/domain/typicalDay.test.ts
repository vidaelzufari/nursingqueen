import { meanClockMinutes, summarizeTypicalDay } from "@/domain/typicalDay";
import { BottleEvent, NursingSession, SleepSession } from "@/db/types";

const at = (day: number, hour: number, minute = 0) => new Date(2026, 10, day, hour, minute);
const now = new Date(2026, 11, 1, 14);
const nap = (id: string, start: Date, end: Date | null, period: "nap" | "night" = "nap"): SleepSession => ({ id, babyId: "b", startedAt: start.toISOString(), endedAt: end?.toISOString() ?? null, period, createdAt: start.toISOString(), updatedAt: start.toISOString() });
const bottle = (id: string, start: Date): BottleEvent => ({ id, babyId: "b", occurredAt: start.toISOString(), ml: 90, milkType: "formula", note: null, needsDetail: false, stashItemId: null, createdAt: start.toISOString(), updatedAt: start.toISOString() });
const nurse = (id: string, start: Date, end: Date | null): NursingSession => ({ id, babyId: "b", startedAt: start.toISOString(), endedAt: end?.toISOString() ?? null, durationSeconds: null, side: "unknown", note: null, createdAt: start.toISOString(), updatedAt: start.toISOString() });

it("averages naps, ordinal times, durations, awake windows and milk feeds independently", () => {
  const sleep: SleepSession[] = [], bottles: BottleEvent[] = [], nursing: NursingSession[] = [];
  for (const day of [28, 29, 30]) {
    sleep.push(nap(`nap1-${day}`, at(day, 9), at(day, 10)), nap(`nap2-${day}`, at(day, 13), at(day, 14)));
    nursing.push(nurse(`nurse-${day}`, at(day, 8), at(day, 8, 15)));
    bottles.push(bottle(`b1-${day}`, at(day, 11)), bottle(`b2-${day}`, at(day, 16)));
  }
  for (const day of [27, 28, 29, 30]) sleep.push(nap(`night-${day}`, at(day, 22), at(day + 1, 7), "night"));
  const result = summarizeTypicalDay({ now, babyId: "b", sleep, bottles, nursing });
  expect(result.napDays).toBe(3); expect(result.averageNaps).toBe(2); expect(result.averageNapMinutes).toBe(60);
  expect(result.feedDays).toBe(3); expect(result.averageFeeds).toBe(3);
  const first = result.slots.find(s => s.kind === "nap" && s.ordinal === 1)!;
  expect(first).toMatchObject({ clockMinutes: 540, durationMinutes: 60, awakeBeforeMinutes: 120, gapAfterMinutes: 180, samples: 3 });
  const second = result.slots.find(s => s.kind === "nap" && s.ordinal === 2)!;
  expect(second).toMatchObject({ clockMinutes: 780, durationMinutes: 60, awakeBeforeMinutes: 180, gapAfterMinutes: 480 });
  const feed = result.slots.find(s => s.kind === "feed" && s.ordinal === 1)!;
  expect(feed).toMatchObject({ clockMinutes: 480, durationMinutes: 15, gapAfterMinutes: 180, durationSamples: 3 });
  expect(result.slots.find(s => s.kind === "feed" && s.ordinal === 2)?.durationMinutes).toBeNull();
  expect(result.slots.map(s => s.clockMinutes)).toEqual([480, 540, 660, 780, 960, 1320]);
});

it("excludes today's partial counts, running timers, future, invalid and another baby's logs", () => {
  const bad = nap("bad", at(30, 10), at(30, 9));
  const sleep = [nap("prior", at(30, 9), at(30, 10)), nap("today", new Date(2026, 11, 1, 8), new Date(2026, 11, 1, 9)), nap("active", at(30, 12), null), bad, { ...nap("other", at(30, 15), at(30, 16)), babyId: "other" }];
  const result = summarizeTypicalDay({ now, babyId: "b", sleep,
    bottles: [bottle("prior", at(30, 8)), bottle("today", new Date(2026, 11, 1, 10)), bottle("future", new Date(2026, 11, 2, 8))],
    nursing: [nurse("active", at(30, 10), null), nurse("invalid", at(30, 12), at(30, 11))] });
  expect(result.averageNaps).toBe(1); expect(result.napDays).toBe(1);
  expect(result.averageFeeds).toBe(1); expect(result.feedDays).toBe(1);
  expect(result.excludedRecords).toBe(2);
  expect(result.slots.find(s => s.kind === "nap")?.clockMinutes).toBeNull();
});

it("uses activity-specific recorded days and exposes the denominator instead of inventing zero days", () => {
  const result = summarizeTypicalDay({ now, babyId: "b", windowDays: 7,
    sleep: [nap("a", at(29, 9), at(29, 10)), nap("b", at(29, 14), at(29, 15)), nap("c", at(30, 9), at(30, 10))],
    bottles: [bottle("a", at(30, 8))] });
  expect(result.averageNaps).toBe(1.5); expect(result.napDays).toBe(2);
  expect(result.averageFeeds).toBe(1); expect(result.feedDays).toBe(1);
});

it("uses a circular clock mean at midnight and suppresses highly scattered times", () => {
  expect(meanClockMinutes([at(29, 23, 50), at(30, 0, 10)])).toBe(0);
  expect(meanClockMinutes([at(29, 0), at(29, 12)])).toBeNull();
  expect(meanClockMinutes([])).toBeNull();
});

it("requires three observations for each slot, not just three logs overall", () => {
  const result = summarizeTypicalDay({ now, babyId: "b", sleep: [nap("a", at(30, 9), at(30, 10)), nap("b", at(30, 13), at(30, 14)), nap("c", at(30, 16), at(30, 17))] });
  expect(result.slots).toHaveLength(3);
  expect(result.slots.every(s => s.clockMinutes === null && s.durationMinutes === null)).toBe(true);
});

it("does not invent waking intervals through excluded overlapping sleep", () => {
  const sleep = [nap("early", at(30, 6), at(30, 7)), nap("bad1", at(30, 9), at(30, 11)), nap("bad2", at(30, 10), at(30, 12)), nap("last", at(30, 14), at(30, 15))];
  const result = summarizeTypicalDay({ now, babyId: "b", sleep });
  expect(result.excludedRecords).toBe(2); expect(result.averageNaps).toBe(2);
  expect(result.slots.every(s => s.awakeBeforeSamples === 0 && s.gapAfterSamples === 0)).toBe(true);
});

it("counts a duplicate ID once without merging distinct bottles at the same time", () => {
  const b = bottle("same", at(30, 8));
  const result = summarizeTypicalDay({ now, babyId: "b", bottles: [b, b, bottle("different", at(30, 8))] });
  expect(result.averageFeeds).toBe(2);
  expect(result.averageFeedIntervalMinutes).toBeNull();
});

it("uses completed calendar-day boundaries for the chosen range and changes after history edits", () => {
  const inputs = { now, babyId: "b", bottles: [bottle("old", at(20, 8)), bottle("recent", at(30, 11))] };
  expect(summarizeTypicalDay({ ...inputs, windowDays: 7 }).feedDays).toBe(1);
  expect(summarizeTypicalDay({ ...inputs, windowDays: 14 }).feedDays).toBe(2);
  expect(summarizeTypicalDay({ ...inputs, bottles: [] }).averageFeeds).toBeNull();
});

it("treats daylight-saving elapsed time as real time, while clock labels remain local", () => {
  const result = summarizeTypicalDay({ now, babyId: "b", windowDays: 30, sleep: [nap("dst", new Date("2026-11-01T01:30:00-04:00"), new Date("2026-11-01T02:30:00-05:00"))] });
  expect(result.averageNapMinutes).toBe(120);
});

it("returns useful empty statistics and excludes impossible day-long sleep", () => {
  const result = summarizeTypicalDay({ now, babyId: "b", sleep: [nap("long", at(28, 9), at(30, 10)), { ...nap("bad", at(30, 10), at(30, 11)), startedAt: "bad" }] });
  expect(result.averageNaps).toBeNull(); expect(result.averageFeeds).toBeNull(); expect(result.slots).toEqual([]);
  expect(result.excludedRecords).toBe(2);
});
