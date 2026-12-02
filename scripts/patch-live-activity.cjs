const fs = require("fs");
const path = require("path");

function patchLiveActivityUpdate(source) {
  const anchor = 'Function("updateActivity")';
  const offset = source.indexOf(anchor);
  if (offset < 0) throw new Error("Cannot locate the Live Activity update function");
  const before = source.slice(0, offset), update = source.slice(offset);
  const guarded = "$0.id == activityId && ($0.activityState == .active || $0.activityState == .stale)";
  if (update.includes(guarded)) return source;
  if (!update.includes("$0.id == activityId")) throw new Error("Cannot locate the Live Activity lookup");
  // Ended/dismissed activities can still be returned by Activity.activities. Updating one
  // cannot revive it; report it missing so the JS coordinator can recreate it on foreground.
  return before + update.replace("$0.id == activityId", guarded);
}

function applyPatch(root) {
  const file = path.join(root, "node_modules/expo-live-activity/ios/ExpoLiveActivityModule.swift");
  if (fs.existsSync(file)) fs.writeFileSync(file, patchLiveActivityUpdate(fs.readFileSync(file, "utf8")));
}

module.exports = { patchLiveActivityUpdate, applyPatch };
if (require.main === module) applyPatch(path.join(__dirname, ".."));
