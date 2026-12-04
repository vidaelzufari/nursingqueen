import { birthdayToday, upcomingBirthdays } from '@/services/monthlyBirthday';
it('celebrates each full calendar month only on its anniversary',()=>{
 expect(birthdayToday('2026-06-04',new Date('2026-12-04T16:00:00'))).toBe(6);
 expect(birthdayToday('2026-06-04',new Date('2026-12-05T00:01:00'))).toBeNull();
 expect(birthdayToday('2026-06-04',new Date('2026-06-04T16:00:00'))).toBeNull();
});
it('handles month ends, leap years, and year boundaries using the original birthday',()=>{
 expect(birthdayToday('2024-01-31',new Date('2024-02-29T11:00:00'))).toBe(1);
 expect(birthdayToday('2024-01-31',new Date('2024-03-31T11:00:00'))).toBe(2);
 expect(birthdayToday('2024-02-29',new Date('2025-02-28T11:00:00'))).toBe(12);
 expect(birthdayToday('2026-12-31',new Date('2027-01-31T11:00:00'))).toBe(1);
});
it('schedules 12 future notifications at 9 am and includes today only before 9 am',()=>{
 const before=upcomingBirthdays('2026-01-31',new Date('2026-02-28T08:59:00'));
 const after=upcomingBirthdays('2026-01-31',new Date('2026-02-28T09:00:00'));
 expect(before).toHaveLength(12);expect(before[0]).toEqual({months:1,date:new Date('2026-02-28T09:00:00')});
 expect(after[0]).toEqual({months:2,date:new Date('2026-03-31T09:00:00')});
 expect(after.every(item=>item.date.getHours()===9)).toBe(true);
 expect(upcomingBirthdays('2026-12-03',new Date('2026-12-03T08:00:00'))[0]?.months).toBe(1);
});
it('ignores malformed and future birth dates',()=>{
 for(const dob of ['bad','2026-02-30','2028-01-01']){
  expect(birthdayToday(dob,new Date('2026-12-03'))).toBeNull();
  expect(upcomingBirthdays(dob,new Date('2026-12-03'))).toEqual([]);
 }
});

it('rejects an invalid clock without entering the scheduling loop',()=>{
 expect(birthdayToday('2026-01-01',new Date(NaN))).toBeNull();
 expect(upcomingBirthdays('2026-01-01',new Date(NaN))).toEqual([]);
});
