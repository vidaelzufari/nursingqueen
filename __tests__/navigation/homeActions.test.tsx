import { HOME_ACTIVITIES, HomeActivity } from "@/domain/homePreferences";
import { useBabyStore } from "@/store/useBabyStore";
import { babyRepository } from "@/db/repositories";
import React from "react";
import { Text, StyleSheet } from "react-native";
import { act, render, fireEvent } from "@testing-library/react-native";
import HomeScreen from "../../app/index";
import { SessionDock } from "@/components/SessionDock";
import { AppShell } from "@/navigation/AppShell";
import { palettes, spacing, radii, typeScale, shadows } from "@/theme/tokens";

jest.mock("expo-haptics", () => ({ impactAsync: jest.fn(async () => {}), notificationAsync: jest.fn(async () => {}), ImpactFeedbackStyle: { Light: "light", Medium: "medium" }, NotificationFeedbackType: { Success: "success" } }));

let mockHomeActivities: HomeActivity[] | undefined;
const mockPush = jest.fn();
const mockStartNursing = jest.fn();
const mockState = {
  nursingSessions: [] as { id: string; startedAt: string; endedAt: string | null }[], pumpEvents: [], bottleEvents: [],
  openNursingSession: (): { id: string; startedAt: string; endedAt: string | null } | null => null,
  startNursing: mockStartNursing, stopNursing: jest.fn(), logPump: jest.fn(),
};
const mockTheme = { colors: palettes.light, spacing, radii, type: typeScale, shadows, mode: "light" };
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }), usePathname: () => "/" }));
jest.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 34, left: 0, right: 0 }) }));
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock("@/theme/ThemeProvider", () => ({ useTheme: () => mockTheme }));
jest.mock("@/db/repositories", () => ({ babyRepository: { listAll: jest.fn(() => []), create: jest.fn() } }));
jest.mock("@/store/useLogStore", () => ({
  ...jest.requireActual("@/store/useLogStore"),
  useLogStore: Object.assign((selector: (state: typeof mockState) => unknown) => selector(mockState), { getState: () => ({ ...mockState, babyId: "baby", refresh: jest.fn() }) }),
}));
jest.mock("@/store/useBabyStore", () => {
  const actual = jest.requireActual("@/store/useBabyStore");
  return actual;
});
jest.mock("@/store/useSettingsStore", () => ({ useSettingsStore: Object.assign((selector: (state: object) => unknown) => selector({ unit: "ml", activeBabyId: "baby", homeActivities: mockHomeActivities }), { getState: () => ({ activeBabyId: "baby", setActiveBabyId: jest.fn() }) }) }));
jest.mock("@/store/useStashStore", () => ({ useStashStore: (selector: (state: object) => unknown) => selector({ items: [] }) }));
jest.mock("@/store/useSleepStore", () => ({ useSleepStore: Object.assign((selector: (state: object) => unknown) => selector({ sessions: [], start: jest.fn(), stop: jest.fn() }), { getState: () => ({ babyId: "baby", refresh: jest.fn() }) }) }));
jest.mock("@/components/Forecasts", () => ({ Forecasts: () => null }));
jest.mock("@/components/WeeklySummary", () => ({ WeeklySummary: () => null }));
jest.mock("@/components/RecentActivities", () => ({ RecentActivities: () => null }));

const baby = { id: "baby", name: "Baby", dateOfBirth: "2026-01-01", photoUri: null, sortOrder: 0, createdAt: "2026-01-01" };
beforeEach(() => {
  jest.clearAllMocks();
  mockHomeActivities = undefined;
  useBabyStore.setState({ babies: [baby], loaded: true });
  (babyRepository.listAll as jest.Mock).mockReturnValue([baby]);
});
it("starts nursing without navigating away from Home", () => {
  const screen = render(<HomeScreen />);
  fireEvent.press(screen.getByTestId("home-button-start-nursing"));
  expect(mockStartNursing).toHaveBeenCalledTimes(1);
  expect(mockPush).not.toHaveBeenCalled();
});
it("opens Settings only when its own navigation button is pressed", () => {
  const screen = render(<AppShell><Text>Content</Text></AppShell>);
  fireEvent.press(screen.getByTestId("nav-settings"));
  expect(mockPush).toHaveBeenCalledWith("/settings");
});

it("keeps nursing controls available while browsing and stops the existing session", () => {
  mockState.nursingSessions = [{ id: "active", startedAt: new Date(Date.now() - 120000).toISOString(), endedAt: null }];
  try {
    const screen = render(<SessionDock />);
    expect(screen.getByText("00:02:00")).toBeTruthy();
    fireEvent.press(screen.getByTestId("session-stop-nursing"));
    expect(mockState.stopNursing).toHaveBeenCalledTimes(1);
    expect(mockStartNursing).not.toHaveBeenCalled();
    expect(mockPush).not.toHaveBeenCalled();
  } finally { mockState.nursingSessions = []; }
});

it("uses a profile saved while Home is mounted without redirecting Nurse to setup", () => {
  useBabyStore.setState({ babies: [] });
  const screen = render(<HomeScreen />);
  (babyRepository.listAll as jest.Mock).mockReturnValueOnce([]);
  (babyRepository.create as jest.Mock).mockReturnValue(baby);
  act(() => useBabyStore.getState().createBaby({ name: baby.name, dateOfBirth: baby.dateOfBirth }));
  fireEvent.press(screen.getByTestId("home-button-start-nursing"));
  expect(mockStartNursing).toHaveBeenCalledTimes(1);
  expect(mockPush).not.toHaveBeenCalled();
});
it("only opens profile setup when no baby exists on this device", () => {
  useBabyStore.setState({ babies: [] });
  (babyRepository.listAll as jest.Mock).mockReturnValue([]);
  const screen = render(<HomeScreen />);
  fireEvent.press(screen.getByTestId("home-button-start-nursing"));
  expect(mockStartNursing).not.toHaveBeenCalled();
  expect(mockPush).toHaveBeenCalledWith({ pathname: "/profile/edit", params: { intent: "nurse" } });
});

it("recovers a saved profile before routing Bottle even if the mounted state was empty", () => {
  useBabyStore.setState({ babies: [] });
  const screen = render(<HomeScreen />);
  fireEvent.press(screen.getByTestId("home-button-bottle"));
  expect(mockPush).toHaveBeenCalledWith("/modals/bottle-entry");
  expect(mockPush).not.toHaveBeenCalledWith("/profile/edit");
});


it("shows the persistent timer only after the action row scrolls out of view", () => {
  mockState.nursingSessions = [{ id: "active", startedAt: new Date(Date.now() - 120000).toISOString(), endedAt: null }];
  try {
    const screen = render(<HomeScreen />);
    expect(screen.queryByTestId("session-dock-nursing")).toBeNull();
    fireEvent(screen.getByTestId("home-action-grid"), "layout", { nativeEvent: { layout: { x: 0, y: 100, width: 340, height: 412 } } });
    fireEvent.scroll(screen.getByTestId("home-scroll"), { nativeEvent: { contentOffset: { y: 350 } } });
    expect(screen.getByTestId("session-dock-nursing")).toBeTruthy();
    fireEvent.scroll(screen.getByTestId("home-scroll"), { nativeEvent: { contentOffset: { y: 0 } } });
    expect(screen.queryByTestId("session-dock-nursing")).toBeNull();
  } finally { mockState.nursingSessions = []; }
});


it("opens an active feed for editing without stopping it when its timer is tapped", () => {
  const session = { id: "active", startedAt: new Date(Date.now() - 120000).toISOString(), endedAt: null };
  mockState.nursingSessions = [session];
  mockState.openNursingSession = () => session;
  try {
    const screen = render(<HomeScreen />);
    fireEvent.press(screen.getByRole("button", { name: "refresh.feed · timers.edit" }));
    expect(mockPush).toHaveBeenCalledWith("/entry/nursing/active");
    expect(mockState.stopNursing).not.toHaveBeenCalled();
    fireEvent.press(screen.getByTestId("home-button-stop-nursing"));
    expect(mockState.stopNursing).toHaveBeenCalledTimes(1);
  } finally {
    mockState.nursingSessions = [];
    mockState.openNursingSession = () => null;
  }
});

it("prevents creating a second baby in the MVP without deleting the saved profile", () => {
  expect(() => useBabyStore.getState().createBaby({ name: "Another", dateOfBirth: "2026-01-01" })).toThrow("one baby profile");
  expect(babyRepository.create).not.toHaveBeenCalled();
  expect(useBabyStore.getState().babies).toEqual([baby]);
});

it.each(Array.from({length:31},(_,i)=>i+1))("renders precisely the selected activities for combination %i", mask => {
  mockHomeActivities = HOME_ACTIVITIES.filter((_,index)=>mask & (1<<index));
  const screen = render(<HomeScreen />);
  const ids = {nursing:"home-button-start-nursing",pump:"home-button-pump",bottle:"home-button-bottle",sleep:"home-button-sleep",solids:"home-button-solids"};
  for(const key of HOME_ACTIVITIES) expect(Boolean(screen.queryByTestId(ids[key]))).toBe(mockHomeActivities.includes(key));
});
it("keeps a hidden nursing timer accessible until it finishes", () => {
  mockHomeActivities=["bottle"];
  const session={id:"active",startedAt:new Date().toISOString(),endedAt:null};
  mockState.nursingSessions=[session]; mockState.openNursingSession=()=>session;
  try { const screen=render(<HomeScreen />); expect(screen.getByTestId("home-button-stop-nursing")).toBeTruthy(); expect(screen.queryByTestId("home-button-pump")).toBeNull(); }
  finally { mockState.nursingSessions=[];mockState.openNursingSession=()=>null; }
});

it("does not create two pumping events from a double tap while opening details",()=>{
 mockState.logPump.mockReturnValue({id:"pump-double-tap"});
 const s=render(<HomeScreen/>);fireEvent.press(s.getByTestId("home-button-pump"));fireEvent.press(s.getByTestId("home-button-pump"));
 expect(mockState.logPump).toHaveBeenCalledTimes(1);
 expect(mockPush).toHaveBeenCalledTimes(1);
});

it("opens the day summary and Moments independently from their Home shortcuts", () => {
  const screen = render(<HomeScreen />);
  fireEvent.press(screen.getByTestId("home-day"));
  expect(mockPush).toHaveBeenLastCalledWith("/analytics");
  fireEvent.press(screen.getByTestId("home-moments"));
  expect(mockPush).toHaveBeenLastCalledWith("/moments");
});

it("keeps day and Moments shortcuts content-sized without viewport-height flex expansion", () => {
 const screen=render(<HomeScreen />);
 for(const id of ["home-day","home-moments"]) {
  const style=StyleSheet.flatten(screen.getByTestId(id).props.style);
  expect(style.flex).toBeUndefined();
  expect(style.height).toBeUndefined();
  expect(style.width).toBe("48%");
 }
});

it('opens the tasted food notebook directly from Home',()=>{
 const screen=render(<HomeScreen/>);fireEvent.press(screen.getByTestId('home-view-tasted'));
 expect(mockPush).toHaveBeenCalledWith({pathname:'/foods',params:{tab:'tasted'}});
});

it('keeps Home open and reports a failed nursing write instead of throwing from the tap',()=>{
 mockStartNursing.mockImplementationOnce(()=>{throw new Error('database is locked');});
 const screen=render(<HomeScreen/>);
 expect(()=>fireEvent.press(screen.getByTestId('home-button-start-nursing'))).not.toThrow();
 expect(mockPush).not.toHaveBeenCalled();screen.unmount();
});
