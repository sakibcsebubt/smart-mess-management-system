import { ActivityIndicator, Pressable, StyleSheet, Text } from "react-native";
import { colors } from "./theme";

const kinds = {
  primary: { backgroundColor: colors.brand, color: "#fff", borderColor: colors.brand },
  secondary: { backgroundColor: colors.panel, color: colors.ink, borderColor: colors.line },
  danger: { backgroundColor: colors.bad, color: "#fff", borderColor: colors.bad },
};

export function Button({ label, onPress, kind = "primary", busy, disabled, small }: { label: string; onPress: () => void; kind?: keyof typeof kinds; busy?: boolean; disabled?: boolean; small?: boolean }) {
  const { color, ...box } = kinds[kind];
  const off = busy || disabled;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!off, busy: !!busy }} disabled={off} onPress={onPress}
      style={({ pressed }) => [styles.box, box, small && styles.small, { opacity: off ? 0.5 : pressed ? 0.8 : 1 }]}>
      {busy && <ActivityIndicator color={color} />}
      <Text style={{ color, fontSize: small ? 15 : 16, fontWeight: "600" }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: { minHeight: 50, borderRadius: 12, borderWidth: 1, paddingHorizontal: 16, flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center" },
  small: { minHeight: 42, paddingHorizontal: 14 },
});
