"use client";
import { useEffect, useState, useRef } from "react";
import {
  RotateCcw,
  ArrowUp,
  ChevronRight,
  Stethoscope,
  SprayCan,
  Car,
  Fan,
  Wrench,
  Scissors,
  House,
  Mic,
  MicOff,
  PhoneOff,
  Phone,
  MessageCircle,
  CalendarDays,
} from "lucide-react";
import { businesses, Business, Message, greeting } from "../lib/business";
import {
  emptyReview,
  readyToSave,
  reviewTurn,
  type Review,
} from "../lib/confirmation";
import { call, Config } from "../lib/voice";
import VoiceRibbon from "./VoiceRibbon";
import "./demo.css";
import ManageBooking from "./ManageBooking";
import { calendarRequest, calendarTurn } from "../lib/booking-client";
import { displaySlot } from "../lib/calendar";
function Tooth() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 4C8 2 3 2.5 3 8c0 3 2 4 2.6 8 .5 3 1.5 5 3 5 2 0 1-7 3.4-7s1.4 7 3.4 7c1.5 0 2.5-2 3-5C19 12 21 11 21 8c0-5.5-5-6-9-4Zm0 0 2 1" />
    </svg>
  );
}
const symbols = [
  Tooth,
  Stethoscope,
  SprayCan,
  Car,
  Fan,
  Wrench,
  Scissors,
  House,
];

type Booking = Review["details"] & {
  business: string;
  id: string;
  slot: string;
  businessId: number;
  cancelled?: number;
};
const storageKey = "vocaline.calendarBookings";
export default function Demo({ config }: { config: Config }) {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const latest = useRef<Booking[]>([]);
  const bookingDialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey) || "[]");
      if (Array.isArray(saved)) {
        latest.current = saved;
        setBookings(saved);
      }
    } catch {}
  }, []);
  function store(rows: Booking[]) {
    latest.current = rows;
    setBookings(rows);
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(rows));
    } catch {}
  }
  const [id, pick] = useState(0),
    [reset, restart] = useState(0);
  const Icon = symbols[id];
  return (
    <section id="demo">
      <div className="wrap">
        <div className="text-center">
          <h2>Meet your AI receptionist.</h2>
          <p>Choose an industry and try a live call.</p>
        </div>

        <div className="studio" id="industries">
          <div className="industries">
            <h3>Industries</h3>
            <div className="industryList">
              {businesses.map((b) => {
                const Symbol = symbols[b.id];
                return (
                  <button
                    key={b.id}
                    aria-pressed={id === b.id}
                    onClick={() => pick(b.id)}
                  >
                    <Symbol />
                    {b.type}
                    <ChevronRight />
                  </button>
                );
              })}
            </div>
            <label className="industryPicker">
              <Icon />
              <select
                aria-label="Choose industry"
                value={id}
                onChange={(e) => pick(Number(e.target.value))}
              >
                {businesses.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.type}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <Conversation
            key={id + ":" + reset}
            b={businesses[id]}
            config={config}
            bookings={bookings}
            record={(entry) =>
              store(
                [
                  entry,
                  ...latest.current.filter((row) => row.id !== entry.id),
                ].slice(0, 30),
              )
            }
            reset={() => restart(reset + 1)}
          />
        </div>
        <div className="studioFoot">
          {" "}
          <button
            className="bookingLink"
            onClick={() => {
              bookingDialog.current?.showModal();
              for (const entry of latest.current) {
                calendarRequest({
                  action: "status",
                  id: entry.businessId,
                  token: entry.id,
                })
                  .then((data) => {
                    store(
                      latest.current.map((row) =>
                        row.id === entry.id
                          ? { ...row, ...data, date: displaySlot(data.slot) }
                          : row,
                      ),
                    );
                  })
                  .catch(() => {});
              }
            }}
          >
            <CalendarDays size={17} />
            Appointment history ({bookings.length})
          </button>
          <dialog
            className="bookings"
            ref={bookingDialog}
            aria-label="Appointment history"
          >
            <div>
              <button
                className="close"
                aria-label="Close bookings"
                onClick={() => bookingDialog.current?.close()}
              >
                Close
              </button>
              <h2>Appointment history</h2>
              <p>
                Demo calendar bookings from this tab. Clearing history leaves
                the reservations in place.
              </p>
              {bookings.length === 0 ? (
                <p className="mt-5">
                  Give the receptionist a service, preferred time, sample name
                  and phone number to see a request here.
                </p>
              ) : (
                <>
                  {bookings.map((row) => (
                    <article key={row.id}>
                      <strong>{row.business}</strong>
                      <p>
                        {row.cancelled ? "Cancelled · " : ""}
                        {row.service} · {row.date}
                      </p>
                      <p>
                        {row.name} · {row.phone}
                      </p>
                      {!row.cancelled && (
                        <ManageBooking
                          key={row.slot}
                          id={row.businessId}
                          token={row.id}
                          slot={row.slot}
                          onChange={(slot, cancelled) =>
                            store(
                              latest.current.map((item) =>
                                item.id === row.id
                                  ? {
                                      ...item,
                                      slot,
                                      cancelled,
                                      date: displaySlot(slot),
                                    }
                                  : item,
                              ),
                            )
                          }
                        />
                      )}
                    </article>
                  ))}
                  <button className="mt-4 underline" onClick={() => store([])}>
                    Clear demo history
                  </button>
                </>
              )}
            </div>
          </dialog>
          <small>
            Demo only. Use fictional details. Voice clips may be sent to Groq.
            Reservations go to the shared demo calendar only.
          </small>
        </div>
      </div>
    </section>
  );
}
function Conversation({
  record,
  bookings,
  b,
  config,
  reset,
}: {
  record: (entry: Booking) => void;
  bookings: Booking[];
  b: Business;
  config: Config;
  reset: () => void;
}) {
  const reviewRef = useRef(emptyReview());
  const [review, setReview] = useState(reviewRef.current);
  const [chat, openChat] = useState(false);
  const [draft, preview] = useState(""),
    [manual, setManual] = useState(false),
    [active, live] = useState(false),
    [muted, mute] = useState(false),
    [status, note] = useState(""),
    [level, volume] = useState(0);
  const [messages, update] = useState<Message[]>([
      { role: "assistant", content: greeting(b) },
    ]),
    [text, type] = useState(""),
    [busy, wait] = useState(false);
  const session = useRef<ReturnType<typeof call> | null>(null),
    bookingId = useRef(""),
    history = useRef(messages),
    box = useRef<HTMLDivElement>(null),
    request = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      request.current?.abort();
      session.current?.stop();
    },
    [],
  );
  useEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [messages, active, chat]);
  function save(m: Message[]) {
    history.current = m;
    update(m);
  }
  function append(m: Message) {
    save([...history.current, m]);
  }
  async function send(input: string) {
    if (!input.trim() || request.current) return "";
    const c = new AbortController();
    request.current = c;
    const m: Message[] = [
      ...history.current,
      { role: "user", content: input.trim() },
    ];
    const wasComplete = reviewRef.current.complete;
    const turn = reviewTurn(
      reviewRef.current,
      input,
      b,
      history.current.at(-1)?.content || "",
    );
    type("");
    if (
      wasComplete &&
      !/\b(?:appointment|book\w*|scheduled|confirm\w*|cancel\w*|reschedule|change|move|saved|calendar|date|when|time|slot|visit|reservation|did it|start over|tomorrow)\b/i.test(
        input,
      )
    ) {
      turn.review = reviewRef.current;
      turn.answer = /^(?:thank you|thanks|bye|goodbye)[.! ]*$/i.test(input)
        ? "You’re welcome. Have a good day!"
        : "";
    } else if (wasComplete && bookingId.current) {
      turn.review = reviewRef.current;
      wait(true);
      try {
        const result = await calendarRequest(
          { action: "status", id: b.id, token: bookingId.current },
          "",
          c.signal,
        );
        turn.answer = result.cancelled
          ? "That demo appointment was cancelled. Start over to book another time."
          : "Your demo appointment is confirmed for " +
            displaySlot(result.slot) +
            ". You can change or cancel it in Appointment history.";
        if (result.cancelled) {
          turn.review = emptyReview();
          bookingId.current = "";
        } else
          turn.review = {
            ...turn.review,
            details: { ...turn.review.details, date: displaySlot(result.slot) },
          };
      } catch {
        turn.answer =
          "I can’t verify the appointment right now. Please try again.";
      }
      wait(false);
    } else if (!wasComplete) {
      bookingId.current ||= crypto.randomUUID();
      wait(true);
      const slot = await calendarTurn(
        b,
        input,
        turn,
        bookingId.current,
        c.signal,
      );
      if (c.signal.aborted) return "";
      wait(false);
      if (slot && readyToSave(turn.review)) {
        turn.review.details.date = displaySlot(slot);
        record({
          id: bookingId.current,
          businessId: b.id,
          business: b.name,
          slot,
          ...turn.review.details,
        });
      }
    }
    reviewRef.current = turn.review;
    setReview(turn.review);
    if (turn.answer) {
      request.current = null;
      save([...m, { role: "assistant", content: turn.answer }]);
      return turn.answer;
    }
    save(m);
    wait(true);
    let answer = "";
    try {
      const r = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: b.id,
          messages: m,
          preferences: {
            service: turn.review.details.service,
            date: turn.review.details.date,
            hasName: !!turn.review.details.name,
            hasPhone: !!turn.review.details.phone,
          },
        }),
        signal: c.signal,
      });
      if (!r.ok || !r.body) throw Error();
      const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        answer += value;
        save([...m, { role: "assistant", content: answer }]);
      }
    } catch {
      if (!c.signal.aborted) {
        answer = "Connection interrupted. Please try again.";
        save([...m, { role: "assistant", content: answer }]);
      }
    } finally {
      wait(false);
      request.current = null;
    }
    return answer;
  }
  function stop() {
    preview("");
    session.current?.stop();
    session.current = null;
    live(false);
    mute(false);
    volume(0);
    note("Call ended");
  }

  const [duration, setDuration] = useState(0);
  const connected = active && !/Ringing|Connecting/.test(status);
  useEffect(() => {
    if (!connected) return;
    const start = Date.now();
    const timer = setInterval(
      () => setDuration(Math.floor((Date.now() - start) / 1000)),
      1000,
    );
    return () => clearInterval(timer);
  }, [connected]);
  const lead = review.details;
  const requested =
    lead.service && !["Opening hours", "Pricing"].includes(lead.service);
  const saved = bookings.find((row) => row.id === bookingId.current);
  const complete = review.complete;
  const elapsed = [Math.floor(duration / 60), duration % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
  const fields = [
    ["Customer name", lead.name],
    ["Phone number", lead.phone],
    [
      review.services.length > 1 ? "Requested services" : "Requested service",
      requested ? lead.service : "",
    ],
    [
      complete ? "Appointment" : "Preferred appointment",
      saved?.date ?? lead.date,
    ],
    ["Call duration", active || duration ? elapsed : ""],
    [
      "Booking status",
      saved?.cancelled
        ? "Cancelled"
        : complete
          ? "Demo appointment confirmed"
          : review.missingService
            ? "Waiting for another service"
            : review.pending
              ? "Confirming " +
                {
                  date: "appointment",
                  service: review.services.length > 1 ? "services" : "service",
                  phone: "phone number",
                  name: "name",
                }[review.pending]
              : review.booking
                ? "Collecting details"
                : "No request yet",
    ],
  ];
  const state = muted ? "Muted" : status;
  function start() {
    setDuration(0);
    live(true);
    session.current = call(
      b,
      config,
      send,
      append,
      note,
      volume,
      stop,
      preview,
      manual,
      () =>
        reviewRef.current.pending === "name" ||
        reviewRef.current.asking === "name",
      status === "Call ended" || messages.length > 1,
    );
  }
  return (
    <>
      <div className={"conversation" + (active || chat ? " engaged" : "")}>
        <div className="agentTitle">
          <strong>{b.agent}</strong>
          <span>{b.name}</span>
        </div>
        {!chat && (
          <VoiceRibbon status={active ? state : ""} level={muted ? 0 : level} />
        )}
        {active && (
          <span className="callState" role="status">
            {state}
          </span>
        )}
        {(active || chat) && (
          <>
            {" "}
            <div className="messages" ref={box} role="log">
              {messages.map((m, i) => (
                <div key={i} className={m.role}>
                  {m.content}
                </div>
              ))}
              {busy && messages.at(-1)?.role === "user" && <span>…</span>}
            </div>
            {chat && !busy && (
              <div className="prompts">
                {(review.pending
                  ? ["Yes, that’s right", "No, that’s wrong"]
                  : review.asking === "service"
                    ? b.services
                        .map((item) => item.split(/ (?:from )?\$/)[0])
                        .filter(
                          (item) =>
                            !review.missingService ||
                            !review.services.includes(item),
                        )
                    : messages.length === 1
                      ? [
                          b.id === 0
                            ? "How much is a check-up?"
                            : "What services do you offer?",
                          "Book an appointment",
                          "Opening hours?",
                        ]
                      : [
                          ...(!lead.service ||
                          ["Pricing", "Opening hours"].includes(lead.service)
                            ? ["Book an appointment"]
                            : !lead.date
                              ? ["Tomorrow at 3pm"]
                              : !lead.name
                                ? ["My name is Alex Green"]
                                : !lead.phone
                                  ? ["(202) 555-0142"]
                                  : []),
                          "Opening hours?",
                          "What’s your policy?",
                        ]
                ).map((s) => (
                  <button key={s} onClick={() => send(s)}>
                    {s}
                  </button>
                ))}
              </div>
            )}
          </>
        )}
        {(chat || (active && status.includes("ype below"))) && (
          <form
            className="composer"
            onSubmit={async (e) => {
              e.preventDefault();
              const answer = await send(text);
              if (answer && active) void session.current?.say(answer);
            }}
          >
            <input
              aria-label="Message"
              placeholder="Type a message…"
              maxLength={500}
              value={text}
              onChange={(e) => type(e.target.value)}
            />
            <button disabled={busy || !text.trim()} aria-label="Send">
              <ArrowUp />
            </button>
          </form>
        )}
        {active ? (
          <>
            <div className="callActions">
              <button
                className="muteBtn"
                onClick={() => {
                  session.current?.mute(!muted);
                  mute(!muted);
                }}
              >
                {muted ? <MicOff /> : <Mic />}
                {muted ? "Unmute" : "Mute"}
              </button>
              <button className="endBtn" onClick={stop}>
                <PhoneOff />
                End call
              </button>
            </div>
            {!config.key &&
              !config.realtime &&
              !status.includes("ype below") && (
                <div className="voiceDraft">
                  <label>
                    <input
                      type="checkbox"
                      checked={manual}
                      onChange={(e) => {
                        setManual(e.target.checked);
                        session.current?.manual(e.target.checked);
                      }}
                    />{" "}
                    Wait until I press Send
                  </label>
                  {(draft || manual) && (
                    <div>
                      {manual ? (
                        <input
                          aria-label="Correct transcript"
                          className="correctTranscript"
                          value={draft}
                          onChange={(e) =>
                            session.current?.editDraft(e.target.value)
                          }
                        />
                      ) : (
                        <span>{draft}</span>
                      )}
                      <button
                        disabled={busy || muted || !draft.trim()}
                        onClick={() => session.current?.submit()}
                      >
                        Send
                      </button>
                    </div>
                  )}
                </div>
              )}
          </>
        ) : chat ? (
          <button className="switchMode" onClick={() => openChat(false)}>
            <Phone />
            Back to voice
          </button>
        ) : (
          <>
            {status === "Call ended" && <span role="status">Call ended</span>}
            <button className="startVoice" disabled={busy} onClick={start}>
              <Phone />
              Start voice call
            </button>
            <button className="switchMode" onClick={() => openChat(true)}>
              <MessageCircle />
              {messages.length > 1 ? "View conversation" : "Try text chat"}
            </button>
          </>
        )}
      </div>
      <aside className="liveSummary">
        <h3>Live call summary</h3>
        <small>Details captured during your call</small>
        <dl>
          {fields.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd
                key={label === "Call duration" ? label : value}
                className={value ? "filled" : ""}
              >
                {value || "—"}
              </dd>
            </div>
          ))}
        </dl>
        <button onClick={reset}>
          <RotateCcw size={15} />
          Start over
        </button>
      </aside>
    </>
  );
}
