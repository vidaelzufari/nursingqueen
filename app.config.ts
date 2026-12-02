import type { ExpoConfig, ConfigContext } from "expo/config";

/**
 * These five values are intentionally literal, not imported from
 * src/config/app.json (the single source of truth every app screen reads).
 * Node's config-loading step for app.config.ts has proven unable to reliably
 * resolve *any* cross-file import for these values across different Expo
 * CLI/Node/build-image combinations — a plain `.ts` import failed with
 * "Cannot use import statement outside a module", and a `.json` import
 * failed with 'needs an import attribute of "type: json"' on a newer image.
 * A self-contained app.config.ts has no such failure mode. Drift between
 * these literals and src/config/app.json is caught by
 * __tests__/appConfig.test.ts, not by a runtime import.
 */
const APP_NAME = "The Nursing Queen";
const APP_SLUG = "nursing-queen"; // must match the slug EAS registered for extra.eas.projectId
const APP_SCHEME = "nursingqueen";
const IOS_BUNDLE_ID = "nursingqueen";
const ANDROID_PACKAGE = "com.nursingqueen.app";
const EAS_PROJECT_ID = process.env.EAS_PROJECT_ID ?? "ce5adcd3-f209-4df0-9709-02ab9fce3323";
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  owner: "vida.elzufari",
  name: APP_NAME,
  slug: APP_SLUG,
  scheme: APP_SCHEME,
  version: "1.0.0",
  orientation: "portrait",
  newArchEnabled: false,
  icon: "./assets/icon.png",
  userInterfaceStyle: "automatic",
  splash: {
    image: "./assets/splash.png",
    resizeMode: "contain",
    backgroundColor: "#F8F7FB",
  },
  assetBundlePatterns: ["**/*"],
  ios: {
    supportsTablet: true,
    bundleIdentifier: IOS_BUNDLE_ID,
    privacyManifests: {
      NSPrivacyAccessedAPITypes: [
        {
          NSPrivacyAccessedAPIType: "NSPrivacyAccessedAPICategoryUserDefaults",
          NSPrivacyAccessedAPITypeReasons: ["CA92.1"],
        },
        {
          NSPrivacyAccessedAPIType: "NSPrivacyAccessedAPICategoryFileTimestamp",
          NSPrivacyAccessedAPITypeReasons: ["C617.1"],
        },
      ],
      NSPrivacyCollectedDataTypes: [],
      NSPrivacyTracking: false,
    },
    infoPlist: {
      // Concrete fallback strings are required by App Store Connect.
      // Xcode expands undefined $(KEY) references to empty strings.
      NSPhotoLibraryUsageDescription: "Choose a photo for your baby's profile, a food or a special moment. Photos are stored only on this device.",
      NSCameraUsageDescription: "Take a photo to personalize your baby's profile. The photo is stored only on this device.",
      ITSAppUsesNonExemptEncryption: false,
    },
  },
  android: {
    package: ANDROID_PACKAGE,
    adaptiveIcon: {
      foregroundImage: "./assets/adaptive-icon-foreground.png",
      backgroundColor: "#873B7D",
    },
    permissions: ["CAMERA"],
    blockedPermissions: ["android.permission.READ_MEDIA_IMAGES", "android.permission.READ_MEDIA_VIDEO", "android.permission.RECORD_AUDIO"],
  },
  web: {
    bundler: "metro",
    output: "single",
    favicon: "./assets/favicon.png",
  },
  plugins: [
    "expo-router",
    "expo-secure-store",
    "./plugins/withLocalNotificationsOnly.js",
    "./plugins/withAppleSurfaces.js",
    "expo-notifications",
    "expo-live-activity",
    ["expo-build-properties", { ios: { deploymentTarget: "15.1" }, android: { minSdkVersion: 24, compileSdkVersion: 36, targetSdkVersion: 36 } }],
    "expo-sqlite",
    "expo-updates",
    ["expo-image-picker", {
      microphonePermission: false,
      photosPermission: "Choose a photo for your baby's profile, a food or a special moment. Photos are stored only on this device.",
      cameraPermission: "Take a photo to personalize your baby's profile. The photo is stored only on this device.",
    }],
    "./plugins/withLocalizedPermissions.js",
    [
      "@sentry/react-native/expo",
      {
        organization: process.env.SENTRY_ORG ?? "",
        project: process.env.SENTRY_PROJECT ?? "",
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
    tsconfigPaths: true,
  },
  updates: {
    url: process.env.EAS_UPDATE_URL ?? `https://u.expo.dev/${EAS_PROJECT_ID}`,
    fallbackToCacheTimeout: 0,
  },
  runtimeVersion: {
    policy: "fingerprint",
  },
  extra: {
    eas: {
      projectId: EAS_PROJECT_ID,
    },
  },
});
