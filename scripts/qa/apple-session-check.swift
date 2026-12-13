import Foundation
#if NQ_EXPO_SQLITE_TEST
import ExpoSQLite
#endif
// Compiled together with AppleSessionStore.swift; only uses the temporary fixture passed on the command line.
@main struct Check {
 static func main() throws {
  let store = AppleSessionStore(path:CommandLine.arguments[1]); var count = 0
  func check(_ condition: Bool, _ name: String) { precondition(condition, name); count += 1; print("PASS \(name)") }
  let startID=UUID().uuidString
  let first=try store.perform(["action":"startNursing","commandID":startID,"side":"left"],babyID:"qa-baby")
  let nurse=first["nursing"] as! [String:Any]; let id=nurse["id"] as! String
  check(nurse["side"] as? String == "left", "snapshot preserves the selected nursing side")
  let retry=try store.perform(["action":"startNursing","commandID":startID,"side":"left"],babyID:"qa-baby")
  check((retry["nursing"] as? [String:Any])?["id"] as? String == id,"duplicate command does not duplicate nursing")
  let again=try store.perform(["action":"startNursing","commandID":UUID().uuidString,"side":"right"],babyID:"qa-baby")
  check((again["nursing"] as? [String:Any])?["id"] as? String == id,"second start preserves existing nursing")
  let wrong=try store.perform(["action":"stopNursing","commandID":UUID().uuidString,"sessionID":"wrong"],babyID:"qa-baby")
  check(wrong["nursing"] != nil,"wrong session id cannot stop current nursing")
  let stopped=try store.perform(["action":"stopNursing","commandID":UUID().uuidString,"sessionID":id],babyID:"qa-baby")
  check(stopped["nursing"] == nil,"correct stop ends current nursing")
  for period in ["nap","night"] {
   let value=try store.perform(["action":"startSleep","commandID":UUID().uuidString,"period":period],babyID:"qa-baby")
   let sleep=value["sleep"] as! [String:Any]
   check(sleep["period"] as? String == period,"persists \(period) selection")
   let end=try store.perform(["action":"stopSleep","commandID":UUID().uuidString,"sessionID":sleep["id"]!],babyID:"qa-baby")
   check(end["sleep"] == nil,"ends \(period) session")
  }
  do { _=try store.perform(["action":"startSleep","commandID":"invalid"],babyID:"qa-baby"); fatalError("invalid command accepted") } catch { check(true,"rejects malformed command id") }
  do { _=try store.perform(["action":"startSleep","commandID":UUID().uuidString],babyID:"missing"); fatalError("missing child accepted") } catch { check(true,"rejects missing child") }
  let feeding = try store.perform(["action":"startNursing","commandID":UUID().uuidString,"side":"right"],babyID:"qa-baby")
  let feedID = (feeding["nursing"] as! [String:Any])["id"] as! String
  let together = try store.perform(["action":"startSleep","commandID":UUID().uuidString,"period":"nap"],babyID:"qa-baby")
  let napID = (together["sleep"] as! [String:Any])["id"] as! String
  check(together["nursing"] != nil && together["sleep"] != nil, "feeding and sleep have independent active sessions")
  let afterSleep = try store.perform(["action":"stopSleep","commandID":UUID().uuidString,"sessionID":napID],babyID:"qa-baby")
  check(afterSleep["sleep"] == nil && (afterSleep["nursing"] as? [String:Any])?["id"] as? String == feedID, "stopping sleep cannot finish a feed")
  let secondNap = try store.perform(["action":"startSleep","commandID":UUID().uuidString,"period":"nap"],babyID:"qa-baby")
  let secondNapID = (secondNap["sleep"] as! [String:Any])["id"] as! String
  let afterFeed = try store.perform(["action":"stopNursing","commandID":UUID().uuidString,"sessionID":feedID],babyID:"qa-baby")
  check(afterFeed["nursing"] == nil && (afterFeed["sleep"] as? [String:Any])?["id"] as? String == secondNapID, "finishing a feed cannot end sleep")
  _ = try store.perform(["action":"stopSleep","commandID":UUID().uuidString,"sessionID":secondNapID],babyID:"qa-baby")
  #if NQ_EXPO_SQLITE_TEST
  // Simulate Expo's long-lived phone connection while Watch snapshots repeatedly
  // open/close another connection. Both must use the exact same SQLite engine.
  var phone: OpaquePointer?
  precondition(exsqlite3_open(CommandLine.arguments[1], &phone) == SQLITE_OK)
  defer { exsqlite3_close(phone) }
  precondition(exsqlite3_exec(phone, "PRAGMA journal_mode=WAL", nil, nil, nil) == SQLITE_OK)
  for _ in 0..<500 {
    _ = try store.snapshot(babyID: "qa-baby")
    precondition(exsqlite3_exec(phone, "BEGIN IMMEDIATE; UPDATE babies SET name=name WHERE id='qa-baby'; COMMIT;", nil, nil, nil) == SQLITE_OK)
  }
  check(true, "500 Watch snapshots coexist with phone WAL writes using Expo SQLite")
  // Reproduce the phone's former zero-wait writer: another process holds the
  // same WAL lock for 200 ms, as a concurrent native/Watch transaction can.
  let locker = Process(); locker.executableURL = URL(fileURLWithPath: "/usr/bin/python3")
  locker.arguments = ["-c", "import sqlite3,sys,time; c=sqlite3.connect(sys.argv[1]); c.execute('BEGIN IMMEDIATE'); print('locked',flush=True); time.sleep(0.2); c.commit()", CommandLine.arguments[1]]
  let signal = Pipe(); locker.standardOutput = signal
  try locker.run()
  _ = signal.fileHandleForReading.availableData
  check(exsqlite3_exec(phone, "UPDATE babies SET name=name WHERE id='qa-baby'", nil, nil, nil) == SQLITE_BUSY, "zero-wait phone write reproduces a lost first action under WAL contention")
  precondition(exsqlite3_exec(phone, "PRAGMA busy_timeout=1000", nil, nil, nil) == SQLITE_OK)
  check(exsqlite3_exec(phone, "UPDATE babies SET name=name WHERE id='qa-baby'", nil, nil, nil) == SQLITE_OK, "bounded busy timeout completes the same first action without a second tap")
  locker.waitUntilExit()
  check(locker.terminationStatus == 0, "concurrent writer released the temporary database")
  #endif
  print("\(count) native SQLite checks passed")
 }
}
