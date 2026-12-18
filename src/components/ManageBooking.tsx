"use client";
import { useState, useEffect } from "react";
import { calendarRequest } from "../lib/booking-client";
import {
  centralNow,
  displayTime,
  displaySlot,
  shiftDay,
} from "../lib/calendar";
import "./manage.css";
export default function ManageBooking({
  id,
  slot,
  token,
  adminRef,
  secret,
  onChange,
}: {
  id: number;
  slot: string;
  token?: string;
  adminRef?: string;
  secret?: string;
  onChange: (slot: string, cancelled: number) => void;
}) {
  const today = centralNow().slice(0, 10);
  const [day, pick] = useState(
    slot.slice(0, 10) < today ? today : slot.slice(0, 10),
  );
  const [editing, edit] = useState(false),
    [choices, show] = useState<string[]>([]),
    [selected, select] = useState(""),
    [error, note] = useState(""),
    [busy, wait] = useState(false);
  useEffect(() => {
    if (!editing) return;
    const c = new AbortController();
    show([]);
    select("");
    note("");
    wait(true);
    calendarRequest({ action: "availability", day, id }, "", c.signal)
      .then((r) => {
        if (!c.signal.aborted) show(r.slots);
      })
      .catch(() => {
        if (!c.signal.aborted)
          note("Couldn’t load times. Choose another date or retry.");
      })
      .finally(() => {
        if (!c.signal.aborted) wait(false);
      });
    return () => c.abort();
  }, [day, editing, id]);
  async function change(action: "move" | "cancel") {
    if (
      action === "cancel" &&
      !confirm("Cancel the demo appointment for " + displaySlot(slot) + "?")
    )
      return;
    wait(true);
    note("");
    try {
      await calendarRequest(
        { id, action, previous: slot, token, ref: adminRef, slot: selected },
        secret,
      );
      edit(false);
      onChange(
        action === "move" ? selected : slot,
        Number(action === "cancel"),
      );
    } catch {
      note("Change not confirmed. Refresh the schedule and try again.");
    } finally {
      wait(false);
    }
  }
  return (
    <div className="manageVisit">
      {editing ? (
        <>
          <label>
            New date
            <input
              type="date"
              min={today}
              max={shiftDay(today, 365)}
              value={day}
              onChange={(e) => {
                if (e.target.value) pick(e.target.value);
              }}
            />
          </label>
          <label>
            Central time
            <select value={selected} onChange={(e) => select(e.target.value)}>
              <option value="">
                {busy
                  ? "Checking…"
                  : choices.length
                    ? "Choose time"
                    : "No openings"}
              </option>
              {choices.map((s) => (
                <option key={s} value={s}>
                  {displayTime(s)}
                </option>
              ))}
            </select>
          </label>
          <button disabled={busy || !selected} onClick={() => change("move")}>
            Save time
          </button>
          <button disabled={busy} onClick={() => edit(false)}>
            Back
          </button>
        </>
      ) : (
        <>
          <button disabled={busy} onClick={() => edit(true)}>
            Reschedule
          </button>
          <button
            disabled={busy}
            className="cancelVisit"
            onClick={() => change("cancel")}
          >
            Cancel appointment
          </button>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
