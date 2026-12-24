import Ionicons from "@expo/vector-icons/Ionicons";
import { useNavigation } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors } from "./theme";

export const searchUnavailableMessage = "Food search isn't available right now. Try again.";

// Closes the whole Add food sheet, from any of its screens, back to where it was opened.
export function useCloseAddFood(): () => void {
  const navigation = useNavigation();
  return () => navigation.getParent()?.goBack();
}

// The bar at the top of the Add food sheet: a button on each side and a title.
export function SheetHeader({ title, left, right }: { title: string; left?: ReactNode; right?: ReactNode }) {
  return (
    <View style={styles.header}>
      <View style={styles.side}>{left}</View>
      <Text style={styles.title} numberOfLines={1} accessibilityRole="header">
        {title}
      </Text>
      <View style={[styles.side, styles.sideRight]}>{right}</View>
    </View>
  );
}

export function SheetButton({
  label,
  icon,
  onPress,
  isBold = false,
  isDisabled = false,
}: {
  label: string;
  icon?: "chevron-back";
  onPress: () => void;
  isBold?: boolean;
  isDisabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled }}
      disabled={isDisabled}
      onPress={onPress}
      hitSlop={8}
      style={[styles.button, isDisabled && styles.buttonDisabled]}
    >
      {icon !== undefined && <Ionicons name={icon} size={24} color={colors.accent} style={styles.buttonIcon} />}
      <Text style={[styles.buttonLabel, isBold && styles.buttonLabelBold]}>{label}</Text>
    </Pressable>
  );
}

// Shown when the backend could not reach USDA, with a button to ask again.
export function SearchUnavailable({ onTryAgain }: { onTryAgain: () => void }) {
  return (
    <View style={styles.unavailable}>
      <View style={styles.unavailableIcon}>
        <Ionicons name="cloud-offline-outline" size={30} color={colors.orange} />
      </View>
      <Text style={styles.unavailableTitle}>Search is down</Text>
      <Text style={styles.unavailableMessage} accessibilityRole="alert">
        {searchUnavailableMessage}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Try again"
        onPress={onTryAgain}
        style={({ pressed }) => [styles.tryAgain, pressed && styles.pressed]}
      >
        <Ionicons name="refresh" size={20} color={colors.card} />
        <Text style={styles.tryAgainLabel}>Try again</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    height: 50,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
  },
  side: {
    flex: 1,
    alignItems: "flex-start",
  },
  sideRight: {
    alignItems: "flex-end",
  },
  title: {
    fontSize: 17,
    fontWeight: "600",
    color: colors.text,
    maxWidth: "50%",
  },
  button: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 44,
    paddingHorizontal: 8,
  },
  buttonIcon: {
    marginLeft: -4,
  },
  buttonLabel: {
    fontSize: 17,
    color: colors.accent,
  },
  buttonLabelBold: {
    fontWeight: "600",
  },
  buttonDisabled: {
    opacity: 0.4,
  },
  unavailable: {
    alignItems: "center",
    paddingVertical: 48,
    paddingHorizontal: 32,
  },
  unavailableIcon: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: colors.orangeSoft,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  unavailableTitle: {
    fontSize: 17,
    fontWeight: "600",
    color: colors.text,
    marginBottom: 6,
  },
  unavailableMessage: {
    fontSize: 15,
    lineHeight: 21,
    color: colors.textSecondary,
    textAlign: "center",
    marginBottom: 20,
  },
  tryAgain: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    height: 44,
    paddingHorizontal: 22,
    borderRadius: 22,
    backgroundColor: colors.accent,
  },
  tryAgainLabel: {
    color: colors.card,
    fontSize: 17,
    fontWeight: "600",
  },
  pressed: {
    opacity: 0.85,
  },
});
