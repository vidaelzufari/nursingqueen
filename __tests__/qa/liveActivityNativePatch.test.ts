import fs from "fs";
import path from "path";

const { patchLiveActivityUpdate } = jest.requireActual<{ patchLiveActivityUpdate: (source: string) => string }>("../../scripts/patch-live-activity.cjs");
it("rejects ended/dismissed activities at the native lookup and leaves Stop unchanged", () => {
  const source = 'Function("stopActivity") { $0.id == activityId }\nFunction("updateActivity") { $0.id == activityId }';
  const patched = patchLiveActivityUpdate(source);
  expect(patched).toContain('Function("stopActivity") { $0.id == activityId }');
  expect(patched).toContain('$0.id == activityId && ($0.activityState == .active || $0.activityState == .stale)');
  expect(patchLiveActivityUpdate(patched)).toBe(patched);
});
it("applies to the installed dependency and refuses an unknown upstream implementation", () => {
  const source = fs.readFileSync(path.join(__dirname, "../../node_modules/expo-live-activity/ios/ExpoLiveActivityModule.swift"), "utf8");
  expect(patchLiveActivityUpdate(source)).toContain('$0.activityState == .active || $0.activityState == .stale');
  expect(() => patchLiveActivityUpdate("changed upstream")).toThrow("Cannot locate");
});
