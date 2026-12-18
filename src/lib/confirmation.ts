import { extract, serviceNames } from "./chat";
import {
  asksSchedule,
  clockAt,
  clockPreference,
  closedDay,
  mentionedDay,
  scheduleFor,
  suggestedTimes,
} from "./schedule";
import type { Business, Message } from "./business";

const fields = ["name", "phone", "service", "date"] as const;
type Field = (typeof fields)[number];
type Details = Record<Field, string>;
export type Review = {
  offeredDay?: string;
  suggestions?: string[];
  services: string[];
  missingService?: boolean;
  details: Details;
  confirmed: Partial<Record<Field, string>>;
  pending?: Field;
  proposedSpelling?: string;
  asking?: Field;
  booking: boolean;
  complete: boolean;
};
export function emptyReview(): Review {
  return {
    services: [],
    details: { name: "", phone: "", service: "", date: "" },
    confirmed: {},
    booking: false,
    complete: false,
  };
}
const ask = {
  name: "What name should I put that under?",
  phone: "What callback number should I use?",
  service: "Which service would you like?",
  date: "What day and time would you prefer?",
};
function readBack(field: Field, value: string) {
  switch (field) {
    case "name":
      return (
        "I have " +
        value +
        ", spelled " +
        value
          .split(/\s+/)
          .map((word) => Array.from(word.toUpperCase()).join(", "))
          .join(". ") +
        ". Is that right?"
      );
    case "phone":
      return (
        "Your number is " +
        value.replace(/\D/g, "").split("").join(", ") +
        ". Is that correct?"
      );
    case "service":
      return "You’d like " + value.toLowerCase() + ". Is that right?";
    case "date":
      return value + ". Does that time work for you?";
  }
}
const affirmative =
  /^(?:(?:yes|yep|yeah|yup|correct|right|sure|ok(?:ay)?|good|perfect|please|go ahead|that'?s (?:correct|right|good|fine)|it'?s (?:good|correct|right|fine)|sounds good|exactly|absolutely|confirmed|thank you|thanks|you got it|that works)\b[\s,.!?-]*)+$/i;
const negative =
  /^(?:no|nope|wrong|incorrect|not right|that'?s (?:wrong|not right|incorrect))\b/i;
function confirmsPending(response: string, field: Field, business: Business) {
  // Percentages alone can be a quote or a number. Only accept the ambiguous
  // speech transcript as an answer to a service read-back.
  const text = response
    .toLowerCase()
    .replace(
      /\b(?:100\s*(?:%|percent\b)|(?:one |a )?hundred percent\b)/g,
      " absolutely ",
    )
    .replace(/[.,!?\s—-]+/g, " ")
    .trim();
  if (field === "service" && text === "we have absolutely") return true;
  if (affirmative.test(text) && !/^(?:thanks|please|thank you)$/.test(text))
    return true;
  // Keep corrections, new details and uncertainty out of the emphatic-yes path.
  if (
    /\d|\b(?:no|not|never|nope|wrong|incorrect|actually|except|instead|but|wait|maybe|unsure|change|cancel|stop|don't|isn't|wasn't|meant|rather|only|add|also|or|if|unless|name|phone|number|time|date)\b/.test(
      text,
    ) ||
    serviceNames(text, business).length ||
    day.test(text) ||
    time.test(text)
  )
    return false;
  const parts = text.split(" ");
  const positive = /^(?:yes|yeah|yep|yup|correct|absolutely)$/;
  const complaint =
    /\b(?:why (?:do|are)|what (?:the \w+ )?are you|i (?:already )?(?:said|told you)|keep asking|asking me again|for the (?:last|third|second) time|how many times)\b/;
  return (
    complaint.test(text) &&
    ((positive.test(parts[0]) && positive.test(parts.at(-1)!)) ||
      /^(?:i (?:already )?said |i told you )(?:yes|yeah|yep|correct)$/.test(
        text,
      ))
  );
}
const day =
  /\b(mon|tue|wed|thu|fri|sat|sun|today|tomorrow|tonight|week|\d+\/|\d+ (?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec))/i;
const time =
  /\b(?:\d{1,2}(?::\d\d)?\s*(?:am|pm)|\d{1,2}:\d{2}|morning|afternoon|evening|noon|at \d{1,2})\b/i;
function outsideHours(date: string, business: Business) {
  const limits = business.hours.matchAll(/(\d+) (AM|PM)/gi);
  const [open, close] = Array.from(
    limits,
    (m) => ((Number(m[1]) % 12) + (m[2] === "PM" ? 12 : 0)) * 60,
  );
  const clock =
    date.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i) ??
    date.match(/\b(\d{1,2}):(\d{2})\b/);
  if (!clock) return false;
  const [, hour, minute = "0", period] = clock;
  if (+minute >= 60 || (period && (+hour > 12 || +hour < 1))) return true;
  const minutes =
    60 *
      (period
        ? (+hour % 12) + (period.toLowerCase() === "pm" ? 12 : 0)
        : +hour) +
    Number(minute);
  return minutes < open || minutes >= close;
}
function spelling(input: string) {
  const letters = input
    .replace(/^(?:it'?s |spelled |my name is )/i, "")
    .replace(/\b([a-z]) (?:as in|for) [a-z]+\b/gi, "$1");
  if (!/^[a-z](?:[\s,.-]+[a-z]){1,24}$/i.test(letters)) return "";
  return (
    letters[0].toUpperCase() +
    letters
      .slice(1)
      .replace(/[^a-z]/gi, "")
      .toLowerCase()
  );
}

function plausibleName(value: string) {
  return (
    /^[\p{L}][\p{L}\p{M}'-]*(?: [\p{L}][\p{L}\p{M}'-]*){0,3}$/u.test(value) &&
    !noOrFiller(value) &&
    !affirmative.test(value) &&
    !/\b(?:same|number|phone|callback|saying|said|told|already|calling|speaking|asking|trying|looking|want|need|please|correct|wrong|right|first|last|surname|spelled|spelling|name|the|it|my|your|this|that|what|how|is|and|but|not|yeah|good|fine|great|doing|happy|here|ready|from|for|booking|appointment|today|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i.test(
      value,
    )
  );
}

function statusReply(review: Review) {
  const { details, pending, asking } = review;
  if (review.complete && readyToSave(review))
    return (
      "Your demo request for " +
      details.service.toLowerCase() +
      " is saved for " +
      details.date +
      ". No real appointment was booked."
    );
  if (!review.booking)
    return "There’s no booking in this conversation yet. What would you like to schedule?";
  if (pending) return "Not yet. " + readBack(pending, details[pending]);
  return (
    "Not yet. " +
    (asking ? ask[asking] : "We still have a few details to check.")
  );
}
function clarify(previous: Review, last: string) {
  const field = previous.pending || previous.asking;
  if (previous.pending === "service" && previous.details.service) {
    if (last.startsWith("Just checking,"))
      return {
        review: previous,
        answer:
          "I’m sorry I missed that. I still have " +
          previous.details.service.toLowerCase() +
          " on your request. Would you like to keep it or change it?",
      };
    return {
      review: previous,
      answer:
        "Just checking, did you mean " +
        previous.details.service.toLowerCase() +
        "?",
    };
  }
  const retry = last.includes("didn’t catch") || last.includes("didn’t get");
  const answer = retry
    ? "We can come back to that. What would you like to do next?"
    : field === "name"
      ? "Sorry, I didn’t catch the spelling. Could you spell the first or last name for me?"
      : field === "phone"
        ? "Sorry, I didn’t get the number. Could you say it a few digits at a time?"
        : field === "date"
          ? "Sorry, I didn’t catch that. Which day and time did you mean?"
          : field === "service"
            ? "Sorry, I didn’t catch which service you meant. Could you repeat it?"
            : "Sorry, I didn’t catch that. Could you say it again?";
  return { review: { ...previous, pending: undefined, asking: field }, answer };
}
const statusQuestion =
  /\b(?:am i|are we|is (?:my|our|the|it|that|this)|did (?:you|it|we)|have (?:you|i|we)|has (?:my|the)|do (?:i|we|you) have|check (?:my|our|the|if|whether)|tell me (?:if|whether)|what(?:'s| is) the status)\b.*\b(?:book(?:ed|ing)?|on (?:the )?books?|scheduled|confirmed|reserved|saved|appointment|reservation|went through|go through|all set)\b|\b(?:booking status|booked or not|did it go through|am i all set|are we all set)\b/i;
function spelledParts(text: string) {
  const normalized = text
    .replace(/\b([a-z]) (?:as in|for) ([a-z]+)\b/gi, (all, letter, word) =>
      letter.toLowerCase() === word[0].toLowerCase() ? letter : all,
    )
    .replace(/[–—]/g, "-")
    .replace(/\b(?:space|next word)\b/gi, " / ");
  return Array.from(
    normalized.matchAll(/\b[a-z](?:[\s,.-]+[a-z]){1,29}\b/gi),
    (m) => spelling(m[0]),
  ).filter(Boolean);
}
function replacePart(current: string, part: "first" | "last", letters: string) {
  const words = current.split(" ");
  if (part === "first") words[0] = letters;
  else if (words.length === 1) words.push(letters);
  else words[words.length - 1] = letters;
  return words.join(" ");
}
function nameFromTurn(
  text: string,
  cleaned: string,
  current: string,
  expected: boolean,
) {
  // Accept explicit corrections anywhere, but never treat conversational "I'm ..."
  // as a replacement for a name the caller already supplied.
  const label = text.match(
    /\b(?:my name is|my name's|call me|change my name to|put it under)\s+(.+)/i,
  )?.[1];
  const part = text.match(
    /\b(first name|last name|surname|family name)\s+(?:is|should be|to)\s+(.+)/i,
  );
  const words = current.split(" ");
  if (part && current) {
    const value = part[2].split(/[,!.?]|\s+(?:and|not|instead)\b/i)[0].trim();
    if (!plausibleName(value)) return "";
    if (part[1].toLowerCase() === "first name") words[0] = value;
    else words[Math.max(1, words.length - 1)] = value;
    return words.join(" ");
  }
  const intro = !current
    ? cleaned.match(
        /^(?:(?:well|hello|hey|hi|okay|so|um|uh|yes)[,!\s]+)*(?:i'm|i am|this is)\s+(.+)/i,
      )?.[1]
    : undefined;
  const candidate = (label || intro)
    ?.split(/[,!.?]|\s+(?:and|for|my|on|at|phone|i|from|calling|please)\b/i)[0]
    .trim();
  if (candidate)
    return spelling(candidate) || (plausibleName(candidate) ? candidate : "");
  if (!expected) return "";
  if (
    current &&
    !/^(?:no|actually|it's|i meant|sorry|change it to)\b/i.test(text)
  )
    return "";
  return spelling(cleaned) || (plausibleName(cleaned) ? cleaned : "");
}
export function readyToSave(review: Review) {
  return (
    review.booking &&
    !review.missingService &&
    plausibleName(review.details.name) &&
    fields.every(
      (field) =>
        !!review.details[field] &&
        review.confirmed[field] === review.details[field],
    )
  );
}
export function reviewTurn(
  previous: Review,
  raw: string,
  business: Business,
  last: string,
) {
  const next: Review = {
    ...previous,
    details: { ...previous.details },
    confirmed: { ...previous.confirmed },
  };
  const { details, confirmed } = next;
  let input = raw
    .trim()
    .replaceAll("’", "'")
    .replace(/[.!?]+$/, "");
  if (previous.suggestions) {
    const option = input.match(
      /^(?:i(?:'ll| will)? (?:take|prefer|want) |the |let's do )*(first|earlier|second|later|last)(?: one| option| time)?(?:,? please)?$/i,
    );
    if (option) {
      const choice =
        previous.suggestions[/first|earlier/i.test(option[1]) ? 0 : 1];
      if (!choice)
        return {
          review: previous,
          answer: "What time would you prefer instead?",
        };
      input = choice;
    }
  }
  if (
    /\b(?:what (?:have i|did i) (?:already )?(?:tell|told|give|given|ask|asked) you|what do you (?:know|remember|have) (?:about me|so far|for me)|what (?:have you|do you have) (?:got|written down)|read (?:it|that|everything) back|recap|summari[sz]e (?:my|the|this))\b/i.test(
      input,
    )
  ) {
    const summary = [
      details.name && "the name " + details.name,
      details.service && details.service.toLowerCase(),
      details.date && "a preference for " + details.date,
      details.phone &&
        "a callback number ending in " +
          details.phone.slice(-4).split("").join(" "),
    ].filter(Boolean);
    return {
      review: previous,
      answer: summary.length
        ? "So far I have " +
          new Intl.ListFormat("en-US").format(summary) +
          "." +
          (previous.complete ? " Your demo request was saved." : "")
        : "I don’t have any appointment details from you yet.",
    };
  }
  const wantsBooking =
    /\b(?:book|schedule|reserve|make an appointment)\b/i.test(input) &&
    !/\b(?:cancel|don't|do not|not ready|can't)\b/i.test(input);
  if (
    /^(?:what(?:'s| is) the (?:current )?time|what time is it)(?: there| now| right now)?$/i.test(
      input,
    )
  ) {
    const current = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Chicago",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date());
    return {
      review: previous,
      answer: "It’s " + current + " Central time here.",
    };
  }
  if (
    /\b(?:what (?:time|day|date) (?:is|was) my|what (?:time|day|date) did (?:i|we)|when is my|remind me (?:of|about) my)\b/i.test(
      input,
    )
  ) {
    return {
      review: previous,
      answer: details.date
        ? "Your " +
          (previous.complete ? "demo request" : "preferred time") +
          " is " +
          details.date +
          "."
        : "We haven’t picked a time yet. We’re open " +
          business.hours +
          " Central time.",
    };
  }
  if (
    /\b(?:what(?:'s| is) my name|do you (?:know|remember) my name|who am i)\b/i.test(
      input,
    ) &&
    !/\b(?:talking|speaking)\b/i.test(input)
  )
    return {
      review: previous,
      answer: details.name
        ? "I have your name as " + details.name + "."
        : "I don’t have your name yet.",
    };
  const scheduleQuestion =
    asksSchedule(input) && !/^what are your hours$/i.test(input);
  if (scheduleQuestion) {
    const { hours } = scheduleFor(business);
    const requestedDay = mentionedDay(input);
    const closed = closedDay(input, business);
    const services = serviceNames(input, business);
    const requested =
      wantsBooking ||
      /\b(?:appointments?|slots?|openings?|availability|available|bookings?|earliest|latest)\b/i.test(
        input,
      );
    if (!previous.complete && requested) {
      next.booking = true;
      if (services.length && !details.service) {
        next.services = services;
        details.service = new Intl.ListFormat("en-US").format(services);
      }
      if (requestedDay && !closed && !details.date) details.date = requestedDay;
      if (!next.pending && !details.date) next.asking = "date";
    }
    next.suggestions = undefined;
    if (closed)
      return {
        review: next,
        answer:
          "We’re closed on " +
          closed +
          "s. We’re open " +
          business.hours +
          " Central time.",
      };
    const opening =
      "We’re open " +
      (requestedDay ? requestedDay + " from " + hours : business.hours) +
      " Central time.";
    if (
      !requested &&
      (!previous.booking || /\b(?:hours|open|close)\b/i.test(input))
    )
      return { review: next, answer: opening };
    if (previous.complete)
      return {
        review: previous,
        answer: opening + " Your demo request is for " + details.date + ".",
      };
    next.suggestions = suggestedTimes(input + " " + details.date, business).map(
      (h) => clockAt(h),
    );
    if (!next.suggestions.length)
      return {
        review: next,
        answer: opening + " Would another day work for you?",
      };
    const [a, b] = next.suggestions;
    const purpose = details.service
      ? " for " + details.service.toLowerCase()
      : "";
    return {
      review: next,
      checkOpenings: true,
      answer:
        opening +
        " I can’t see live openings. Would you like to request " +
        a +
        (b ? " or " + b : "") +
        purpose +
        "?",
    };
  }
  // Policy and preparation questions can mention a service without requesting it.
  if (
    /^(?:how (?:do|can) (?:i|we) (?:make an appointment|book|schedule)|is this a real (?:booking|appointment)|what (?:should|do|can) (?:i|we) bring\b.*|can (?:i|we) (?:tour|view) .* (?:remotely|online|virtually))$/i.test(
      input,
    )
  )
    return { review: previous, answer: "" };
  if (statusQuestion.test(input) && !/^can (?:i|we) book/i.test(input))
    return { review: previous, answer: statusReply(previous) };
  if (
    /^(?:sorry|pardon|excuse me|huh|what|um+|uh+|hmm+|i don't understand|i don't know|not sure|can you repeat that|say that again)$/i.test(
      input,
    )
  ) {
    if (/repeat|again/i.test(input) && previous.pending)
      return {
        review: previous,
        answer: readBack(previous.pending, details[previous.pending]),
      };
    return clarify(previous, last);
  }
  if (
    /^(?:(?:hi|hey|hello)[, !]+)?how (?:are you|are you doing|is it going|are things)(?: today| doing today)?$/i.test(
      input,
    )
  ) {
    return {
      review: { ...previous, pending: undefined },
      answer: "I’m doing well, thanks for asking! How’s your day going?",
    };
  }
  const pending = previous.pending;
  // A side question is not a correction to the field currently being collected.
  if (
    !wantsBooking &&
    !/\b(?:change|instead|make it|move it|correct|reschedule|cancel|how about|what about)\b/i.test(
      input,
    ) &&
    /^(?:(?:well|actually|first|okay|wait|sorry|also|and|but)[, ]+)*(?:why|where|how much|how long|what (?:is|are|does|do|should|if)|do you|does|is there|can you (?:tell|explain)|can i (?:ask|bring|pay)|tell me about|are there)\b/i.test(
      input,
    )
  ) {
    return { review: previous, answer: "" };
  }
  const response = input.replace(/^(?:(?:oh|ah|uh|um|well)[,\s]+)+/i, "");
  const yes =
    (!!pending && confirmsPending(response, pending, business)) ||
    (affirmative.test(response) &&
      !/^(?:thanks|please|thank you)$/i.test(response)) ||
    (pending === "service" &&
      previous.services.length === 2 &&
      /^(?:(?:yes|yeah|yep|correct)[, ]+)?both(?: of them)?(?:,? please)?$/i.test(
        response,
      ));
  const no = negative.test(input);
  const question =
    !/\b(?:book|schedule|reserve)\b/i.test(input) &&
    (/\b(?:how much|prices?|costs?|hours|open|policy|what services|insurance|why|what does|how long)\b/i.test(
      input,
    ) ||
      /^(?:do you|does|is there|tell me|how much|can you explain|what is|what are)\b/i.test(
        input,
      ));
  const context: Message[] = [];
  if (previous.booking)
    context.push({ role: "user", content: "Book an appointment" });
  const cleaned = input.replace(
    /^(?:(?:no|nope|actually|sorry|wait|instead|i meant|make it|change it to|it'?s|that'?s wrong)[, ]+)+/i,
    "",
  );
  const digits = [
    "zero",
    "one",
    "two",
    "three",
    "four",
    "five",
    "six",
    "seven",
    "eight",
    "nine",
  ];
  const sentence = cleaned.replace(
    /\b(?:(?:zero|oh|one|two|three|four|five|six|seven|eight|nine)[\s,-]*){8,15}\b/gi,
    (group) =>
      group
        .toLowerCase()
        .match(/[a-z]+/g)!
        .map((w) => (w === "oh" ? 0 : digits.indexOf(w)))
        .join(""),
  );
  const found = extract(
    [...context, { role: "user", content: sentence }],
    business,
  );
  const mentioned =
    found.service &&
    !["Pricing", "Opening hours", "Appointment"].includes(found.service)
      ? serviceNames(sentence, business)
      : [];
  const realService = mentioned.length > 0;
  const both = /\bboth\b|\b(?:two|2) services\b/i.test(input);
  const additive =
    /\b(?:also|as well|too|add|plus|along with|in addition|together)\b|^and\b/i.test(
      input,
    );
  const replace = /\b(?:only|just|instead|replace|switch|rather than)\b/i.test(
    input,
  );
  const remove = /\b(?:remove|drop|skip|without|don't want|cancel)\b/i.test(
    input,
  );
  const nameExpected =
    pending === "name" ||
    previous.asking === "name" ||
    /your (?:full )?name|take a name/i.test(last);
  let changed = false;
  function set(field: Field, value: string) {
    if (!value || details[field].toLowerCase() === value.toLowerCase()) return;
    details[field] = value;
    if (field === "name") next.proposedSpelling = undefined;
    delete confirmed[field];
    changed = true;
  }
  if (
    /^(cancel (?:it|my request|the appointment)|never mind|nevermind|start over)$/i.test(
      input,
    )
  )
    return {
      review: emptyReview(),
      answer: "I’ve cleared this practice request.",
    };

  const spelled = spelledParts(input);
  const target = /\b(?:last|second|family|surname)\b/i.test(input)
    ? "last"
    : /\b(?:first|given)\b/i.test(input)
      ? "first"
      : undefined;
  const correcting =
    !!spelling(input) ||
    nameExpected ||
    !!target ||
    /\b(?:spell\w*|my name|should be|i said|as in)\b/i.test(input);
  let spelledName = "";
  if (
    previous.proposedSpelling &&
    target &&
    !spelled.length &&
    /^(?:the |my |it.s (?:the )?)?(?:first|last|family|given|second|surname)(?: name| one)?$/i.test(
      input,
    )
  ) {
    spelledName = replacePart(details.name, target, previous.proposedSpelling);
  } else if (spelled.length && correcting) {
    const letters = spelled.at(-1)!;
    const words = details.name.split(" ");
    const surname = words.at(-1)!;
    if (
      spelled.length > 1 &&
      /\b(?:space|next word|last name|surname)\b/i.test(input)
    )
      spelledName = spelled.join(" ");
    else if (!details.name) spelledName = letters;
    else if (
      /\b(?:ends with|ending|not|instead of)\b/i.test(input) &&
      letters.length < surname.length &&
      !target &&
      !/\b(?:should be|spelled)\b/i.test(input)
    ) {
      spelledName = replacePart(
        details.name,
        "last",
        surname.slice(0, -letters.length) + letters.toLowerCase(),
      );
    } else if (target) spelledName = replacePart(details.name, target, letters);
    else if (words.length === 1) spelledName = letters;
    else if (
      input.toLowerCase().includes(words[0].toLowerCase()) ||
      /\b(?:should be|last name|surname)\b/i.test(input)
    )
      spelledName = replacePart(details.name, "last", letters);
    else {
      const choices = words
        .map((word, index) => ({ word, index }))
        .filter(
          ({ word }) => word[0].toLowerCase() === letters[0].toLowerCase(),
        );
      if (choices.length === 1) {
        words[choices[0].index] = letters;
        spelledName = words.join(" ");
      } else {
        next.proposedSpelling = letters;
        next.pending = undefined;
        next.asking = "name";
        next.complete = false;
        delete confirmed.name;
        return {
          review: next,
          answer:
            "I heard " +
            letters.toUpperCase().split("").join(", ") +
            ". Is that the first or last name?",
        };
      }
    }
  }
  if (spelledName) {
    if (!plausibleName(spelledName)) return clarify(previous, last);
    next.proposedSpelling = undefined;
    set("name", spelledName);
    next.pending = "name";
    next.asking = undefined;
    next.complete = false;
    delete confirmed.name;
    return { review: next, answer: readBack("name", spelledName) };
  }
  if (previous.proposedSpelling && !target && !/my name is/i.test(input)) {
    if (no)
      return {
        review: { ...previous, proposedSpelling: undefined },
        answer: "Okay, what’s the full name?",
      };
    return {
      review: previous,
      answer:
        "Should I use " +
        previous.proposedSpelling +
        " for your first name or your last name?",
    };
  }
  const sameNumber =
    /\bsame (?:phone |callback )?number\b|\b(?:number|phone) (?:i|which|that)\b|^(?:yes,? |yeah,? )?(?:it's |the )?same$/i.test(
      input,
    );
  if (
    sameNumber &&
    details.phone &&
    !/\d/.test(input) &&
    pending !== "phone" &&
    !next.complete &&
    !no
  ) {
    next.pending = "phone";
    next.asking = undefined;
    return { review: next, answer: readBack("phone", details.phone) };
  }
  if (
    sameNumber &&
    !/\d/.test(input) &&
    !details.phone &&
    (previous.asking === "phone" || /number/i.test(input))
  ) {
    next.pending = undefined;
    next.asking = "phone";
    return {
      review: next,
      answer: last.includes("caller ID")
        ? "You can type a fictional number like 202-555-0142 instead. In a voice call, select Wait until I press Send to type it."
        : "I don’t have a number on file, and this demo can’t see caller ID. Could you read me the full number?",
    };
  }
  const keepOne =
    previous.missingService &&
    /^(?:no,? )?(?:just|only) (?:that|one|the first)(?: one)?$/i.test(input);
  if (previous.missingService && !realService && !question && !keepOne) {
    return {
      review: previous,
      answer:
        "Which other service should I add to " +
        details.service.toLowerCase() +
        "?",
    };
  }
  if (
    (yes ||
      (sameNumber &&
        pending === "phone" &&
        /^(?:yes|yeah|correct)\b/i.test(input) &&
        !no &&
        !/\d|\b(?:but|not|wrong)\b/i.test(input))) &&
    pending
  ) {
    confirmed[pending] = details[pending];
    changed = true;
  } else if (!yes) {
    if (!question) {
      if (realService || keepOne || (both && previous.services.length)) {
        const prior = previous.services;
        const union = (list: string[]) => [...new Set([...prior, ...list])];
        let selected = mentioned;
        if (remove) selected = prior.filter((s) => !mentioned.includes(s));
        else if (!mentioned.length) selected = prior;
        else if (
          !replace &&
          (additive ||
            (previous.missingService && mentioned.length === 1) ||
            (both &&
              mentioned.length === 1 &&
              !/\b(?:two|2) services\b/i.test(input)))
        )
          selected = union(mentioned);
        const excluded = input.match(
          /\b(?:instead of|rather than|not)\s+(.+)/i,
        );
        if (excluded && mentioned.length > 1) {
          const omit = serviceNames(excluded[1], business);
          selected = mentioned.filter((s) => !omit.includes(s));
        }
        if (!selected.length) {
          next.services = [];
          next.missingService = false;
          details.service = "";
          delete confirmed.service;
          next.asking = "service";
          next.pending = undefined;
          next.complete = false;
          return { review: next, answer: ask.service };
        }
        next.services = selected;
        set("service", new Intl.ListFormat("en-US").format(selected));
        next.booking = true;
        next.complete = false;
        changed = true;
        const parts = input.split(/\s+(?:and|plus)\s+(?!\d)/i);
        const tail = parts.at(-1)!;
        const unknownExtra =
          parts.length > 1 &&
          !!serviceNames(parts.slice(0, -1).join(" "), business).length &&
          !serviceNames(tail, business).length &&
          !/^(?:finish|style)\b/i.test(tail) &&
          !/^(?:i |my |please|then|book|schedule|that|it|the same|a time|for |at |on |\d|yes|both|nothing else|that's all)/i.test(
            tail,
          ) &&
          !day.test(tail) &&
          !time.test(tail);
        next.missingService =
          (both && selected.length < 2 && !replace) ||
          (unknownExtra && !remove);
        if (next.missingService) {
          delete confirmed.service;
          next.pending = undefined;
          next.asking = "service";
          return {
            review: next,
            answer:
              "I caught " +
              details.service.toLowerCase() +
              ", but I missed the other service. What else would you like?",
          };
        }
      }
      const expectingPhone = previous.asking === "phone" || pending === "phone";
      const phone =
        sentence.match(/(?:\+|plus\s+)?\d(?:[\s().-]*\d){7,}/i)?.[0] ||
        found.phone ||
        (expectingPhone && /^[\d\s+().-]+$/.test(sentence) ? sentence : "");
      const number = phone.replace(/\D/g, "");
      const international = /^(?:\+|plus)/i.test(phone);
      if (international && /^[1-9]\d{7,14}$/.test(number))
        set("phone", "+" + number);
      else if (!international && /^[2-9]\d{2}[2-9]\d{6}$/.test(number))
        set("phone", number.replace(/(\d{3})(\d{3})(\d{4})/, "($1) $2-$3"));
      else if (!international && /^(?!00)\d{11,15}$/.test(number))
        set("phone", number);
      else if (number && expectingPhone) {
        details.phone = "";
        delete confirmed.phone;
        next.pending = undefined;
        next.asking = "phone";
        return {
          review: next,
          answer:
            "Could you repeat the full number with the area code? For an international number, say plus and the country code.",
        };
      }
      const name = nameFromTurn(
        input,
        cleaned,
        details.name,
        nameExpected && !realService,
      );
      if (name && plausibleName(name)) set("name", name);
      else if (nameExpected && /\b[a-z](?:[ ,.-]+[a-z]){2,}\b/i.test(input)) {
        next.pending = undefined;
        next.asking = "name";
        return {
          review: next,
          answer:
            "Which part should I change? Say first name or last name, then spell it for me.",
        };
      }
      let date =
        found.date ||
        (previous.booking
          ? extract(
              [{ role: "user", content: "Book an appointment " + sentence }],
              business,
            ).date
          : "");
      if (previous.booking || wantsBooking || realService) {
        const inferred = clockPreference(sentence, business);
        if (
          inferred &&
          !/\d\s*[ap]\.?m\b/i.test(sentence) &&
          !/\b(?:morning|afternoon|evening)\b/i.test(sentence)
        ) {
          const when = mentionedDay(sentence);
          date = when ? when + " at " + inferred : inferred;
        }
      }
      if (date) {
        if (day.test(date)) next.offeredDay = undefined;
        next.suggestions = undefined;
        const oldDay = details.date.split(" at ")[0];
        if (!day.test(date) && day.test(oldDay))
          set("date", oldDay + " at " + date.replace(/^at /i, ""));
        else if (day.test(date) && !time.test(date) && time.test(details.date))
          set("date", date + " at " + details.date.split(" at ").at(-1));
        else set("date", date);
      }
      if (
        (realService ||
          /\b(?:book|schedule|appointment|reserve)\b/i.test(input)) &&
        !/\b(?:cancel|don't|do not)\b/i.test(input)
      )
        next.booking = true;
    }
    if (no && pending && !changed) {
      if (pending === "date") next.offeredDay = undefined;
      if (pending === "service") next.services = [];
      details[pending] = "";
      delete confirmed[pending];
      next.pending = undefined;
      next.asking = pending;
      next.complete = false;
      return { review: next, answer: ask[pending] };
    }
  }
  if (
    !next.booking &&
    yes &&
    /like to book|arrange a time|schedule an appointment/i.test(last)
  )
    next.booking = true;
  if (!changed && !next.booking && !pending && !next.asking)
    return { review: next, answer: "" };
  if (question && !changed) return { review: next, answer: "" };
  if (!changed && !pending && !next.asking && previous.complete)
    return { review: next, answer: "" };
  if (!changed && !yes && !no && (pending || previous.asking) && !question) {
    if (/^(?:repeat|one more time|what was that)$/i.test(input) && pending)
      return { review: previous, answer: readBack(pending, details[pending]) };
    if (
      /^(?:can|could|would|do|is|why|what|when|where|how|does|will|are|tell me)\b/i.test(
        input,
      )
    )
      return { review: previous, answer: "" };
    if (!(wantsBooking && details.service && !previous.complete))
      return clarify(previous, last);
  }
  next.pending = next.asking = undefined;
  next.complete = false;
  const order =
    !previous.details.service &&
    realService &&
    !details.phone &&
    !previous.asking &&
    !pending
      ? (["service", "name", "phone", "date"] as const)
      : fields;
  for (const field of order) {
    const value = details[field];
    if (!value || confirmed[field] === value) continue;
    if (field === "date") {
      const closed = closedDay(value, business);
      if (closed) {
        details.date = value.split(" at ")[1] ?? "";
        next.asking = "date";
        return {
          review: next,
          answer:
            "We’re closed on " +
            closed +
            "s. We’re open " +
            business.hours +
            " Central time. Which day works for you?",
        };
      }
    }
    if (field === "date" && outsideHours(value, business)) {
      const dayOnly = value.split(/\s+at\s+/i)[0];
      details.date = day.test(dayOnly) && !time.test(dayOnly) ? dayOnly : "";
      next.asking = "date";
      return {
        review: next,
        answer:
          "That’s outside our hours. We’re open " +
          business.hours +
          " Central time. What time would work for you?",
      };
    }
    if (field === "date" && (!day.test(value) || !time.test(value))) {
      next.asking = "date";
      return {
        review: next,
        answer: day.test(value)
          ? "What time on " +
            value +
            "? We’re open " +
            scheduleFor(business).hours +
            " Central time."
          : "What day would you like for " + value + "?",
      };
    }
    next.pending = field;
    return {
      review: next,
      checkTime: field === "date",
      answer: readBack(field, value),
    };
  }
  if (!next.booking)
    return {
      review: next,
      answer: pending ? "Thanks. How can I help you?" : "",
    };
  for (const field of ["service", "date", "name", "phone"] as const) {
    if (!details[field]) {
      next.asking = field;
      const hours = "We’re open " + business.hours + " Central time. ";
      return {
        review: next,
        answer:
          (field === "date" || (field === "service" && !details.date)
            ? hours
            : "") + ask[field],
      };
    }
  }
  if (!readyToSave(next)) {
    next.asking = "name";
    next.complete = false;
    return { review: next, answer: ask.name };
  }
  next.complete = true;
  return {
    review: next,
    answer:
      "Thanks, " +
      details.name +
      ". Your practice request is saved. No real appointment was made.",
  };
}
function noOrFiller(s: string) {
  return (
    negative.test(s) ||
    /^(?:wait|stop|hold on|hang on|let me|repeat|sorry|actually|never mind|one second|not|it'?s|hello|hi|hey|uh|um|can|what|how|i|please|yes|yeah|okay|change|that|thanks)\b/i.test(
      s,
    )
  );
}
