# Production candidate — 2 December 2026

This is a preparation and verification record, not a signed acceptance certificate.
Public rollout must follow user testing and physical-device QA.

## Automated build gate

- `npm run qa:automated`: TypeScript, ESLint, full Jest suite with coverage, then a report matching reported bugs to executed tests.
- `store/qa-regressions.json` is the traceability register. A missing, renamed, failed, skipped or todo mapped test blocks the gate. Any failed or skipped test in the complete suite also blocks it.
- `artifacts/automated-qa/regression-report.md`, `.json` and `jest-results.json` are generated for each run and uploaded with coverage by GitHub Actions. The report records the commit when available.
- All delivery workflows require reusable CI. CI also runs native Watch label/session checks and exports both native JS bundles.
- EAS runs the automated gate after dependency installation, including builds triggered outside GitHub Actions. QA failing stops the native build.
- Build success never implies that battery, Watch pairing, Lock Screen, widget gallery or visual device checks passed. These are explicitly NOT EXECUTED in the report.

## Changes to qualify

- History Add opens a dedicated activity chooser; it no longer returns to Home or uses the widget quick-log redirect.
- Tasted foods has explicit Home and meal-entry links. Food rows open read-only details with first/last tasting and prior meals. Log a meal is a separate action.
- Home day/Moments shortcuts use content-sized rows, avoiding uncontrolled flex height.
- SDK 54 / React Native 0.81 supports Android API 36. The signed AAB is checked for 16 KB ELF load alignment. This does not replace an actual Android 16 KB device run or APK zip-alignment checks.
- SDK 51 post-install native mutations are removed. The old cloud-only SQLite Gradle patch changed fingerprint inputs after the submitting machine had calculated them. Fingerprint compatibility remains enabled.
- File system calls use the supported legacy API during migration, preserving relative photo references. The database filename and migration history are unchanged.
- Android uses the system photo picker rather than requesting broad media-library access. Audio and broad image/video permissions are blocked.
- Reanimated 3.19 and the legacy React Native architecture are intentional for this migration; ESLint 8 remains the validated toolchain. These are explicitly excluded from Expo's preferred-version hints, not from testing.

## Store status observed before this candidate

- Apple: version 1.0.0 build 28 uploaded to TestFlight on 2 December, processing at last check. This predates the SDK migration and the fixes in this candidate.
- Google Play: app exists as `com.nursingqueen.app`. Trader status and terms URL are saved. Dashboard initially showed 1 of 12 setup tasks complete and no internal testing release. The privacy URL and no-ads declaration were subsequently saved as drafts; neither has been submitted for public review.
- Android first store candidate must be uploaded to Play Console. Android automatic submission is intentionally separate while the first upload and Play service-account setup are incomplete.
- No public production rollout is authorized by this preparation record.

## Google Play setup before public review

1. Validate the live privacy policy: https://blumea.ae/nursing-queen/privacy . Validate support and terms links and contact details.
2. Complete App access for the actual submitted build. No mandatory account is required for local tracking. Do not claim social sign-in works until its production providers are configured and tested.
3. Ads: the launch scope is free without ads. No premium purchase should be advertised in this release.
4. Complete content rating, adult parent audience, app category/contact information, government and financial declarations, and Health declaration accurately for a baby care journal. Do not claim diagnosis, treatment or clinical validation.
5. Complete Data safety from actual production feature flags and SDK configuration. Local baby data is not uploaded by the journal. Optional photo AI, auth, crash reporting and support submissions need separate assessment if enabled. Do not select 'no data collected' based only on local storage architecture.
6. Upload the signed AAB, review Play's API/16 KB warnings, and configure internal testers. Record the installed version code and exact build ID.
7. Replace legacy listing copy: the MVP is one child, English, free. `store/metadata/en.md` contains the updated draft. Produce sharp current Android screenshots with synthetic data.

## Exit criteria after user tests and QA

- No open blocker/critical bugs, no data loss, no duplicate entries, no cross-session stop errors.
- Upgrade tested from the installed iOS build and first Android install/update; preserve baby photo, weight, history and explicit Live Activities opt-in/opt-out.
- Full bottle/pump scenarios, active sleep start edit, feed finish-on-save, food autocomplete/multiple selections/tasted list and photo failure paths on signed binaries.
- Next feed/nap windows and Typical day checked against a controlled historical dataset; sparse history remains an estimate, not a fixed schedule.
- Battery runs, background/notifications, Watch labels/start/stop/sync, Live Activity and widgets on real devices. Do not reopen Watch scope if intentionally deferred; record it as deferred.
- Review API 36 edge-to-edge layout, keyboard/insets, back navigation, accessibility text size and system photo-picker permissions on Android.
- Complete store forms and review screenshots; obtain a dated tester report and acceptance decision before rollout.

## Preview verification

A separate localhost:8090 database with a synthetic Maya profile was used to save one Carrot meal, open Home → Tasted foods and open Carrot details. First/last dates and the saved meal were visible; browsing did not open a meal editor. A dependency import.meta parsing error in the SDK 54 web preview was corrected using Expo's client transform, with a regression test. Latest local gate: 576 tests pass across 58 suites, 32 reported-issue groups mapped.
