import type { Business } from "./business";
import {
  centralNow,
  displayDay,
  displaySlot,
  displayTime,
  resolveDay,
  resolveSlot,
  shiftDay,
  slotsFor,
} from "./calendar";
import { readyToSave, type Review } from "./confirmation";

export async function calendarRequest(
  body: object,
  secret = "",
  signal?: AbortSignal,
) {
  const r = await fetch("/api/appointments", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-training-key": secret },
    body: JSON.stringify(body),
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(10000)])
      : AbortSignal.timeout(10000),
  });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}
const available = async (
  b: Business,
  day: string,
  signal: AbortSignal,
): Promise<string[]> =>
  (await calendarRequest({ action: "availability", id: b.id, day }, "", signal))
    .slots;

export async function calendarTurn(
  b: Business,
  input: string,
  turn: {
    review: Review;
    answer: string;
    checkOpenings?: boolean;
    checkTime?: boolean;
  },
  token: string,
  signal: AbortSignal,
) {
  const review = turn.review;
  const details = review.details;
  function retry(answer: string) {
    review.complete = false;
    review.pending = undefined;
    review.asking = "date";
    delete review.confirmed.date;
    details.date = "";
    review.suggestions = undefined;
    review.offeredDay = undefined;
    turn.answer = answer;
  }
  try {
    if (review.suggestions?.length && turn.checkOpenings) {
      const explicitDay = resolveDay(input);
      let day =
        explicitDay || resolveDay(details.date) || centralNow().slice(0, 10);
      let slots: string[] = [];
      for (let n = 0; n < 8; n++) {
        if (slotsFor(b, day).length) slots = await available(b, day, signal);
        if (slots.length || explicitDay || n === 7) break;
        day = shiftDay(day, 1);
      }
      if (!slots.length) {
        review.suggestions = undefined;
        turn.answer =
          "I don’t see an opening " +
          (explicitDay ? "on " + displayDay(day) : "in the next week") +
          ". Which other day would work?";
        return;
      }
      const choices = review.suggestions
        .map((t) => slots.find((s) => displayTime(s) === t))
        .filter((s): s is string => !!s);
      const options = [...new Set([...choices, ...slots])].slice(0, 2).sort();
      review.suggestions = options.map(displayTime);
      review.offeredDay = day;
      if (!review.confirmed.date)
        details.date =
          day === centralNow().slice(0, 10)
            ? "Today"
            : displayDay(day).split(",")[0];
      turn.answer =
        "On " +
        displayDay(day) +
        ", I can offer " +
        review.suggestions.join(" or ") +
        " Central time. " +
        (options.length === 2 ? "Which works better?" : "Does that work?");
      return;
    }
    const final = review.complete && readyToSave(review);
    if (!final && !turn.checkTime) return;
    const resolved = resolveSlot(details.date);
    const slot =
      resolved && review.offeredDay
        ? review.offeredDay + resolved.slice(10)
        : resolved;
    if (!slot) {
      retry(
        "What weekday and exact time would you like, for example Tuesday at 10 AM?",
      );
      return;
    }
    if (final) {
      await calendarRequest(
        { action: "book", id: b.id, token, slot, ...details },
        "",
        signal,
      );
      turn.answer =
        "Thanks, " +
        details.name +
        ". Your appointment for " +
        details.service.toLowerCase() +
        " is confirmed on our demo calendar for " +
        displaySlot(slot) +
        ".";
      return slot;
    }
    const slots = await available(b, slot.slice(0, 10), signal);
    if (!slots.includes(slot)) {
      const alternatives = slots.slice(0, 2).map(displayTime);
      retry(
        "That time isn’t available. " +
          (alternatives.length
            ? "On " +
              displayDay(slot) +
              ", I can offer " +
              alternatives.join(" or ") +
              " Central time. Which works for you?"
            : "Which other day works for you?"),
      );
      if (alternatives.length) {
        review.offeredDay = slot.slice(0, 10);
        details.date =
          review.offeredDay === centralNow().slice(0, 10)
            ? "Today"
            : displayDay(slot).split(",")[0];
        review.suggestions = alternatives;
      }
    } else {
      review.offeredDay = slot.slice(0, 10);
      turn.answer = displaySlot(slot) + ". Does that time work for you?";
    }
  } catch (e) {
    if (signal.aborted) return;
    if (e instanceof Error && ["409", "422"].includes(e.message)) {
      retry(
        "That time isn’t available anymore. What other day and time would work?",
      );
    } else if (review.complete) {
      review.complete = false;
      review.pending = "date";
      delete review.confirmed.date;
      turn.answer =
        "I couldn’t verify the reservation. Would you like me to retry the same time?";
    } else {
      review.suggestions = undefined;
      turn.answer =
        "I can’t check the calendar right now. Could you ask me again in a moment?";
    }
  }
}
