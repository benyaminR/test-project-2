import { Stack } from "expo-router";
import { colors } from "../../src/theme";

// The Add food sheet: the search, then a food's screen pushed inside the same sheet.
export default function AddFoodLayout() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />;
}
