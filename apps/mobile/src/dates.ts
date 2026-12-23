import type { LogDate } from "@plate/shared";

const weekdayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// A day as the date header shows it: "Wed 23 Dec".
export function formatDayLabel(date: LogDate): string {
  const [year, month, day] = date.split("-").map(Number);
  const parsed = new Date(year ?? 0, (month ?? 1) - 1, day ?? 1);
  return `${weekdayNames[parsed.getDay()]} ${parsed.getDate()} ${monthNames[parsed.getMonth()]}`;
}
