import { HomeActivity, HOME_ACTIVITIES, normalizeHomeActivities } from "@/domain/homePreferences";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { VolumeUnit } from "@/domain/units";
import { ThemeMode } from "@/theme/tokens";

export type ThemePreference = ThemeMode | "system";
export type SupportedLanguage = "en" | "fr" | "ar";

interface SettingsState {
  homeActivities: HomeActivity[];
  setHomeActivities: (activities: HomeActivity[]) => void;
  monthlyBirthdays: boolean;
  setMonthlyBirthdays: (enabled: boolean) => void;
  timerReminders: boolean;
  liveActivities: boolean;
  setTimerReminders: (enabled: boolean) => void;
  setLiveActivities: (enabled: boolean) => void;
  themePreference: ThemePreference;
  unit: VolumeUnit;
  language: SupportedLanguage | "system";
  activeBabyId: string | null;
  /** Set from Settings if the mother wants pump-slot + stash-goal guidance. */
  returnToWorkDate: string | null; // ISO date
  targetStashMl: number | null;
  hasCompletedOnboarding: boolean;
  setThemePreference: (mode: ThemePreference) => void;
  setUnit: (unit: VolumeUnit) => void;
  setLanguage: (language: SupportedLanguage | "system") => void;
  setActiveBabyId: (id: string | null) => void;
  setReturnToWorkDate: (iso: string | null) => void;
  setTargetStashMl: (ml: number | null) => void;
  completeOnboarding: () => void;
}

/**
 * Non-health app preferences only. Persisted via AsyncStorage (not SQLite) —
 * safe to lose in the worst case, unlike feeding/pump/stash data, which
 * always lives in the SQLite repository layer instead.
 */
export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      homeActivities: [...HOME_ACTIVITIES],
      setHomeActivities: activities => set({ homeActivities: normalizeHomeActivities(activities) }),
      monthlyBirthdays: true,
      setMonthlyBirthdays: monthlyBirthdays => set({ monthlyBirthdays }),
      timerReminders: false,
      liveActivities: false,
      setTimerReminders: timerReminders => set({ timerReminders }),
      setLiveActivities: liveActivities => set({ liveActivities }),
      themePreference: "system",
      unit: "ml",
      language: "system",
      activeBabyId: null,
      returnToWorkDate: null,
      targetStashMl: null,
      hasCompletedOnboarding: false,
      setThemePreference: (mode) => set({ themePreference: mode }),
      setUnit: (unit) => set({ unit }),
      setLanguage: (language) => set({ language }),
      setActiveBabyId: (id) => set({ activeBabyId: id }),
      setReturnToWorkDate: (iso) => set({ returnToWorkDate: iso }),
      setTargetStashMl: (ml) => set({ targetStashMl: ml }),
      completeOnboarding: () => set({ hasCompletedOnboarding: true }),
    }),
    {
      name: "nursing-queen-settings",
      storage: createJSONStorage(() => AsyncStorage),
      // Bootstrap restores preferences before selecting a baby or mounting timers.
      // An early setActiveBabyId would otherwise persist defaults over the old settings.
      skipHydration: true,
      merge: (persisted, current) => {
        const saved = persisted as Partial<SettingsState> | undefined;
        return { ...current, ...saved, homeActivities: normalizeHomeActivities(saved?.homeActivities) };
      },
    }
  )
);

let settingsHydration: Promise<void> | null = null;
/** Restore once before any startup action can write the persisted settings object. */
export function hydrateSettings(): Promise<void> {
  if (useSettingsStore.persist.hasHydrated()) return Promise.resolve();
  if (!settingsHydration) {
    settingsHydration = (async () => {
      await useSettingsStore.persist.rehydrate();
      // Zustand reports storage errors via its callback, rather than rejecting rehydrate().
      // Do not silently replace unreadable saved preferences with default opt-outs.
      if (!useSettingsStore.persist.hasHydrated()) throw new Error("Could not restore app preferences. Please restart the app.");
    })().finally(() => { settingsHydration = null; });
  }
  return settingsHydration;
}
