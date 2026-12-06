import React from "react";
import { act, fireEvent, render } from "@testing-library/react-native";
import HomeScreen from "../../app/index";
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
