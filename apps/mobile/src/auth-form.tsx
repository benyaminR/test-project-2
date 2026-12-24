import Ionicons from "@expo/vector-icons/Ionicons";
import { Children, Fragment, type ReactNode } from "react";
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, type TextInputProps, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors } from "./theme";

// The page of Log in and Sign up: the Plate logo, a title and a tagline over the form.
export function AuthScreen({ title, tagline, children }: { title: string; tagline: string; children: ReactNode }) {
  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView behavior="padding" style={styles.screen}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.logo}>
            <View style={styles.logoRing} />
          </View>
          <Text style={styles.title} accessibilityRole="header">
            {title}
          </Text>
          <Text style={styles.tagline}>{tagline}</Text>
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// A white card holding one or more fields, with a hairline between them.
export function FieldCard({ children }: { children: ReactNode }) {
  return (
    <View style={styles.fieldCard}>
      <View style={styles.fieldCardClip}>
        {Children.toArray(children).map((field, index) => (
          <Fragment key={index}>
            {index > 0 && <View style={styles.fieldDivider} />}
            {field}
          </Fragment>
        ))}
      </View>
    </View>
  );
}

// One labelled input, to put in a FieldCard; red when `isWrong`.
export function AuthField({ label, isWrong, ...inputProps }: { label: string; isWrong?: boolean } & TextInputProps) {
  return (
    <View style={[styles.field, isWrong && styles.fieldWrong]}>
      <Text style={[styles.fieldLabel, isWrong && styles.fieldLabelWrong]}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.textTertiary}
        autoCapitalize="none"
        autoCorrect={false}
        style={styles.fieldInput}
        {...inputProps}
      />
    </View>
  );
}

// A message under a field: red with a warning icon when it is an error, grey when it is a hint.
export function FieldMessage({ children, isError }: { children: ReactNode; isError?: boolean }) {
  if (!isError) return <Text style={styles.hint}>{children}</Text>;
  return (
    <View style={styles.errorRow}>
      <View testID="warning-icon" style={styles.errorIcon}>
        <Ionicons name="alert-circle-outline" size={17} color={colors.rose} />
      </View>
      <Text style={styles.error} accessibilityRole="alert">
        {children}
      </Text>
    </View>
  );
}

export function AuthButton({ label, onPress, isBusy }: { label: string; onPress: () => void; isBusy?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isBusy, busy: isBusy }}
      disabled={isBusy}
      onPress={onPress}
      style={({ pressed }) => [styles.button, (pressed || isBusy) && styles.buttonPressed]}
    >
      <Text style={styles.buttonLabel}>{label}</Text>
    </Pressable>
  );
}

// "New to Plate? Sign up" under the form.
export function AuthSwitch({ question, action, onPress }: { question: string; action: string; onPress: () => void }) {
  return (
    <View style={styles.switch}>
      <Text style={styles.switchText}>{question} </Text>
      <Pressable accessibilityRole="link" onPress={onPress} hitSlop={12}>
        <Text style={styles.switchAction}>{action}</Text>
      </Pressable>
    </View>
  );
}

export const authStyles = StyleSheet.create({
  link: {
    color: colors.rose,
    fontWeight: "600",
    textDecorationLine: "underline",
  },
});

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingTop: 70,
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  logo: {
    width: 72,
    height: 72,
    borderRadius: 22,
    alignSelf: "center",
    marginBottom: 18,
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: colors.accent,
    shadowOpacity: 0.35,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 12 },
  },
  logoRing: {
    width: 33,
    height: 33,
    borderRadius: 17,
    borderWidth: 5,
    borderColor: colors.card,
    borderTopColor: "rgba(255, 255, 255, 0.3)",
  },
  title: {
    fontSize: 30,
    fontWeight: "700",
    textAlign: "center",
    color: colors.text,
  },
  tagline: {
    fontSize: 16,
    color: colors.textSecondary,
    textAlign: "center",
    marginTop: 6,
    marginBottom: 34,
  },
  fieldCard: {
    backgroundColor: colors.card,
    borderRadius: 18,
    marginTop: 14,
    shadowColor: colors.text,
    shadowOpacity: 0.05,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  // Clips a red field to the card's corners; the shadow stays on the card, outside the clip.
  fieldCardClip: {
    borderRadius: 18,
    overflow: "hidden",
  },
  field: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 9,
  },
  fieldDivider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 16,
    backgroundColor: colors.line,
  },
  fieldWrong: {
    backgroundColor: "#FFF6F6",
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.textSecondary,
    marginBottom: 2,
  },
  fieldLabelWrong: {
    color: colors.rose,
  },
  fieldInput: {
    fontSize: 17,
    height: 26,
    padding: 0,
    color: colors.text,
  },
  errorRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
    marginTop: 8,
    marginHorizontal: 4,
  },
  errorIcon: {
    marginTop: 1,
  },
  error: {
    flex: 1,
    color: colors.rose,
    fontSize: 14,
    lineHeight: 19,
  },
  hint: {
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 8,
    marginHorizontal: 4,
  },
  button: {
    height: 54,
    borderRadius: 17,
    marginTop: 22,
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: colors.accent,
    shadowOpacity: 0.28,
    shadowRadius: 9,
    shadowOffset: { width: 0, height: 6 },
  },
  buttonPressed: {
    opacity: 0.85,
  },
  buttonLabel: {
    color: colors.card,
    fontSize: 17,
    fontWeight: "600",
  },
  switch: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 20,
  },
  switchText: {
    fontSize: 15,
    color: colors.textSecondary,
  },
  switchAction: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.accent,
  },
});
