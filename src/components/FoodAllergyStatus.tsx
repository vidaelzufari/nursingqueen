import React,{useState} from "react";
import {Text} from "react-native";
import {useTranslation} from "react-i18next";
import {Button,Card} from "@/components";
import {Field} from "./Field";
import {SelectField} from "./SelectField";
import {useTheme} from "@/theme/ThemeProvider";
import {allergyRepository,AllergyStatus} from "@/db/repositories/allergyRepository";
import {useFeedbackStore} from "@/store/useFeedbackStore";
/** Food-specific reports also cover foods outside the common labelled groups. */
export function FoodAllergyStatus({babyId,foodId}:{babyId:string;foodId:string}){
 const {t}=useTranslation(),theme=useTheme();const [open,setOpen]=useState(false),[error,setError]=useState(false);
 const [status,setStatus]=useState<AllergyStatus|"unreported">("unreported"),[note,setNote]=useState("");
 const target=`food:${foodId}` as const;
 return <Card style={{gap:12}}><Button label={t("allergyDiary.allergies")} variant="soft" onPress={()=>{
  try{const record=allergyRepository.list(babyId).find(r=>r.allergen===target);setStatus(record?.status??"unreported");setNote(record?.note??"");setOpen(!open);setError(false);}catch{setError(true);}
 }}/>{open?<><Text style={[theme.type.caption,{color:theme.colors.textSecondary}]}>{t("allergyDiary.parentReported")}</Text><SelectField label={t("allergyDiary.status")} value={status} options={(["unreported","suspected","diagnosed"] as const).map(value=>({value,label:t(`allergyDiary.${value}`)}))} onChange={value=>setStatus(value as typeof status)}/><Field label={t("allergyDiary.note")} value={note} onChangeText={setNote} maxLength={2000} multiline/><Button label={t("common.save")} onPress={()=>{try{allergyRepository.setStatus(babyId,target,status==="unreported"?null:status,note);setError(false);useFeedbackStore.getState().show(t("allergyDiary.saved"));}catch{setError(true);}}}/></>:null}{error?<Text accessibilityRole="alert" style={{color:theme.colors.danger}}>{t("entryQA.saveError")}</Text>:null}</Card>;
}
