type SettingsModule = typeof import("@/store/useSettingsStore");
const mockValues = new Map<string, string>();
const mockGet = jest.fn();
const mockSet = jest.fn(async (key: string, value: string) => { mockValues.set(key, value); });
jest.mock("@react-native-async-storage/async-storage", () => ({ getItem: (name: string) => mockGet(name), setItem: (name: string, value: string) => mockSet(name, value), removeItem: jest.fn() }));
const key = "nursing-queen-settings";
const saved = (liveActivities: boolean) => JSON.stringify({ version: 0, state: { liveActivities, timerReminders: true, unit: "oz", themePreference: "dark", homeActivities: ["bottle", "sleep"], activeBabyId: null } });
let moduleUnderTest: SettingsModule;
beforeEach(() => {
  jest.resetModules(); mockValues.clear(); mockSet.mockClear(); mockGet.mockReset();
  mockGet.mockImplementation(async (name: string) => mockValues.get(name) ?? null);
  moduleUnderTest = jest.requireActual<SettingsModule>("@/store/useSettingsStore");
});

it("waits for delayed settings restoration before the startup baby selection writes defaults", async () => {
  mockValues.set(key, saved(true));
  let release: () => void = () => {};
  mockGet.mockImplementation((name: string) => new Promise<string | null>(resolve => { release = () => resolve(mockValues.get(name) ?? null); }));
  const { hydrateSettings, useSettingsStore } = moduleUnderTest;
  const boot = hydrateSettings().then(() => useSettingsStore.getState().setActiveBabyId("baby"));
  expect(useSettingsStore.persist.hasHydrated()).toBe(false);
  expect(mockSet).not.toHaveBeenCalled();
  release(); await boot;
  expect(useSettingsStore.getState()).toMatchObject({ liveActivities: true, timerReminders: true, activeBabyId: "baby", unit: "oz", themePreference: "dark", homeActivities: ["bottle", "sleep"] });
  expect(JSON.parse(mockValues.get(key)!).state).toMatchObject({ liveActivities: true, timerReminders: true, activeBabyId: "baby" });
});

it.each([true, false])("preserves an explicit Live Activities preference of %s across a new store instance", async preference => {
  mockValues.set(key, saved(preference));
  await moduleUnderTest.hydrateSettings();
  moduleUnderTest.useSettingsStore.getState().setActiveBabyId("baby");
  jest.resetModules();
  const nextLaunch = jest.requireActual<SettingsModule>("@/store/useSettingsStore");
  await nextLaunch.hydrateSettings();
  expect(nextLaunch.useSettingsStore.getState().liveActivities).toBe(preference);
  expect(nextLaunch.useSettingsStore.getState().timerReminders).toBe(true);
});

it("shares one pending hydration between concurrent startup callers", async () => {
  mockValues.set(key, saved(true));
  await Promise.all([moduleUnderTest.hydrateSettings(), moduleUnderTest.hydrateSettings()]);
  expect(mockGet).toHaveBeenCalledTimes(1);
  expect(mockSet).not.toHaveBeenCalled();
});

it("does not overwrite unreadable preferences and permits a retry", async () => {
  mockValues.set(key, saved(true)); mockGet.mockRejectedValueOnce(new Error("Temporary storage error"));
  await expect(moduleUnderTest.hydrateSettings()).rejects.toThrow("Could not restore");
  expect(mockSet).not.toHaveBeenCalled();
  expect(JSON.parse(mockValues.get(key)!).state.liveActivities).toBe(true);
  await moduleUnderTest.hydrateSettings();
  expect(moduleUnderTest.useSettingsStore.getState().liveActivities).toBe(true);
});

it("starts a fresh installation with the original opt-in defaults", async () => {
  await moduleUnderTest.hydrateSettings();
  expect(moduleUnderTest.useSettingsStore.getState()).toMatchObject({ liveActivities: false, timerReminders: false });
});
