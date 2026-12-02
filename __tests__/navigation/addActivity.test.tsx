import React from 'react';
import {fireEvent,render} from '@testing-library/react-native';
import AddActivity from '../../app/log';
import {palettes,spacing,radii,typeScale,shadows} from '@/theme/tokens';
const mockTheme={colors:palettes.light,spacing,radii,type:typeScale,shadows};
jest.mock('expo-haptics',()=>({impactAsync:jest.fn(async()=>{}),ImpactFeedbackStyle:{Light:'light'}}));
const mockReplace=jest.fn(),mockPump=jest.fn();let mockBaby:object|null={id:'b'};
jest.mock('expo-router',()=>({useRouter:()=>({replace:mockReplace})}));
jest.mock('react-i18next',()=>({useTranslation:()=>({t:(key:string)=>key})}));
jest.mock('@/theme/ThemeProvider',()=>({useTheme:()=>mockTheme}));
jest.mock('@/components/Screen',()=>({Screen:({children}:{children:React.ReactNode})=><>{children}</>}));
jest.mock('@/components/ScreenBack',()=>({ScreenBack:()=>null}));
jest.mock('@/store/useBabyStore',()=>({useActiveBaby:()=>mockBaby}));
jest.mock('@/store/useLogStore',()=>({useLogStore:(select:(v:object)=>unknown)=>select({logPump:mockPump})}));
beforeEach(()=>{jest.clearAllMocks();mockBaby={id:'b'};mockPump.mockReturnValue({id:'p'});});
it.each([['nursing','/modals/nursing-duration'],['bottle','/modals/bottle-entry'],['sleep','/sleep'],['solids','/modals/meal-entry']])('History Add opens %s directly', (kind,route)=>{
 const s=render(<AddActivity/>);fireEvent.press(s.getByTestId(`add-activity-${kind}`));expect(mockReplace).toHaveBeenCalledWith(route);expect(mockReplace).not.toHaveBeenCalledWith('/');
});
it('creates only one pending pumping entry on a double tap and opens its details',()=>{
 const s=render(<AddActivity/>);fireEvent.press(s.getByTestId('add-activity-pump'));fireEvent.press(s.getByTestId('add-activity-pump'));
 expect(mockPump).toHaveBeenCalledTimes(1);expect(mockReplace).toHaveBeenCalledWith({pathname:'/modals/pump-details',params:{id:'p'}});
});
it('keeps a failed pump write recoverable without navigating or fabricating a record',()=>{
 mockPump.mockImplementationOnce(()=>{throw new Error('disk full');});const s=render(<AddActivity/>);fireEvent.press(s.getByTestId('add-activity-pump'));expect(s.getByText('entryQA.saveError')).toBeTruthy();expect(mockReplace).not.toHaveBeenCalled();fireEvent.press(s.getByTestId('add-activity-pump'));expect(mockReplace).toHaveBeenCalledTimes(1);
});
it('requires a profile before writing when launched without one',()=>{mockBaby=null;const s=render(<AddActivity/>);fireEvent.press(s.getByTestId('add-activity-pump'));expect(mockPump).not.toHaveBeenCalled();expect(mockReplace).toHaveBeenCalledWith('/profile/edit');});
