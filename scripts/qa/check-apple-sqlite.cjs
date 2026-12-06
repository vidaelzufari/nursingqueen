// Compile the production iOS SQLite branch against Expo's actual vendored engine.
// Only creates a disposable database; never opens an installed app's journal.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
if (process.platform !== 'darwin') throw new Error('Run this native check on macOS.');
const root = path.resolve(__dirname, '../..');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'nq-single-sqlite-'));
const vendor = path.join(root, 'node_modules/expo-sqlite/vendor/sqlite3');
function run(command, args) {
  const result = spawnSync(command, args, { cwd: root, encoding: 'utf8', stdio: 'pipe' });
  if (result.status !== 0) throw new Error(`${command} failed: ${result.stderr || result.stdout}`);
  return result.stdout;
}
try {
  const moduleDir = path.join(temp, 'ExpoSQLite');
  fs.mkdirSync(moduleDir);
  fs.writeFileSync(path.join(moduleDir, 'module.modulemap'), `module ExpoSQLite { header "${path.join(vendor, 'sqlite3.h')}" export * }\n`);
  const object = path.join(temp, 'sqlite.o');
  run('clang', ['-O0', '-DHAVE_USLEEP=1', '-DSQLITE_ENABLE_LOCKING_STYLE=0', '-DSQLITE_TEMP_STORE=2', '-c', path.join(vendor, 'sqlite3.c'), '-o', object]);
  const executable = path.join(temp, 'check');
  run('swiftc', ['-module-cache-path', path.join(temp, 'module-cache'), '-D', 'NQ_EXPO_SQLITE_TEST', '-I', temp,
    'modules/nursing-queen-apple/ios/AppleSessionStore.swift', 'scripts/qa/apple-session-check.swift', object, '-o', executable]);
  const imports = run('nm', ['-u', executable]);
  if (/\b_sqlite3_/.test(imports)) throw new Error('Native bridge still imports a second SQLite engine.');
  const fixture = path.join(temp, 'fixture.db');
  run('python3', ['scripts/qa/create-apple-fixture.py', fixture]);
  process.stdout.write(run(executable, [fixture]));
  console.log('PASS native bridge has no system SQLite imports');
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
