import Ionicons from "@expo/vector-icons/Ionicons";
import DateTimePicker from "@react-native-community/datetimepicker";
import * as ImagePicker from "expo-image-picker";
import { useState, type ReactNode } from "react";
import { FlatList, Image, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fileSource, upload } from "./api";
import { Button } from "./button";
import { useFeedback } from "./feedback";
import { date as showDate } from "./format";
import { useMembers, useSetup } from "./session";
import { colors, styles as s } from "./theme";

export const Field = ({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) => (
  <View style={{ gap: 6 }}><Text style={[s.small, { color: colors.ink, fontWeight: "600" }]}>{label}</Text>{children}{!!hint && <Text style={s.small}>{hint}</Text>}</View>
);

export function Input({ label, hint, ...props }: TextInputProps & { label: string; hint?: string }) {
  return <Field label={label} hint={hint}><TextInput accessibilityLabel={label} placeholderTextColor={colors.soft} {...props} style={[s.input, props.style]} /></Field>;
}
export const AmountInput = (props: TextInputProps & { label: string; hint?: string }) => <Input inputMode="decimal" {...props} />;

export interface Option { value: string; label: string }

export function Select({ label, value, options, onChange, hint, placeholder = "Choose" }: { label: string; value: string; options: Option[]; onChange: (value: string) => void; hint?: string; placeholder?: string }) {
  const [open, setOpen] = useState(false);
  const insets = useSafeAreaInsets();
  const selected = options.find((o) => o.value === value);
  return (
    <Field label={label} hint={hint}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${selected?.label ?? placeholder}`} onPress={() => setOpen(true)} style={[s.input, s.row]}>
        <Text style={[s.text, { flex: 1 }, !selected && { color: colors.soft }]} numberOfLines={1}>{selected?.label ?? placeholder}</Text><Ionicons name="chevron-down" size={18} color={colors.soft} />
      </Pressable>
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable style={{ flex: 1, backgroundColor: "rgba(8,20,15,0.4)" }} accessibilityLabel="Close list" onPress={() => setOpen(false)} />
        <View style={[local.sheet, { paddingBottom: insets.bottom + 8 }]}>
          <Text style={[s.title, { padding: 18 }]}>{label}</Text>
          <FlatList data={options} keyExtractor={(o) => o.value} renderItem={({ item }) => (
            <Pressable accessibilityRole="button" accessibilityLabel={item.label} style={[s.row, local.option]} onPress={() => { onChange(item.value); setOpen(false); }}>
              <Text style={item.value === value ? s.strong : s.text}>{item.label}</Text>{item.value === value && <Ionicons name="checkmark" size={20} color={colors.brand} />}
            </Pressable>
          )} />
        </View>
      </Modal>
    </Field>
  );
}

const toDate = (value: string) => { const [y, m, d] = value.split("-").map(Number); return new Date(y, m - 1, d, 12); };
const toText = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export function DateField({ label, value, onChange, max }: { label: string; value: string; onChange: (value: string) => void; max?: string }) {
  const [open, setOpen] = useState(false);
  if (Platform.OS === "web") return <Input label={label} value={value} onChangeText={onChange} placeholder="2026-12-31" />;
  const picker = <DateTimePicker value={toDate(value)} mode="date" display={Platform.OS === "ios" ? "inline" : "default"} maximumDate={max ? toDate(max) : undefined} accentColor={colors.brand}
    onValueChange={(_, d) => { setOpen(false); onChange(toText(d)); }} onDismiss={() => setOpen(false)} />;
  return (
    <Field label={label}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${value ? showDate(value) : "not set"}`} onPress={() => { if (!value) onChange(toText(new Date())); setOpen(!open); }} style={[s.input, s.row]}>
        <Text style={[s.text, !value && { color: colors.soft }]}>{value ? showDate(value) : "Not set"}</Text><Ionicons name="calendar-outline" size={20} color={colors.soft} />
      </Pressable>
      {open && picker}
    </Field>
  );
}

export function MemberField({ label = "Member", value, onChange, empty, hint, all }: { label?: string; value: number | null; onChange: (id: number | null) => void; empty?: string; hint?: string; all?: boolean }) {
  const members = (useMembers().data ?? []).filter((m) => all || m.isActive || m.id === value);
  const options = members.map((m) => ({ value: String(m.id), label: m.isActive ? m.fullName : `${m.fullName} (left)` }));
  return <Select label={label} hint={hint} placeholder="Choose a member" value={value === null ? "" : String(value)} options={empty ? [{ value: "", label: empty }, ...options] : options} onChange={(v) => onChange(v ? Number(v) : null)} />;
}

export function MethodField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const methods = useSetup().data?.settings.paymentMethods ?? [];
  return <Select label="Payment method" value={value} onChange={onChange} options={[...new Set([value, ...methods])].filter(Boolean).map((m) => ({ value: m, label: m }))} />;
}

export function PhotoField({ value, onChange, label }: { value: string | null; onChange: (id: string | null) => void; label: string }) {
  const { toast } = useFeedback();
  const [busy, setBusy] = useState(false);
  async function pick(camera: boolean) {
    try {
      if (camera && !(await ImagePicker.requestCameraPermissionsAsync()).granted) return toast("Allow the camera in your phone settings to take photos.", true);
      const options: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 0.6 };
      const result = camera ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
      if (result.canceled) return;
      setBusy(true);
      onChange(await upload(result.assets[0].uri));
    } catch (error) {
      toast((error as Error).message, true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Field label={label}>
      {value && <Image source={fileSource(value)} style={{ height: 160, borderRadius: 12, backgroundColor: colors.canvas }} resizeMode="contain" accessibilityLabel={label} />}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        <Button small kind="secondary" label="Take photo" busy={busy} onPress={() => void pick(true)} /><Button small kind="secondary" label="Choose photo" disabled={busy} onPress={() => void pick(false)} />
        {value && <Button small kind="secondary" label="Remove" onPress={() => onChange(null)} />}
      </View>
    </Field>
  );
}

const local = StyleSheet.create({
  sheet: { maxHeight: "65%", backgroundColor: colors.panel, borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  option: { minHeight: 52, paddingHorizontal: 18, borderTopWidth: 1, borderTopColor: colors.line },
});
