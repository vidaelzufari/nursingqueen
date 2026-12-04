import React from 'react';
import { AccessibilityInfo, AppState, Platform } from 'react-native';
import { render, waitFor } from '@testing-library/react-native';
import { MonthlyBirthday } from '@/components/MonthlyBirthday';
import { palettes,spacing,radii,typeScale,shadows } from '@/theme/tokens';
const mockTheme={colors:palettes.light,spacing,radii,type:typeScale,shadows,mode:'light'};
const mockData=new Map<string,string>();
const mockCancel=jest.fn(),mockSchedule=jest.fn();
let mockEnabled=true,mockGranted=true;
let mockBaby:{id:string;name:string;dateOfBirth:string}|null={id:'baby',name:'Maya',dateOfBirth:'2026-06-04'};
const mockT=(key:string,args?:{count:number})=>key==='birthday.title'?`Happy ${args?.count} months`:key;
jest.mock('react-i18next',()=>({useTranslation:()=>({t:mockT,i18n:{language:'en'}})}));
jest.mock('@/store/useBabyStore',()=>({useActiveBaby:()=>mockBaby}));
jest.mock('@/store/useSettingsStore',()=>({useSettingsStore:(select:(s:object)=>unknown)=>select({monthlyBirthdays:mockEnabled})}));
jest.mock('@/theme/ThemeProvider',()=>({useTheme:()=>mockTheme}));
jest.mock('@react-native-async-storage/async-storage',()=>({__esModule:true,default:{getItem:async(k:string)=>mockData.get(k)??null,setItem:async(k:string,v:string)=>{mockData.set(k,v);}}}));
jest.mock('expo-notifications',()=>({SchedulableTriggerInputTypes:{DATE:'date'},getPermissionsAsync:async()=>({granted:mockGranted}),getAllScheduledNotificationsAsync:async()=>[{identifier:'nq-birthday-old'},{identifier:'nq-timer-feed'}],cancelScheduledNotificationAsync:(id:string)=>mockCancel(id),scheduleNotificationAsync:(value:unknown)=>mockSchedule(value)}));
const os=Object.getOwnPropertyDescriptor(Platform,'OS'),state=Object.getOwnPropertyDescriptor(AppState,'currentState');
beforeEach(()=>{
 jest.useFakeTimers();jest.setSystemTime(new Date('2026-12-04T08:00:00Z'));jest.clearAllMocks();mockData.clear();mockEnabled=true;mockGranted=true;mockBaby={id:'baby',name:'Maya',dateOfBirth:'2026-06-04'};
 Object.defineProperty(Platform,'OS',{configurable:true,value:'ios'});Object.defineProperty(AppState,'currentState',{configurable:true,value:'active'});
 jest.spyOn(AppState,'addEventListener').mockReturnValue({remove:jest.fn()});
 jest.spyOn(AccessibilityInfo,'isReduceMotionEnabled').mockResolvedValue(true);
 jest.spyOn(AccessibilityInfo,'addEventListener').mockReturnValue({remove:jest.fn()} as unknown as ReturnType<typeof AccessibilityInfo.addEventListener>);
});
afterEach(()=>{jest.useRealTimers();jest.restoreAllMocks();if(os)Object.defineProperty(Platform,'OS',os);if(state)Object.defineProperty(AppState,'currentState',state);});
it('celebrates only once across remounts and schedules local birthday reminders without touching timers',async()=>{
 let screen=render(<MonthlyBirthday/>);
 await waitFor(()=>expect(screen.getByText('Happy 6 months')).toBeTruthy());
 await waitFor(()=>expect(mockSchedule).toHaveBeenCalledTimes(12));
 expect(mockCancel).toHaveBeenCalledWith('nq-birthday-old');expect(mockCancel).not.toHaveBeenCalledWith('nq-timer-feed');
 expect(mockSchedule.mock.calls[0]?.[0]).toEqual(expect.objectContaining({content:expect.objectContaining({data:{route:'/profile'}}),trigger:{type:'date',date:new Date('2026-12-04T09:00:00Z')}}));
 screen.unmount();screen=render(<MonthlyBirthday/>);
 await waitFor(()=>expect(mockSchedule).toHaveBeenCalledTimes(24));
 expect(screen.queryByText('Happy 6 months')).toBeNull();screen.unmount();
});
it('removes birthday reminders on opt-out while retaining the in-app celebration',async()=>{
 mockEnabled=false;const screen=render(<MonthlyBirthday/>);
 await waitFor(()=>expect(mockCancel).toHaveBeenCalledWith('nq-birthday-old'));
 expect(mockSchedule).not.toHaveBeenCalled();expect(screen.getByText('Happy 6 months')).toBeTruthy();screen.unmount();
});
it('never requests permission automatically or schedules when denied or no profile exists',async()=>{
 mockGranted=false;let screen=render(<MonthlyBirthday/>);
 await waitFor(()=>expect(mockCancel).toHaveBeenCalled());expect(mockSchedule).not.toHaveBeenCalled();screen.unmount();
 mockBaby=null;mockGranted=true;mockCancel.mockClear();screen=render(<MonthlyBirthday/>);
 await waitFor(()=>expect(mockCancel).toHaveBeenCalled());expect(mockSchedule).not.toHaveBeenCalled();screen.unmount();
});
