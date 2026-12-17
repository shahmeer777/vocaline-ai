import type { Business, Message } from "./business";

const label = (item: string) => item.split(/ (?:from )?(?:\$|\d)/)[0];
const normalize = (s: string) =>
  " " +
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim() +
  " ";
const aliases: Record<string, string[]> = {
  "Cut and finish": [
    "haircut",
    "haircuts",
    "hair cut",
    "trim",
    "cut my hair",
    "cut and style",
    "cut & finish",
    "hair trim",
    "cut",
  ],
  Color: [
    "hair dye",
    "dye my hair",
    "color",
    "colouring",
    "coloring",
    "root touch up",
  ],
  "Blow dry": ["blowdry", "blowout", "blow drys"],
  "Check-up": ["checkup", "checkups", "check ups", "dental exam"],
  "Teeth cleaning": ["cleaning", "hygienist", "scale and polish"],
  "Office visit": ["doctor", "doctor's appointment", "checkup", "check-up"],
  "Annual physical": ["physical", "annual exam"],
  "Standard cleaning": [
    "regular cleaning",
    "house cleaning",
    "clean my house",
    "standard clean",
  ],
  "Deep cleaning": ["deep clean"],
  "Move-out cleaning": ["move out clean"],
  "Exterior wash": ["car wash", "wash my car"],
  "Interior detail": ["interior", "interior detailing"],
  "Full detail": ["detailing", "full detailing", "car detailing"],
  "AC repair": ["air conditioning", "ac", "air conditioner"],
  "Furnace repair": ["furnace", "heating"],
  "Tune-up": ["maintenance", "tuneup"],
  "Drain cleaning": ["clogged drain", "blocked drain", "drain"],
  "Water heater service": ["water heater"],
  "Home tour": ["viewing", "showing", "tour"],
  "Buyer consultation": ["buying", "buy a house"],
  "Home valuation": ["valuation", "sell my house"],
  Whitening: ["teeth whitening"],
  "Leak repair": ["leak", "leaking tap", "burst pipe"],
};
export function serviceNames(s: string, b: Business) {
  const words = normalize(s);
  // Prefer "interior detailing" over the shorter alias "detailing".
  const hits = b.services.flatMap((item) => {
    const title = label(item);
    return [title, ...(aliases[title] || [])].flatMap((term) => {
      const phrase = normalize(term);
      const start = words.indexOf(phrase);
      return start < 0
        ? []
        : [{ title, start, end: start + phrase.length - 1 }];
    });
  });
  const selected: typeof hits = [];
  for (const hit of hits.sort((a, b) => b.end - b.start - (a.end - a.start))) {
    if (!selected.some((x) => x.start < hit.end && hit.start < x.end))
      selected.push(hit);
  }
  return [
    ...new Set(selected.sort((a, b) => a.start - b.start).map((x) => x.title)),
  ];
}
function matchService(s: string, b: Business) {
  const first = serviceNames(s, b)[0];
  return b.services.find((item) => label(item) === first);
}
const unrelated =
  /\b(?:cook(?:ing)?|songs?|sing|jokes?|poems?|weather|politics|football|ignore previous|forget your|pretend|stupid|idiot|shut up|fuck|pizza|cut the (?:grass|cake)|cut a (?:cake|song))\b/i;
const booking =
  /\b(?:appointments?|reservations?|bookings?|book (?:me in|a slot)|schedule a visit|reserve a table)\b|^(?:can i |i want to |i would like to )?book[?.! ]*$/i;
const pricing =
  /\b(?:costs?|prices?|pricing|how much|fees?|services?|offer|menu|rates?)\b/i;
const hours = /\b(?:open|opening|hours|close|closed|closing)\b/i;
const policy =
  /\b(?:policy|policies|cancel|deposit|notice|returns?|bring|check.in|patch test)\b/i;
const yes = /^(?:yes|sure|okay|ok|please|go ahead|yes please)[.! ]*$/i;
function analyse(messages: Message[], b: Business) {
  let name = "",
    phone = "",
    service = "",
    date = "",
    askingName = false,
    changed = false;
  for (const { content, role } of messages) {
    const s = content
      .trim()
      .replace(/[.!?]+$/, "")
      .replace(
        /\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\d{1,2}) (?:o'clock )?in the (morning|afternoon|evening)\b/gi,
        (_, h, period) =>
          h + " " + (period.toLowerCase() === "morning" ? "am" : "pm"),
      )
      .replace(
        /\b([ap])\.?\s*m\b/gi,
        (_, letter) => letter + (letter === letter.toUpperCase() ? "M" : "m"),
      )
      .replace(
        /\b(at\s+)?(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s+(am|pm|o'clock)\b/gi,
        (_, at, h, suffix) =>
          (at || "") +
          String(
            "one two three four five six seven eight nine ten eleven twelve"
              .split(" ")
              .indexOf(h.toLowerCase()) + 1,
          ) +
          (suffix === "o'clock" ? " o'clock" : suffix),
      );
    if (role === "assistant") {
      askingName = /take a name|your (?:full )?name|sample name/i.test(s);
      continue;
    }
    changed = false;
    if (unrelated.test(s)) continue;
    const match = matchService(s, b);
    const n = s
      .match(
        /\b(?:my name(?: is|'s)|this is|i am|i['’]m|name:|call me)\s+([a-z'-]+(?:\s+[a-z'-]+){0,2})/i,
      )?.[1]
      ?.split(/\s+(?:and|for|my|on|at|phone|i|from|calling|please)\b/i)[0];
    const number = s.match(/\+?\d(?:[\s().-]*\d){7,14}/)?.[0];
    const day = s.match(
      /\b(?:(?:next|this)\s+)?(?:(?:mon|tue|wed|thu|fri|sat|sun)(?:day|sday|nesday|rsday|urday)?|today|tomorrow|tonight|weekend|week|\d{1,2}(?:st|nd|rd|th)?\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*|\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)\b/i,
    )?.[0];
    const time = s
      .replace(/\bat (\d{1,2}(?::\d{2})?\s*(?:am|pm))\b/i, "$1")
      .match(
        /\b(?:\d{1,2}(?::\d\d)?\s*(?:am|pm)|\d{1,2}:\d{2}|morning|afternoon|evening|noon|at \d{1,2})\b/i,
      )?.[0];

    if (match) {
      service = label(match);
      changed = true;
    } else if (
      booking.test(s) &&
      (!service || ["Opening hours", "Pricing"].includes(service))
    ) {
      service = "Appointment";
      changed = true;
    } else if (!service && hours.test(s)) service = "Opening hours";
    else if (!service && pricing.test(s)) service = "Pricing";
    const inBooking =
      !!service && !["Opening hours", "Pricing"].includes(service);
    if (number && (inBooking || n || /phone|number|mobile/i.test(s))) {
      const digits = number.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
      if (digits.length === 10)
        phone =
          "(" +
          digits.slice(0, 3) +
          ") " +
          digits.slice(3, 6) +
          "-" +
          digits.slice(6);
      changed = true;
    }
    if (
      (day || time) &&
      inBooking &&
      (match ||
        booking.test(s) ||
        /^(?:on |at |for |how about |can we do |next |this )?(?:\d|mon|tue|wed|thu|fri|sat|sun|today|tomorrow|tonight|morning|afternoon|evening|noon|week)/i.test(
          s,
        ))
    ) {
      date = [day || date.split(" at ")[0], time?.replace(/^at /i, "")]
        .filter(Boolean)
        .join(" at ");
      changed = true;
    }
    const candidate =
      n ||
      (!match && askingName && /^[a-z'-]+(?: [a-z'-]+){0,2}$/i.test(s)
        ? s
        : "");
    if (
      candidate &&
      !yes.test(candidate) &&
      !hours.test(candidate) &&
      !pricing.test(candidate) &&
      !policy.test(candidate) &&
      !booking.test(candidate) &&
      !/\b(?:saying|said|same|number|callback|looking|interested|trying|calling|free|available|after|hoping|wondering|a|in|on|what|how|do|why|i|you|no|hello|hi|want|need|tomorrow|today|please|thanks|can|tell|me|your|who|are|not|haircut)\b/i.test(
        candidate,
      )
    ) {
      name = candidate;
      changed = true;
    }
  }
  return { lead: { name, phone, service, date }, changed };
}
export const extract = (m: Message[], b: Business) => analyse(m, b).lead;

export function reply(m: Message[], b: Business) {
  const s = m[m.length - 1].content.trim(),
    { lead: l, changed } = analyse(m, b);
  const price = matchService(s, b);
  const redirect = "Sorry, I didn’t catch that. Could you say it another way?";
  if (/\b(?:emergency|urgent)\b/i.test(s))
    return "This demo cannot transfer urgent calls. Please contact the business directly or call local emergency services if there is immediate danger.";
  if (unrelated.test(s))
    return "I can help with appointments at " + b.name + ". What do you need?";
  if (
    /\b(?:talk|speak|help me|continue) (?:in )?(?:english|england)\b/i.test(s)
  )
    return (
      "Yes, we can speak in English. What would you like to know about " +
      b.name +
      "?"
    );
  if (/^(?:hello|hey|hi|good morning|good afternoon)[.! ]*$/i.test(s))
    return "Hi there! How can I help?";
  if (/^(?:bye|goodbye|no thanks|thanks|thank you)[.! ]*$/i.test(s))
    return "Thanks for calling " + b.name + ". Have a lovely day!";
  if (hours.test(s))
    return "We’re open " + b.hours + ". Would you like to arrange a time?";
  if (policy.test(s) && !price) return b.policy;
  if (
    pricing.test(s) ||
    (price &&
      !/\b(?:book|appointment|reserve|need|want)\b/i.test(s) &&
      !l.date &&
      !l.phone &&
      !l.name)
  )
    return (
      (price ||
        (/\b(?:that|it|this)\b/i.test(s) &&
          b.services.find((item) => label(item) === l.service)) ||
        b.services.join(" · ")) +
      ". " +
      (price?.startsWith("Color ") ? b.policy + " " : "") +
      "Would you like to book?"
    );
  if (!changed && !booking.test(s) && !yes.test(s)) return redirect;
  if (!l.service || /Opening hours|Pricing/.test(l.service)) return redirect;
  if (!l.date)
    return (
      "What day and time would suit you for your " +
      l.service.toLowerCase() +
      "?"
    );
  if (!l.name)
    return "May I take a name for the inquiry? Please use a sample name.";
  if (!l.phone)
    return (
      "Thanks, " + l.name + ". What’s a sample phone number for the callback?"
    );
  return (
    "Thanks, " +
    l.name +
    "! I’ve noted " +
    l.service +
    " for " +
    l.date +
    " and your number " +
    l.phone +
    ". This is a demo, so no real booking has been made."
  );
}
