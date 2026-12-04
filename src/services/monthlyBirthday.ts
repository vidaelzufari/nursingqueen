import { addMonths, isSameDay } from "date-fns";
import { parseBirthDate } from "@/domain/birthDate";
import { computeAge } from "@/domain/dateMath";

export function birthdayToday(dob: string, now: Date): number | null {
  const birth = parseBirthDate(dob);
  if (!birth || !Number.isFinite(now.getTime()) || birth > now) return null;
  const months = computeAge(birth, now).months;
  return months > 0 && isSameDay(addMonths(birth, months), now) ? months : null;
}

/** Calendar anniversaries, clamped to the last day for births on the 29th–31st. */
export function upcomingBirthdays(dob: string, now: Date): { months: number; date: Date }[] {
  const birth = parseBirthDate(dob);
  if (!birth || !Number.isFinite(now.getTime()) || birth > now) return [];
  const start = Math.max(1, computeAge(birth, now).months);
  const result: { months: number; date: Date }[] = [];
  for (let months = start; result.length < 12; months++) {
    const date = addMonths(birth, months);
    date.setHours(9, 0, 0, 0);
    if (date > now) result.push({ months, date });
  }
  return result;
}
