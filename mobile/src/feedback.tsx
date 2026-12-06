import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { KeyboardAvoidingView, Modal, Platform, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, styles as s } from "./theme";
import { Button } from "./button";

interface Question { title: string; body: string; action: string; danger?: boolean; reason?: boolean }
type Answer = { reason: string } | null;
interface Feedback { toast: (text: string, bad?: boolean) => void; confirm: (question: Question) => Promise<Answer> }
const Context = createContext<Feedback | null>(null);

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const [message, setMessage] = useState<{ text: string; bad?: boolean } | null>(null);
  const [question, setQuestion] = useState<(Question & { answer: (a: Answer) => void }) | null>(null);
  const [reason, setReason] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const toast = useCallback((text: string, bad?: boolean) => {
    clearTimeout(timer.current);
    setMessage({ text, bad });
    timer.current = setTimeout(() => setMessage(null), bad ? 6000 : 2500);
  }, []);
  const confirm = useCallback((q: Question) => new Promise<Answer>((resolve) => { setReason(""); setQuestion({ ...q, answer: resolve }); }), []);
  const answer = (a: Answer) => { question?.answer(a); setQuestion(null); };
  const value = useMemo(() => ({ toast, confirm }), [toast, confirm]);

  return (
    <Context.Provider value={value}>
      {children}
      {message && (
        <View pointerEvents="none" accessibilityLiveRegion="polite" style={[local.toast, { top: insets.top + 10, backgroundColor: message.bad ? colors.bad : colors.ink }]}>
          <Text style={local.toastText}>{message.text}</Text>
        </View>
      )}
      <Modal visible={!!question} transparent animationType="fade" onRequestClose={() => answer(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={local.backdrop}>
          {question && (
            <View style={local.box} accessibilityViewIsModal>
              <Text style={s.title}>{question.title}</Text>
              <Text style={[s.text, { color: colors.soft }]}>{question.body}</Text>
              {question.reason && <TextInput accessibilityLabel="Reason" placeholder="Reason" placeholderTextColor={colors.soft} style={s.input} value={reason} onChangeText={setReason} maxLength={300} autoFocus />}
              <View style={{ flexDirection: "row", gap: 10 }}>
                <View style={{ flex: 1 }}><Button kind="secondary" label="Cancel" onPress={() => answer(null)} /></View>
                <View style={{ flex: 1 }}><Button kind={question.danger ? "danger" : "primary"} label={question.action} disabled={question.reason && !reason.trim()} onPress={() => answer({ reason })} /></View>
              </View>
            </View>
          )}
        </KeyboardAvoidingView>
      </Modal>
    </Context.Provider>
  );
}

export function useFeedback() {
  const value = useContext(Context);
  if (!value) throw new Error("useFeedback needs FeedbackProvider");
  return value;
}

const local = StyleSheet.create({
  toast: { position: "absolute", left: 16, right: 16, borderRadius: 12, padding: 14, zIndex: 10, elevation: 10 },
  toastText: { color: "#fff", fontSize: 16 },
  backdrop: { flex: 1, backgroundColor: "rgba(8,20,15,0.5)", justifyContent: "center", padding: 20 },
  box: { backgroundColor: colors.panel, borderRadius: 18, padding: 20, gap: 14 },
});
