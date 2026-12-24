import Ionicons from "@expo/vector-icons/Ionicons";
import { useRouter } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { type ChangePasswordRequest, minimumPasswordLength } from "@plate/shared";
import { ApiError } from "../src/api";
import { AuthButton, AuthField, FieldCard, FieldMessage } from "../src/auth-form";
import { useSession } from "../src/session";
import { colors } from "../src/theme";

type ChangePasswordError = "too_short" | "mismatch" | "wrong_current" | "failed";

const errorMessages: Record<ChangePasswordError, string> = {
  too_short: "At least 8 characters.",
  mismatch: "Passwords don't match.",
  wrong_current: "Current password is wrong",
  failed: "Something went wrong. Try again.",
};

export default function ChangePasswordScreen() {
  const router = useRouter();
  const { backend } = useSession();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<ChangePasswordError | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  async function save() {
    if (newPassword.length < minimumPasswordLength) return setError("too_short");
    if (newPassword !== confirmation) return setError("mismatch");
    setIsBusy(true);
    setError(null);
    try {
      const body: ChangePasswordRequest = { currentPassword, newPassword };
      await backend.changePassword(body);
      // Back to Settings, which confirms the change; this session stays logged in.
      router.navigate({ pathname: "/settings", params: { notice: "passwordChanged" } });
    } catch (caught) {
      setError(caught instanceof ApiError && caught.code === "wrong_password" ? "wrong_current" : "failed");
      setIsBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.navbar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Settings"
          onPress={() => router.back()}
          hitSlop={8}
          style={styles.back}
        >
          <Ionicons name="chevron-back" size={24} color={colors.accent} />
          <Text style={styles.backLabel}>Settings</Text>
        </Pressable>
        <Text style={styles.title} accessibilityRole="header">
          Change password
        </Text>
        <View style={styles.navbarSide} />
      </View>
      <KeyboardAvoidingView behavior="padding" style={styles.screen}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <FieldCard>
            <AuthField
              label="Current password"
              value={currentPassword}
              onChangeText={setCurrentPassword}
              placeholder="Current password"
              secureTextEntry
              autoComplete="current-password"
              textContentType="password"
              isWrong={error === "wrong_current"}
            />
          </FieldCard>
          <View style={styles.gap} />
          <FieldCard>
            <AuthField
              label="New password"
              value={newPassword}
              onChangeText={setNewPassword}
              placeholder="At least 8 characters"
              secureTextEntry
              autoComplete="new-password"
              textContentType="newPassword"
              isWrong={error === "too_short"}
            />
            <AuthField
              label="Confirm new password"
              value={confirmation}
              onChangeText={setConfirmation}
              placeholder="Type it again"
              secureTextEntry
              autoComplete="new-password"
              textContentType="newPassword"
              onSubmitEditing={save}
              isWrong={error === "mismatch"}
            />
          </FieldCard>
          {error !== null && <FieldMessage isError>{errorMessages[error]}</FieldMessage>}
          <FieldMessage>You&apos;ll stay logged in here; other devices are logged out.</FieldMessage>
          <AuthButton label="Save" onPress={save} isBusy={isBusy} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  navbar: {
    height: 44,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
  },
  back: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
  },
  backLabel: {
    fontSize: 17,
    color: colors.accent,
  },
  title: {
    fontSize: 17,
    fontWeight: "600",
    color: colors.text,
  },
  navbarSide: {
    flex: 1,
  },
  content: {
    paddingTop: 0,
    paddingHorizontal: 16,
    paddingBottom: 40,
  },
  gap: {
    height: 2,
  },
});
