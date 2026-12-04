import { MonthlyBirthday } from "@/components/MonthlyBirthday";
import { RefreshLocalData } from "@/components/RefreshLocalData";
import { useMomentStore } from "@/store/useMomentStore";
import { useFoodStore } from "@/store/useFoodStore";
import { useMinimumLaunchTime } from "@/hooks/useMinimumLaunchTime";
import { AppleSurfaces } from "@/components/AppleSurfaces";
import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { EmptyState } from "@/components/EmptyState";
import { LaunchScreen } from "@/components/LaunchScreen";
import { Stack } from "expo-router";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { I18nextProvider, useTranslation } from "react-i18next";
import { recoverProfilePhotos } from "@/services/profilePhotoRecovery";
import { initializeDatabase } from "@/db/client";
import i18n, { initI18n } from "@/i18n";
import { initSentry } from "@/services/sentry";
import { ThemeProvider, useTheme } from "@/theme/ThemeProvider";
import { TimerIntegrations } from "@/components/TimerIntegrations";
import { SaveFeedback } from "@/components/SaveFeedback";
import { useSleepStore } from "@/store/useSleepStore";
import { useBabyStore } from "@/store/useBabyStore";
import { useLogStore } from "@/store/useLogStore";
import { useStashStore } from "@/store/useStashStore";
import { useEntitlementStore } from "@/store/useEntitlementStore";
import { hydrateSettings, useSettingsStore } from "@/store/useSettingsStore";

initSentry();
initI18n();

function Bootstrap({ children }: { children: React.ReactNode }) {
  const theme = useTheme(); const { t } = useTranslation();
  const [ready, setReady] = useState(false);
  const minimumLaunchElapsed = useMinimumLaunchTime();
  const [startupError, setStartupError] = useState<string | null>(null);
  const language = useSettingsStore((s) => s.language);
  const refreshBabies = useBabyStore((s) => s.refresh);
  const activeBaby = useBabyStore((s) => s.activeBaby);
  const activeBabyId = useSettingsStore(s => s.activeBabyId);
  const refreshSleep = useSleepStore(s => s.refresh);
  const babies = useBabyStore((s) => s.babies);
  const refreshLog = useLogStore((s) => s.refresh);
  const refreshStash = useStashStore((s) => s.refresh);
  const initEntitlement = useEntitlementStore((s) => s.init);

  useEffect(() => {
    let cancelled = false;
    void hydrateSettings().then(() => initializeDatabase()).then(async () => {
      await recoverProfilePhotos();
      if (cancelled) return;
      const restoredLanguage = useSettingsStore.getState().language;
      initI18n(restoredLanguage === "system" ? undefined : restoredLanguage);
      refreshBabies();
      // TimerIntegrations must see restored sessions on its first mount, not an
      // empty store that would end the phone's existing Live Activities.
      const baby = activeBaby();
      if (baby) {
        refreshLog(baby.id);
        refreshStash(baby.id);
        refreshSleep(baby.id);
        useFoodStore.getState().refresh(baby.id);
        useMomentStore.getState().refresh(baby.id);
      }
      void initEntitlement();
      setReady(true);
    }).catch((error: unknown) => {
      if (!cancelled) setStartupError(error instanceof Error ? error.message : "Could not open the app database.");
    });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!ready) return;
    initI18n(language === "system" ? undefined : language);
  }, [language, ready]);

  useEffect(() => {
    const baby = activeBaby();
    if (ready && baby) {
      refreshLog(baby.id);
      refreshStash(baby.id);
      refreshSleep(baby.id);
      useFoodStore.getState().refresh(baby.id);
      useMomentStore.getState().refresh(baby.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, babies, activeBabyId]);

  if (startupError) return <View accessibilityRole="alert" style={{ flex: 1, backgroundColor: theme.colors.background, justifyContent: "center", padding: 24 }}><EmptyState icon="close" title={t("common.startupError")} message={t("common.restartHint")} /></View>;
  if (!ready || !minimumLaunchElapsed) return <LaunchScreen />;
  return <>{children}</>;
}

function ThemedStatusBar() {
  const theme = useTheme();
  return <StatusBar style={theme.mode === "light" ? "dark" : "light"} />;
}

export default function RootLayout() {
  const { t } = useTranslation();
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <I18nextProvider i18n={i18n}>
          <ThemeProvider>
            <Bootstrap>
              <ThemedStatusBar />
              <RefreshLocalData />
              <TimerIntegrations />
              <AppleSurfaces />
              <Stack screenOptions={{ headerShown: false }}>
                <Stack.Screen name="index" />
                <Stack.Screen name="history/index" />
                <Stack.Screen name="entry/[kind]/[id]" options={{ presentation: "modal", headerShown: false, title: t("history.editEntry") }} />
                <Stack.Screen name="profile/index" />
                <Stack.Screen name="profile/edit" options={{ presentation: "modal", headerShown: false, title: t("profile.addBaby") }} />
                <Stack.Screen name="settings/index" />
                <Stack.Screen name="modals/pump-details" options={{ presentation: "modal", headerShown: false }} />
                <Stack.Screen name="modals/meal-entry" options={{ presentation: "modal", headerShown: false }} />
                <Stack.Screen name="modals/bottle-entry" options={{ presentation: "modal", headerShown: false }} />
                <Stack.Screen name="modals/nursing-duration" options={{ presentation: "modal", headerShown: false }} />
                <Stack.Screen name="paywall" options={{ presentation: "modal", headerShown: false }} />
              </Stack>
              <SaveFeedback />
              <MonthlyBirthday />
            </Bootstrap>
          </ThemeProvider>
        </I18nextProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
