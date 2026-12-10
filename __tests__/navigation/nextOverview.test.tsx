import React from 'react';
import { render,fireEvent } from '@testing-library/react-native';
import { RoutineOutlook } from '@/components/RoutineOutlook';
import { palettes,radii,shadows,spacing,typeScale } from '@/theme/tokens';
const mockTheme={colors:palettes.light,radii,shadows,spacing,type:typeScale};
const mockPush=jest.fn();
let mockActivities=['nursing','pump','sleep'];
const mockState={nursingSessions:[],bottleEvents:[],pumpEvents:[] as {startedAt:string}[]};
jest.mock('@/theme/ThemeProvider',()=>({useTheme:()=>mockTheme}));
jest.mock('@/components/Icon',()=>({Icon:()=>null}));
jest.mock('expo-router',()=>({useRouter:()=>({push:mockPush})}));
jest.mock('react-i18next',()=>({useTranslation:()=>({t:(key:string)=>key,i18n:{language:'en'}})}));
jest.mock('@/store/useBabyStore',()=>({useActiveBaby:()=>({id:'b',dateOfBirth:'2026-06-01'})}));
jest.mock('@/store/useLogStore',()=>({useLogStore:(selector:(s:typeof mockState)=>unknown)=>selector(mockState)}));
jest.mock('@/store/useSleepStore',()=>({useSleepStore:(selector:(s:object)=>unknown)=>selector({sessions:[]})}));
jest.mock('@/store/useSettingsStore',()=>({useSettingsStore:(selector:(s:object)=>unknown)=>selector({homeActivities:mockActivities})}));
beforeEach(()=>{mockActivities=['nursing','pump','sleep'];mockState.pumpEvents=[];mockPush.mockClear();});
it('keeps all three next activities visible even when history is insufficient',()=>{
 const screen=render(<RoutineOutlook now={new Date('2026-12-10T15:00Z')} compact/>);
 for(const kind of ['feed','pump','sleep'])expect(screen.getByTestId(`next-overview-${kind}`)).toBeTruthy();
 expect(screen.getAllByText('forecast.moreLogs')).toHaveLength(3);
 fireEvent.press(screen.getByTestId('next-overview-pump'));expect(mockPush).toHaveBeenCalledWith('/history');screen.unmount();
});
it('estimates the next pumping window from recorded pumping times',()=>{
 mockActivities=['pump'];mockState.pumpEvents=['10:00','12:00','14:00'].map(time=>({startedAt:`2026-12-10T${time}Z`}));
 const screen=render(<RoutineOutlook now={new Date('2026-12-10T15:00Z')} compact/>);
 expect(screen.getByTestId('next-overview-pump')).toBeTruthy();expect(screen.queryByText('forecast.moreLogs')).toBeNull();
 expect(screen.queryByTestId('next-overview-feed')).toBeNull();expect(screen.queryByTestId('next-overview-sleep')).toBeNull();screen.unmount();
});
