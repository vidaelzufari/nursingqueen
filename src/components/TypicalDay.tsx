import React, { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { addDays, format, startOfDay } from "date-fns";
import { useTranslation } from "react-i18next";
import { useRouter } from "expo-router";
import { useTheme } from "@/theme/ThemeProvider";
import { useLogStore } from "@/store/useLogStore";
import { useSleepStore } from "@/store/useSleepStore";
import { useActiveBaby } from "@/store/useBabyStore";
import { HomeActivity } from "@/domain/homePreferences";
import { summarizeTypicalDay } from "@/domain/typicalDay";
import { dateLocale } from "@/domain/dateLocale";
import { useDurationFormatter } from "@/i18n/useDurationFormatter";
import { Card } from "./Card";
import { Icon, IconName } from "./Icon";

export function TypicalDay({ now, activities }: { now: Date; activities: HomeActivity[] }) {
  const theme = useTheme(), { t, i18n } = useTranslation(), router = useRouter(), duration = useDurationFormatter();
  const [days, setDays] = useState<7 | 14 | 30>(14);
  const baby = useActiveBaby();
  const nursing = useLogStore(s => s.nursingSessions), bottles = useLogStore(s => s.bottleEvents), sleep = useSleepStore(s => s.sessions);
  const useNursing = activities.includes("nursing"), useBottles = activities.includes("bottle"), useSleep = activities.includes("sleep");
  const result = useMemo(() => summarizeTypicalDay({ now, windowDays: days, babyId: baby?.id ?? "", nursing: useNursing ? nursing : [], bottles: useBottles ? bottles : [], sleep: useSleep ? sleep : [] }), [now, days, baby?.id, nursing, bottles, sleep, useNursing, useBottles, useSleep]);
  const locale = dateLocale(i18n.resolvedLanguage ?? i18n.language);
  const clock = (minutes: number) => {
    const date = startOfDay(now); date.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
    return format(date, "p", { locale });
  };
  const number = (value: number) => new Intl.NumberFormat(i18n.resolvedLanguage ?? i18n.language, { maximumFractionDigits: 1 }).format(value);
  const metrics: { label: string; value: string; detail: string; icon: IconName; color: string }[] = [];
  if (useSleep) {
    metrics.push({ label: t("typical.napsPerDay"), value: result.averageNaps == null ? "—" : number(result.averageNaps), detail: t("typical.recordedDays", { count: result.napDays }), icon: "nap", color: theme.colors.nap });
    metrics.push({ label: t("typical.napLength"), value: result.averageNapMinutes == null ? "—" : duration(Math.round(result.averageNapMinutes)), detail: t("typical.completedNaps"), icon: "moon", color: theme.colors.sleep });
  }
  if (useNursing || useBottles) {
    metrics.push({ label: t("typical.feedsPerDay"), value: result.averageFeeds == null ? "—" : number(result.averageFeeds), detail: t("typical.recordedDays", { count: result.feedDays }), icon: "heart", color: theme.colors.nursing });
    metrics.push({ label: t("typical.betweenFeeds"), value: result.averageFeedIntervalMinutes == null ? "—" : duration(Math.round(result.averageFeedIntervalMinutes)), detail: t("typical.startToStart"), icon: "clock", color: theme.colors.bottle });
  }
  return <View style={{ gap: 20 }} testID="typical-day">
    <View style={{ gap: 12 }}>
      <Text style={[theme.type.body, { color: theme.colors.textSecondary }]}>{t("typical.intro")}</Text>
      <View style={{ flexDirection: "row", gap: 6, padding: 5, borderRadius: theme.radii.pill, backgroundColor: theme.colors.surfaceRaised }}>
        {([7, 14, 30] as const).map(value => <Pressable key={value} testID={`typical-range-${value}`} accessibilityRole="button" accessibilityState={{ selected: days === value }} onPress={() => setDays(value)} style={{ flex: 1, minHeight: 44, justifyContent: "center", alignItems: "center", borderRadius: theme.radii.pill, backgroundColor: days === value ? theme.colors.surface : "transparent", padding: 8 }}><Text style={[theme.type.caption, { color: days === value ? theme.colors.accent : theme.colors.textSecondary }]}>{t("typical.days", { count: value })}</Text></Pressable>)}
      </View>
      <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{format(result.from, "d MMM", { locale })} – {format(addDays(result.until, -1), "d MMM", { locale })}</Text>
    </View>
    {metrics.length ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>{metrics.map(metric => <Card key={metric.label} style={{ flexGrow: 1, flexBasis: "44%", padding: 16, gap: 8 }}>
      <Icon name={metric.icon} color={metric.color} size={24}/><Text style={[theme.type.title, { color: theme.colors.textPrimary }]}>{metric.value}</Text>
      <Text style={[theme.type.caption, { color: theme.colors.textPrimary }]}>{metric.label}</Text><Text style={[theme.type.micro, { color: theme.colors.textSecondary }]}>{metric.detail}</Text>
    </Card>)}</View> : null}
    <Card style={{ gap: 8, backgroundColor: theme.colors.surfaceRaised }}>
      <Text style={[theme.type.bodyStrong, { color: theme.colors.textPrimary }]}>{t("typical.recordedOnly")}</Text>
      <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{t("typical.method")}</Text>
    </Card>
    <Card style={{ gap: 16 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}><Icon name="clock" color={theme.colors.accent}/><Text style={[theme.type.subtitle, { color: theme.colors.textPrimary, flex: 1 }]}>{t("typical.timeline")}</Text></View>
      {!result.slots.length ? <Text style={[theme.type.body, { color: theme.colors.textSecondary }]}>{t(metrics.length ? "typical.empty" : "typical.enable")}</Text> : result.slots.map((slot, index) => {
        const color = slot.kind === "nap" ? theme.colors.nap : slot.kind === "night" ? theme.colors.sleep : theme.colors.nursing;
        const details = [
          slot.durationMinutes != null ? t(slot.kind === "feed" ? "typical.nursingDuration" : "typical.duration", { time: duration(Math.round(slot.durationMinutes)), count: slot.durationSamples }) : null,
          slot.kind === "nap" && slot.awakeBeforeMinutes != null ? t("typical.awakeBefore", { time: duration(Math.round(slot.awakeBeforeMinutes)), count: slot.awakeBeforeSamples }) : null,
          slot.kind === "nap" && slot.gapAfterMinutes != null ? t("typical.awakeAfter", { time: duration(Math.round(slot.gapAfterMinutes)), count: slot.gapAfterSamples }) : null,
          slot.kind === "feed" && slot.gapAfterMinutes != null ? t("typical.nextFeedGap", { time: duration(Math.round(slot.gapAfterMinutes)), count: slot.gapAfterSamples }) : null,
        ].filter(Boolean);
        return <View key={`${slot.kind}-${slot.ordinal}`} testID={`typical-slot-${slot.kind}-${slot.ordinal}`} style={{ flexDirection: "row", gap: 12 }}>
          <View style={{ width: 40, alignItems: "center" }}><View style={{ width: 40, height: 40, borderRadius: 16, backgroundColor: color + "16", alignItems: "center", justifyContent: "center" }}><Icon name={slot.kind === "nap" ? "nap" : slot.kind === "night" ? "moon" : "heart"} size={22} color={color}/></View>{index < result.slots.length - 1 ? <View style={{ width: 2, flex: 1, minHeight: 16, marginTop: 8, backgroundColor: theme.colors.border }}/> : null}</View>
          <View style={{ flex: 1, gap: 5, paddingBottom: 10 }}>
            <Text style={[theme.type.micro, { color }]}>{slot.clockMinutes != null ? t("typical.around", { time: clock(slot.clockMinutes) }) : t(slot.samples < 3 ? "typical.learning" : "typical.varies")}</Text>
            <Text style={[theme.type.bodyStrong, { color: theme.colors.textPrimary }]}>{t(slot.kind === "nap" ? "typical.napNumber" : slot.kind === "night" ? "typical.nightNumber" : "typical.feedNumber", { number: slot.ordinal })}</Text>
            {details.map(detail => <Text key={detail} style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{detail}</Text>)}
            <Text style={[theme.type.micro, { color: theme.colors.textSecondary }]}>{t("typical.observations", { count: slot.samples })}</Text>
          </View>
        </View>;
      })}
    </Card>
    {result.excludedRecords > 0 ? <Pressable accessibilityRole="button" onPress={() => router.push("/history")} style={{ minHeight: 48, gap: 6 }}><Text style={[theme.type.caption, { color: theme.colors.accent }]}>{t("typical.review", { count: result.excludedRecords })}</Text></Pressable> : null}
  </View>;
}
