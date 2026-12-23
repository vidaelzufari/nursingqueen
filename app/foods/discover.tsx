import React,{useCallback,useState} from "react";
import {Text,View} from "react-native";
import {useRouter,useFocusEffect} from "expo-router";
import {useTranslation} from "react-i18next";
import {Screen} from "@/components/Screen";
import {ScreenBack} from "@/components/ScreenBack";
import {Card,Button} from "@/components";
import {ListRow} from "@/components/ListRow";
import {FoodPhoto} from "@/components/FoodPhoto";
import {useTheme} from "@/theme/ThemeProvider";
import {useActiveBaby} from "@/store/useBabyStore";
import {useFoodStore} from "@/store/useFoodStore";
import {allergyRepository} from "@/db/repositories/allergyRepository";
import {foodDiscovery} from "@/domain/foodDiscovery";
import {foodName} from "@/domain/foods";
export default function DiscoverFoods(){
 const {t,i18n}=useTranslation(),theme=useTheme(),router=useRouter(),baby=useActiveBaby();const {foods,refresh}=useFoodStore();
 const [blocked,setBlocked]=useState<string[]>([]),[error,setError]=useState(false);
 const babyId=baby?.id;
 useFocusEffect(useCallback(()=>{
  if(!babyId){setBlocked([]);return;}
  try{refresh(babyId);setBlocked(allergyRepository.list(babyId).map(r=>r.allergen));setError(false);}
  catch{setError(true);}
 },[babyId,refresh]));
 const discovery=foodDiscovery(foods,blocked),language=i18n.resolvedLanguage??i18n.language;
 return <Screen><ScreenBack/><Text style={[theme.type.display,{color:theme.colors.textPrimary}]}>{t("allergyDiary.discovery")}</Text>
 <Card style={{gap:12}}><Text style={[theme.type.title,{color:theme.colors.accent}]}>{t("allergyDiary.progress",{count:discovery.count})}</Text><View accessibilityRole="progressbar" accessibilityValue={{min:0,max:101,now:Math.min(101,discovery.count)}} style={{height:8,borderRadius:4,backgroundColor:theme.colors.border,overflow:"hidden"}}><View style={{height:8,width:`${Math.min(100,discovery.count/101*100)}%`,backgroundColor:theme.colors.accent}}/></View><Text style={[theme.type.caption,{color:theme.colors.textSecondary}]}>{t("allergyDiary.discoveryHint")}</Text></Card>
 <Text style={[theme.type.subtitle,{color:theme.colors.textPrimary}]}>{t("allergyDiary.suggestions")}</Text><Text style={[theme.type.caption,{color:theme.colors.textSecondary}]}>{t("allergyDiary.suggestionHint")}</Text>
 {error?<Text accessibilityRole="alert" style={{color:theme.colors.danger}}>{t("entryQA.saveError")}</Text>:<Card padded={false} style={{paddingHorizontal:16}}>{discovery.suggestions.map((food,index)=><ListRow key={food.id} title={foodName(food,language)} divider={index>0} leading={<FoodPhoto id={food.catalogKey??food.id} uri={food.photoUri} label={foodName(food,language)}/>} onPress={()=>router.push({pathname:"/foods/[id]",params:{id:food.id}})}/>)}</Card>}
 <Button label={t("allergens.title")} variant="soft" onPress={()=>router.push("/foods/allergens")}/>
 </Screen>;
}
