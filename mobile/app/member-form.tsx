import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Switch, Text, View } from "react-native";
import { Button } from "../src/button";
import { DateField, Input, PhotoField } from "../src/fields";
import { useApi, useSave, useSetup } from "../src/session";
import { colors, styles as s } from "../src/theme";
import type { Member, Setup, User } from "../src/types";
import { Card, Loaded, Screen } from "../src/ui";

export default function MemberFormScreen() {
  const { entry } = useLocalSearchParams<{ entry?: string }>();
  return <Loaded query={useSetup()}>{(setup) => <Form setup={setup} member={entry ? (JSON.parse(entry) as Member) : undefined} />}</Loaded>;
}

function Form({ setup, member }: { setup: Setup; member?: Member }) {
  const me = useApi<User>("auth/me").data;
  const { save, busy } = useSave();
  const [form, setForm] = useState({
    fullName: member?.fullName ?? "", phone: member?.phone ?? "", email: member?.email ?? "", address: member?.address ?? "", photoId: member?.photoId ?? null,
    joiningDate: member?.joiningDate ?? setup.today, leavingDate: member?.leavingDate ?? "", username: member?.username ?? "", password: "", linkToOwner: false,
  });
  const [password, setPassword] = useState("");
  const set = (change: Partial<typeof form>) => setForm((f) => ({ ...f, ...change }));
  const ownLogin = member ? !member.isOwner : !form.linkToOwner;

  async function submit() {
    const body = { ...form, leavingDate: form.leavingDate || null, username: ownLogin ? form.username : null };
    if (await (member ? save("PUT", `members/${member.id}`, body) : save("POST", "members", body, "Member added"))) router.back();
  }
  const ready = form.fullName.trim() && form.phone.trim() && (!ownLogin || (form.username.trim() && (member || form.password.length >= 8)));

  return (
    <Screen footer={<Button label="Save" busy={busy} disabled={!ready} onPress={() => void submit()} />}>
      {!member && me?.memberId === null && <View style={s.row}><Text style={[s.text, { flex: 1 }]}>This is me. I also live and eat in this mess.</Text><Switch accessibilityLabel="This is me" value={form.linkToOwner} onValueChange={(linkToOwner) => set({ linkToOwner, fullName: form.fullName || me.fullName })} trackColor={{ true: colors.brand, false: colors.line }} /></View>}
      <Input label="Full name" value={form.fullName} onChangeText={(fullName) => set({ fullName })} maxLength={100} />
      <Input label="Phone" value={form.phone} onChangeText={(phone) => set({ phone })} inputMode="tel" />
      <Input label="Email (optional)" value={form.email} onChangeText={(email) => set({ email })} inputMode="email" autoCapitalize="none" />
      <Input label="Address (optional)" value={form.address} onChangeText={(address) => set({ address })} maxLength={300} />
      <DateField label="Joining date" value={form.joiningDate} onChange={(joiningDate) => set({ joiningDate })} />
      {member && <DateField label="Leaving date (last day)" value={form.leavingDate} onChange={(leavingDate) => set({ leavingDate })} />}
      {member && !!form.leavingDate && member.isActive && <Button small kind="secondary" label="Clear leaving date" onPress={() => set({ leavingDate: "" })} />}
      {ownLogin && <Input label="Username" value={form.username} onChangeText={(username) => set({ username })} autoCapitalize="none" autoCorrect={false} />}
      {ownLogin && !member && <Input label="Password" hint="At least 8 characters." value={form.password} onChangeText={(p) => set({ password: p })} autoCapitalize="none" autoCorrect={false} />}
      <PhotoField label="Profile photo (optional)" value={form.photoId} onChange={(photoId) => set({ photoId })} />
      {member && ownLogin && (
        <Card title="Reset password"><View style={{ padding: 14, gap: 12 }}>
          <Input label="New password" hint="They will be signed out everywhere." value={password} onChangeText={setPassword} autoCapitalize="none" autoCorrect={false} />
          <Button small kind="secondary" label="Reset password" busy={busy} disabled={password.length < 8} onPress={async () => { if (await save("POST", `members/${member.id}/reset-password`, { newPassword: password }, "Password reset")) setPassword(""); }} />
        </View></Card>
      )}
    </Screen>
  );
}
