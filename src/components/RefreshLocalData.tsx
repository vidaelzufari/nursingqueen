import { useFeedbackStore } from "@/store/useFeedbackStore";
import i18n from "@/i18n";
import { useEffect } from "react";
import { AppState } from "react-native";
import { useBabyStore } from "@/store/useBabyStore";
import { useFoodStore } from "@/store/useFoodStore";
import { useLogStore } from "@/store/useLogStore";
import { useSleepStore } from "@/store/useSleepStore";
import { useMomentStore } from "@/store/useMomentStore";
import { useStashStore } from "@/store/useStashStore";

/** Re-read the authoritative local journal after background/Watch activity. */
export function RefreshLocalData() {
  useEffect(() => {
    const subscription = AppState.addEventListener("change", state => {
      if (state !== "active") return;
      try {
        useBabyStore.getState().refresh();
        const baby = useBabyStore.getState().activeBaby();
        if (!baby) return;
        useLogStore.getState().refresh(baby.id);
        useSleepStore.getState().refresh(baby.id);
        useFoodStore.getState().refresh(baby.id);
        useMomentStore.getState().refresh(baby.id);
        useStashStore.getState().refresh(baby.id);
      } catch { useFeedbackStore.getState().show(i18n.t("entryQA.saveError")); }
    });
    return () => subscription.remove();
  }, []);
  return null;
}
