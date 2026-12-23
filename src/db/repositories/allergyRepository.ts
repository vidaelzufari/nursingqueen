import { getDatabase } from "../client";
import { AllergenId, validateAllergens } from "@/domain/allergens";
import { format, isValid, parse } from "date-fns";
export type AllergyStatus="suspected"|"diagnosed";
export type ObservationOutcome="none_noticed"|"signs_noticed"|"unsure";
export type AllergyTarget=AllergenId|`food:${string}`;
export interface AllergyRecord { allergen:AllergyTarget;status:AllergyStatus;note:string|null }
export interface AllergenObservation { allergen:AllergenId;observedOn:string;outcome:ObservationOutcome;note:string|null }
const text=(note:string)=>{if(note.length>2000)throw new Error("Note too long");return note.trim()||null;};
export const allergyRepository={
 list(babyId:string):AllergyRecord[]{return getDatabase().getAllSync<AllergyRecord>("SELECT allergen,status,note FROM allergy_records WHERE baby_id=?",[babyId]);},
 observations(babyId:string):AllergenObservation[]{return getDatabase().getAllSync<{allergen:AllergenId;observed_on:string;outcome:ObservationOutcome;note:string|null}>("SELECT * FROM allergen_observations WHERE baby_id=? ORDER BY observed_on",[babyId]).map(r=>({allergen:r.allergen,observedOn:r.observed_on,outcome:r.outcome,note:r.note}));},
 setStatus(babyId:string,allergen:AllergyTarget,status:AllergyStatus|null,note=""){
  if(allergen.startsWith("food:")){
   const foodId=allergen.slice(5);
   if(!getDatabase().getFirstSync("SELECT id FROM foods WHERE id=? AND (baby_id IS NULL OR baby_id=?)",[foodId,babyId]))throw new Error("Unknown food");
  }else validateAllergens([allergen]);
  const clean=text(note);
  if(status===null){getDatabase().runSync("DELETE FROM allergy_records WHERE baby_id=? AND allergen=?",[babyId,allergen]);return;}
  if(status!=="suspected"&&status!=="diagnosed")throw new Error("Unknown allergy status");
  getDatabase().runSync("INSERT INTO allergy_records(baby_id,allergen,status,note,updated_at) VALUES(?,?,?,?,?) ON CONFLICT(baby_id,allergen) DO UPDATE SET status=excluded.status,note=excluded.note,updated_at=excluded.updated_at",[babyId,allergen,status,clean,new Date().toISOString()]);
 },
 observe(babyId:string,allergen:AllergenId,day:string,outcome:ObservationOutcome,note=""){
  validateAllergens([allergen]);const parsed=parse(day,"yyyy-MM-dd",new Date());
  if(!isValid(parsed)||format(parsed,"yyyy-MM-dd")!==day||day>format(new Date(),"yyyy-MM-dd"))throw new Error("Invalid observation date");
  if(!["none_noticed","signs_noticed","unsure"].includes(outcome))throw new Error("Unknown outcome");
  getDatabase().runSync("INSERT INTO allergen_observations(baby_id,allergen,observed_on,outcome,note,updated_at) VALUES(?,?,?,?,?,?) ON CONFLICT(baby_id,allergen,observed_on) DO UPDATE SET outcome=excluded.outcome,note=excluded.note,updated_at=excluded.updated_at",[babyId,allergen,day,outcome,text(note),new Date().toISOString()]);
 }
};
