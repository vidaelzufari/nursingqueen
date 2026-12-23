import React from "react";
import { Text } from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { Screen } from "@/components/Screen";
import { ScreenBack } from "@/components/ScreenBack";
import { Button, Card } from "@/components";
import { useTheme } from "@/theme/ThemeProvider";
import { useActiveBaby } from "@/store/useBabyStore";
import { useLogStore } from "@/store/useLogStore";
import { useFeedbackStore } from "@/store/useFeedbackStore";
/** Opening this chooser never starts or writes a feed. */
export default function NursingChooser() {
 const {t}=useTranslation(), theme=useTheme(), router=useRouter(), baby=useActiveBaby();
 return <Screen><ScreenBack/><Text style={[theme.type.display,{color:theme.colors.textPrimary}]}>{t("nursingChoice.title")}</Text>
  <Text style={[theme.type.body,{color:theme.colors.textSecondary}]}>{t("nursingChoice.hint")}</Text>
  <Card style={{gap:16}}><Button testID="nursing-choice-earlier" label={t("nursingChoice.earlier")} onPress={()=>router.push(baby?"/modals/nursing-duration":{pathname:"/profile/edit",params:{intent:"earlier"}})}/>
  <Button testID="nursing-choice-now" label={t("nursingChoice.now")} variant="soft" onPress={()=>{
   if(!baby){router.push({pathname:"/profile/edit",params:{intent:"nurse"}});return;}
   try {const store=useLogStore.getState();store.refresh(baby.id);const active=useLogStore.getState().nursingSessions.find(s=>!s.endedAt);
    if(active)router.push(`/entry/nursing/${active.id}`);else{store.startNursing();router.replace("/");}
   }catch{useFeedbackStore.getState().show(t("entryQA.saveError"));}
  }}/></Card>
 </Screen>;
}
