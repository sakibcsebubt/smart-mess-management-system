import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

/** Keychain on iOS, Keystore on Android. The browser preview has neither, so it forgets on close. */
export const storage = {
  get: async (key: string) => (Platform.OS === "web" ? sessionStorage.getItem(key) : SecureStore.getItemAsync(key)),
  set: async (key: string, value: string) => (Platform.OS === "web" ? sessionStorage.setItem(key, value) : SecureStore.setItemAsync(key, value)),
  remove: async (key: string) => (Platform.OS === "web" ? sessionStorage.removeItem(key) : SecureStore.deleteItemAsync(key)),
};
