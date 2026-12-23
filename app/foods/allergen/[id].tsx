import React, { useEffect, useState } from "react";
import { Linking, Pressable, Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";
import { addDays, format, startOfDay } from "date-fns";
import { Screen } from "@/components/Screen";
import { ScreenBack } from "@/components/ScreenBack";
import { Button, Card } from "@/components";
import { Field } from "@/components/Field";
import { SelectField } from "@/components/SelectField";
import { useTheme } from "@/theme/ThemeProvider";
import { useActiveBaby } from "@/store/useBabyStore";
import { useFoodStore } from "@/store/useFoodStore";
import { useFeedbackStore } from "@/store/useFeedbackStore";
import { ALLERGEN_GROUPS, AllergenId, allergenChecklist, foodAllergens } from "@/domain/allergens";
import { allergyRepository, AllergyStatus, AllergenObservation, ObservationOutcome } from "@/db/repositories/allergyRepository";
import { dateLocale } from "@/domain/dateLocale";

export default function AllergenDiary() {
 const {id}=useLocalSearchParams<{id:string}>(), {t,i18n}=useTranslation(), theme=useTheme(), baby=useActiveBaby();
 const foods=useFoodStore(s=>s.foods),meals=useFoodStore(s=>s.meals),refresh=useFoodStore(s=>s.refresh);
 const group=ALLERGEN_GROUPS.includes(id as AllergenId)?id as AllergenId:null;
 const [observations,setObservations]=useState<AllergenObservation[]>([]),[status,setStatus]=useState<AllergyStatus|"unreported">("unreported");
 const [allergyNote,setAllergyNote]=useState(""),[note,setNote]=useState(""),[outcome,setOutcome]=useState<ObservationOutcome|"">("");
 const [selected,setSelected]=useState(""),[error,setError]=useState(false);
 const load=()=>{if(!baby||!group)return;try{setObservations(allergyRepository.observations(baby.id));const record=allergyRepository.list(baby.id).find(r=>r.allergen===group);setStatus(record?.status??"unreported");setAllergyNote(record?.note??"");}catch{setError(true);}};
 useEffect(()=>{setSelected("");if(baby)refresh(baby.id);load();},[baby?.id,group]); // eslint-disable-line react-hooks/exhaustive-deps
 const row=allergenChecklist(foods).find(r=>r.id===group),first=row?.firstAt?new Date(row.firstAt):null;
 const days=first&&Number.isFinite(first.getTime())?Array.from({length:4},(_,i)=>format(addDays(startOfDay(first),i),"yyyy-MM-dd")):[];
 const today=format(new Date(),"yyyy-MM-dd"); const day=selected||days.find(d=>d===today)||days[0]||today;
 useEffect(()=>{const entry=observations.find(o=>o.allergen===group&&o.observedOn===day);setOutcome(entry?.outcome??"");setNote(entry?.note??"");},[day,observations,group]);
 const locale=dateLocale(i18n.resolvedLanguage??i18n.language);
 if(!group||!baby)return <Screen><ScreenBack/><Text>{t("allergyDiary.unavailable")}</Text></Screen>;
 const ids=new Set(foods.filter(f=>foodAllergens(f).includes(group)).map(f=>f.id));
 const exposures=meals.filter(m=>m.foodIds.some(id=>ids.has(id))&&Date.parse(m.occurredAt)<=Date.now());
 return <Screen><ScreenBack/><Text style={[theme.type.display,{color:theme.colors.textPrimary}]}>{t(`allergens.groups.${group}`)}</Text>
  <Text style={[theme.type.body,{color:theme.colors.textSecondary}]}>{t("allergyDiary.intro")}</Text>
  <Card style={{gap:8,backgroundColor:theme.colors.surfaceRaised}}><Text style={[theme.type.bodyStrong,{color:theme.colors.accent}]}>{t("allergyDiary.watch")}</Text><Text style={[theme.type.caption,{color:theme.colors.textPrimary}]}>{t("allergyDiary.introduction")}</Text><Text style={[theme.type.caption,{color:theme.colors.textPrimary}]}>{t("allergyDiary.signs")}</Text><Text style={[theme.type.bodyStrong,{color:theme.colors.danger}]}>{t("allergyDiary.urgent")}</Text><Text style={[theme.type.caption,{color:theme.colors.textSecondary}]}>{t("allergyDiary.advice")}</Text></Card>
  <Text style={[theme.type.subtitle,{color:theme.colors.textPrimary}]}>{t("allergyDiary.timeline")}</Text>
  <Text style={[theme.type.caption,{color:theme.colors.textSecondary}]}>{t("allergyDiary.notValidation")}</Text>
  {days.length?<><View style={{flexDirection:"row",gap:8}}>{days.map((value,index)=>{
   const entry=observations.find(o=>o.allergen===group&&o.observedOn===value),count=exposures.filter(m=>format(new Date(m.occurredAt),"yyyy-MM-dd")===value).length;
   return <Pressable key={value} testID={`allergy-day-${index+1}`} accessibilityRole="button" accessibilityState={{selected:day===value,disabled:value>today}} disabled={value>today} onPress={()=>setSelected(value)} style={{flex:1,padding:10,borderRadius:18,gap:6,backgroundColor:day===value?theme.colors.accent:theme.colors.surface,borderWidth:1,borderColor:theme.colors.border,opacity:value>today?.45:1}}>
    <Text style={[theme.type.bodyStrong,{color:day===value?theme.colors.accentContrast:theme.colors.textPrimary}]}>{t("allergyDiary.day",{count:index+1})}</Text><Text style={[theme.type.micro,{color:day===value?theme.colors.accentContrast:theme.colors.textSecondary}]}>{format(new Date(value+"T12:00:00"),"d MMM",{locale})}</Text><Text style={[theme.type.micro,{color:day===value?theme.colors.accentContrast:theme.colors.textSecondary}]}>{t(entry?`allergyDiary.${entry.outcome}`:"allergyDiary.notChecked")}</Text><Text style={[theme.type.micro,{color:day===value?theme.colors.accentContrast:theme.colors.textSecondary}]}>{t("allergyDiary.exposures",{count})}</Text>
   </Pressable>;
  })}</View><Card style={{gap:12}}><Text style={[theme.type.bodyStrong,{color:theme.colors.textPrimary}]}>{format(new Date(day+"T12:00:00"),"PP",{locale})}</Text>
   {(["none_noticed","signs_noticed","unsure"] as const).map(value=><Button key={value} testID={`allergy-outcome-${value}`} label={t(`allergyDiary.${value}`)} active={outcome===value} variant={outcome===value?"soft":"outline"} onPress={()=>setOutcome(value)}/>)}
   <Field label={t("allergyDiary.note")} value={note} maxLength={2000} multiline onChangeText={setNote}/>
   {outcome==="signs_noticed"?<Text accessibilityRole="alert" style={[theme.type.bodyStrong,{color:theme.colors.danger}]}>{t("allergyDiary.advice")}</Text>:null}
   <Button testID="allergy-observation-save" label={t("common.save")} disabled={!outcome||day>today} onPress={()=>{if(!outcome)return;try{allergyRepository.observe(baby.id,group,day,outcome,note);load();setError(false);useFeedbackStore.getState().show(t("allergyDiary.saved"));}catch{setError(true);}}}/>
  </Card></>:<Text style={[theme.type.body,{color:theme.colors.textSecondary}]}>{t("allergyDiary.noExposure")}</Text>}
  <Card style={{gap:12}}><Text style={[theme.type.subtitle,{color:theme.colors.textPrimary}]}>{t("allergyDiary.allergies")}</Text><Text style={[theme.type.caption,{color:theme.colors.textSecondary}]}>{t("allergyDiary.parentReported")}</Text>
   <SelectField label={t("allergyDiary.status")} value={status} options={(["unreported","suspected","diagnosed"] as const).map(value=>({value,label:t(`allergyDiary.${value}`)}))} onChange={value=>setStatus(value as typeof status)}/>
   <Field label={t("allergyDiary.note")} value={allergyNote} maxLength={2000} multiline onChangeText={setAllergyNote}/>
   <Button testID="allergy-status-save" label={t("common.save")} variant="soft" onPress={()=>{try{allergyRepository.setStatus(baby.id,group,status==="unreported"?null:status,allergyNote);setError(false);useFeedbackStore.getState().show(t("allergyDiary.saved"));}catch{setError(true);}}}/>
  </Card>
  {error?<Text accessibilityRole="alert" style={{color:theme.colors.danger}}>{t("entryQA.saveError")}</Text>:null}
  <Button label={t("allergens.guidance")} variant="ghost" onPress={()=>void Linking.openURL("https://www.nhs.uk/best-start-in-life/baby/weaning/safe-weaning/food-allergies/")}/>
 </Screen>;
}
