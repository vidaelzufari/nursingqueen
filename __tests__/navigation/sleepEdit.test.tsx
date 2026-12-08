import React from "react";
import {TextInput} from "react-native";
import {render,fireEvent} from "@testing-library/react-native";
import {format} from "date-fns";
import SleepScreen from "../../app/sleep";
import {palettes,spacing,radii,typeScale,shadows} from "@/theme/tokens";
const MockTextInput=TextInput;
const mockTheme={colors:palettes.light,spacing,radii,type:typeScale,shadows};
const mockRouter={back:jest.fn(),canGoBack:()=>true,replace:jest.fn(),push:jest.fn()};
const mockUpdate=jest.fn(),mockStop=jest.fn(),mockSave=jest.fn(),mockAdjust=jest.fn();
const mockParams: {id?:string} = {id:"s"};
const mockStarted="2026-11-20T08:00:37Z";
const mockState={sessions:[{id:"s",babyId:"b",startedAt:mockStarted,endedAt:null,period:"nap"}],babyId:"b",updateRunning:mockUpdate,save:mockSave,stop:mockStop,adjustStart:mockAdjust};
jest.mock("expo-router",()=>({useRouter:()=>mockRouter,useLocalSearchParams:()=>mockParams}));
jest.mock("react-i18next",()=>({useTranslation:()=>({t:(key:string)=>key,i18n:{language:"en"}})}));
jest.mock("react-native-safe-area-context",()=>({useSafeAreaInsets:()=>({top:0,bottom:0,left:0,right:0})}));
jest.mock("@/theme/ThemeProvider",()=>({useTheme:()=>mockTheme}));
jest.mock("@/store/useSleepStore",()=>({useSleepStore:()=>mockState}));
jest.mock("@/components/ScreenBack",()=>({ScreenBack:()=>null}));
jest.mock("@/components/SleepInsights",()=>({SleepInsights:()=>null}));
jest.mock("@/components/DateTimeField",()=>({DateTimeField:({label,value,onChange}:{label:string;value:string;onChange:(s:string)=>void})=><MockTextInput testID={label} value={value} onChangeText={onChange}/>}));
jest.mock("expo-haptics",()=>({impactAsync:jest.fn(async()=>{}),ImpactFeedbackStyle:{Light:"light"}}));
beforeEach(()=>{jest.clearAllMocks();mockParams.id="s";});
it("saves a revised start while the sleep remains active",()=>{
 const screen=render(<SleepScreen/>);
 expect(screen.queryByTestId("sleep.to")).toBeNull();
 fireEvent.changeText(screen.getByTestId("sleep.from"),format(new Date(Date.parse(mockStarted)-600000),"yyyy-MM-dd HH:mm"));
 fireEvent.press(screen.getByTestId("sleep-edit-save"));
 expect(mockUpdate).toHaveBeenCalledWith("s",expect.any(Date),"nap");
 expect(mockSave).not.toHaveBeenCalled();expect(mockStop).not.toHaveBeenCalled();
});
it("stops only when the dedicated stop button is pressed",()=>{
 const screen=render(<SleepScreen/>);fireEvent.press(screen.getByTestId("sleep-edit-stop"));
 expect(mockStop).toHaveBeenCalledWith("s");expect(mockUpdate).not.toHaveBeenCalled();
});

it('keeps the sleep editor open when stopping fails so the parent can retry',()=>{
 mockRouter.back.mockClear();mockStop.mockImplementationOnce(()=>{throw new Error('database is locked');});
 const screen=render(<SleepScreen/>);
 expect(()=>fireEvent.press(screen.getByTestId('sleep-edit-stop'))).not.toThrow();
 expect(mockRouter.back).not.toHaveBeenCalled();screen.unmount();
});

it('opens a sleep with a damaged stored start date without crashing or silently replacing its time',()=>{
 const original=mockState.sessions;
 mockState.sessions=[{...original[0]!,startedAt:'not-a-date'}];
 try{
  const screen=render(<SleepScreen/>);
  expect(screen.getByTestId('sleep.from').props.value).toBe('');
  fireEvent.press(screen.getByTestId('sleep-edit-save'));
  expect(mockUpdate).not.toHaveBeenCalled();expect(mockSave).not.toHaveBeenCalled();screen.unmount();
 }finally{mockState.sessions=original;}
});

 it("subtracts elapsed time with minus and adds elapsed time with plus, without stopping sleep",()=>{
  delete mockParams.id;
  const screen=render(<SleepScreen/>);
  fireEvent.press(screen.getByTestId("sleep-duration-minus"));
  expect(mockAdjust).toHaveBeenLastCalledWith("s",60);
  fireEvent.press(screen.getByTestId("sleep-duration-plus"));
  expect(mockAdjust).toHaveBeenLastCalledWith("s",-60);
  expect(mockStop).not.toHaveBeenCalled();screen.unmount();
 });
 it("disables subtraction below one elapsed minute but allows adding time",()=>{
  delete mockParams.id;const original=mockState.sessions;
  mockState.sessions=[{...original[0]!,startedAt:new Date(Date.now()-10000).toISOString()}];
  try {const screen=render(<SleepScreen/>);
   fireEvent.press(screen.getByTestId("sleep-duration-minus"));expect(mockAdjust).not.toHaveBeenCalled();
   fireEvent.press(screen.getByTestId("sleep-duration-plus"));expect(mockAdjust).toHaveBeenCalledWith("s",-60);screen.unmount();
  } finally {mockState.sessions=original;}
 });
