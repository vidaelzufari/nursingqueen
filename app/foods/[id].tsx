import React, {useEffect} from 'react';
import {Text,View} from 'react-native';
import {useLocalSearchParams,useRouter} from 'expo-router';
import {useTranslation} from 'react-i18next';
import {format} from 'date-fns';
import {Screen} from '@/components/Screen';
import {ScreenBack} from '@/components/ScreenBack';
import {Button,Card} from '@/components';
import {FoodPhoto} from '@/components/FoodPhoto';
import {FoodAllergyStatus} from '@/components/FoodAllergyStatus';
import {AllergenBadge} from '@/components/AllergenBadge';
import {useTheme} from '@/theme/ThemeProvider';
import {useActiveBaby} from '@/store/useBabyStore';
import {useFoodStore} from '@/store/useFoodStore';
import {foodName} from '@/domain/foods';
import {dateLocale} from '@/domain/dateLocale';

/** Browsing a tasted food never opens a meal editor or writes a new meal. */
export default function FoodDetails(){
 const theme=useTheme(),router=useRouter(),{t,i18n}=useTranslation(),baby=useActiveBaby();
 const {id}=useLocalSearchParams<{id?:string}>();const {foods,meals,refresh}=useFoodStore();
 useEffect(()=>{if(baby)refresh(baby.id);},[baby?.id,refresh]); // eslint-disable-line react-hooks/exhaustive-deps
 const food=foods.find(f=>f.id===id);const locale=dateLocale(i18n.resolvedLanguage??i18n.language);
 const when=(value:string)=>format(new Date(value),'PPp',{locale});
 const history=food?meals.filter(m=>m.foodIds.includes(food.id)).sort((a,b)=>b.occurredAt.localeCompare(a.occurredAt)):[];
 return <Screen><ScreenBack/>{!food?<Text style={[theme.type.body,{color:theme.colors.textSecondary}]}>{t('solids.empty')}</Text>:<>
  <View style={{gap:12,alignItems:'flex-start'}}><FoodPhoto id={food.catalogKey??food.id} uri={food.photoUri} label={foodName(food,i18n.language)} size={112}/><Text accessibilityRole="header" style={[theme.type.title,{color:theme.colors.textPrimary}]}>{foodName(food,i18n.language)}</Text><AllergenBadge food={food}/></View>
  <Card>{food.firstAt?<><Text testID="food-first-tasted" style={[theme.type.body,{color:theme.colors.textPrimary}]}>{t('solids.first')}: {when(food.firstAt)}</Text><Text testID="food-last-tasted" style={[theme.type.body,{color:theme.colors.textPrimary}]}>{t('solids.last')}: {when(food.lastAt??food.firstAt)}</Text></>:<Text style={[theme.type.body,{color:theme.colors.textSecondary}]}>{t('solids.notTasted')}</Text>}</Card>
  {baby?<FoodAllergyStatus babyId={baby.id} foodId={food.id}/>:null}
  <Text accessibilityRole="header" style={[theme.type.subtitle,{color:theme.colors.textPrimary}]}>{t('solids.recent')}</Text>
  {history.map(meal=><Card key={meal.id}><Text style={[theme.type.bodyStrong,{color:theme.colors.textPrimary}]}>{when(meal.occurredAt)}</Text><Text style={[theme.type.body,{color:theme.colors.textSecondary}]}>{meal.foodIds.map(key=>foodName(foods.find(f=>f.id===key)??{id:key},i18n.language)).join(', ')}</Text>{meal.note?<Text style={[theme.type.caption,{color:theme.colors.textSecondary}]}>{meal.note}</Text>:null}</Card>)}
  <Button testID="food-details-log-meal" label={t('solids.logMeal')} onPress={()=>router.push({pathname:'/modals/meal-entry',params:{food:food.id}})}/>
 </>}</Screen>;
}
