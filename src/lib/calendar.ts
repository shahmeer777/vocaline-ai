import type { Business } from "./business";
import { scheduleFor, mentionedDay } from "./schedule";

// Store Central wall-clock slots. All demo businesses operate in daylight hours.
const pad = (n: number) => String(n).padStart(2, "0");
export function centralNow() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Chicago",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const p = Object.fromEntries(parts.map((item) => [item.type, item.value]));
  return p.year + "-" + p.month + "-" + p.day + "T" + p.hour + ":" + p.minute;
}
export function shiftDay(day: string, n: number) {
  const d = new Date(day + "T12:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export function displayDay(day: string) {
  return new Date(day.slice(0, 10) + "T12:00Z").toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}
export function displayTime(slot: string) {
  const h = Number(slot.slice(11, 13));
  return (
    (h % 12 || 12) +
    (slot.endsWith(":00") ? "" : slot.slice(13)) +
    (h < 12 ? " AM" : " PM")
  );
}
export const displaySlot = (slot: string) =>
  displayDay(slot) + " at " + displayTime(slot) + " Central";
export function resolveDay(text: string, now = centralNow()) {
  const today = now.slice(0, 10);
  const day = mentionedDay(text)?.toLowerCase();
  if (!day) return;
  if (day === "today") return today;
  if (day === "tomorrow") return shiftDay(today, 1);
  const name = day.split(" ").at(-1)!;
  const offset = Array.from({ length: 7 }, (_, i) => i).find((i) =>
    displayDay(shiftDay(today, i)).toLowerCase().startsWith(name),
  );
  if (offset === undefined) return;
  return shiftDay(today, offset === 0 && !day.startsWith("this ") ? 7 : offset);
}
export function resolveSlot(text: string) {
  const day = resolveDay(text);
  if (!day) return;
  if (/\bnoon\b/i.test(text)) return day + "T12:00";
  const m = text.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i);
  if (!m) return;
  const h = (Number(m[1]) % 12) + (m[3].toLowerCase() === "pm" ? 12 : 0);
  return day + "T" + pad(h) + ":" + (m[2] || "00");
}
export function slotsFor(b: Business, day: string) {
  const { working, start, end } = scheduleFor(b);
  if (!working.includes(displayDay(day).split(",")[0])) return [];
  return Array.from(
    { length: (end - start) * 2 },
    (_, i) =>
      day + "T" + pad(start + Math.floor(i / 2)) + (i % 2 ? ":30" : ":00"),
  );
}
export type Appointment = {
  id: string;
  business: string;
  name: string;
  phone: string;
  service: string;
  slot: string;
  cancelled: number;
};
