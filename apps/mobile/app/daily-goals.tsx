import { useRouter } from "expo-router";
import { type ReactNode, useEffect, useState } from "react";
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  type GoalOverrides,
  type Profile,
  type TargetName,
  calculateGoals,
  goalsResponseSchema,
  targetNames,
} from "@plate/shared";
import { Card, Footnote, NavBar } from "../src/form-ui";
import { formatWholeNumber } from "../src/measurements";
import { useProfile } from "../src/profile";
import { useSession } from "../src/session";
import { colors } from "../src/theme";

const targetDisplays: Record<TargetName, { label: string; unit: string; dot?: string }> = {
  calories: { label: "Calories", unit: "kcal" },
  protein: { label: "Protein", unit: "g", dot: colors.teal },
  carbs: { label: "Carbs", unit: "g", dot: colors.amber },
  fat: { label: "Fat", unit: "g", dot: colors.rose },
};

type Drafts = Record<TargetName, string | null>;

const noDrafts: Drafts = { calories: null, protein: null, carbs: null, fat: null };

export default function DailyGoalsScreen() {
  const { profileLoad } = useProfile();
  const { requestWithSession } = useSession();
  const [overrides, setOverrides] = useState<GoalOverrides | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let isCurrent = true;
    requestWithSession("/goals").then(
      (body) => {
        if (!isCurrent) return;
        const goals = goalsResponseSchema.parse(body);
        const readOverride = (name: TargetName) => (goals[name].isOverridden ? goals[name].value : null);
        setOverrides({ calories: readOverride("calories"), protein: readOverride("protein"), carbs: readOverride("carbs"), fat: readOverride("fat") });
      },
      () => {
        if (isCurrent) setLoadError("Couldn't load your goals. Try again.");
      },
    );
    return () => {
      isCurrent = false;
    };
  }, [requestWithSession]);

  if (profileLoad.status !== "loaded" || overrides === null) {
    return <GoalsPage>{loadError !== null && <Footnote isError>{loadError}</Footnote>}</GoalsPage>;
  }
  return <GoalsForm profile={profileLoad.profile} savedOverrides={overrides} />;
}

function GoalsPage({ children, onSave, isBusy }: { children?: ReactNode; onSave?: () => void; isBusy?: boolean }) {
  const router = useRouter();
  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView behavior="padding" style={styles.screen}>
        <NavBar
          backLabel="Settings"
          onBack={() => router.back()}
          title="Daily goals"
          actionLabel="Save"
          onAction={onSave ?? (() => undefined)}
          isBusy={isBusy || onSave === undefined}
        />
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function GoalsForm({ profile, savedOverrides }: { profile: Profile; savedOverrides: GoalOverrides }) {
  const router = useRouter();
  const { requestWithSession } = useSession();
  const [overrides, setOverrides] = useState<GoalOverrides>(savedOverrides);
  // What the user typed in each field; null shows the target in force.
  const [drafts, setDrafts] = useState<Drafts>(noDrafts);
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  // Worked out as the user types, so an overridden calorie target shows its fat and carbs at once.
  const goals = calculateGoals(profile, overrides);

  function changeDraft(name: TargetName, text: string) {
    const digits = text.replace(/[^0-9]/g, "");
    setDrafts({ ...drafts, [name]: digits });
    setOverrides({ ...overrides, [name]: digits === "" ? null : Number(digits) });
  }

  function restoreCalculated(name: TargetName) {
    setDrafts({ ...drafts, [name]: null });
    setOverrides({ ...overrides, [name]: null });
  }

  async function save() {
    setIsBusy(true);
    setError(null);
    try {
      goalsResponseSchema.parse(await requestWithSession("/goals", { method: "PUT", body: overrides }));
      router.back();
    } catch {
      setError("Couldn't save your goals. Try again.");
      setIsBusy(false);
    }
  }

  return (
    <GoalsPage onSave={save} isBusy={isBusy}>
      <Footnote>We calculate these from your profile. Change any of them to set your own.</Footnote>
      {targetNames.map((name) => {
        const { label, unit, dot } = targetDisplays[name];
        const target = goals[name];
        return (
          <Card key={name} style={target.isOverridden ? styles.overridden : undefined}>
            <View testID={`target-${name}`}>
              <View style={styles.top}>
                <View style={styles.name}>
                  {dot !== undefined && <View style={[styles.dot, { backgroundColor: dot }]} />}
                  <Text style={styles.nameText}>{label}</Text>
                  {target.isOverridden && <Text style={styles.edited}>EDITED</Text>}
                </View>
                <View style={styles.inputBox}>
                  <TextInput
                    accessibilityLabel={label}
                    value={drafts[name] ?? String(target.value)}
                    onChangeText={(text) => changeDraft(name, text)}
                    keyboardType="number-pad"
                    style={styles.input}
                  />
                  <Text style={styles.inputUnit}>{unit}</Text>
                </View>
              </View>
              <View style={styles.foot}>
                <Text style={styles.calculated}>
                  Calculated: {formatWholeNumber(target.calculated)} {unit}
                </Text>
                {target.isOverridden && (
                  <Pressable accessibilityRole="button" onPress={() => restoreCalculated(name)} hitSlop={8}>
                    <Text style={styles.useCalculated}>Use calculated</Text>
                  </Pressable>
                )}
              </View>
            </View>
          </Card>
        );
      })}
      {error !== null && <Footnote isError>{error}</Footnote>}
      <Footnote>Edited goals stay as you set them when your profile changes.</Footnote>
    </GoalsPage>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingTop: 10,
    paddingBottom: 24,
  },
  overridden: {
    borderWidth: 1.5,
    borderColor: "#D5D4F7",
  },
  top: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  name: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  nameText: {
    fontSize: 17,
    fontWeight: "600",
    color: colors.text,
  },
  edited: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.4,
    color: colors.accent,
    backgroundColor: colors.accentSoft,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    overflow: "hidden",
    marginLeft: 4,
  },
  inputBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    height: 44,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: colors.fill,
  },
  input: {
    width: 70,
    textAlign: "right",
    fontSize: 20,
    fontWeight: "700",
    color: colors.text,
    padding: 0,
    fontVariant: ["tabular-nums"],
  },
  inputUnit: {
    fontSize: 15,
    color: colors.textSecondary,
  },
  foot: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 10,
    minHeight: 28,
  },
  calculated: {
    fontSize: 13,
    color: colors.textSecondary,
    fontVariant: ["tabular-nums"],
  },
  useCalculated: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.accent,
  },
});
