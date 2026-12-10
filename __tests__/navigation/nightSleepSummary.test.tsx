import React from 'react';
import { View } from 'react-native';
import { render,fireEvent } from '@testing-library/react-native';
import Analytics from '../../app/analytics';
import { palettes,radii,shadows,spacing,typeScale } from '@/theme/tokens';
const mockTheme={colors:palettes.light,radii,shadows,spacing,type:typeScale};
const MockView=View;
const mockNight={id:'n',babyId:'b',startedAt:'2026-12-09T18:01:00Z',endedAt:'2026-12-10T05:31:00Z',period:'night',createdAt:'2026-12-09',updatedAt:'2026-12-10'};
jest.mock('@/theme/ThemeProvider',()=>({useTheme:()=>mockTheme}));
jest.mock('@/navigation/AppShell',()=>({AppShell:({children}:{children:React.ReactNode})=><MockView>{children}</MockView>}));
jest.mock('@/components/WeeklySummary',()=>({WeeklySummary:()=>null}));
jest.mock('@/components/DayTimeline',()=>({DayTimeline:()=>null}));
jest.mock('@/components/RoutineOutlook',()=>({RoutineOutlook:()=>null}));
jest.mock('@/components/TypicalDay',()=>({TypicalDay:()=>null}));
jest.mock('@/components/Icon',()=>({Icon:()=>null}));
jest.mock('expo-router',()=>({useRouter:()=>({push:jest.fn()})}));
jest.mock('@/store/useLogStore',()=>({useLogStore:()=>({nursingSessions:[],pumpEvents:[],bottleEvents:[]})}));
jest.mock('@/store/useSleepStore',()=>({useSleepStore:(f:(s:object)=>unknown)=>f({sessions:[mockNight]})}));
jest.mock('@/store/useFoodStore',()=>({useFoodStore:(f:(s:object)=>unknown)=>f({meals:[]})}));
jest.mock('@/store/useMomentStore',()=>({useMomentStore:(f:(s:object)=>unknown)=>f({moments:[]})}));
jest.mock('@/store/useSettingsStore',()=>({useSettingsStore:(f:(s:object)=>unknown)=>f({unit:'ml',homeActivities:['sleep']})}));
jest.mock('react-i18next',()=>{
 const i=jest.requireActual<typeof import('i18next')>('i18next').createInstance();
 i.init({lng:'en',initImmediate:false,resources:{en:{translation:jest.requireActual('../../src/i18n/locales/en.json')}}});
 return {useTranslation:()=>({t:i.t.bind(i),i18n:i})};
});
it('replaces the misleading midnight fragment with the complete night and a separate nap total',()=>{
 jest.useFakeTimers();jest.setSystemTime(new Date('2026-12-10T08:20:00Z'));
 try {
  const screen=render(<Analytics/>);
  expect(screen.getAllByText(/11h.*30m/).length).toBeGreaterThan(0);
  expect(screen.getByText('Night sleep')).toBeTruthy();expect(screen.getByText('Naps recorded')).toBeTruthy();
  expect(screen.queryByText(/Sleep since midnight/)).toBeNull();expect(screen.queryByText(/5h.*31m/)).toBeNull();
  fireEvent.press(screen.getByRole('button',{name:'Previous day'}));
  expect(screen.queryByText(/11h.*30m/)).toBeNull();screen.unmount();
 }finally{jest.useRealTimers();}
});
