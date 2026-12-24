import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import type { LogDate } from "@plate/shared";
import { formatDayLabel, formatMonthTitle } from "./dates";
import { colors } from "./theme";

const weekdayInitials = ["M", "T", "W", "T", "F", "S", "S"];

function padTwoDigits(value: number): string {
  return String(value).padStart(2, "0");
}

// A month as year and month number (1–12).
interface CalendarMonth {
  year: number;
  month: number;
}

function readMonth(date: LogDate): CalendarMonth {
  const [year, month] = date.split("-").map(Number);
  return { year: year ?? 0, month: month ?? 1 };
}

function moveMonth({ year, month }: CalendarMonth, months: number): CalendarMonth {
  const moved = new Date(year, month - 1 + months, 1);
  return { year: moved.getFullYear(), month: moved.getMonth() + 1 };
}

// The days of `month`, preceded by an empty cell for each weekday before the 1st (weeks start on Monday).
function listMonthCells({ year, month }: CalendarMonth): (LogDate | null)[] {
  const leadingBlanks = (new Date(year, month - 1, 1).getDay() + 6) % 7;
  const dayCount = new Date(year, month, 0).getDate();
  const days = Array.from({ length: dayCount }, (_, index) => `${year}-${padTwoDigits(month)}-${padTwoDigits(index + 1)}`);
  return [...Array<null>(leadingBlanks).fill(null), ...days];
}

// A month calendar to pick a day of the log: days after `today` can't be picked.
export function DayCalendar({
  selected,
  today,
  onPick,
  onClose,
}: {
  selected: LogDate;
  today: LogDate;
  onPick: (date: LogDate) => void;
  onClose: () => void;
}) {
  const [shown, setShown] = useState(() => readMonth(selected));
  const current = readMonth(today);
  const isCurrentMonth = shown.year === current.year && shown.month === current.month;

  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} accessibilityLabel="Close calendar" />
      <View style={styles.popover} accessibilityViewIsModal accessibilityLabel="Calendar">
        <View style={styles.head}>
          <Text style={styles.monthTitle}>{formatMonthTitle(shown.year, shown.month)}</Text>
          <View style={styles.monthArrows}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Previous month"
              onPress={() => setShown(moveMonth(shown, -1))}
              hitSlop={8}
            >
              <Ionicons name="chevron-back" size={18} color={colors.accent} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Next month"
              accessibilityState={{ disabled: isCurrentMonth }}
              disabled={isCurrentMonth}
              onPress={() => setShown(moveMonth(shown, 1))}
              hitSlop={8}
            >
              <Ionicons name="chevron-forward" size={18} color={isCurrentMonth ? colors.textTertiary : colors.accent} />
            </Pressable>
          </View>
        </View>
        <View style={styles.grid}>
          {weekdayInitials.map((initial, index) => (
            <Text key={index} style={[styles.cell, styles.weekday]}>
              {initial}
            </Text>
          ))}
          {listMonthCells(shown).map((date, index) => {
            if (date === null) return <View key={`blank-${index}`} style={styles.cell} />;
            const isFuture = date > today;
            const isSelected = date === selected;
            return (
              <Pressable
                key={date}
                accessibilityRole="button"
                accessibilityLabel={formatDayLabel(date)}
                accessibilityState={{ disabled: isFuture, selected: isSelected }}
                disabled={isFuture}
                onPress={() => onPick(date)}
                style={styles.cell}
              >
                <View style={[styles.day, isSelected && styles.daySelected]}>
                  <Text style={[styles.dayText, isSelected && styles.dayTextSelected, isFuture && styles.dayTextFuture]}>
                    {Number(date.slice(8))}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: {
    ...StyleSheet.absoluteFill,
  },
  popover: {
    position: "absolute",
    top: 112,
    right: 16,
    width: 300,
    padding: 14,
    borderRadius: 20,
    backgroundColor: colors.card,
    shadowColor: colors.text,
    shadowOpacity: 0.18,
    shadowRadius: 25,
    shadowOffset: { width: 0, height: 18 },
  },
  head: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 4,
    paddingBottom: 10,
  },
  monthTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: colors.text,
  },
  monthArrows: {
    flexDirection: "row",
    gap: 14,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  cell: {
    width: `${100 / 7}%`,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
  },
  weekday: {
    height: 24,
    fontSize: 11,
    fontWeight: "600",
    textAlign: "center",
    color: colors.textTertiary,
  },
  day: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  daySelected: {
    backgroundColor: colors.accent,
  },
  dayText: {
    fontSize: 15,
    color: colors.text,
    fontVariant: ["tabular-nums"],
  },
  dayTextSelected: {
    fontWeight: "600",
    color: colors.card,
  },
  dayTextFuture: {
    color: colors.textTertiary,
    opacity: 0.5,
  },
});
