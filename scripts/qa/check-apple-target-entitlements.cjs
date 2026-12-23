const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const xcode = require('xcode');
const plist = require('@expo/plist').default;
const projectPath = process.argv[2] || 'ios/TheNursingQueen.xcodeproj/project.pbxproj';
const project = xcode.project(projectPath);
project.parseSync();
const unquote = value => String(value).replace(/^"|"$/g, '');
const iosRoot = path.resolve(path.dirname(projectPath), '..');
const expected = { TheNursingQueen: true, LiveActivity: true, NursingQueenWatch: false };
let checked = 0;
for (const name of Object.keys(expected)) {
  const target = Object.values(project.pbxNativeTargetSection()).find(target => target && typeof target === 'object' && unquote(target.name) === name);
  assert.ok(target, `Missing ${name} target`);
  const configurations = project.pbxXCConfigurationList()[target.buildConfigurationList].buildConfigurations;
  for (const config of configurations) {
    const settings = project.pbxXCBuildConfigurationSection()[config.value].buildSettings;
    assert.ok(settings.CODE_SIGN_ENTITLEMENTS, `${name} needs an explicit entitlement file; EAS must not infer the host file`);
    const entitlementPath = path.resolve(iosRoot, unquote(settings.CODE_SIGN_ENTITLEMENTS));
    const entitlements = plist.parse(fs.readFileSync(entitlementPath, 'utf8'));
    if (expected[name]) {
      assert.deepEqual(entitlements['com.apple.security.application-groups'], ['group.nursingqueen.shared'], `${name} must retain shared widgets access`);
    } else {
      assert.deepEqual(entitlements, {}, 'Watch uses WatchConnectivity, not phone App Groups');
      assert.equal(unquote(settings.CODE_SIGN_ENTITLEMENTS), 'NursingQueenWatch/NursingQueenWatch.entitlements');
    }
    checked++;
  }
}
assert.equal(checked, 6);
console.log('PASS: all 6 generated Apple target configurations have isolated, correct signing entitlements.');
