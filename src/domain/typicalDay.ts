import { addDays, format, startOfDay } from "date-fns";
import { BottleEvent, NursingSession, SleepSession } from "@/db/types";
import { sleepPeriod } from "./sleep";

type Observation = { id: string; start: Date; end: Date | null; kind: "nap" | "night" | "feed"; nursingMinutes?: number };
export interface TypicalSlot {
  kind: Observation["kind"];
  ordinal: number;
  samples: number;
  /** Circular mean of local wall-clock minutes. Null when times are too dispersed. */
  clockMinutes: number | null;
  durationMinutes: number | null;
  durationSamples: number;
  awakeBeforeMinutes: number | null;
  awakeBeforeSamples: number;
  gapAfterMinutes: number | null;
  gapAfterSamples: number;
}
export interface TypicalDaySummary {
  from: Date;
  until: Date;
  windowDays: number;
  napDays: number;
  feedDays: number;
  nightDays: number;
  averageNaps: number | null;
  averageFeeds: number | null;
  averageNapMinutes: number | null;
  averageFeedIntervalMinutes: number | null;
  slots: TypicalSlot[];
  excludedRecords: number;
}
const MINUTE = 60000;
const mean = (values: number[]) => values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
const valid = (date: Date) => Number.isFinite(date.getTime());
const dayKey = (date: Date) => format(date, "yyyy-MM-dd");

/** 23:50 and 00:10 average to midnight, never noon. Highly scattered times have no useful clock mean. */
export function meanClockMinutes(dates: Date[]): number | null {
  if (!dates.length) return null;
  const angles = dates.map(d => (d.getHours() * 60 + d.getMinutes()) / 1440 * Math.PI * 2);
  const x = mean(angles.map(Math.cos))!, y = mean(angles.map(Math.sin))!;
  if (Math.hypot(x, y) < .5) return null;
  return Math.round(((Math.atan2(y, x) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2) * 1440) % 1440;
}

/** Descriptive averages of recorded days, not a prediction or an inferred complete daily schedule. */
export function summarizeTypicalDay({ now, windowDays = 14, babyId, nursing = [], bottles = [], sleep = [] }: {
  now: Date; windowDays?: 7 | 14 | 30; babyId: string;
  nursing?: NursingSession[]; bottles?: BottleEvent[]; sleep?: SleepSession[];
}): TypicalDaySummary {
  const until = startOfDay(now), from = addDays(until, -windowDays);
  const inWindow = (date: Date) => valid(date) && date >= from && date < until;
  let excludedRecords = 0;
  const completedSleep: Observation[] = [];
  const feed: Observation[] = [];
  for (const s of [...new Map(sleep.filter(s => s.babyId === babyId).map(s => [s.id, s])).values()]) {
    const start = new Date(s.startedAt), end = s.endedAt ? new Date(s.endedAt) : null;
    if (!end) continue;
    if (!valid(start) || !valid(end) || end <= start || end > now || end.getTime() - start.getTime() > 24 * 60 * MINUTE) {
      if (inWindow(start) || !valid(start)) excludedRecords++;
      continue;
    }
    completedSleep.push({ id: s.id, start, end, kind: sleepPeriod(s) });
  }
  completedSleep.sort((a, b) => a.start.getTime() - b.start.getTime());
  // Quarantine overlapping intervals rather than adding their durations twice or silently repairing them.
  const overlaps = new Set<number>();
  let furthest = -Infinity, furthestIndex = -1;
  completedSleep.forEach((s, i) => {
    if (s.start.getTime() < furthest) { overlaps.add(i); overlaps.add(furthestIndex); }
    if (s.end!.getTime() > furthest) { furthest = s.end!.getTime(); furthestIndex = i; }
  });
  excludedRecords += completedSleep.filter((s, i) => overlaps.has(i) && inWindow(s.start)).length;
  const cleanSleep = completedSleep.filter((_, i) => !overlaps.has(i));
  for (const s of [...new Map(nursing.filter(s => s.babyId === babyId).map(s => [s.id, s])).values()]) {
    if (!s.endedAt) continue;
    const start = new Date(s.startedAt), end = new Date(s.endedAt);
    if (!valid(start) || !valid(end) || end <= start || end > now || end.getTime() - start.getTime() > 24 * 60 * MINUTE) {
      if (inWindow(start) || !valid(start)) excludedRecords++;
      continue;
    }
    feed.push({ id: `nursing-${s.id}`, start, end, kind: "feed", nursingMinutes: (end.getTime() - start.getTime()) / MINUTE });
  }
  for (const b of [...new Map(bottles.filter(s => s.babyId === babyId).map(s => [s.id, s])).values()]) {
    const start = new Date(b.occurredAt);
    if (!valid(start) || start > now) { if (inWindow(start) || !valid(start)) excludedRecords++; continue; }
    feed.push({ id: `bottle-${b.id}`, start, end: null, kind: "feed" });
  }
  feed.sort((a, b) => a.start.getTime() - b.start.getTime());
  const daysFor = (items: Observation[]) => new Set(items.filter(s => inWindow(s.start)).map(s => dayKey(s.start))).size;
  const naps = cleanSleep.filter(s => s.kind === "nap" && inWindow(s.start));
  const nights = cleanSleep.filter(s => s.kind === "night" && inWindow(s.start));
  const feeds = feed.filter(s => inWindow(s.start));
  const napDays = daysFor(naps), feedDays = daysFor(feeds), nightDays = daysFor(nights);
  const interval = (a: Date, b: Date | undefined) => {
    const value = b ? (b.getTime() - a.getTime()) / MINUTE : 0;
    return value > 0 && value <= 1440 ? value : null;
  };
  const gaps = new Map<string, { before: number | null; after: number | null }>();
  completedSleep.forEach((s, i) => {
    if (overlaps.has(i)) return;
    // An excluded intervening sleep must not become an invented long awake interval.
    gaps.set(s.id, {
      before: i && !overlaps.has(i - 1) ? interval(completedSleep[i - 1]!.end!, s.start) : null,
      after: !overlaps.has(i + 1) ? interval(s.end!, completedSleep[i + 1]?.start) : null,
    });
  });
  feed.forEach((s, i) => gaps.set(s.id, { before: null, after: interval(s.start, feed[i + 1]?.start) }));
  const groups = new Map<string, Observation[]>();
  for (const items of [naps, nights, feeds]) {
    const ordinals = new Map<string, number>();
    for (const item of items) {
      const date = dayKey(item.start), ordinal = (ordinals.get(date) ?? 0) + 1;
      ordinals.set(date, ordinal);
      const key = `${item.kind}-${ordinal}`, values = groups.get(key) ?? [];
      values.push(item); groups.set(key, values);
    }
  }
  const slots: TypicalSlot[] = [...groups].map(([key, values]) => {
    const duration = values.flatMap(s => s.kind === "feed" ? s.nursingMinutes != null ? [s.nursingMinutes] : [] : [(s.end!.getTime() - s.start.getTime()) / MINUTE]);
    const before = values.flatMap(s => gaps.get(s.id)?.before != null ? [gaps.get(s.id)!.before!] : []);
    const after = values.flatMap(s => gaps.get(s.id)?.after != null ? [gaps.get(s.id)!.after!] : []);
    return { kind: values[0]!.kind, ordinal: Number(key.split("-")[1]), samples: values.length,
      clockMinutes: values.length >= 3 ? meanClockMinutes(values.map(s => s.start)) : null,
      durationMinutes: duration.length >= 3 ? mean(duration) : null, durationSamples: duration.length,
      awakeBeforeMinutes: before.length >= 3 ? mean(before) : null, awakeBeforeSamples: before.length,
      gapAfterMinutes: after.length >= 3 ? mean(after) : null, gapAfterSamples: after.length };
  }).sort((a, b) => (a.clockMinutes ?? 1440) - (b.clockMinutes ?? 1440) || a.ordinal - b.ordinal || a.kind.localeCompare(b.kind));
  return { from, until, windowDays, napDays, feedDays, nightDays,
    averageNaps: napDays ? naps.length / napDays : null,
    averageFeeds: feedDays ? feeds.length / feedDays : null,
    averageNapMinutes: naps.length ? mean(naps.map(s => (s.end!.getTime() - s.start.getTime()) / MINUTE)) : null,
    averageFeedIntervalMinutes: mean(feeds.flatMap(s => gaps.get(s.id)?.after != null ? [gaps.get(s.id)!.after!] : [])),
    slots, excludedRecords };
}
