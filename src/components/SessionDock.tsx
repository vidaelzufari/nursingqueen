import { useFeedbackStore } from "@/store/useFeedbackStore";
import { sleepPeriod } from "@/domain/sleep";
import React, { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { useTheme } from "@/theme/ThemeProvider";
import { useLogStore } from "@/store/useLogStore";
import { useSleepStore } from "@/store/useSleepStore";
import { IconBadge } from "./IconBadge";
import { Icon } from "./Icon";

/** Live sessions remain reachable while browsing the main tabs. No target duration is implied. */
export function SessionDock() {
  const theme = useTheme(); const { t } = useTranslation(); const router = useRouter();
  const nursing = useLogStore(s => s.nursingSessions).find(s => !s.endedAt);
  const sleep = useSleepStore(s => s.sessions).find(s => !s.endedAt);
  const stopNursing = useLogStore(s => s.stopNursing); const stopSleep = useSleepStore(s => s.stop);
  const [now, setNow] = useState(Date.now());
  const hasSession = Boolean(nursing || sleep);
  useEffect(() => {
    if (!hasSession) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [hasSession]);
  if (!nursing && !sleep) return null;
  return <View style={{ width: "92%", maxWidth: 540, alignSelf: "center", marginBottom: 10, gap: 8 }}>
    {([{ session: nursing, kind: "nursing" }, { session: sleep, kind: "sleep" }] as const).map(({ session, kind }) => {
      if (!session) return null;
      const seconds = Math.max(0, Math.floor((now - new Date(session.startedAt).getTime()) / 1000));
      const clock = !Number.isFinite(seconds) ? "—" : [Math.floor(seconds / 3600), Math.floor(seconds % 3600 / 60), seconds % 60].map(n => String(n).padStart(2, "0")).join(":");
      const isNap = kind === "sleep" && sleep && sleepPeriod(sleep) === "nap";
      const color = kind === "sleep" ? isNap ? theme.colors.nap : theme.colors.sleep : theme.colors.nursing;
      return <View key={kind} style={{ flexDirection: "row", alignItems: "center", borderRadius: theme.radii.lg, backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: color + "45", padding: 8, ...theme.shadows.card }}>
        <Pressable testID={`session-dock-${kind}`} accessibilityRole="button" accessibilityLabel={t(kind === "sleep" ? "sleep.adjust" : "timers.edit")} onPress={() => router.push(kind === "sleep" ? "/sleep" : `/entry/nursing/${session.id}`)} style={{ flex: 1, flexDirection: "row", gap: 12, alignItems: "center", minHeight: 52, paddingHorizontal: 8 }}>
          <IconBadge name={kind === "sleep" ? isNap ? "nap" : "moon" : "heart"} color={color} />
          <View style={{ flexShrink: 1 }}><Text style={[theme.type.micro, { color }]}>{kind === "sleep" ? `${t(isNap ? "sleep.nap" : "sleep.night")} · ${t("forecast.active")}` : t("modern.nursingNow")}</Text><Text style={[theme.type.subtitle, { color: theme.colors.textPrimary, fontVariant: ["tabular-nums"] }]}>{clock}</Text><Text style={[theme.type.micro, { color: theme.colors.textSecondary }]}>{seconds >= (kind === "sleep" ? 7200 : 1800) ? t(`timers.check_${kind}`) : t("timers.edit")}</Text></View>
        </Pressable>
        <Pressable testID={`session-stop-${kind}`} accessibilityRole="button" accessibilityLabel={t(kind === "sleep" ? "sleep.stop" : "modern.stopNursing")} onPress={() => { try { if (kind === "sleep") stopSleep(session.id); else stopNursing(); } catch { useFeedbackStore.getState().show(t("entryQA.saveError")); } }} style={{ width: 52, height: 52, borderRadius: theme.radii.md, alignItems: "center", justifyContent: "center", backgroundColor: color }}><Icon name="stop" color={theme.colors.accentContrast} size={20} /></Pressable>
      </View>;
    })}
  </View>;
}
