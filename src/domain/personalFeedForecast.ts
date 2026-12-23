import { Forecast, forecastNext } from "./forecast";
const DAY=86400000,MINUTE=60000;
const median=(values:number[])=>{const sorted=[...values].sort((a,b)=>a-b),i=Math.floor(sorted.length/2);return sorted.length%2?sorted[i]!:(sorted[i-1]!+sorted[i]!)/2;};
/** Nursing + top-up bottle logs describe one occasion, not a five-minute routine.
 * Only the predictor groups these logs; the source journal and statistics are untouched.
 */
export function feedingOccasions(times:Date[],now:Date):Date[]{
 const sorted=[...new Set(times.filter(t=>Number.isFinite(t.getTime())&&t<=now&&now.getTime()-t.getTime()<=14*DAY).map(t=>t.getTime()))].sort((a,b)=>a-b);
 const grouped:number[]=[];for(const at of sorted)if(!grouped.length||at-grouped[grouped.length-1]!>20*MINUTE)grouped.push(at);
 return grouped.map(t=>new Date(t));
}
function adaptive(times:Date[],anchor:Date):Forecast|null{
 const hour=(d:Date)=>d.getHours()+d.getMinutes()/60;
 const pairs=times.slice(1).map((time,i)=>({anchor:times[i]!,gap:time.getTime()-times[i]!.getTime()})).filter(p=>p.anchor<anchor&&p.gap>20*MINUTE&&p.gap<=12*3600000);
 const nearest=pairs.map(p=>{const diff=Math.abs(hour(p.anchor)-hour(anchor));return {...p,distance:Math.min(diff,24-diff)};}).sort((a,b)=>a.distance-b.distance||b.anchor.getTime()-a.anchor.getTime()).slice(0,9);
 if(nearest.length<4||new Set(nearest.map(p=>p.anchor.toDateString())).size<3)return null;
 const weighted=nearest.map(p=>({...p,weight:Math.exp(-(anchor.getTime()-p.anchor.getTime())/(7*DAY))/(.5+p.distance)})).sort((a,b)=>a.gap-b.gap);
 const total=weighted.reduce((sum,p)=>sum+p.weight,0);
 const q=(fraction:number)=>{let sum=0;for(const p of weighted){sum+=p.weight;if(sum>=total*fraction)return p.gap;}return weighted.at(-1)!.gap;};
 const middle=q(.5),low=q(.2),high=q(.8);if((high-low)/middle>.8)return null;
 return {at:new Date(anchor.getTime()+middle),earliest:new Date(anchor.getTime()+Math.min(low,middle-15*MINUTE)),latest:new Date(anchor.getTime()+Math.max(high,middle+15*MINUTE)),samples:nearest.length,confidence:"early"};
}
/** Select on chronological historical comparisons, never on future events.
 * A candidate replaces the baseline only with >=6 paired checks and a 10% lower MAE.
 */
export function personalFeedForecast(input:Date[],now:Date){
 const times=feedingOccasions(input,now),last=times.at(-1);
 let candidateError=0,baselineError=0,checks=0;const residuals:number[]=[];
 for(let i=Math.max(5,times.length-20);i<times.length;i++){
  const history=times.slice(0,i),anchor=history.at(-1)!;
  const candidate=adaptive(history,anchor);
  const gaps=history.slice(1).map((time,index)=>time.getTime()-history[index]!.getTime()).filter(gap=>gap>20*MINUTE&&gap<=12*3600000).slice(-20);
  const baseline=forecastNext(history,anchor)?.at??(gaps.length?new Date(anchor.getTime()+median(gaps)):null);
  if(!candidate||!baseline)continue;
  checks++;candidateError+=Math.abs(times[i]!.getTime()-candidate.at.getTime());baselineError+=Math.abs(times[i]!.getTime()-baseline.getTime());
  residuals.push(Math.abs(times[i]!.getTime()-baseline.getTime()));
 }
 const candidate=last&&now.getTime()-last.getTime()<=DAY?adaptive(times,last):null;
 const useAdaptive=Boolean(candidate&&checks>=6&&candidateError<baselineError*.9);
 const forecast=useAdaptive?candidate:forecastNext(times,now);
 const errorMinutes=checks?(useAdaptive?candidateError:baselineError)/checks/MINUTE:null;
 // Nonzero windows communicate uncertainty even for perfectly regular training logs.
 if(forecast){const spread=Math.max(15*MINUTE,checks&&!useAdaptive?median(residuals):0);forecast.earliest=new Date(Math.min(forecast.earliest.getTime(),forecast.at.getTime()-spread));forecast.latest=new Date(Math.max(forecast.latest.getTime(),forecast.at.getTime()+spread));}
 return {times,forecast,method:useAdaptive?"adaptive" as const:"baseline" as const,checks,errorMinutes};
}
