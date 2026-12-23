import { foodDiscovery } from "@/domain/foodDiscovery";
import { Food } from "@/db/repositories/foodRepository";
const food=(id:string,patch:Partial<Food>={}):Food=>({id,catalogKey:id,name:id,photoUri:null,firstAt:null,lastAt:null,times:0,planned:false,...patch});
it("excludes reported allergens and already tasted foods while prioritising parent plans",()=>{
 const result=foodDiscovery([food("egg_as_food"),food("carrot",{firstAt:"2026-01-01"}),food("zucchini"),food("apple",{planned:true})],["egg"]);
 expect(result.count).toBe(1);expect(result.suggestions.map(f=>f.id)).toEqual(["apple","zucchini"]);expect(result.goal).toBe(101);
});

it("excludes food-specific allergies even when no common allergen group applies",()=>{
 expect(foodDiscovery([food("banana"),food("carrot")],["food:banana"]).suggestions.map(f=>f.id)).toEqual(["carrot"]);
});
