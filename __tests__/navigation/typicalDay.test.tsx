import React from "react";
import { fireEvent, render } from "@testing-library/react-native";
import { TypicalDay } from "@/components/TypicalDay";
import { palettes, radii, shadows, spacing, typeScale } from "@/theme/tokens";
import { BottleEvent, SleepSession } from "@/db/types";

const mockTheme = { colors: palettes.light, radii, shadows, spacing, type: typeScale };
const mockPush = jest.fn();
const mockLogs = { nursingSessions: [], bottleEvents: [] as BottleEvent[] };
const mockSleep = { sessions: [] as SleepSession[] };
jest.mock("@/theme/ThemeProvider", () => ({ useTheme: () => mockTheme }));
jest.mock("@/components/Icon", () => ({ Icon: () => null }));
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock("@/store/useBabyStore", () => ({ useActiveBaby: () => ({ id: "b" }) }));
jest.mock("@/store/useLogStore", () => ({ useLogStore: (selector: (state: typeof mockLogs) => unknown) => selector(mockLogs) }));
jest.mock("@/store/useSleepStore", () => ({ useSleepStore: (selector: (state: typeof mockSleep) => unknown) => selector(mockSleep) }));
jest.mock("react-i18next", () => {
  const instance = jest.requireActual<typeof import("i18next")>("i18next").createInstance();
  instance.init({ lng: "en", fallbackLng: "en", initImmediate: false, resources: { en: { translation: jest.requireActual("../../src/i18n/locales/en.json") } } });
  return { useTranslation: () => ({ t: instance.t.bind(instance), i18n: instance }) };
});
const now = new Date(2026, 11, 1, 14);
beforeEach(() => { mockLogs.bottleEvents = []; mockSleep.sessions = []; mockPush.mockClear(); });

it("shows the typical nap and feed timeline with sample counts", () => {
  for (const day of [28, 29, 30]) {
    const start = new Date(2026, 10, day, 9).toISOString(), end = new Date(2026, 10, day, 10).toISOString();
    mockSleep.sessions.push({ id: `s${day}`, babyId: "b", period: "nap", startedAt: start, endedAt: end, createdAt: start, updatedAt: start });
    mockLogs.bottleEvents.push({ id: `b${day}`, babyId: "b", occurredAt: start, ml: 90, milkType: "formula", note: null, needsDetail: false, stashItemId: null, createdAt: start, updatedAt: start });
  }
  const screen = render(<TypicalDay now={now} activities={["sleep", "bottle"]}/>);
  expect(screen.getByTestId("typical-slot-nap-1")).toBeTruthy();
  expect(screen.getByTestId("typical-slot-feed-1")).toBeTruthy();
  expect(screen.getByText("Average duration: 1h (3 logs)")).toBeTruthy();
  expect(screen.getAllByText("3 recorded observations")).toHaveLength(2);
  expect(screen.queryByText("Average nursing duration: 1h (3 feeds)")).toBeNull();
});

it("recalculates the visible sample when the parent changes the history window", () => {
  for (const day of [20, 21, 22]) {
    const time = new Date(2026, 10, day, 8).toISOString();
    mockLogs.bottleEvents.push({ id: `b${day}`, babyId: "b", occurredAt: time, ml: 90, milkType: "formula", note: null, needsDetail: false, stashItemId: null, createdAt: time, updatedAt: time });
  }
  const screen = render(<TypicalDay now={now} activities={["bottle"]}/>);
  expect(screen.getByTestId("typical-slot-feed-1")).toBeTruthy();
  fireEvent.press(screen.getByTestId("typical-range-7"));
  expect(screen.queryByTestId("typical-slot-feed-1")).toBeNull();
  expect(screen.getByText(/Keep recording completed/)).toBeTruthy();
});

it("respects activity personalization and provides a usable state when neither is selected", () => {
  const screen = render(<TypicalDay now={now} activities={["pump", "solids"]}/>);
  expect(screen.queryByText("Average milk feeds / recorded day")).toBeNull();
  expect(screen.queryByText("Average naps / recorded day")).toBeNull();
  expect(screen.getByText(/Enable nursing, bottle or sleep/)).toBeTruthy();
});

it("offers History review for excluded records without mutating or stopping anything", () => {
  mockSleep.sessions = [{ id: "bad", babyId: "b", startedAt: "bad", endedAt: "bad", createdAt: "bad", updatedAt: "bad" }];
  const screen = render(<TypicalDay now={now} activities={["sleep"]}/>);
  fireEvent.press(screen.getByText(/1 invalid or overlapping records excluded/));
  expect(mockPush).toHaveBeenCalledWith("/history");
  expect(mockSleep.sessions).toHaveLength(1);
});
