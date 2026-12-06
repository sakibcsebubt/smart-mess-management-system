import { useState } from "react";
import { Text } from "react-native";
import { connection } from "../src/api";
import { Button } from "../src/button";
import { useFeedback } from "../src/feedback";
import { Input } from "../src/fields";
import { useSession } from "../src/session";
import { styles as s } from "../src/theme";
import { Screen } from "../src/ui";

export default function AccountScreen() {
  const { user, changePassword } = useSession();
  const { toast } = useFeedback();
  const [form, setForm] = useState({ current: "", next: "" });
  const [busy, setBusy] = useState(false);
  async function submit() {
    setBusy(true);
    try {
      await changePassword(form.current, form.next);
      setForm({ current: "", next: "" });
      toast("Password changed");
    } catch (error) {
      toast((error as Error).message, true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Screen>
      <Text style={s.text}>Signed in as {user?.fullName} ({user?.username}) on {connection.server}</Text>
      <Input label="Current password" secureTextEntry value={form.current} onChangeText={(current) => setForm({ ...form, current })} />
      <Input label="New password" hint="At least 8 characters. Other devices will be signed out." secureTextEntry value={form.next} onChangeText={(next) => setForm({ ...form, next })} />
      <Button label="Change password" busy={busy} disabled={!form.current || form.next.length < 8} onPress={() => void submit()} />
    </Screen>
  );
}
