import { useState } from "react";
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import type { DeleteAccountRequest } from "@plate/shared";
import { ApiError } from "./api";
import { useSession } from "./session";
import { colors } from "./theme";

// The alert that asks for the password before `DELETE /me`; `onDeleted` runs once the account is gone.
export function DeleteAccountDialog({ onCancel, onDeleted }: { onCancel: () => void; onDeleted: () => void }) {
  const { requestWithSession } = useSession();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  async function deleteAccount() {
    if (password === "") return setError("Enter your password");
    setIsBusy(true);
    setError(null);
    try {
      const body: DeleteAccountRequest = { password };
      await requestWithSession("/me", { method: "DELETE", body });
      onDeleted();
    } catch (caught) {
      setError(
        caught instanceof ApiError && caught.code === "wrong_password" ? "Wrong password" : "Something went wrong. Try again.",
      );
      setIsBusy(false);
    }
  }

  return (
    <Modal transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <View style={styles.alert}>
          <View style={styles.body}>
            <Text style={styles.title}>Delete account?</Text>
            <Text style={styles.message}>This deletes your account and all logged food. Enter your password to confirm.</Text>
            <TextInput
              accessibilityLabel="Password"
              value={password}
              onChangeText={setPassword}
              placeholder="Password"
              placeholderTextColor={colors.textTertiary}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              autoFocus
              textContentType="password"
              style={[styles.input, error !== null && styles.inputWrong]}
            />
            {error !== null && (
              <Text style={styles.error} accessibilityRole="alert">
                {error}
              </Text>
            )}
          </View>
          <View style={styles.actions}>
            <Pressable accessibilityRole="button" onPress={onCancel} style={styles.action}>
              <Text style={styles.cancel}>Cancel</Text>
            </Pressable>
            <View style={styles.actionDivider} />
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: isBusy, busy: isBusy }}
              disabled={isBusy}
              onPress={deleteAccount}
              style={styles.action}
            >
              <Text style={styles.destructive}>Delete</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.3)",
    alignItems: "center",
    justifyContent: "center",
  },
  alert: {
    width: 270,
    borderRadius: 14,
    backgroundColor: "rgba(250, 250, 250, 0.97)",
    overflow: "hidden",
  },
  body: {
    paddingTop: 19,
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  title: {
    fontSize: 17,
    fontWeight: "600",
    textAlign: "center",
    color: colors.text,
  },
  message: {
    fontSize: 13,
    lineHeight: 18,
    textAlign: "center",
    color: colors.text,
    marginTop: 4,
  },
  input: {
    height: 30,
    marginTop: 14,
    paddingHorizontal: 7,
    fontSize: 14,
    borderRadius: 7,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(0, 0, 0, 0.2)",
    backgroundColor: colors.card,
    color: colors.text,
  },
  inputWrong: {
    borderColor: "#FF3B30",
  },
  error: {
    fontSize: 13,
    textAlign: "center",
    color: "#FF3B30",
    marginTop: 8,
  },
  actions: {
    flexDirection: "row",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(0, 0, 0, 0.2)",
  },
  action: {
    flex: 1,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  actionDivider: {
    width: StyleSheet.hairlineWidth,
    backgroundColor: "rgba(0, 0, 0, 0.2)",
  },
  cancel: {
    fontSize: 17,
    fontWeight: "600",
    color: "#007AFF",
  },
  destructive: {
    fontSize: 17,
    color: "#FF3B30",
  },
});
