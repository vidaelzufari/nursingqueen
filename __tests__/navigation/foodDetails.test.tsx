import React from 'react';
import {render,fireEvent} from '@testing-library/react-native';
import FoodDetails from '../../app/foods/[id]';
import {palettes,spacing,radii,typeScale,shadows} from '@/theme/tokens';
const mockTheme={colors:palettes.light,spacing,radii,type:typeScale,shadows};
const mockPush=jest.fn(),mockRefresh=jest.fn();let mockId='carrot';
const mockState={foods:[{id:'carrot',catalogKey:'carrot',name:null,photoUri:null,firstAt:'2026-11-01T12:00:00Z',lastAt:'2026-11-03T12:00:00Z'}],meals:[{id:'m',occurredAt:'2026-11-03T12:00:00Z',foodIds:['carrot'],note:'Enjoyed it'}],refresh:mockRefresh};
jest.mock('expo-router',()=>({useRouter:()=>({push:mockPush}),useLocalSearchParams:()=>({id:mockId})}));
jest.mock('react-i18next',()=>({useTranslation:()=>({t:(key:string)=>key,i18n:{language:'en'}})}));
jest.mock('expo-haptics',()=>({impactAsync:jest.fn(async()=>{}),ImpactFeedbackStyle:{Light:'light'}}));
jest.mock('@/theme/ThemeProvider',()=>({useTheme:()=>mockTheme}));
jest.mock('@/components/Screen',()=>({Screen:({children}:{children:React.ReactNode})=><>{children}</>}));
jest.mock('@/components/ScreenBack',()=>({ScreenBack:()=>null}));
jest.mock('@/store/useBabyStore',()=>({useActiveBaby:()=>({id:'b'})}));
jest.mock('@/store/useFoodStore',()=>({useFoodStore:()=>mockState}));
beforeEach(()=>{jest.clearAllMocks();mockId='carrot';});
it('shows the food tasting dates and saved meals without opening a logger',()=>{
 const s=render(<FoodDetails/>);expect(s.getByTestId('food-first-tasted')).toBeTruthy();expect(s.getByTestId('food-last-tasted')).toBeTruthy();expect(s.getByText('Enjoyed it')).toBeTruthy();expect(mockPush).not.toHaveBeenCalled();
});
it('opens meal logging only after the explicit Log a meal action',()=>{
 const s=render(<FoodDetails/>);fireEvent.press(s.getByTestId('food-details-log-meal'));expect(mockPush).toHaveBeenCalledWith({pathname:'/modals/meal-entry',params:{food:'carrot'}});
});
it('handles a stale food link without opening or saving a new meal',()=>{
 mockId='removed-food';const s=render(<FoodDetails/>);expect(s.getByText('solids.empty')).toBeTruthy();expect(s.queryByTestId('food-details-log-meal')).toBeNull();expect(mockPush).not.toHaveBeenCalled();
});
