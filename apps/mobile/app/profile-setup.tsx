import Ionicons from "@expo/vector-icons/Ionicons";
import { type ComponentProps, useState } from "react";
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  type ActivityLevel,
  type Profile,
  type Sex,
  type Units,
  type WeightGoal,
  calculateGoals,
  maximumAge,
  minimumAge,
  noGoalOverrides,
  profileSchema,
} from "@plate/shared";
import { formatKcal } from "../src/food-amounts";
import { Card, Segmented } from "../src/form-ui";
import {
  type MeasurementTexts,
  emptyMeasurementTexts,
  formatMeasurements,
  formatBodyWeightUnit,
  readHeightCm,
  readWeightKg,
} from "../src/measurements";
import { useProfile } from "../src/profile";
import { activityChoices, describeWeightGoal, unitsChoices, weightGoalChoices } from "../src/profile-choices";
import { cardShadow, colors } from "../src/theme";

const stepCount = 4;

type IconName = ComponentProps<typeof Ionicons>["name"];

const sexCards: readonly { value: Sex; label: string; icon: IconName }[] = [
  { value: "female", label: "Female", icon: "female" },
  { value: "male", label: "Male", icon: "male" },
];

function readAge(text: string): number | null {
  const age = Number(text);
  return text.trim() !== "" && Number.isInteger(age) && age >= minimumAge && age <= maximumAge ? age : null;
}

export default function ProfileSetupScreen() {
  const { saveProfile } = useProfile();
  const [step, setStep] = useState(1);
  const [sex, setSex] = useState<Sex | null>(null);
  const [ageText, setAgeText] = useState("30");
  const [texts, setTexts] = useState<MeasurementTexts>(emptyMeasurementTexts);
  const [activityLevel, setActivityLevel] = useState<ActivityLevel | null>(null);
  const [weightGoal, setWeightGoal] = useState<WeightGoal | null>(null);
  const [units, setUnits] = useState<Units>("metric");
  const [isBusy, setIsBusy] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  // The height and weight as they were before the units were switched, with the fields they were
  // converted to: a field left as converted keeps its metric value, so switching never drifts it.
  const [converted, setConverted] = useState<{ texts: MeasurementTexts; heightCm: number; weightKg: number } | null>(null);

  const age = readAge(ageText);
  const isHeightConverted =
    converted !== null &&
    texts.height === converted.texts.height &&
    texts.feet === converted.texts.feet &&
    texts.inches === converted.texts.inches;
  const isWeightConverted = converted !== null && texts.weight === converted.texts.weight;
  const heightCm = isHeightConverted ? converted.heightCm : readHeightCm(texts, units);
  const weightKg = isWeightConverted ? converted.weightKg : readWeightKg(texts, units);
  const parsed = profileSchema.safeParse({ sex, age, heightCm, weightKg, activityLevel, weightGoal, units });
  const profile: Profile | null = parsed.success ? parsed.data : null;

  const isStepDone = [
    sex !== null && age !== null,
    heightCm !== null && weightKg !== null,
    activityLevel !== null,
    profile !== null,
  ][step - 1];

  // The typed height and weight follow the units, so they mean the same once switched.
  function changeUnits(next: Units) {
    if (next === units) return;
    if (heightCm !== null && weightKg !== null) {
      const nextTexts = formatMeasurements(heightCm, weightKg, next);
      setTexts(nextTexts);
      setConverted({ texts: nextTexts, heightCm, weightKg });
    } else {
      setTexts(emptyMeasurementTexts);
      setConverted(null);
    }
    setUnits(next);
  }

  function changeAgeBy(delta: number) {
    const current = Number(ageText);
    const next = Number.isInteger(current) ? current + delta : 30;
    setAgeText(String(Math.min(maximumAge, Math.max(minimumAge, next))));
  }

  async function goToNextStep() {
    if (step < stepCount) {
      setStep(step + 1);
      return;
    }
    if (profile === null) return;
    setIsBusy(true);
    setSaveError(null);
    try {
      await saveProfile(profile);
    } catch {
      setSaveError("Couldn't save your profile. Try again.");
      setIsBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView behavior="padding" style={styles.screen}>
        <View style={styles.top}>
          <Text style={styles.topTitle}>Set up your profile</Text>
          <View style={styles.dots}>
            {Array.from({ length: stepCount }, (_, index) => (
              <View
                key={index}
                style={[styles.dot, index + 1 < step && styles.dotDone, index + 1 === step && styles.dotOn]}
              />
            ))}
          </View>
          <Text style={styles.stepLabel}>
            Step {step} of {stepCount}
          </Text>
        </View>

        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {step === 1 && (
            <>
              <StepTitle kicker="About you" title="Sex & age" lead="We use these to work out how much energy your body needs." />
              <View style={styles.duo}>
                {sexCards.map((card) => {
                  const isOn = sex === card.value;
                  return (
                    <Pressable
                      key={card.value}
                      accessibilityRole="radio"
                      accessibilityLabel={card.label}
                      accessibilityState={{ checked: isOn }}
                      onPress={() => setSex(card.value)}
                      style={[styles.choice, styles.duoChoice, isOn && styles.choiceOn]}
                    >
                      <View style={styles.duoIcon}>
                        <Ionicons name={card.icon} size={22} color={colors.accent} />
                      </View>
                      <Text style={styles.choiceName}>{card.label}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <Card style={styles.measure}>
                <Text style={styles.measureLabel}>Age</Text>
                <View style={styles.stepper}>
                  <StepperButton icon="remove" label="Less" onPress={() => changeAgeBy(-1)} />
                  <TextInput
                    accessibilityLabel="Age"
                    value={ageText}
                    onChangeText={setAgeText}
                    keyboardType="number-pad"
                    style={styles.stepperInput}
                  />
                  <StepperButton icon="add" label="More" onPress={() => changeAgeBy(1)} />
                </View>
                {age === null ? (
                  <Text style={[styles.measureHint, styles.error]} accessibilityRole="alert">
                    Enter an age from {minimumAge} to {maximumAge}
                  </Text>
                ) : (
                  <Text style={styles.measureHint}>years</Text>
                )}
              </Card>
            </>
          )}

          {step === 2 && (
            <>
              <StepTitle kicker="About you" title="Height & weight" lead="Your current numbers. You can change them later in Settings." />
              <Card style={styles.measure}>
                <Text style={styles.measureLabel}>Height</Text>
                {units === "metric" ? (
                  <View style={styles.bigNumber}>
                    <BigInput label="Height" value={texts.height} onChange={(height) => setTexts({ ...texts, height })} />
                    <Text style={styles.bigUnit}>cm</Text>
                  </View>
                ) : (
                  <View style={styles.bigNumber}>
                    <BigInput label="Height, feet" value={texts.feet} onChange={(feet) => setTexts({ ...texts, feet })} isNarrow />
                    <Text style={styles.bigUnit}>ft</Text>
                    <BigInput label="Height, inches" value={texts.inches} onChange={(inches) => setTexts({ ...texts, inches })} isNarrow />
                    <Text style={styles.bigUnit}>in</Text>
                  </View>
                )}
              </Card>
              <Card style={styles.measure}>
                <Text style={styles.measureLabel}>Weight</Text>
                <View style={styles.bigNumber}>
                  <BigInput label="Weight" value={texts.weight} onChange={(weight) => setTexts({ ...texts, weight })} isDecimal />
                  <Text style={styles.bigUnit}>{formatBodyWeightUnit(units)}</Text>
                </View>
              </Card>
            </>
          )}

          {step === 3 && (
            <>
              <StepTitle kicker="Your day" title="How active are you?" lead="Think of a normal week, not your best one." />
              {activityChoices.map((choice) => (
                <ChoiceCard
                  key={choice.value}
                  label={choice.label}
                  hint={choice.hint}
                  isOn={activityLevel === choice.value}
                  onPress={() => setActivityLevel(choice.value)}
                />
              ))}
            </>
          )}

          {step === 4 && (
            <>
              <StepTitle kicker="Almost done" title="Goal & units" lead="What do you want to do with your weight?" />
              {weightGoalChoices.map((choice) => (
                <ChoiceCard
                  key={choice.value}
                  label={choice.label}
                  hint={describeWeightGoal(choice.value, units)}
                  isOn={weightGoal === choice.value}
                  onPress={() => setWeightGoal(choice.value)}
                />
              ))}
              <Text style={styles.sectionLabel}>UNITS</Text>
              <Card style={styles.unitsCard}>
                <Segmented options={unitsChoices} value={units} onChange={changeUnits} isBig />
              </Card>
              {profile !== null && <DailyGoalsSummary profile={profile} />}
              {saveError !== null && (
                <Text style={[styles.saveError, styles.error]} accessibilityRole="alert">
                  {saveError}
                </Text>
              )}
            </>
          )}
        </ScrollView>

        <View style={styles.footer}>
          {step > 1 && (
            <Pressable
              accessibilityRole="button"
              onPress={() => setStep(step - 1)}
              style={({ pressed }) => [styles.button, styles.backButton, pressed && styles.pressed]}
            >
              <Text style={[styles.buttonLabel, styles.backButtonLabel]}>Back</Text>
            </Pressable>
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: !isStepDone || isBusy, busy: isBusy }}
            disabled={!isStepDone || isBusy}
            onPress={goToNextStep}
            style={({ pressed }) => [styles.button, styles.nextButton, (!isStepDone || isBusy) && styles.disabled, pressed && styles.pressed]}
          >
            <Text style={styles.buttonLabel}>{step < stepCount ? "Next" : "Start tracking"}</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function StepTitle({ kicker, title, lead }: { kicker: string; title: string; lead: string }) {
  return (
    <>
      <Text style={styles.kicker}>{kicker}</Text>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      <Text style={styles.lead}>{lead}</Text>
    </>
  );
}

function StepperButton({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.stepperButton}>
      <Ionicons name={icon} size={22} color={colors.accent} />
    </Pressable>
  );
}

function BigInput({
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
      placeholder="0"
      placeholderTextColor={colors.textTertiary}
      style={[styles.bigInput, isNarrow && styles.bigInputNarrow]}
    />
  );
}

function ChoiceCard({ label, hint, isOn, onPress }: { label: string; hint: string; isOn: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={`${label}, ${hint}`}
      accessibilityState={{ checked: isOn }}
      onPress={onPress}
      style={[styles.choice, isOn && styles.choiceOn]}
    >
      <View style={styles.choiceMain}>
        <Text style={styles.choiceName}>{label}</Text>
        <Text style={styles.choiceHint}>{hint}</Text>
      </View>
      <View style={[styles.check, isOn && styles.checkOn]}>
        {isOn && <Ionicons name="checkmark" size={15} color={colors.card} />}
      </View>
    </Pressable>
  );
}

// The daily goals the profile gives, before the user changes any target.
function DailyGoalsSummary({ profile }: { profile: Profile }) {
  const goals = calculateGoals(profile, noGoalOverrides);
  return (
    <View style={styles.summary}>
      <Text style={styles.summaryKicker}>Your daily goal</Text>
      <Text style={styles.summaryCalories}>{formatKcal(goals.calories.value)} kcal</Text>
      <View style={styles.summaryMacros}>
        <Text style={styles.summaryMacro}>Protein {goals.protein.value} g</Text>
        <Text style={styles.summaryMacro}>Carbs {goals.carbs.value} g</Text>
        <Text style={styles.summaryMacro}>Fat {goals.fat.value} g</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  top: {
    height: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
  },
  topTitle: {
    flex: 1,
    fontSize: 13,
    fontWeight: "600",
    color: colors.textSecondary,
  },
  dots: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.fillStrong,
  },
  dotOn: {
    width: 24,
    backgroundColor: colors.accent,
  },
  dotDone: {
    backgroundColor: "#B9B8F0",
  },
  stepLabel: {
    flex: 1,
    textAlign: "right",
    fontSize: 13,
    fontWeight: "600",
    color: colors.textSecondary,
  },
  content: {
    paddingBottom: 40,
  },
  kicker: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.accent,
    paddingTop: 18,
    paddingHorizontal: 20,
    paddingBottom: 4,
  },
  title: {
    fontSize: 30,
    fontWeight: "700",
    color: colors.text,
    paddingHorizontal: 20,
    paddingBottom: 6,
  },
  lead: {
    fontSize: 16,
    lineHeight: 22,
    color: colors.textSecondary,
    paddingHorizontal: 20,
    paddingBottom: 22,
  },
  duo: {
    flexDirection: "row",
    gap: 10,
    marginHorizontal: 16,
    marginBottom: 10,
  },
  choice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginHorizontal: 16,
    marginBottom: 10,
    padding: 16,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: "transparent",
    backgroundColor: colors.card,
    ...cardShadow,
  },
  duoChoice: {
    flex: 1,
    flexDirection: "column",
    marginHorizontal: 0,
    marginBottom: 0,
    gap: 8,
    paddingVertical: 18,
  },
  choiceOn: {
    borderColor: colors.accent,
    backgroundColor: "#FBFBFF",
  },
  duoIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.accentSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  choiceMain: {
    flex: 1,
  },
  choiceName: {
    fontSize: 17,
    fontWeight: "600",
    color: colors.text,
  },
  choiceHint: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  check: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.fillStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  checkOn: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  measure: {
    alignItems: "center",
    paddingVertical: 18,
  },
  measureLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.textSecondary,
  },
  measureHint: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 8,
  },
  error: {
    color: colors.rose,
  },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 10,
  },
  stepperButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.accentSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  stepperInput: {
    width: 110,
    textAlign: "center",
    fontSize: 44,
    fontWeight: "700",
    color: colors.text,
    padding: 0,
  },
  bigNumber: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "center",
    gap: 6,
    marginTop: 4,
  },
  bigInput: {
    width: 110,
    textAlign: "center",
    fontSize: 44,
    fontWeight: "700",
    letterSpacing: -1,
    color: colors.text,
    padding: 0,
  },
  bigInputNarrow: {
    width: 64,
  },
  bigUnit: {
    fontSize: 17,
    fontWeight: "600",
    color: colors.textSecondary,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.textSecondary,
    letterSpacing: 0.4,
    marginTop: 20,
    marginBottom: 8,
    marginHorizontal: 20,
  },
  unitsCard: {
    padding: 10,
  },
  summary: {
    marginTop: 16,
    marginHorizontal: 16,
    padding: 18,
    borderRadius: 20,
    backgroundColor: colors.accent,
    backgroundImage: "linear-gradient(145deg, #6D6AF0, #4E4BC9)",
  },
  summaryKicker: {
    fontSize: 13,
    fontWeight: "600",
    color: "rgba(255, 255, 255, 0.8)",
  },
  summaryCalories: {
    fontSize: 34,
    fontWeight: "700",
    letterSpacing: -0.6,
    color: colors.card,
    marginTop: 2,
  },
  summaryMacros: {
    flexDirection: "row",
    gap: 16,
    marginTop: 8,
  },
  summaryMacro: {
    fontSize: 14,
    color: "rgba(255, 255, 255, 0.92)",
  },
  saveError: {
    fontSize: 14,
    marginTop: 12,
    marginHorizontal: 20,
  },
  footer: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 12,
  },
  button: {
    height: 54,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  nextButton: {
    flex: 1,
    backgroundColor: colors.accent,
    shadowColor: colors.accent,
    shadowOpacity: 0.28,
    shadowRadius: 9,
    shadowOffset: { width: 0, height: 6 },
  },
  backButton: {
    width: 110,
    backgroundColor: colors.accentSoft,
  },
  buttonLabel: {
    fontSize: 17,
    fontWeight: "600",
    color: colors.card,
  },
  backButtonLabel: {
    color: colors.accent,
  },
  disabled: {
    opacity: 0.4,
  },
  pressed: {
    opacity: 0.85,
  },
});
