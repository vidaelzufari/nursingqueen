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
