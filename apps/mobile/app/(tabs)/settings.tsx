import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSession } from "../../src/session";
import { TabScreen } from "../../src/tab-screen";
import { cardShadow, colors } from "../../src/theme";

export default function SettingsScreen() {
  const { session, endSession, requestWithSession } = useSession();
  const email = session?.email ?? "";

  async function logOut() {
    try {
      await requestWithSession("/auth/logout", { method: "POST" });
    } catch {
      // Logging out never fails for the user: the token is dropped on this phone either way.
    }
    await endSession();
  }

  return (
    <TabScreen title="Settings">
      <View style={[styles.card, styles.account]}>
        <View style={styles.avatar}>
          <Text style={styles.avatarLetter}>{email.charAt(0).toUpperCase()}</Text>
        </View>
        <View style={styles.accountText}>
          <Text style={styles.accountName}>Your account</Text>
          <Text style={styles.accountEmail}>{email}</Text>
        </View>
      </View>

      <View style={[styles.card, styles.flush, styles.logOutCard]}>
        <Pressable accessibilityRole="button" onPress={logOut} style={styles.row}>
          <Text style={styles.logOut}>Log out</Text>
        </Pressable>
      </View>

      <Text style={styles.footnote}>Plate 1.0 · Food data from USDA FoodData Central</Text>
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: 20,
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 16,
    ...cardShadow,
  },
  flush: {
    padding: 0,
  },
  account: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarLetter: {
    color: colors.card,
    fontSize: 22,
    fontWeight: "600",
  },
  accountText: {
    flex: 1,
  },
  accountName: {
    fontSize: 18,
    fontWeight: "600",
    color: colors.text,
  },
  accountEmail: {
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: 2,
  },
  logOutCard: {
    marginTop: 22,
  },
  row: {
    minHeight: 52,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  logOut: {
    fontSize: 17,
    fontWeight: "500",
    color: colors.accent,
  },
  footnote: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: "center",
    marginTop: 6,
    marginHorizontal: 20,
  },
});
