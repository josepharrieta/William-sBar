import type { WorkClock } from "@/lib/accounts";
import { BAR_TIME_ZONE } from "@/lib/constants";

const dayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: BAR_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
});
const minuteMs = 60000;
const dayMs = 24 * 60 * minuteMs;

export function getWorkClock(now: Date, cutoff: unknown = "00:00"): WorkClock {
  const time = typeof cutoff === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(cutoff) ? cutoff : "00:00";
  const cutoffMs = (Number(time.slice(0, 2)) * 60 + Number(time.slice(3))) * minuteMs;
  const parts = Object.fromEntries(dayFormat.formatToParts(now).map(part => [part.type, Number(part.value)]));
  const { year = 0, month = 1, day = 1, hour = 0, minute = 0, second = 0 } = parts;
  const localMs = hour * 60 * minuteMs + minute * minuteMs + second * 1000 + now.getUTCMilliseconds();
  const elapsed = localMs - cutoffMs;
  const calendarDay = Date.UTC(year, month - 1, day) - (elapsed < 0 ? dayMs : 0);
  return { workDay: new Date(calendarDay).toISOString().slice(0, 10), refreshInMs: elapsed < 0 ? -elapsed : dayMs - elapsed };
}
