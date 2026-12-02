import React from 'react';
import {AppState, Platform} from 'react-native';
import {render,waitFor} from '@testing-library/react-native';
import {TimerIntegrations} from '@/components/TimerIntegrations';
const mockPush=jest.fn(),mockSchedule=jest.fn(),mockCancel=jest.fn();
const mockStart=new Date(Date.now()-5*60000).toISOString();
let mockEnabled=true,mockGranted=true;
let mockNursing=[{id:'feed-1',startedAt:mockStart,endedAt:null}];
let mockScheduled:{identifier:string}[]=[];
const mockRouter={push:mockPush};const mockT=(key:string)=>key;
jest.mock('expo-router',()=>({useRouter:()=>mockRouter}));
jest.mock('react-i18next',()=>({useTranslation:()=>({t:mockT,i18n:{language:'en'}})}));
jest.mock('@/store/useLogStore',()=>({useLogStore:(select:(s:object)=>unknown)=>select({nursingSessions:mockNursing})}));
jest.mock('@/store/useSleepStore',()=>({useSleepStore:(select:(s:object)=>unknown)=>select({sessions:[]})}));
jest.mock('@/store/useSettingsStore',()=>({useSettingsStore:(select:(s:object)=>unknown)=>select({timerReminders:mockEnabled,liveActivities:true})}));
jest.mock('expo-notifications',()=>({
 SchedulableTriggerInputTypes:{DATE:'date'},setNotificationHandler:jest.fn(),
 addNotificationResponseReceivedListener:()=>({remove:jest.fn()}),getLastNotificationResponseAsync:async()=>null,
 getPermissionsAsync:async()=>({granted:mockGranted}),getAllScheduledNotificationsAsync:async()=>mockScheduled,
 scheduleNotificationAsync:(value:unknown)=>mockSchedule(value),cancelScheduledNotificationAsync:(id:string)=>mockCancel(id),
}));
const os=Object.getOwnPropertyDescriptor(Platform,'OS');
beforeEach(()=>{jest.spyOn(AppState,'addEventListener').mockReturnValue({remove:jest.fn()});Object.defineProperty(Platform,'OS',{configurable:true,value:'android'});jest.clearAllMocks();mockEnabled=true;mockGranted=true;mockScheduled=[];mockNursing=[{id:'feed-1',startedAt:mockStart,endedAt:null}];mockSchedule.mockImplementation(async x=>{mockScheduled.push({identifier:x.identifier});return x.identifier;});});
afterEach(()=>{if(os)Object.defineProperty(Platform,'OS',os);});
it('schedules an Android feed check with the SDK date trigger and an edit/finish route',async()=>{
 const s=render(<TimerIntegrations/>);try{
 await waitFor(()=>expect(mockSchedule).toHaveBeenCalledTimes(1));
 expect(mockSchedule).toHaveBeenCalledWith(expect.objectContaining({content:expect.objectContaining({data:{route:'/entry/nursing/feed-1'}}),trigger:{type:'date',date:new Date(Date.parse(mockStart)+30*60000)}}));
 }finally{s.unmount();}
});
it('cancels the completed feed reminder without cancelling unrelated notifications',async()=>{
 mockScheduled=[{identifier:`nq-timer-feed-1-${mockStart}`},{identifier:'other-app-feature'}];
 const s=render(<TimerIntegrations/>);try{await waitFor(()=>expect(mockSchedule).not.toHaveBeenCalled());mockNursing=[];s.rerender(<TimerIntegrations/>);
 await waitFor(()=>expect(mockCancel).toHaveBeenCalledWith(`nq-timer-feed-1-${mockStart}`));expect(mockCancel).not.toHaveBeenCalledWith('other-app-feature');}finally{s.unmount();}
});
it('does not reschedule a reminder already registered for the same start time',async()=>{
 mockScheduled=[{identifier:`nq-timer-feed-1-${mockStart}`}];const spy=jest.spyOn(AppState,'addEventListener');const s=render(<TimerIntegrations/>);try{await waitFor(()=>expect(spy).toHaveBeenCalled());expect(mockSchedule).not.toHaveBeenCalled();}finally{s.unmount();spy.mockRestore();}
});
it('keeps logging usable when notifications are denied',async()=>{
 mockGranted=false;const s=render(<TimerIntegrations/>);try{await new Promise(resolve=>setTimeout(resolve,10));expect(mockSchedule).not.toHaveBeenCalled();expect(mockPush).not.toHaveBeenCalled();}finally{s.unmount();}
});
it('cancels owned reminders when the user opts out',async()=>{
 mockEnabled=false;mockScheduled=[{identifier:'nq-timer-old'}];const s=render(<TimerIntegrations/>);try{await waitFor(()=>expect(mockCancel).toHaveBeenCalledWith('nq-timer-old'));expect(mockSchedule).not.toHaveBeenCalled();}finally{s.unmount();}
});
