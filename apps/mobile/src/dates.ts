import { type LogDate, addDays } from "@plate/shared";

const weekdayAbbreviations = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const monthAbbreviations = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// A day as the date header shows it: "Wed 23 Dec".
export function formatDayLabel(date: LogDate): string {
  const [year, month, day] = date.split("-").map(Number);
  const parsed = new Date(year ?? 0, (month ?? 1) - 1, day ?? 1);
  return `${weekdayAbbreviations[parsed.getDay()]} ${parsed.getDate()} ${monthAbbreviations[parsed.getMonth()]}`;
}

const fullWeekdayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

// The title of a day on Today: "Today", "Yesterday", or its weekday, "Monday".
export function formatDayTitle(date: LogDate, today: LogDate): string {
  if (date === today) return "Today";
  if (date === addDays(today, -1)) return "Yesterday";
  const [year, month, day] = date.split("-").map(Number);
  return fullWeekdayNames[new Date(year ?? 0, (month ?? 1) - 1, day ?? 1).getDay()] ?? "";
}

const fullMonthNames = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

// A month as the calendar's head shows it: "December 2026"; `month` from 1 to 12.
export function formatMonthTitle(year: number, month: number): string {
  return `${fullMonthNames[month - 1]} ${year}`;
}

// The local time of a moment, as hours and minutes: "8:12", "14:05".
export function formatLoggedTime(isoTimestamp: string): string {
  const time = new Date(isoTimestamp);
  return `${time.getHours()}:${String(time.getMinutes()).padStart(2, "0")}`;
}
