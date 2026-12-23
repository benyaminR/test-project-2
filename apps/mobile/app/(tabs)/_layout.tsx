import Ionicons from "@expo/vector-icons/Ionicons";
import { Tabs } from "expo-router";
import type { ComponentProps } from "react";
import type { ColorValue } from "react-native";
import { colors } from "../../src/theme";

type IconName = ComponentProps<typeof Ionicons>["name"];

function createTabIcon(name: IconName) {
  return function TabIcon({ color }: { color: ColorValue }) {
    // The tab bar passes the tint colours set below, which are plain strings.
    return <Ionicons name={name} size={25} color={typeof color === "string" ? color : undefined} />;
  };
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textTertiary,
        tabBarStyle: { backgroundColor: colors.background, borderTopColor: colors.line },
        tabBarLabelStyle: { fontSize: 10, fontWeight: "600" },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Today", tabBarIcon: createTabIcon("pie-chart-outline") }} />
      <Tabs.Screen name="history" options={{ title: "History", tabBarIcon: createTabIcon("bar-chart-outline") }} />
      <Tabs.Screen name="settings" options={{ title: "Settings", tabBarIcon: createTabIcon("settings-outline") }} />
    </Tabs>
  );
}
