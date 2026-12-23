import { migrations } from "@/db/schema";
import { allergyRepository } from "@/db/repositories/allergyRepository";
let mockDatabase:object;
jest.mock("@/db/client",()=>({getDatabase:()=>mockDatabase}));
// eslint-disable-next-line @typescript-eslint/no-var-requires
const initSqlJs=require("sql.js/dist/sql-asm.js");
let SQL:Awaited<ReturnType<typeof initSqlJs>>,db:any; // eslint-disable-line @typescript-eslint/no-explicit-any
beforeAll(async()=>{SQL=await initSqlJs();});
beforeEach(()=>{
 db=new SQL.Database();db.run("PRAGMA foreign_keys=ON");for(const migration of migrations)for(const statement of migration.statements)db.run(statement);
 db.run("INSERT INTO babies VALUES ('a','Maya',NULL,'2026-06-01',0,'2026-06-01'),('b','Adam',NULL,'2026-06-01',0,'2026-06-01')");
 const query=(sql:string,params:unknown[]=[])=>{const statement=db.prepare(sql);try{statement.bind(params);const rows=[];while(statement.step())rows.push(statement.getAsObject());return rows;}finally{statement.free();}};
 mockDatabase={runSync:(sql:string,params:unknown[])=>db.run(sql,params),getAllSync:query,getFirstSync:(sql:string,params:unknown[])=>query(sql,params)[0]??null};
});
afterEach(()=>db.close());
it("persists explicitly reported status and keeps another baby's records isolated",()=>{
 allergyRepository.setStatus("a","egg","suspected","Discuss with clinician");expect(allergyRepository.list("b")).toEqual([]);
 allergyRepository.setStatus("a","egg","diagnosed","Parent reports diagnosis");expect(allergyRepository.list("a")).toHaveLength(1);expect(allergyRepository.list("a")[0]?.status).toBe("diagnosed");
});
it("never turns four symptom-free observations into a diagnosis or a validated food",()=>{
 for(const day of ["2026-01-01","2026-01-02","2026-01-03","2026-01-04"])allergyRepository.observe("a","egg",day,"none_noticed");
 expect(allergyRepository.observations("a")).toHaveLength(4);expect(allergyRepository.list("a")).toEqual([]);
 allergyRepository.observe("a","egg","2026-01-04","signs_noticed","Rash");expect(allergyRepository.observations("a")).toHaveLength(4);expect(allergyRepository.list("a")).toEqual([]);
});
it("rejects future or invalid observations and unknown allergen groups",()=>{
 expect(()=>allergyRepository.observe("a","egg","2999-01-01","none_noticed")).toThrow();expect(()=>allergyRepository.observe("a","egg","2026-02-30","none_noticed")).toThrow();
 expect(()=>allergyRepository.setStatus("a","unknown" as never,"suspected")).toThrow();expect(allergyRepository.observations("a")).toEqual([]);
});

it("supports a food-specific allergy outside the common groups and rejects another child's custom food",()=>{
 db.run("INSERT INTO foods(id,baby_id,name,created_at) VALUES ('banana','a','Banana','2026-01-01'),('private-food','b','Other','2026-01-01')");
 allergyRepository.setStatus("a","food:banana","suspected");expect(allergyRepository.list("a")[0]?.allergen).toBe("food:banana");
 expect(()=>allergyRepository.setStatus("a","food:private-food","diagnosed")).toThrow("Unknown food");
});

it("upgrades a build-35/version-10 journal without changing profile, food tags, meals or running timers",()=>{
 const old=new SQL.Database();try{
  old.run("PRAGMA foreign_keys=ON");for(const migration of migrations.filter(m=>m.version<=10))for(const statement of migration.statements)old.run(statement);
  old.run("INSERT INTO babies VALUES ('upgrade','Maya','file:///persisted-photo.jpg','2026-06-01',0,'2026-06-01')");
  old.run("INSERT INTO foods(id,baby_id,name,created_at,allergens_json) VALUES ('recipe','upgrade','Family recipe','2026-01-01','[\"egg\"]')");
  old.run("INSERT INTO solid_meals(id,baby_id,occurred_at,spoons,created_at,updated_at,meal_type) VALUES ('meal','upgrade','2026-12-20T12:00:00Z',3,'2026-12-20','2026-12-20','lunch')");
  old.run("INSERT INTO meal_foods(meal_id,food_id) VALUES ('meal','recipe')");
  old.run("INSERT INTO sleep_sessions(id,baby_id,started_at,created_at,updated_at,period) VALUES ('night','upgrade','2026-12-20T18:00:00Z','2026-12-20','2026-12-20','night')");
  const before=old.export();const original=new SQL.Database(before);
  try{for(const migration of migrations.filter(m=>m.version>10))for(const statement of migration.statements)old.run(statement);
   for(const table of ["babies","foods","solid_meals","meal_foods","sleep_sessions"])expect(old.exec(`SELECT * FROM ${table}`)).toEqual(original.exec(`SELECT * FROM ${table}`));
   old.run("INSERT INTO allergy_records VALUES ('upgrade','egg','suspected','Discuss with clinician','2026-12-21')");
   old.run("INSERT INTO allergen_observations VALUES ('upgrade','egg','2026-12-21','unsure',NULL,'2026-12-21')");
   const reopened=new SQL.Database(old.export());try{expect(reopened.exec("SELECT status FROM allergy_records")[0].values[0][0]).toBe("suspected");expect(reopened.exec("SELECT outcome FROM allergen_observations")[0].values[0][0]).toBe("unsure");}finally{reopened.close();}
  }finally{original.close();}
 }finally{old.close();}
});
