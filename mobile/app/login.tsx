import { useState } from "react";
import { Image, Platform, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { connection } from "../src/api";
import { Button } from "../src/button";
import { Input } from "../src/fields";
import { useSession } from "../src/session";
import { colors, styles as s } from "../src/theme";
import { Screen } from "../src/ui";

export default function LoginScreen() {
  const { signIn } = useSession();
  const insets = useSafeAreaInsets();
  const [form, setForm] = useState({ server: connection.server, username: "", password: "" });
  const [showServer, setShowServer] = useState(!connection.server);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!/^https?:\/\/.+/.test(form.server.trim())) { setShowServer(true); return setError("Enter the server address, starting with https://"); }
    setBusy(true);
    setError("");
    try {
      await signIn(form.server, form.username, form.password);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 48, gap: 16, width: "100%", maxWidth: 420, alignSelf: "center" }}>
        <Image source={require("../assets/icon.png")} style={{ width: 68, height: 68, borderRadius: 16 }} accessibilityIgnoresInvertColors />
        <View><Text style={{ fontSize: 30, fontWeight: "700", color: colors.ink }}>Smart Mess</Text><Text style={[s.text, { color: colors.soft }]}>Sign in to see your meals, bazar and balance.</Text></View>
        {!!error && <Text accessibilityRole="alert" style={[s.text, { color: colors.bad, backgroundColor: colors.badTint, padding: 14, borderRadius: 12 }]}>{error}</Text>}
        <Input label="Username" value={form.username} onChangeText={(username) => setForm({ ...form, username })} autoCapitalize="none" autoCorrect={false} autoComplete="username" />
        <Input label="Password" value={form.password} onChangeText={(password) => setForm({ ...form, password })} secureTextEntry autoComplete="current-password" onSubmitEditing={() => void submit()} />
        {showServer && <Input label="Server address" hint="Your mess owner can tell you this address." value={form.server} onChangeText={(server) => setForm({ ...form, server })} autoCapitalize="none" autoCorrect={false} inputMode={Platform.OS === "web" ? "text" : "url"} placeholder="https://mess.example.com" />}
        <Button label="Sign in" busy={busy} disabled={!form.username || !form.password} onPress={() => void submit()} />
        {!showServer && <Text accessibilityRole="button" onPress={() => setShowServer(true)} style={[s.small, { textAlign: "center", padding: 10 }]}>Change server address</Text>}
      </View>
    </Screen>
  );
}
