const mockExec = jest.fn();
const mockOpen = jest.fn(() => ({ execSync: mockExec, getFirstSync: () => ({ user_version: 999 }) }));
jest.mock("expo-sqlite", () => ({ openDatabaseSync: () => mockOpen() }));
import { getDatabase, __resetDatabaseForTests } from "@/db/client";
it("configures a bounded WAL busy wait before opening the journal and reuses the connection", () => {
  __resetDatabaseForTests();
  const first = getDatabase();
  expect(mockExec.mock.calls.map(call => call[0])).toEqual([
    "PRAGMA busy_timeout = 1000;", "PRAGMA journal_mode = WAL;", "PRAGMA foreign_keys = ON;",
  ]);
  expect(getDatabase()).toBe(first);
  expect(mockOpen).toHaveBeenCalledTimes(1);
});
