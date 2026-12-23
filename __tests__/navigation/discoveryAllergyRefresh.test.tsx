import React from "react";
import {act,render} from "@testing-library/react-native";
import DiscoverFoods from "../../app/foods/discover";
import {palettes,spacing,radii,typeScale,shadows} from "@/theme/tokens";
const mockTheme={colors:palettes.light,spacing,radii,type:typeScale,shadows};
let mockFocus:(()=>void)|undefined;let mockBlocked:{allergen:string}[]=[];let mockFailure=false;
const mockRefresh=jest.fn();const mockFoods=["banana","carrot"].map(id=>({id,catalogKey:id,name:id,photoUri:null,firstAt:null,planned:false}));
jest.mock("expo-router",()=>({useRouter:()=>({push:jest.fn()}),useFocusEffect:(callback:()=>void)=>{mockFocus=callback;}}));
jest.mock("@/theme/ThemeProvider",()=>({useTheme:()=>mockTheme}));
jest.mock("react-i18next",()=>({useTranslation:()=>({t:(key:string)=>key,i18n:{language:"en"}})}));
jest.mock("@/components/Screen",()=>({Screen:({children}:{children:React.ReactNode})=><>{children}</>}));
jest.mock("@/components/ScreenBack",()=>({ScreenBack:()=>null}));
jest.mock("@/store/useBabyStore",()=>({useActiveBaby:()=>({id:"a"})}));
jest.mock("@/store/useFoodStore",()=>({useFoodStore:()=>({foods:mockFoods,refresh:mockRefresh})}));
jest.mock("@/db/repositories/allergyRepository",()=>({allergyRepository:{list:()=>{if(mockFailure)throw new Error("read failed");return mockBlocked;}}}));
beforeEach(()=>{mockBlocked=[];mockFailure=false;jest.clearAllMocks();});
it("refreshes reported allergies on return and removes the food from suggestions without remounting",()=>{
 const screen=render(<DiscoverFoods/>);act(()=>mockFocus!());expect(screen.getByText("Banana")).toBeTruthy();
 mockBlocked=[{allergen:"food:banana"}];act(()=>mockFocus!());expect(screen.queryByText("Banana")).toBeNull();expect(screen.getByText("Carrot")).toBeTruthy();
});
it("hides suggestions if the allergy registry cannot be read",()=>{
 const screen=render(<DiscoverFoods/>);act(()=>mockFocus!());mockFailure=true;act(()=>mockFocus!());
 expect(screen.queryByText("Banana")).toBeNull();expect(screen.getByText("entryQA.saveError")).toBeTruthy();
});
