import Ionicons from "@expo/vector-icons/Ionicons";
import { useFocusEffect, useLocalSearchParams, useNavigation, useRouter } from "expo-router";
import { type ComponentProps, useCallback, useEffect, useState } from "react";
import { AppState, Pressable, StyleSheet, Text, View } from "react-native";
import {
  type DailyValues,
  type LogDate,
  type LogEntry,
  type Meal,
  type MealLog,
  type Nutrients,
  type Units,
  addDays,
  getDailyValues,
  getLocalDate,
  logDateSchema,
  mealSchema,
} from "@plate/shared";
import { formatDayLabel, formatDayTitle } from "../../src/dates";
import { DayCalendar } from "../../src/day-calendar";
import { useDayLog } from "../../src/day-log";
import { formatAmount, formatKcal } from "../../src/food-amounts";
import { useGoals } from "../../src/goals";
import { LoadFailed, Loading } from "../../src/load";
import { mealLabels } from "../../src/meals";
import { useProfile } from "../../src/profile";
import { TabScreen } from "../../src/tab-screen";
import { NutrientChips, TodayDashboard } from "../../src/today-dashboard";
import { cardShadow, colors } from "../../src/theme";

type IconName = ComponentProps<typeof Ionicons>["name"];

const mealLooks: Record<Meal, { icon: IconName; color: string; background: string }> = {
  breakfast: { icon: "partly-sunny-outline", color: colors.amberText, background: colors.amberSoft },
  lunch: { icon: "sunny-outline", color: colors.teal, background: colors.tealSoft },
  dinner: { icon: "moon-outline", color: colors.accent, background: colors.accentSoft },
  snacks: { icon: "nutrition-outline", color: colors.rose, background: colors.roseSoft },
};

export default function TodayScreen() {
  // The device's local date, taken again whenever Today comes back into view, so it moves on past midnight.
  const [today, setToday] = useState(() => getLocalDate(new Date()));
  useFocusEffect(useCallback(() => setToday(getLocalDate(new Date())), []));
  // The day shown: the `date` param when it is a past day, else today.
  const params = useLocalSearchParams<{ date?: string }>();
  const pastDate = logDateSchema.safeParse(params.date);
  const date = pastDate.success && pastDate.data < today ? pastDate.data : today;
  const router = useRouter();
  const showDay = (day: LogDate) => router.setParams({ date: day < today ? day : undefined });
  useShowTodayOnReturn(setToday);
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const { load, reload } = useDayLog(date);
  const { load: goalsLoad, reload: reloadGoals } = useGoals();
  const { profileLoad } = useProfile();
  const units: Units = profileLoad.status === "loaded" ? profileLoad.profile.units : "metric";
  const dailyValues =
    profileLoad.status === "loaded" && goalsLoad.status === "loaded"
      ? getDailyValues({ ...profileLoad.profile, calorieTarget: goalsLoad.data.calories.value })
      : null;

  return (
    <TabScreen
      title={formatDayTitle(date, today)}
      titleAccessory={
        <View style={styles.datePill}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Previous day"
            onPress={() => showDay(addDays(date, -1))}
            style={styles.arrow}
          >
            <Ionicons name="chevron-back" size={16} color={colors.accent} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Pick a date"
            onPress={() => setIsCalendarOpen(true)}
            style={styles.dateLabel}
          >
            <Ionicons name="calendar-outline" size={16} color={colors.accent} />
            <Text style={styles.dateText}>{formatDayLabel(date)}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Next day"
            accessibilityState={{ disabled: date === today }}
            disabled={date === today}
            onPress={() => showDay(addDays(date, 1))}
            style={[styles.arrow, date === today && styles.arrowDisabled]}
          >
            <Ionicons name="chevron-forward" size={16} color={date === today ? colors.textTertiary : colors.accent} />
          </Pressable>
        </View>
      }
    >
      {isCalendarOpen && (
        <DayCalendar
          selected={date}
          today={today}
          onClose={() => setIsCalendarOpen(false)}
          onPick={(day) => {
            setIsCalendarOpen(false);
            showDay(day);
          }}
        />
      )}
      {date !== today && (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel="Today"
          onPress={() => showDay(today)}
          hitSlop={8}
          style={({ pressed }) => [styles.todayLink, pressed && styles.pressed]}
        >
          <Text style={styles.todayLinkText}>Today</Text>
          <Ionicons name="arrow-forward" size={15} color={colors.accent} />
        </Pressable>
      )}
      {goalsLoad.status === "failed" && <LoadFailed message={"Your daily goals couldn't be loaded."} onTryAgain={reloadGoals} />}
      {goalsLoad.status === "loaded" && load.status === "loaded" && (
        <TodayDashboard goals={goalsLoad.data} totals={load.data.totals} />
      )}
      <NutrientsLink date={date} totals={load.status === "loaded" ? load.data.totals : null} dailyValues={dailyValues} />
      <Text style={styles.sectionTitle}>Meals</Text>
      {load.status === "loading" && <Loading />}
      {load.status === "failed" && <LoadFailed message={"Your log couldn't be loaded."} onTryAgain={reload} />}
      {mealSchema.options.map((meal) => (
        <MealCard
          key={meal}
          meal={meal}
          date={date}
          units={units}
          mealLog={load.status === "loaded" ? load.data.meals.find((each) => each.meal === meal) : undefined}
        />
      ))}
    </TabScreen>
  );
}

// Shows today again when the app comes back to the front or the Today tab is tapped, whichever day
// was shown before; a day opened from History still shows, as that is neither.
function useShowTodayOnReturn(setToday: (today: LogDate) => void) {
  const navigation = useNavigation();

  useEffect(() => {
    const showToday = () => {
      setToday(getLocalDate(new Date()));
      navigation.setParams({ date: undefined } as never);
    };
    const appStateSubscription = AppState.addEventListener("change", (state) => state === "active" && showToday());
    // `tabPress` is a tab navigator event; this screen is a tab.
    const removeTabPressListener = navigation.addListener("tabPress" as never, showToday);
    return () => {
      appStateSubscription.remove();
      removeTabPressListener();
    };
  }, [navigation, setToday]);
}

// Opens the Nutrients screen for the day shown, with chips for the nutrients to watch.
function NutrientsLink({ date, totals, dailyValues }: { date: string; totals: Nutrients | null; dailyValues: DailyValues | null }) {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Nutrients"
      onPress={() => router.push({ pathname: "/nutrients", params: { date } })}
      style={({ pressed }) => [styles.nutrientsCard, pressed && styles.pressed]}
    >
      <Text style={styles.nutrientsTitle}>Nutrients</Text>
      <View style={styles.nutrientsLink}>
        <Text style={styles.nutrientsLinkLabel}>See all 16</Text>
        <Ionicons name="chevron-forward" size={16} color={colors.accent} />
      </View>
      {totals !== null && dailyValues !== null && <NutrientChips totals={totals} dailyValues={dailyValues} />}
    </Pressable>
  );
}

// One meal: its kcal subtotal, its entries and its Add food button.
function MealCard({ meal, date, units, mealLog }: { meal: Meal; date: string; units: Units; mealLog: MealLog | undefined }) {
  const router = useRouter();
  const entries = mealLog?.entries ?? [];
  const addFood = () => router.push({ pathname: "/add-food", params: { meal, date } });
  const placeholderLabel = `Add your ${mealLabels[meal].toLowerCase()}`;

  return (
    <View style={styles.mealCard} accessibilityLabel={`${mealLabels[meal]} meal`}>
      <View style={styles.mealHead}>
        <View style={[styles.mealIcon, { backgroundColor: mealLooks[meal].background }]}>
          <Ionicons name={mealLooks[meal].icon} size={20} color={mealLooks[meal].color} />
        </View>
        <View style={styles.mealText}>
          <Text style={styles.mealName}>{mealLabels[meal]}</Text>
          <Text style={styles.mealSummary}>
            {mealLog === undefined ? " " : entries.length === 0 ? "Nothing logged yet" : `${formatKcal(mealLog.totals.calories)} kcal`}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Add food to ${mealLabels[meal]}`}
          onPress={addFood}
          hitSlop={6}
          style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}
        >
          <Ionicons name="add" size={20} color={colors.accent} />
        </Pressable>
      </View>
      {entries.map((entry) => (
        <EntryRow
          key={entry.id}
          entry={entry}
          units={units}
          onPress={() => router.push({ pathname: "/edit-entry", params: { id: String(entry.id), date } })}
        />
      ))}
      {entries.length > 0 && <View style={styles.lastPad} />}
      {mealLog !== undefined && entries.length === 0 && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={placeholderLabel}
          onPress={addFood}
          style={({ pressed }) => [styles.placeholder, pressed && styles.pressed]}
        >
          <Ionicons name="add" size={18} color={colors.accent} />
          <Text style={styles.placeholderLabel}>{placeholderLabel}</Text>
        </Pressable>
      )}
    </View>
  );
}

function EntryRow({ entry, units, onPress }: { entry: LogEntry; units: Units; onPress: () => void }) {
  const amount = formatAmount({ ...entry, serving: entry.food.serving }, units);
  const kcal = formatKcal(entry.nutrients.calories);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${entry.food.name}, ${amount}, ${kcal} kcal`}
      onPress={onPress}
      style={({ pressed }) => [styles.entry, pressed && styles.entryPressed]}
    >
      <View style={styles.entryMain}>
        <Text style={styles.entryName} numberOfLines={1}>
          {entry.food.name}
        </Text>
        <Text style={styles.entryAmount}>{amount}</Text>
      </View>
      <Text style={styles.entryKcal}>{kcal}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  datePill: {
    flexDirection: "row",
    alignItems: "center",
    height: 38,
    paddingHorizontal: 2,
    borderRadius: 19,
    backgroundColor: colors.card,
    ...cardShadow,
  },
  arrow: {
    width: 36,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
  },
  arrowDisabled: {
    opacity: 0.5,
  },
  dateLabel: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 38,
    paddingHorizontal: 4,
  },
  dateText: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.text,
  },
  nutrientsCard: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginHorizontal: 16,
    marginBottom: 12,
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: colors.card,
    ...cardShadow,
  },
  nutrientsTitle: {
    fontSize: 17,
    fontWeight: "600",
    color: colors.text,
  },
  nutrientsLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  nutrientsLinkLabel: {
    fontSize: 15,
    color: colors.accent,
  },
  todayLink: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-end",
    gap: 4,
    marginTop: -6,
    marginHorizontal: 20,
    marginBottom: 6,
  },
  todayLinkText: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.accent,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: colors.text,
    marginTop: 8,
    marginHorizontal: 20,
    marginBottom: 10,
  },
  mealCard: {
    marginHorizontal: 16,
    marginBottom: 12,
    borderRadius: 20,
    backgroundColor: colors.card,
    ...cardShadow,
  },
  mealHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    paddingLeft: 16,
    paddingRight: 14,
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
    fontVariant: ["tabular-nums"],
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
  entry: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginLeft: 64,
    paddingVertical: 10,
    paddingRight: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  entryPressed: {
    backgroundColor: colors.fill,
  },
  entryMain: {
    flex: 1,
    minWidth: 0,
  },
  entryName: {
    fontSize: 15,
    fontWeight: "500",
    color: colors.text,
  },
  entryAmount: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 1,
  },
  entryKcal: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.text,
    fontVariant: ["tabular-nums"],
  },
  lastPad: {
    height: 6,
  },
  placeholder: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 58,
    marginHorizontal: 14,
    marginBottom: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: colors.accentLine,
    backgroundColor: colors.accentWash,
  },
  placeholderLabel: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.accent,
  },
});
