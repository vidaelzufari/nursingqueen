import { addDays, startOfDay } from "date-fns";
import { NursingSession, BottleEvent, PumpEvent, SleepSession } from "@/db/types";
import { Moment } from "@/db/repositories/momentRepository";
import { SolidMeal } from "@/db/repositories/foodRepository";
import { sleepPeriod, sleepSecondsBetween, validSleepSessions } from "./sleep";
export type DayEventKind = "nursing" | "bottle" | "pump" | "nap" | "night" | "solids" | "moment";
export interface DayEvent { id: string; kind: DayEventKind; at: Date; end: Date | null; running: boolean; minutes: number | null; ml: number | null; foodIds?: string[]; title?:string; photoUri?:string|null; route: string }
export function summarizeDay(day: Date, now: Date, nursing: NursingSession[], bottles: BottleEvent[], pumps: PumpEvent[], sleep: SleepSession[], meals: SolidMeal[], moments: Moment[] = []) {
  const from = startOfDay(day), until = new Date(Math.min(addDays(from, 1).getTime(), now.getTime()));
  const inside = (value: string) => { const time = new Date(value); return time >= from && time < addDays(from, 1) && time <= now; };
  // Stored duplicates must not inflate counts or amounts after imports/refreshes.
  const unique = <T extends {id:string}>(rows:T[]) => [...new Map(rows.map(row=>[row.id,row])).values()];
  nursing=unique(nursing); bottles=unique(bottles); pumps=unique(pumps); sleep=unique(sleep); meals=unique(meals); moments=unique(moments);
  const amount = (ml:number|null|undefined) => ml != null && Number.isFinite(ml) && ml >= 0 ? ml : null;
  nursing=nursing.filter(s=>!s.endedAt || (Number.isFinite(Date.parse(s.endedAt)) && Date.parse(s.endedAt)>=Date.parse(s.startedAt) && Date.parse(s.endedAt)<=now.getTime()));
  const validSleep=validSleepSessions(sleep,now);
  const events: DayEvent[] = [];
  for (const s of nursing.filter(s => inside(s.startedAt))) events.push({ id:s.id, kind:"nursing", at:new Date(s.startedAt), end:s.endedAt?new Date(s.endedAt):null, running:!s.endedAt, minutes:s.endedAt ? Math.max(0,(new Date(s.endedAt).getTime()-new Date(s.startedAt).getTime())/60000) : null, ml:amount(s.milkMl), route:`/entry/nursing/${s.id}` });
  for (const s of bottles.filter(s => inside(s.occurredAt))) events.push({id:s.id,kind:"bottle",at:new Date(s.occurredAt),end:null,running:false,minutes:null,ml:amount(s.ml),route:`/entry/bottle/${s.id}`});
  for (const s of pumps.filter(s => inside(s.startedAt))) events.push({id:s.id,kind:"pump",at:new Date(s.startedAt),end:null,running:false,minutes:null,ml:amount(s.totalMl),route:`/entry/pump/${s.id}`});
  for (const s of validSleep) {
    const at=new Date(s.startedAt), end=s.endedAt?new Date(s.endedAt):null;
    if (!Number.isFinite(at.getTime()) || at>now || (end && (!Number.isFinite(end.getTime()) || end<=at || end>now))) continue;
    if (at<until && (!end || end>from)) events.push({id:s.id,kind:sleepPeriod(s),at,end,running:!end,minutes:((end??now).getTime()-at.getTime())/60000,ml:null,route:`/sleep?id=${s.id}`});
  }
  for (const s of meals.filter(s => inside(s.occurredAt))) events.push({id:s.id,kind:"solids",at:new Date(s.occurredAt),end:null,running:false,minutes:null,ml:amount(s.ml),foodIds:s.foodIds,route:`/modals/meal-entry?id=${s.id}`});
  for (const m of moments.filter(m=>inside(m.occurredAt))) events.push({id:m.id,kind:"moment",at:new Date(m.occurredAt),end:null,running:false,minutes:null,ml:null,title:m.title,photoUri:m.photoUri,route:`/moments?id=${m.id}`});
  events.sort((a,b)=>a.at.getTime()-b.at.getTime());
  const nightSessions=validSleep.filter(s=>sleepPeriod(s)==="night");
  const totalSleepMinutes=sleepSecondsBetween(validSleep,from,until)/60;
  const nightMinutes=sleepSecondsBetween(nightSessions,from,until)/60;
  // A separate whole-night figure avoids presenting only the post-midnight
  // fragment as the duration of the previous night's sleep.
  const completedNights=nightSessions.filter(s=>s.endedAt && inside(s.endedAt));
  const nightFrom=completedNights.length ? new Date(Math.min(...completedNights.map(s=>Date.parse(s.startedAt)))) : from;
  const fullNightMinutes=sleepSecondsBetween(completedNights,nightFrom,until)/60;
  return {events,totalSleepMinutes,fullNightMinutes,hasCompletedNight:completedNights.length>0,feeds:events.filter(e=>e.kind==="nursing"||e.kind==="bottle").length,
    bottleMl:events.filter(e=>e.kind==="bottle").reduce((s,e)=>s+(e.ml??0),0),
    pumpMl:events.filter(e=>e.kind==="pump").reduce((s,e)=>s+(e.ml??0),0),
    nursingMinutes:sleepSecondsBetween(nursing.filter(s=>s.endedAt).map(s=>({...s,period:"nap" as const})),from,until)/60,
    napMinutes:Math.max(0,totalSleepMinutes-nightMinutes),
    nightMinutes,
    meals:events.filter(e=>e.kind==="solids").length};
}
