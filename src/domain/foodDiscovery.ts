import { Food } from "@/db/repositories/foodRepository";
import { foodAllergens } from "./allergens";
import { FOOD_CATALOG } from "./foods";
/** Inspiration only: never claims suitability, hidden-ingredient safety or a required age deadline. */
export function foodDiscovery(foods:Food[],blocked:readonly string[]){
 const tried=new Set(foods.filter(f=>f.firstAt).map(f=>f.id));
 const candidates=foods.filter(f=>!tried.has(f.id)&&!blocked.includes(`food:${f.id}`)&&!foodAllergens(f).some(a=>blocked.includes(a))&&Boolean(f.catalogKey));
 const planned=candidates.filter(f=>f.planned), remaining=candidates.filter(f=>!f.planned);
 const categories=new Map<string,Food[]>();
 for(const food of remaining){const category=FOOD_CATALOG.find(c=>c.id===food.catalogKey)?.category??"other";categories.set(category,[...(categories.get(category)??[]),food]);}
 const diverse:Food[]=[];while([...categories.values()].some(v=>v.length))for(const bucket of categories.values()){const next=bucket.shift();if(next)diverse.push(next);}
 return {count:tried.size,goal:101,suggestions:[...planned,...diverse].slice(0,6)};
}
