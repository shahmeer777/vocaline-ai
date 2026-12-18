"use client";
import { useEffect, useState } from "react";
import { AudioLines, ChevronLeft, ChevronRight, RefreshCw } from "lucide-react";
import { businesses } from "../../lib/business";
import { calendarRequest } from "../../lib/booking-client";
import {
  centralNow,
  displayDay,
  displayTime,
  shiftDay,
  slotsFor,
  type Appointment,
} from "../../lib/calendar";
import ManageBooking from "../../components/ManageBooking";
import "./style.css";

export default function Calendar() {
  const [today, setToday] = useState(""),
    [day, pick] = useState(""),
    [id, choose] = useState(0);
  const [secret, setSecret] = useState(""),
    [locked, lock] = useState(false),
    [key, type] = useState("");
  const [rows, show] = useState<Appointment[]>([]),
    [now, setNow] = useState(""),
    [busy, wait] = useState(true),
    [error, note] = useState(""),
    [revision, refresh] = useState(0),
    [notice, announce] = useState("");
  useEffect(() => {
    const d = centralNow().slice(0, 10);
    setToday(d);
    pick(d);
  }, []);
  const start = day
    ? shiftDay(day, -((new Date(day + "T12:00Z").getUTCDay() + 6) % 7))
    : "";
  useEffect(() => {
    if (!start) return;
    const c = new AbortController();
    wait(true);
    note("");
    show([]);
    calendarRequest({ action: "list", id, day: start }, secret, c.signal)
      .then((r) => {
        if (c.signal.aborted) return;
        show(r.rows);
        setNow(r.now);
        lock(false);
        type("");
      })
      .catch((e) => {
        if (c.signal.aborted) return;
        if (e.message === "401") {
          lock(true);
          note(secret ? "Check your training key." : "");
        } else note("Calendar unavailable. Please retry.");
      })
      .finally(() => {
        if (!c.signal.aborted) wait(false);
      });
    return () => c.abort();
  }, [id, start, secret, revision]);
  const b = businesses[id];
  const visits = rows.filter((r) => r.slot.startsWith(day));
  const week = start
    ? Array.from({ length: 7 }, (_, i) => shiftDay(start, i))
    : [];
  const active = rows.filter((r) => !r.cancelled);
  return (
    <main className="agenda">
      <div className="agendaTop">
        <a href="/">
          <AudioLines /> VocaLine AI
        </a>
        <a href="/training">Training</a>
      </div>
      <div className="agendaTitle">
        <h1>Appointments</h1>
        <select
          aria-label="Business"
          value={id}
          onChange={(e) => {
            choose(+e.target.value);
            announce("");
          }}
        >
          {businesses.map((x) => (
            <option value={x.id} key={x.id}>
              {x.name}
            </option>
          ))}
        </select>
      </div>
      {locked ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setSecret(key);
            refresh((v) => v + 1);
          }}
        >
          <label>
            Training key
            <input
              type="password"
              required
              autoComplete="current-password"
              value={key}
              onChange={(e) => type(e.target.value)}
            />
          </label>
          <button disabled={busy}>Unlock calendar</button>
        </form>
      ) : (
        <>
          <div className="agendaTools">
            <button
              aria-label="Previous week"
              onClick={() => pick(shiftDay(day, -7))}
            >
              <ChevronLeft />
            </button>
            <button onClick={() => pick(today)}>Today</button>
            <button
              aria-label="Next week"
              onClick={() => pick(shiftDay(day, 7))}
            >
              <ChevronRight />
            </button>
            <input
              type="date"
              aria-label="Go to date"
              value={day}
              onChange={(e) => {
                if (e.target.value) pick(e.target.value);
              }}
            />
            <button
              aria-label="Refresh calendar"
              onClick={() => refresh((v) => v + 1)}
            >
              <RefreshCw size={18} />
            </button>
            <span>Central time · 30 min per visit</span>
          </div>
          <div className="week">
            {week.map((d) => {
              const n = active.filter((r) => r.slot.startsWith(d)).length;
              return (
                <button
                  key={d}
                  aria-pressed={day === d}
                  onClick={() => pick(d)}
                >
                  <span>{displayDay(d).slice(0, 3)}</span>
                  <strong>{Number(d.slice(8))}</strong>
                  <small>
                    {n ? n + " booked" : slotsFor(b, d).length ? "—" : "Closed"}
                  </small>
                </button>
              );
            })}
          </div>
          {busy ? (
            <p>Checking calendar…</p>
          ) : (
            !error &&
            day && (
              <>
                <div className="agendaTitle">
                  <h2>{displayDay(day)}</h2>
                  <span>{active.length} booked this week</span>
                </div>
                <div className="agendaBody">
                  <div>
                    {!visits.length && <p>No appointments for this day.</p>}
                    {visits.map((r) => (
                      <article key={r.id + r.slot}>
                        <strong>
                          {displayTime(r.slot)} · {r.name}
                        </strong>
                        <p>
                          {r.service} · {r.phone}
                        </p>
                        {r.cancelled ? (
                          <del>Cancelled</del>
                        ) : (
                          <ManageBooking
                            id={id}
                            adminRef={r.id}
                            secret={secret}
                            slot={r.slot}
                            onChange={(slot, cancelled) => {
                              announce(
                                cancelled
                                  ? "Appointment cancelled."
                                  : "Moved to " +
                                      displayDay(slot) +
                                      " at " +
                                      displayTime(slot) +
                                      ".",
                              );
                              pick(slot.slice(0, 10));
                              refresh((v) => v + 1);
                            }}
                          />
                        )}
                      </article>
                    ))}
                  </div>
                  <aside>
                    <h3>Open times</h3>
                    <p>{b.hours}</p>
                    <div>
                      {slotsFor(b, day)
                        .filter(
                          (s) => s > now && !active.some((r) => r.slot === s),
                        )
                        .map((s) => (
                          <span key={s}>{displayTime(s)}</span>
                        ))}
                    </div>
                  </aside>
                </div>
              </>
            )
          )}
        </>
      )}
      <p role="status">{error || notice}</p>
    </main>
  );
}
