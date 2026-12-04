import React, { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, AppState, Platform, Pressable, Text, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useTranslation } from "react-i18next";
import { useActiveBaby } from "@/store/useBabyStore";
import { useSettingsStore } from "@/store/useSettingsStore";
import { birthdayToday, upcomingBirthdays } from "@/services/monthlyBirthday";
import { useTheme } from "@/theme/ThemeProvider";
import { Icon } from "./Icon";

let work = Promise.resolve();
export function MonthlyBirthday() {
  const baby = useActiveBaby(); const { t, i18n } = useTranslation(); const theme = useTheme();
  const enabled = useSettingsStore(s => s.monthlyBirthdays);
  const [months, setMonths] = useState<number | null>(null);
  const [reduceMotion, setReduceMotion] = useState(true);
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let disposed = false;
    void AccessibilityInfo.isReduceMotionEnabled().then(value => { if (!disposed) setReduceMotion(value); }).catch(() => {});
    const listener = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduceMotion);
    return () => { disposed = true; listener.remove(); };
  }, []);
  useEffect(() => {
    let disposed = false;
    const sync = () => {
      work = work.catch(() => {}).then(async () => {
        const now = new Date();
        if (baby) {
          const age = birthdayToday(baby.dateOfBirth, now);
          const key = `nq-monthly-celebration-${baby.id}-${baby.dateOfBirth}`;
          const previous = Number(await AsyncStorage.getItem(key));
          if (age && (!Number.isFinite(previous) || age > previous) && !disposed && AppState.currentState === "active") {
            await AsyncStorage.setItem(key, String(age));
            if (!disposed) setMonths(age);
          }
        }
        if (Platform.OS === "web" || disposed) return;
        // eslint-disable-next-line @typescript-eslint/no-var-requires -- Optional native notifications.
        const n = require("expo-notifications") as typeof import("expo-notifications");
        const permission = await n.getPermissionsAsync();
        const desired = baby && enabled && permission.granted ? upcomingBirthdays(baby.dateOfBirth, now).map(item => ({
          ...item, identifier: `nq-birthday-${baby.id}-${baby.dateOfBirth}-${item.months}`,
        })) : [];
        const scheduled = await n.getAllScheduledNotificationsAsync();
        for (const item of scheduled) if (item.identifier.startsWith("nq-birthday-")) await n.cancelScheduledNotificationAsync(item.identifier);
        // Replace owned requests so name, language and local time zone stay current.
        for (const item of desired) {
          if (disposed) return;
          await n.scheduleNotificationAsync({ identifier: item.identifier,
            content: { title: t("birthday.title", { name: baby!.name, count: item.months }), body: t("birthday.body"), data: { route: "/profile" } },
            trigger: { type: n.SchedulableTriggerInputTypes.DATE, date: item.date },
          });
        }
      }).catch(() => { /* Celebration/notification failures never prevent journal access. */ });
    };
    sync();
    const timer = setInterval(sync, 60 * 60 * 1000);
    const listener = AppState.addEventListener("change", state => { if (state === "active") sync(); });
    return () => { disposed = true; clearInterval(timer); listener.remove(); };
  }, [baby?.id, baby?.dateOfBirth, baby?.name, enabled, t, i18n.language]); // eslint-disable-line react-hooks/exhaustive-deps -- Re-schedule only for calendar/profile text changes.
  useEffect(() => {
    if (!months) return;
    progress.setValue(0);
    const animation = reduceMotion ? null : Animated.timing(progress, { toValue: 1, duration: 2800, useNativeDriver: true });
    animation?.start();
    const timeout = setTimeout(() => setMonths(null), 6500);
    return () => { animation?.stop(); clearTimeout(timeout); };
  }, [months, reduceMotion, progress]);
  if (!months || !baby) return null;
  return <View pointerEvents="box-none" style={{ position: "absolute", top: 90, left: 16, right: 16, bottom: 100 }}>
    {!reduceMotion ? <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}>{Array.from({ length: 18 }, (_, index) => <Animated.View key={index} style={{ position: "absolute", left: `${(index * 29) % 100}%`, width: 7, height: 12, borderRadius: 2, backgroundColor: [theme.colors.accent, theme.colors.nursing, theme.colors.nap][index % 3], opacity: progress.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 1, 0] }), transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [-30 - index * 8, 300 + index * 12] }) }, { rotate: progress.interpolate({ inputRange: [0, 1], outputRange: ["0deg", `${index % 2 ? 360 : -360}deg`] }) }] }} />)}</View> : null}
    <View accessibilityLiveRegion="polite" style={{ backgroundColor: theme.colors.surface, borderRadius: 24, padding: 20, flexDirection: "row", gap: 12, alignItems: "center", ...theme.shadows.card }}><Icon name="sparkles" color={theme.colors.accent} /><View style={{ flex: 1 }}><Text style={[theme.type.bodyStrong, { color: theme.colors.textPrimary }]}>{t("birthday.title", { name: baby.name, count: months })}</Text><Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{t("birthday.body")}</Text></View><Pressable accessibilityRole="button" accessibilityLabel={t("common.close")} onPress={() => setMonths(null)} style={{ minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" }}><Icon name="close" color={theme.colors.textSecondary} /></Pressable></View>
  </View>;
}
