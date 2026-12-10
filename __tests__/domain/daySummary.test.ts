import {summarizeDay} from "@/domain/daySummary";
import {sleepSecondsBetween} from "@/domain/sleep";
import {SleepSession} from "@/db/types";
const sleep=(id:string,start:string,end:string|null,period:"nap"|"night"="night"):SleepSession=>({id,babyId:"b",startedAt:start,endedAt:end,period,createdAt:start,updatedAt:start});
it("splits an overnight session at local midnight and keeps an active nap separate",()=>{
 const now=new Date(2026,10,20,15);
 const overnight=sleep("night",new Date(2026,10,19,22).toISOString(),new Date(2026,10,20,7).toISOString());
 const nap=sleep("nap",new Date(2026,10,20,14).toISOString(),null,"nap");
 const data=summarizeDay(now,now,[],[],[],[overnight,nap],[]);
 expect(data.nightMinutes).toBe(420);expect(data.napMinutes).toBe(60);
 expect(data.events.map(e=>e.kind)).toEqual(["night","nap"]);expect(data.events[1]?.running).toBe(true);
});
it("does not double count overlapping sleep or allow corrupt dates to poison totals",()=>{
 const from=new Date("2026-11-20T00:00Z"),now=new Date("2026-11-20T15:00Z");
 expect(sleepSecondsBetween([sleep("a","2026-11-20T10:00Z","2026-11-20T12:00Z"),sleep("b","2026-11-20T11:00Z","2026-11-20T13:00Z"),sleep("bad","bad",null)],from,now)).toBe(3*3600);
});
it("includes a moment on its day without treating it as a feed",()=>{
 const now=new Date("2026-11-20T15:00Z");const data=summarizeDay(now,now,[],[],[],[],[],[{id:"m",babyId:"b",kind:"clap",title:"First clap!",occurredAt:now.toISOString(),photoUri:"profile-photo:test.jpg",note:null}]);
 expect(data.events[0]?.kind).toBe("moment");expect(data.feeds).toBe(0);
});

it('shows the complete reported night separately from the calendar day fragment',()=>{
 const now=new Date(2026,11,10,8,20);
 const session=sleep('reported',new Date(2026,11,9,18,1).toISOString(),new Date(2026,11,10,5,31).toISOString());
 const today=summarizeDay(now,now,[],[],[],[session],[]);
 const yesterday=summarizeDay(new Date(2026,11,9),now,[],[],[],[session],[]);
 expect(today.fullNightMinutes).toBe(690);expect(today.totalSleepMinutes).toBe(331);
 expect(today.events[0]?.minutes).toBe(690);
 expect(yesterday.fullNightMinutes).toBe(0);expect(yesterday.totalSleepMinutes).toBe(359);
 expect(today.totalSleepMinutes+yesterday.totalSleepMinutes).toBe(690);
});
it('does not double count duplicated or overlapping nights, including overlaps with naps',()=>{
 const now=new Date('2026-11-20T15:00Z');
 const a=sleep('a','2026-11-20T01:00Z','2026-11-20T03:00Z');
 const data=summarizeDay(now,now,[],[],[],[a,a,sleep('b','2026-11-20T02:00Z','2026-11-20T04:00Z'),sleep('c','2026-11-20T03:00Z','2026-11-20T05:00Z','nap')],[]);
 expect(data.totalSleepMinutes).toBe(240);expect(data.nightMinutes).toBe(180);expect(data.napMinutes).toBe(60);
 expect(data.fullNightMinutes).toBe(180);expect(data.events).toHaveLength(3);
});
it('excludes invalid and future ended sleeps from every summary total',()=>{
 const now=new Date('2026-11-20T15:00Z');
 const data=summarizeDay(now,now,[],[],[],[sleep('bad','bad',null),sleep('future','2026-11-20T10:00Z','2099-01-01T00:00Z')],[]);
 expect(data.totalSleepMinutes).toBe(0);expect(data.fullNightMinutes).toBe(0);
});
it('deduplicates bottle and pump amounts and ignores negative or non-finite quantities',()=>{
 const now=new Date('2026-11-20T15:00Z');
 // Minimal synthetic records; repository metadata does not affect aggregation.
 const bottle={id:'b',occurredAt:now.toISOString(),ml:100} as import('@/db/types').BottleEvent;
 const pump={id:'p',startedAt:now.toISOString(),totalMl:70} as import('@/db/types').PumpEvent;
 const data=summarizeDay(now,now,[],[bottle,bottle,{...bottle,id:'bad',ml:NaN},{...bottle,id:'neg',ml:-20}],[pump,pump,{...pump,id:'badp',totalMl:Infinity}],[],[]);
 expect(data.bottleMl).toBe(100);expect(data.pumpMl).toBe(70);expect(data.feeds).toBe(3);
});
