import { expect, it } from "vitest";
import { getWorkClock } from "@/server/work-day";

it("cambia de día a medianoche en Costa Rica, incluso al cambiar el año", () => {
  expect(getWorkClock(new Date("2027-01-01T05:59:59.500Z"))).toEqual({ workDay: "2026-12-31", refreshInMs: 500 });
  expect(getWorkClock(new Date("2027-01-01T06:00:00Z"))).toEqual({ workDay: "2027-01-01", refreshInMs: 86400000 });
});

it("usa la hora de corte del bar si se cambia después", () => {
  expect(getWorkClock(new Date("2026-11-27T10:59:00Z"), "05:00")).toEqual({ workDay: "2026-11-26", refreshInMs: 60000 });
  expect(getWorkClock(new Date("2026-11-27T11:00:00Z"), "05:00").workDay).toBe("2026-11-27");
});
