import { feedingOccasions, personalFeedForecast } from "@/domain/personalFeedForecast";
it("groups a nursing feed and top-up only in prediction inputs without changing source logs",()=>{
 const times=[new Date("2026-12-23T06:00Z"),new Date("2026-12-23T06:10Z"),new Date("2026-12-23T09:00Z")];
 expect(feedingOccasions(times,new Date("2026-12-23T10:00Z")).map(t=>t.toISOString())).toEqual(["2026-12-23T06:00:00.000Z","2026-12-23T09:00:00.000Z"]);expect(times).toHaveLength(3);
});
it("does not train on invalid or future logs and keeps an honest nonzero window",()=>{
 const times=[6,8,10].map(hour=>new Date(2026,11,23,hour));
 const now=new Date(2026,11,23,11);const base=personalFeedForecast(times,now);
 expect(personalFeedForecast([...times,new Date("invalid"),new Date(2027,0,1)],now)).toEqual(base);
 expect(base.forecast!.latest.getTime()-base.forecast!.earliest.getTime()).toBeGreaterThanOrEqual(30*60000);
 expect(base.method).toBe("baseline");
});
it("selects the time-of-day candidate only after paired chronological wins",()=>{
 const times:Date[]=[];for(let day=10;day<=23;day++)for(const hour of [6,7,10,11,14,15,18,19,22]){const at=new Date(2026,11,day,hour);if(at<=new Date(2026,11,23,7,10))times.push(at);}
 const result=personalFeedForecast(times,new Date(2026,11,23,7,10));
 expect(result.checks).toBeGreaterThanOrEqual(6);expect(result.method).toBe("adaptive");expect(result.forecast?.at.getHours()).toBe(10);
});

it("keeps the baseline when an adaptive model does not improve historical accuracy",()=>{
 const now=new Date("2026-12-23T12:00:00Z");const times=Array.from({length:100},(_,i)=>new Date(now.getTime()-(100-i)*2*3600000));
 const result=personalFeedForecast(times,now);expect(result.checks).toBeGreaterThanOrEqual(6);expect(result.method).toBe("baseline");
});
