import Ionicons from "@expo/vector-icons/Ionicons";
import { useRouter } from "expo-router";
import type { ComponentProps } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { type Meal, mealSchema } from "@plate/shared";
import { mealNames } from "../../src/meals";
import { TabScreen } from "../../src/tab-screen";
import { cardShadow, colors } from "../../src/theme";

type IconName = ComponentProps<typeof Ionicons>["name"];

const mealLooks: Record<Meal, { icon: IconName; color: string; background: string }> = {
  breakfast: { icon: "partly-sunny-outline", color: colors.amberText, background: colors.amberSoft },
  lunch: { icon: "sunny-outline", color: colors.teal, background: colors.tealSoft },
  dinner: { icon: "moon-outline", color: colors.accent, background: colors.accentSoft },
  snacks: { icon: "nutrition-outline", color: colors.rose, background: colors.roseSoft },
};

export default function TodayScreen() {
  const router = useRouter();

  return (
    <TabScreen title="Today">
      <Text style={styles.sectionTitle}>Meals</Text>
      {mealSchema.options.map((meal) => (
        <View key={meal} style={styles.mealCard}>
          <View style={[styles.mealIcon, { backgroundColor: mealLooks[meal].background }]}>
            <Ionicons name={mealLooks[meal].icon} size={20} color={mealLooks[meal].color} />
          </View>
          <View style={styles.mealText}>
            <Text style={styles.mealName}>{mealNames[meal]}</Text>
            <Text style={styles.mealSummary}>Nothing logged yet</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Add food to ${mealNames[meal]}`}
            onPress={() => router.push({ pathname: "/add-food", params: { meal } })}
            hitSlop={6}
            style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}
          >
            <Ionicons name="add" size={20} color={colors.accent} />
          </Pressable>
        </View>
      ))}
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  sectionTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: colors.text,
    marginTop: 8,
    marginHorizontal: 20,
    marginBottom: 10,
  },
  mealCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginHorizontal: 16,
    marginBottom: 12,
    paddingVertical: 14,
    paddingLeft: 16,
    paddingRight: 14,
    borderRadius: 20,
    backgroundColor: colors.card,
    ...cardShadow,
  },
  mealIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  mealText: {
    flex: 1,
  },
  mealName: {
    fontSize: 17,
    fontWeight: "600",
    color: colors.text,
  },
  mealSummary: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 1,
  },
  addButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.accentSoft,
  },
  pressed: {
    opacity: 0.7,
  },
});
