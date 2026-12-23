import Ionicons from "@expo/vector-icons/Ionicons";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { DeleteAccountDialog } from "../../src/delete-account-dialog";
import { useSession } from "../../src/session";
import { TabScreen } from "../../src/tab-screen";
import { cardShadow, colors } from "../../src/theme";

export default function SettingsScreen() {
  const router = useRouter();
  const { session, endSession, requestWithSession } = useSession();
  const [isDeleting, setIsDeleting] = useState(false);
  const email = session?.email ?? "";

  async function logOut() {
    try {
      await requestWithSession("/auth/logout", { method: "POST" });
    } catch {
      // Logging out never fails for the user: the token is dropped on this phone either way.
    }
    await endSession();
  }

  async function showSignUp() {
    await endSession();
    router.replace("/signup");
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

      <Text style={styles.sectionLabel}>Security</Text>
      <View style={[styles.card, styles.flush]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Change password"
          onPress={() => router.push("/change-password")}
          style={styles.linkRow}
        >
          <View style={styles.rowIcon}>
            <Ionicons name="lock-closed-outline" size={18} color={colors.accent} />
          </View>
          <Text style={styles.rowLabel}>Change password</Text>
          <Ionicons name="chevron-forward" size={18} color={colors.textTertiary} />
        </Pressable>
      </View>

      <View style={[styles.card, styles.flush, styles.logOutCard]}>
        <Pressable accessibilityRole="button" onPress={logOut} style={styles.row}>
          <Text style={styles.logOut}>Log out</Text>
        </Pressable>
      </View>
      <View style={[styles.card, styles.flush]}>
        <Pressable accessibilityRole="button" onPress={() => setIsDeleting(true)} style={styles.row}>
          <Text style={styles.deleteAccount}>Delete account</Text>
        </Pressable>
      </View>
      {isDeleting && <DeleteAccountDialog onCancel={() => setIsDeleting(false)} onDeleted={showSignUp} />}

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
  sectionLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.4,
    marginTop: 20,
    marginBottom: 8,
    marginHorizontal: 20,
  },
  linkRow: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
  },
  rowIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: colors.accentSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  rowLabel: {
    flex: 1,
    fontSize: 17,
    color: colors.text,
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
  deleteAccount: {
    fontSize: 17,
    fontWeight: "500",
    color: colors.rose,
  },
  footnote: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: "center",
    marginTop: 6,
    marginHorizontal: 20,
  },
});
