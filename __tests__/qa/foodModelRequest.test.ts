import fs from "node:fs";
import vm from "node:vm";
it.each([undefined,"gpt-4.1-mini-2025-04-14"])("keeps food recognition request private and compatible with configured model %s",async override=>{
 let infer:((image:string,language:string)=>Promise<unknown>)|undefined;
 const fetch=jest.fn(async()=>({ok:true,json:async()=>({status:"completed",output:[{type:"message",content:[{type:"output_text",text:'{"foods":[]}'}]}]})}));
 const source=fs.readFileSync("server/food-recognition/index.js","utf8").replace("import { createFoodRecognitionHandler } from './handler.ts';","");
 vm.runInNewContext(source,{Deno:{env:{get:(key:string)=>key==="OPENAI_FOOD_MODEL"?override:key==="OPENAI_API_KEY"?"test-only-key":undefined},serve:()=>{}},createFoodRecognitionHandler:(deps:{infer:typeof infer})=>{infer=deps.infer;return()=>{};},fetch,AbortSignal,console});
 await infer!("data:image/jpeg;base64,AA==","en");
 const body=JSON.parse((fetch.mock.calls[0] as unknown as [string,{body:string}])[1].body);
 expect(body.model).toBe(override??"gpt-6-luna");expect(body.store).toBe(false);expect(body.text.format.strict).toBe(true);
 expect(body.reasoning).toEqual(override?undefined:{effort:"none"});expect(body.input[0].content).toHaveLength(2);
});
