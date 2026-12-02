import React from 'react';import * as Haptics from 'expo-haptics';
import {render,fireEvent} from '@testing-library/react-native';import {TextInput} from 'react-native';
import FoodsScreen from '../../app/foods';import {palettes,spacing,radii,typeScale,shadows} from '@/theme/tokens';
const mockTheme={colors:palettes.light,spacing,radii,type:typeScale,shadows,mode:'light'};
const mockSave=jest.fn(),mockRefresh=jest.fn(),mockReplace=jest.fn(),mockPush=jest.fn();
let mockParams: {tab?:string}={};
const mockFoods=['carrot','zucchini'].map(id=>({id,catalogKey:id,name:null,photoUri:null,planned:false,firstAt:null as string|null,lastAt:null as string|null}));
jest.mock('react-native-safe-area-context',()=>({useSafeAreaInsets:()=>({top:0,bottom:20,left:0,right:0})}));
jest.mock('expo-router',()=>({useRouter:()=>({push:mockPush,replace:mockReplace,canGoBack:()=>false}),useLocalSearchParams:()=>mockParams}));
jest.mock('react-i18next',()=>({useTranslation:()=>({t:(key:string)=>key,i18n:{resolvedLanguage:'en',language:'en'}})}));
jest.mock('@/theme/ThemeProvider',()=>({useTheme:()=>mockTheme}));
jest.mock('@/components/ScreenBack',()=>({ScreenBack:()=>null}));
jest.mock('@/components/DateTimeField',()=>({DateTimeField:()=>null}));
jest.mock('@/store/useBabyStore',()=>({useActiveBaby:()=>({id:'qa'})}));
jest.mock('@/store/useFoodStore',()=>({useFoodStore:()=>({foods:mockFoods,meals:[],refresh:mockRefresh})}));
jest.mock('@/store/useFeedbackStore',()=>({useFeedbackStore:{getState:()=>({show:jest.fn()})}}));
jest.mock('@/db/repositories/foodRepository',()=>({MEAL_TYPES:['breakfast','lunch','snack','dinner'],foodRepository:{save:(...args:unknown[])=>mockSave(...args)}}));
beforeEach(()=>{jest.clearAllMocks();(Haptics.impactAsync as jest.Mock).mockResolvedValue(undefined);});
it.each(['planned','tasted'])('searches the entire catalogue from %s, selects multiple foods and hands off without saving',tab=>{
 const screen=render(<FoodsScreen/>);
 fireEvent.press(screen.getByTestId(`foods-tab-${tab}`));
 expect(screen.UNSAFE_getAllByType(TextInput)[0].props.testID).toBe('foods-search');
 fireEvent.changeText(screen.getByTestId('foods-search'),'Zucc');
 expect(screen.getByText('Zucchini')).toBeTruthy();
 fireEvent.press(screen.getByTestId('food-zucchini'));
 expect(screen.getByTestId('foods-search').props.value).toBe('');
 fireEvent.changeText(screen.getByTestId('foods-search'),'car');fireEvent.press(screen.getByTestId('food-carrot'));
 expect(mockSave).not.toHaveBeenCalled();fireEvent.press(screen.getByTestId('foods-compose-meal'));
 expect(mockPush).toHaveBeenCalledWith({pathname:'/modals/meal-entry',params:{foods:JSON.stringify(['zucchini','carrot'])}});
});

it('opens the tasted list directly, then opens read-only food details instead of logging a meal',()=>{
 mockParams={tab:'tasted'};mockFoods[0]!.firstAt='2026-11-01T12:00:00Z';mockFoods[0]!.lastAt='2026-11-02T12:00:00Z';
 try {const s=render(<FoodsScreen/>);expect(s.getByTestId('food-carrot')).toBeTruthy();expect(s.queryByTestId('food-zucchini')).toBeNull();
 fireEvent.press(s.getByTestId('food-carrot'));expect(mockPush).toHaveBeenCalledWith({pathname:'/foods/[id]',params:{id:'carrot'}});expect(mockSave).not.toHaveBeenCalled();}
 finally {mockParams={};mockFoods[0]!.firstAt=null;mockFoods[0]!.lastAt=null;}
});
