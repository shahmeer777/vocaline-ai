import type { Business } from "./business";

// The demo can take preferences during opening hours. It has no live calendar.
const weekdays = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];
export function scheduleFor(b: Business) {
  const [days, hours] = b.hours.split(", ");
  const [first, last] = days.split("–");
  const [open, close] = hours.split(" to ");
  const start = parseInt(open);
  const end = parseInt(close) + 12;
  const working =
    days === "Daily"
      ? weekdays
      : weekdays.slice(weekdays.indexOf(first), weekdays.indexOf(last) + 1);
  return { days, hours, start, end, working };
}

export function mentionedDay(input: string) {
  return input.match(
    /\b(?:(?:next|this) )?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|today)\b/i,
  )?.[0];
}

export function closedDay(input: string, b: Business) {
  const day = mentionedDay(input);
  if (!day) return;
  let index = weekdays.findIndex((w) =>
    day.toLowerCase().endsWith(w.toLowerCase()),
  );
  if (index < 0) {
    const today = new Intl.DateTimeFormat("en-US", {
      weekday: "long",
      timeZone: "America/Chicago",
    }).format(new Date());
    index =
      (weekdays.indexOf(today) + (day.toLowerCase() === "tomorrow" ? 1 : 0)) %
      7;
  }
  if (!scheduleFor(b).working.includes(weekdays[index])) return weekdays[index];
}

export function asksSchedule(text: string) {
  if (
    /\b(?:how long|duration|how much|price|cost|time does .* take|what time (?:is|was) my|what time did i)\b/i.test(
      text,
    )
  )
    return false;
  return (
    /\b(?:what|which|tell me|know|give me|show me|about|your|any|available|have|see|check|need|want|are there)\b.*\b(?:time(?:s| slots?)?|timings?|slots?|openings?|availability|days|hours|your schedule|appointments? available)\b/i.test(
      text,
    ) ||
    /\b(?:when (?:can|could|are|do|would) (?:i|we|you) (?:book|come|open|close|fit|see|schedule)|are you open|do you (?:open|close)|what's available|earliest|latest|opening hours|business hours|free slots?|appointment times|available appointments?|available times|days are you open|do you have (?:any )?appointments? (?:on|today|tomorrow|this|next)|when are you (?:free|available))\b/i.test(
      text,
    ) ||
    (/\b(?:available|availability|openings?|slots?)\b/i.test(text) &&
      /\b(?:book|appointment|today|tomorrow|morning|afternoon|evening|when|you|there)\b/i.test(
        text,
      )) ||
    /^(?:times|timings|hours|availability|what about (?:the )?(?:morning|afternoon|evening))$/i.test(
      text,
    )
  );
}

export function clockAt(hour: number, minutes = "") {
  return (hour % 12 || 12) + minutes + (hour < 12 ? " AM" : " PM");
}

export function suggestedTimes(input: string, b: Business) {
  const { start, end } = scheduleFor(b);
  if (/\btoday\b/i.test(input)) {
    const now = Number(
      new Intl.DateTimeFormat("en-US", {
        hour: "numeric",
        hourCycle: "h23",
        timeZone: "America/Chicago",
      }).format(new Date()),
    );
    const earliest = Math.max(start, now + 1);
    return [earliest, earliest + 1].filter((h) => h < end);
  }
  if (/\b(?:morning|earliest|early)\b/i.test(input)) return [start, start + 1];
  if (/\b(?:last|latest|late|evening)\b/i.test(input))
    return [end - 2, end - 1];
  if (/\bafternoon\b/i.test(input)) return [13, 15];
  return [10, 14];
}

// Resolve "at three" only when exactly one interpretation is in business hours.
export function clockPreference(text: string, b: Business) {
  const match = text.match(
    /(?:^|\b(?:at|around|about|prefer|take|do|make it|for|say|tomorrow|today|\w+day) )(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)(:\d\d)?(?: o'clock)?(?:\s*([ap])\.?m\.?)?(?=$|[, ]+(?:please|works|is fine|would work|on|tomorrow|today|\w+day|in the|for me)\b)/i,
  );
  if (!match) return;
  const number =
    Number(match[1]) ||
    "zero one two three four five six seven eight nine ten eleven twelve"
      .split(" ")
      .indexOf(match[1].toLowerCase());
  const period =
    match[3]?.toLowerCase() ||
    (/\bmorning\b/i.test(text)
      ? "a"
      : /\b(?:afternoon|evening)\b/i.test(text)
        ? "p"
        : "");
  if (number < 0 || number > 23 || (period && number > 12)) return;
  if (period)
    return clockAt((number % 12) + (period === "p" ? 12 : 0), match[2]);
  if (number > 12) return clockAt(number, match[2]);
  const { start, end } = scheduleFor(b);
  const possible = [number % 12, (number % 12) + 12].filter(
    (h) => h >= start && h < end,
  );
  if (possible.length === 1) return clockAt(possible[0], match[2]);
}
