import React, { useRef, useState } from "react";
import { Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { Screen } from "@/components/Screen";
import { ScreenBack } from "@/components/ScreenBack";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { useTheme } from "@/theme/ThemeProvider";
import { useActiveBaby } from "@/store/useBabyStore";
import { useLogStore } from "@/store/useLogStore";

/** History has its own chooser; widget quick-log links keep their existing behavior. */
export default function AddActivity() {
  const theme=useTheme(), router=useRouter(), {t}=useTranslation(), baby=useActiveBaby();
  const logPump=useLogStore(s=>s.logPump);
  const pending=useRef(false); const [error,setError]=useState(false);
  const choose=(kind:string)=>{
    if(pending.current)return;
    if(!baby){router.replace("/profile/edit");return;}
    pending.current=true; setError(false);
    try {
      if(kind==="pump") { const event=logPump(); if(!event)throw new Error("Missing pumping entry"); router.replace({pathname:"/modals/pump-details",params:{id:event.id}}); }
      else router.replace((kind==="nursing"?"/modals/nursing-duration":kind==="bottle"?"/modals/bottle-entry":kind==="sleep"?"/sleep":"/modals/meal-entry") as never);
    } catch {pending.current=false;setError(true);}
  };
  const activities=[{kind:"nursing",label:"refresh.feed",icon:"heart"},{kind:"pump",label:"refresh.pump",icon:"pump"},{kind:"bottle",label:"refresh.bottle",icon:"bottle"},{kind:"sleep",label:"sleep.title",icon:"moon"},{kind:"solids",label:"solids.title",icon:"solids"}] as const;
  return <Screen><ScreenBack/><Text accessibilityRole="header" style={[theme.type.display,{color:theme.colors.textPrimary}]}>{t("refresh.add")}</Text><View style={{gap:12,marginTop:24}}>
    {activities.map(item=><Button key={item.kind} testID={`add-activity-${item.kind}`} label={t(item.label)} variant="soft" icon={<Icon name={item.icon} color={theme.colors.accent}/>} onPress={()=>choose(item.kind)}/>)}
    {error?<Text accessibilityRole="alert" style={{color:theme.colors.danger}}>{t("entryQA.saveError")}</Text>:null}
  </View></Screen>;
}
