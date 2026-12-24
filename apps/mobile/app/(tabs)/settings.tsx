import Ionicons from "@expo/vector-icons/Ionicons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { type ComponentProps, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { Profile, Units } from "@plate/shared";
import { DeleteAccountDialog } from "../../src/delete-account-dialog";
import { Segmented } from "../../src/form-ui";
import { formatKcal } from "../../src/food-amounts";
import { useGoals } from "../../src/goals";
import { LoadFailed } from "../../src/load";
import { formatBodyWeight } from "../../src/measurements";
import { useProfile } from "../../src/profile";
import { sexChoices, unitsChoices } from "../../src/profile-choices";
import { useSession } from "../../src/session";
import { TabScreen } from "../../src/tab-screen";
import { cardShadow, colors } from "../../src/theme";

export default function SettingsScreen() {
  const router = useRouter();
  const { session, endSession, backend } = useSession();
  const [isDeleting, setIsDeleting] = useState(false);
  const email = session?.email ?? "";
  const { profileLoad, saveProfile } = useProfile();
  const profile = profileLoad.status === "loaded" ? profileLoad.profile : null;
  // Read again each time Settings shows, so a change made in Profile or Daily goals is seen here.
  const { load: goalsLoad, reload: reloadGoals } = useGoals();

  async function changeUnits(units: Units) {
    if (profile === null || profile.units === units) return;
    try {
      await saveProfile({ ...profile, units });
    } catch {
      // The switch stays on the saved units when the backend can't be reached.
    }
  }

  async function logOut() {
    try {
      await backend.logOut();
    } catch {
      // Logging out never fails for the user: the token is dropped on this phone either way.
    }
    await endSession();
  }

  async function endSessionAndShowSignUp() {
    await endSession();
    router.replace("/signup");
  }

  return (
    <>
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

      <Text style={styles.sectionLabel}>YOU</Text>
      <View style={[styles.card, styles.flush]}>
        <SettingsLink icon="person-outline" label="Profile" value={profile === null ? "" : describeProfile(profile)} onPress={() => router.push("/profile")} />
        <View style={styles.divider} />
        <SettingsLink
          icon="locate-outline"
          label="Daily goals"
          value={goalsLoad.status === "loaded" ? `${formatKcal(goalsLoad.data.calories.value)} kcal` : ""}
          onPress={() => router.push("/daily-goals")}
        />
        <View style={styles.divider} />
        <View style={styles.linkRow}>
          <View style={styles.linkIcon}>
            <Ionicons name="options-outline" size={18} color={colors.accent} />
          </View>
          <Text style={styles.linkLabel}>Units</Text>
          <Segmented options={unitsChoices} value={profile?.units ?? null} onChange={changeUnits} style={styles.unitsSwitch} />
        </View>
      </View>
      {goalsLoad.status === "failed" && <LoadFailed message={"Your daily goals couldn't be loaded."} onTryAgain={reloadGoals} />}

      <Text style={styles.sectionLabel}>Security</Text>
      <View style={[styles.card, styles.flush]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Change password"
          onPress={() => router.push("/change-password")}
          style={styles.linkRow}
        >
          <View style={styles.linkIcon}>
            <Ionicons name="lock-closed-outline" size={18} color={colors.accent} />
          </View>
          <Text style={styles.linkLabel}>Change password</Text>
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
      {isDeleting && <DeleteAccountDialog onCancel={() => setIsDeleting(false)} onDeleted={endSessionAndShowSignUp} />}

      <Text style={styles.footnote}>Plate 1.0 · Food data from USDA FoodData Central</Text>
    </TabScreen>
    <PasswordChangedToast />
    </>
  );
}

// How long the "Password changed" toast stays up.
const toastMs = 2500;

// Confirms a password change, for a moment, once Change password comes back here.
function PasswordChangedToast() {
  const router = useRouter();
  const { notice } = useLocalSearchParams<{ notice?: string }>();
  const isShown = notice === "passwordChanged";

  useEffect(() => {
    if (!isShown) return;
    const timer = setTimeout(() => router.setParams({ notice: undefined }), toastMs);
    return () => clearTimeout(timer);
  }, [isShown, router]);

  if (!isShown) return null;
  return (
    <View style={styles.toast} accessibilityRole="alert" accessibilityLiveRegion="polite">
      <View style={styles.toastIcon}>
        <Ionicons name="checkmark" size={14} color={colors.card} />
      </View>
      <Text style={styles.toastText}>Password changed</Text>
    </View>
  );
}

// "Female, 30, 60 kg": the profile in a few words, in the user's units.
function describeProfile(profile: Profile): string {
  const sex = sexChoices.find((choice) => choice.value === profile.sex)?.label ?? "";
  return `${sex}, ${profile.age}, ${formatBodyWeight(profile.weightKg, profile.units)}`;
}

type IconName = ComponentProps<typeof Ionicons>["name"];

function SettingsLink({ icon, label, value, onPress }: { icon: IconName; label: string; value: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.linkRow, pressed && styles.pressed]}>
      <View style={styles.linkIcon}>
        <Ionicons name={icon} size={18} color={colors.accent} />
      </View>
      <Text style={styles.linkLabel}>{label}</Text>
      <Text style={styles.linkValue} numberOfLines={1}>
        {value}
      </Text>
      <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
    </Pressable>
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
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 60,
    backgroundColor: colors.line,
  },
  linkRow: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
  },
  pressed: {
    backgroundColor: colors.fill,
  },
  linkIcon: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: colors.accentSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  linkLabel: {
    flex: 1,
    fontSize: 17,
    color: colors.text,
  },
  linkValue: {
    flexShrink: 1,
    fontSize: 17,
    color: colors.textSecondary,
  },
  unitsSwitch: {
    width: 170,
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
  toast: {
    position: "absolute",
    bottom: 24,
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 11,
    paddingLeft: 12,
    paddingRight: 18,
    borderRadius: 24,
    backgroundColor: colors.toast,
    shadowColor: "#000000",
    shadowOpacity: 0.25,
    shadowRadius: 15,
    shadowOffset: { width: 0, height: 10 },
  },
  toastIcon: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.teal,
  },
  toastText: {
    fontSize: 15,
    fontWeight: "500",
    color: colors.card,
  },
});
