import type { ReactNode } from "react";
import { ScrollView, StyleSheet, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors } from "./theme";

// A tab's page: its large title, then its content.
export function TabScreen({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingBottom: 24,
  },
  title: {
    fontSize: 34,
    fontWeight: "700",
    letterSpacing: 0.3,
    color: colors.text,
    paddingTop: 10,
    paddingHorizontal: 20,
    paddingBottom: 14,
  },
});
