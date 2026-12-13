import React from "react";
import { act, fireEvent, render } from "@testing-library/react-native";
import HomeScreen from "../../app/index";
import { summarizeDay } from "@/domain/daySummary";
import { migrations } from "@/db/schema";
import { useBabyStore } from "@/store/useBabyStore";
import { useLogStore } from "@/store/useLogStore";
import { useSleepStore } from "@/store/useSleepStore";
import { useSettingsStore } from "@/store/useSettingsStore";
import { useFoodStore } from "@/store/useFoodStore";
import { useStashStore } from "@/store/useStashStore";
import { useFeedbackStore } from "@/store/useFeedbackStore";
import { palettes, spacing, radii, typeScale, shadows } from "@/theme/tokens";

let mockDatabase: object;
const mockPush = jest.fn();
const mockRouter = { push: mockPush };
const mockTheme = { colors: palettes.light, spacing, radii, type: typeScale, shadows, mode: "light" };
jest.mock("@/db/client", () => ({ getDatabase: () => mockDatabase }));
jest.mock("expo-router", () => ({ useRouter: () => mockRouter, usePathname: () => "/" }));
jest.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 34, left: 0, right: 0 }) }));
jest.mock("@/theme/ThemeProvider", () => ({ useTheme: () => mockTheme }));

// Keep the real stores, repositories and Home children. Unlike a mocked start
// callback, this covers the idle -> running -> stopped React tree transitions.
// Native UIKit / SQLite / Watch bridges still require physical-device QA.
// eslint-disable-next-line @typescript-eslint/no-var-requires
const initSqlJs = require("sql.js/dist/sql-asm.js");
let SQL: Awaited<ReturnType<typeof initSqlJs>>;
let db: any; // eslint-disable-line @typescript-eslint/no-explicit-any
beforeAll(async () => { SQL = await initSqlJs(); });
beforeEach(() => {
  jest.clearAllMocks();
  db = new SQL.Database();
  db.run("PRAGMA foreign_keys=ON");
  for (const migration of migrations) for (const statement of migration.statements) db.run(statement);
  db.run("INSERT INTO babies VALUES ('timer-qa','Maya',NULL,'2026-06-01',0,'2026-06-01')");
  const query = (sql: string, params: unknown[] = []) => {
    const statement = db.prepare(sql);
    try {
      statement.bind(params);
      const rows = [];
      while (statement.step()) rows.push(statement.getAsObject());
      return rows;
    } finally { statement.free(); }
  };
  mockDatabase = {
    runSync: (sql: string, params: unknown[] = []) => db.run(sql, params),
    getAllSync: query,
    getFirstSync: (sql: string, params: unknown[] = []) => query(sql, params)[0] ?? null,
  };
  useSettingsStore.setState({ activeBabyId: "timer-qa", homeActivities: ["nursing", "pump", "bottle", "sleep", "solids"], liveActivities: false, timerReminders: false });
  useFeedbackStore.setState({ feedback: null });
  useBabyStore.getState().refresh();
  useLogStore.getState().refresh("timer-qa");
  useSleepStore.getState().refresh("timer-qa");
  useFoodStore.setState({ meals: [] });
  useStashStore.setState({ items: [] });
});
afterEach(() => db.close());

it.each(["nursing-first", "sleep-first"])("starts and stops both timers through Home with Live Activities disabled: %s", order => {
  const screen = render(<HomeScreen />);
  const startNursing = () => fireEvent.press(screen.getByTestId("home-button-start-nursing"));
  const startSleep = () => fireEvent.press(screen.getByTestId("home-button-sleep"));
  act(() => { if (order === "nursing-first") startNursing(); else startSleep(); });
  act(() => { if (order === "nursing-first") startSleep(); else startNursing(); });
  const nursing = useLogStore.getState().openNursingSession()!;
  const sleep = useSleepStore.getState().sessions.find(s => !s.endedAt)!;
  expect(nursing).toBeTruthy();
  expect(sleep).toBeTruthy();
  expect(mockPush).not.toHaveBeenCalled();
  fireEvent.press(screen.getByTestId("home-button-stop-nursing"));
  expect(useLogStore.getState().openNursingSession()).toBeNull();
  expect(useSleepStore.getState().sessions.find(s => s.id === sleep.id)?.endedAt).toBeNull();
  fireEvent.press(screen.getByTestId("home-button-sleep"));
  expect(useSleepStore.getState().sessions.find(s => s.id === sleep.id)?.endedAt).toBeTruthy();
  expect(useLogStore.getState().nursingSessions).toHaveLength(1);
  expect(useSleepStore.getState().sessions).toHaveLength(1);
  screen.unmount();
});

it.each(["ios", "android"])("persists Stop sleep for an overnight session and restores it after a store reload (%s)", platform => {
  // Platform is explicit so the same acceptance scenario runs on both RN paths.
  const { Platform } = jest.requireActual("react-native");
  const previous = Platform.OS;
  Object.defineProperty(Platform, "OS", { configurable: true, value: platform });
  jest.useFakeTimers().setSystemTime(new Date("2026-12-13T01:31:00Z"));
  try {
    db.run("INSERT INTO sleep_sessions VALUES ('overnight','timer-qa','2026-12-12T14:01:00Z',NULL,'2026-12-12T14:01:00Z','2026-12-12T14:01:00Z','night')");
    useSleepStore.getState().refresh("timer-qa");
    const screen = render(<HomeScreen />);
    fireEvent.press(screen.getByTestId("home-button-sleep"));
    const stored = useSleepStore.getState().sessions.find(s => s.id === "overnight")!;
    expect(stored.endedAt).toBe("2026-12-13T01:31:00.000Z");
    expect(stored.period).toBe("night");
    const summary = summarizeDay(new Date(), new Date(), [], [], [], [stored], []);
    expect(summary.fullNightMinutes).toBe(690);
    expect(summary.events.find(event => event.id === "overnight")).toMatchObject({ kind: "night", running: false });
    expect(Date.parse(stored.endedAt!) - Date.parse(stored.startedAt)).toBe(11.5 * 3600000);
    expect(useSleepStore.getState().sessions.filter(s => !s.endedAt)).toHaveLength(0);
    // Repeated Stop from a stale UI is idempotent and never reopens the night.
    act(() => useSleepStore.getState().stop("overnight"));
    act(() => useSleepStore.setState({ sessions: [], babyId: null }));
    act(() => useSleepStore.getState().refresh("timer-qa"));
    expect(useSleepStore.getState().sessions).toEqual([stored]);
    expect(useFeedbackStore.getState().feedback).not.toBeNull();
    screen.unmount();
  } finally { jest.useRealTimers(); Object.defineProperty(Platform, "OS", { configurable: true, value: previous }); }
});

it("does not announce Sleep saved for a missing session", () => {
  expect(() => useSleepStore.getState().stop("missing")).toThrow("Sleep session not found");
  expect(useFeedbackStore.getState().feedback).toBeNull();
});

it("keeps the night running on a failed Stop and saves it with one retry", () => {
  db.run("INSERT INTO sleep_sessions VALUES ('retry-night','timer-qa','2026-12-12T14:01:00Z',NULL,'2026-12-12T14:01:00Z','2026-12-12T14:01:00Z','night')");
  useSleepStore.getState().refresh("timer-qa");
  const original = (mockDatabase as {runSync: (...args: any[]) => unknown}).runSync; // eslint-disable-line @typescript-eslint/no-explicit-any
  (mockDatabase as {runSync: unknown}).runSync = jest.fn().mockImplementationOnce(() => { throw new Error("database is locked"); }).mockImplementation(original);
  const screen = render(<HomeScreen />);
  fireEvent.press(screen.getByTestId("home-button-sleep"));
  expect(useSleepStore.getState().sessions[0]?.endedAt).toBeNull();
  fireEvent.press(screen.getByTestId("home-button-sleep"));
  expect(useSleepStore.getState().sessions[0]?.endedAt).toBeTruthy();
  expect(useSleepStore.getState().sessions).toHaveLength(1);
  screen.unmount();
});
