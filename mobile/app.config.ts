import type { ExpoConfig } from "expo/config";

// Plain HTTP is only for testing against a computer on the same network.
const allowHttp = process.env.ALLOW_HTTP === "1";

const config: ExpoConfig = {
  name: "Smart Mess",
  slug: "smart-mess",
  scheme: "smartmess",
  version: "1.0.0",
  orientation: "portrait",
  icon: "./assets/icon.png",
  userInterfaceStyle: "light",
  ios: {
    bundleIdentifier: "com.smartmess.app",
    buildNumber: "1",
    supportsTablet: true,
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
      ...(allowHttp && { NSAppTransportSecurity: { NSAllowsArbitraryLoads: true } }),
    },
  },
  android: {
    package: "com.smartmess.app",
    versionCode: 1,
    adaptiveIcon: {
      backgroundColor: "#0f5c43",
      foregroundImage: "./assets/android-icon-foreground.png",
      monochromeImage: "./assets/android-icon-monochrome.png",
    },
  },
  web: { favicon: "./assets/favicon.png", bundler: "metro" },
  plugins: [
    "expo-router",
    "expo-secure-store",
    "expo-sharing",
    "expo-font",
    "@react-native-community/datetimepicker",
    ["expo-splash-screen", { image: "./assets/splash-icon.png", imageWidth: 180, backgroundColor: "#0f5c43" }],
    ["expo-image-picker", { photosPermission: "Choose receipts and profile photos.", cameraPermission: "Take photos of receipts.", microphonePermission: false }],
    ["expo-build-properties", { android: { usesCleartextTraffic: allowHttp } }],
  ],
};

export default config;
