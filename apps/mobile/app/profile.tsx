import Ionicons from "@expo/vector-icons/Ionicons";
import { useRouter } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { type ActivityLevel, type Profile, type Sex, type WeightGoal, maximumAge, minimumAge, profileSchema } from "@plate/shared";
import { Card, Footnote, NavBar, SectionLabel, Segmented, formStyles } from "../src/form-ui";
import { type MeasurementTexts, formatMeasurements, formatBodyWeightUnit, readHeightCm, readWeightKg } from "../src/measurements";
import { useProfile } from "../src/profile";
import { activityChoices, sexChoices, weightGoalChoices } from "../src/profile-choices";
import { colors } from "../src/theme";

export default function ProfileScreen() {
  const { profileLoad } = useProfile();
  if (profileLoad.status !== "loaded") return null;
  return <ProfileForm profile={profileLoad.profile} />;
}

function ProfileForm({ profile }: { profile: Profile }) {
  const router = useRouter();
  const { saveProfile } = useProfile();
  const { units } = profile;
  const initialTexts = formatMeasurements(profile.heightCm, profile.weightKg, units);
  const [sex, setSex] = useState<Sex>(profile.sex);
  const [ageText, setAgeText] = useState(String(profile.age));
  const [texts, setTexts] = useState<MeasurementTexts>(initialTexts);
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(profile.activityLevel);
  const [weightGoal, setWeightGoal] = useState<WeightGoal>(profile.weightGoal);
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  // A field left as shown keeps its stored value, so opening and saving in imperial never drifts it.
  const isHeightKept = texts.height === initialTexts.height && texts.feet === initialTexts.feet && texts.inches === initialTexts.inches;
  const isWeightKept = texts.weight === initialTexts.weight;

  async function save() {
    const parsed = profileSchema.safeParse({
      sex,
      age: ageText.trim() === "" ? null : Number(ageText),
      heightCm: isHeightKept ? profile.heightCm : readHeightCm(texts, units),
      weightKg: isWeightKept ? profile.weightKg : readWeightKg(texts, units),
      activityLevel,
      weightGoal,
      units,
    });
    if (!parsed.success) {
      const field = parsed.error.issues[0]?.path[0];
      setError(
        field === "age"
          ? `Enter an age from ${minimumAge} to ${maximumAge}`
          : field === "heightCm"
            ? "Enter your height"
            : "Enter your weight",
      );
      return;
    }
    setError(null);
    setIsBusy(true);
    try {
      await saveProfile(parsed.data);
      router.back();
    } catch {
      setError("Couldn't save your profile. Try again.");
      setIsBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView behavior="padding" style={styles.screen}>
        <NavBar backLabel="Settings" onBack={() => router.back()} title="Profile" actionLabel="Save" onAction={save} isBusy={isBusy} />
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <SectionLabel>Body</SectionLabel>
          <Card isFlush>
            <View style={formStyles.row}>
              <Text style={formStyles.rowLabel}>Sex</Text>
              <Segmented options={sexChoices} value={sex} onChange={setSex} style={styles.rowSegmented} />
            </View>
            <View style={formStyles.row}>
              <Text style={formStyles.rowLabel}>Age</Text>
              <InlineInput label="Age" value={ageText} onChange={setAgeText} />
              <Text style={formStyles.unit}>yrs</Text>
            </View>
            {units === "metric" ? (
              <View style={formStyles.row}>
                <Text style={formStyles.rowLabel}>Height</Text>
                <InlineInput label="Height" value={texts.height} onChange={(height) => setTexts({ ...texts, height })} isDecimal />
                <Text style={formStyles.unit}>cm</Text>
              </View>
            ) : (
              <View style={formStyles.row}>
                <Text style={formStyles.rowLabel}>Height</Text>
                <InlineInput label="Height, feet" value={texts.feet} onChange={(feet) => setTexts({ ...texts, feet })} isNarrow />
                <Text style={formStyles.unit}>ft</Text>
                <InlineInput label="Height, inches" value={texts.inches} onChange={(inches) => setTexts({ ...texts, inches })} isNarrow />
                <Text style={formStyles.unit}>in</Text>
              </View>
            )}
            <View style={formStyles.row}>
              <Text style={formStyles.rowLabel}>Weight</Text>
              <InlineInput label="Weight" value={texts.weight} onChange={(weight) => setTexts({ ...texts, weight })} isDecimal />
              <Text style={formStyles.unit}>{formatBodyWeightUnit(units)}</Text>
            </View>
          </Card>
          {error !== null && <Footnote isError>{error}</Footnote>}

          <SectionLabel>Activity level</SectionLabel>
          <Card isFlush>
            {activityChoices.map((choice) => {
              const isOn = activityLevel === choice.value;
              return (
                <Pressable
                  key={choice.value}
                  accessibilityRole="radio"
                  accessibilityLabel={`${choice.label}, ${choice.hint}`}
                  accessibilityState={{ checked: isOn }}
                  onPress={() => setActivityLevel(choice.value)}
                  style={formStyles.row}
                >
                  <View style={styles.grow}>
                    <Text style={[formStyles.rowLabel, isOn && styles.on]}>{choice.label}</Text>
                    <Text style={formStyles.rowSub}>{choice.hint}</Text>
                  </View>
                  <Ionicons name="checkmark" size={20} color={colors.accent} style={!isOn && styles.hidden} />
                </Pressable>
              );
            })}
          </Card>

          <SectionLabel>Goal</SectionLabel>
          <Card style={styles.goalCard}>
            <Segmented
              options={weightGoalChoices.map((choice) => ({ value: choice.value, label: choice.shortLabel }))}
              value={weightGoal}
              onChange={setWeightGoal}
              isBig
            />
          </Card>
          <Footnote>Changes here update your calculated daily goals.</Footnote>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function InlineInput({
  label,
  value,
  onChange,
  isNarrow,
  isDecimal,
}: {
  label: string;
  value: string;
  onChange: (text: string) => void;
  isNarrow?: boolean;
  isDecimal?: boolean;
}) {
  return (
    <TextInput
      accessibilityLabel={label}
      value={value}
      onChangeText={onChange}
      keyboardType={isDecimal ? "decimal-pad" : "number-pad"}
      style={[formStyles.inlineInput, isNarrow && styles.narrowInput]}
    />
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
  rowSegmented: {
    width: 170,
  },
  grow: {
    flex: 1,
  },
  on: {
    fontWeight: "600",
  },
  hidden: {
    opacity: 0,
  },
  goalCard: {
    padding: 10,
  },
  narrowInput: {
    minWidth: 28,
  },
});
