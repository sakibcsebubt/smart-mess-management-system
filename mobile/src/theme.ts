import { StyleSheet } from "react-native";

/** The same colors as the web app. */
export const colors = {
  canvas: "#f1f5f3", panel: "#ffffff", sunken: "#f7faf8", line: "#dbe4df", ink: "#14231d", soft: "#51655b",
  brand: "#0f6b4c", brandTint: "#ddeee6", deep: "#0b4a35", deepSoft: "#bfe0d1", deepLine: "#2b6b54", accent: "#f0a63a",
  good: "#0f6b4c", bad: "#b3361f", badTint: "#fbe7e2", warn: "#8a5300", warnTint: "#fdf0d8", bar: "#12805c",
};

export const styles = StyleSheet.create({
  text: { fontSize: 16, color: colors.ink, lineHeight: 22 },
  small: { fontSize: 14, color: colors.soft, lineHeight: 19 },
  strong: { fontSize: 16, color: colors.ink, fontWeight: "600", lineHeight: 22 },
  title: { fontSize: 19, color: colors.ink, fontWeight: "700" },
  input: { minHeight: 48, borderWidth: 1, borderColor: colors.line, borderRadius: 12, paddingHorizontal: 14, fontSize: 16, color: colors.ink, backgroundColor: colors.panel },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
});
