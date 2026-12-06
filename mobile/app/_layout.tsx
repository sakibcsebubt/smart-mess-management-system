import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { FeedbackProvider } from "../src/feedback";
import { SessionProvider, useSession } from "../src/session";
import { colors } from "../src/theme";

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return <SafeAreaProvider><FeedbackProvider><SessionProvider><StatusBar style="dark" /><Navigator /></SessionProvider></FeedbackProvider></SafeAreaProvider>;
}

function Navigator() {
  const { ready, user } = useSession();
  useEffect(() => { if (ready) void SplashScreen.hideAsync(); }, [ready]);
  if (!ready) return null;
  const owner = user?.role === "Owner";
  return (
    <Stack screenOptions={{ headerTintColor: colors.brand, headerTitleStyle: { color: colors.ink }, headerStyle: { backgroundColor: colors.panel }, headerBackButtonDisplayMode: "minimal", contentStyle: { backgroundColor: colors.canvas } }}>
      <Stack.Protected guard={!user}><Stack.Screen name="login" options={{ headerShown: false }} /></Stack.Protected>
      <Stack.Protected guard={!!user}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false, title: "Home" }} />
        <Stack.Screen name="deposits" options={{ title: "Bazar deposits" }} />
        <Stack.Screen name="statement" options={{ title: "Monthly statement" }} />
        <Stack.Screen name="notifications" options={{ title: "Notifications" }} />
        <Stack.Screen name="account" options={{ title: "Account" }} />
      </Stack.Protected>
      <Stack.Protected guard={owner}>
        <Stack.Screen name="bazar-form" options={{ title: "Bazar" }} />
        <Stack.Screen name="money-form" options={{ title: "Payment" }} />
        <Stack.Screen name="bill-form" options={{ title: "Bill" }} />
        <Stack.Screen name="pay-bill" options={{ title: "Record payment" }} />
        <Stack.Screen name="bills/[kind]" options={{ title: "Bills" }} />
        <Stack.Screen name="members/[id]" options={{ title: "Member" }} />
        <Stack.Screen name="member-form" options={{ title: "Member" }} />
        <Stack.Screen name="all-payments" options={{ title: "Payments" }} />
        <Stack.Screen name="settlement" options={{ title: "Monthly settlement" }} />
        <Stack.Screen name="activity" options={{ title: "Activity logs" }} />
      </Stack.Protected>
    </Stack>
  );
}
