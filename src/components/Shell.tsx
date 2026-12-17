"use client";
import { useRef, useState, useEffect } from "react";
import {
  ArrowUpRight,
  ArrowDown,
  Menu,
  X,
  Check,
  Play,
  Square,
} from "lucide-react";
import { audioSession, speak } from "../lib/voice";
export function Logo() {
  return (
    <a className="logo" href="#top" aria-label="VocaLine AI home">
      <svg
        width="40"
        height="44"
        viewBox="0 0 44 44"
        fill="none"
        stroke="currentColor"
        strokeWidth="3.6"
        strokeLinecap="round"
      >
        <path d="M2 25v-6m5 12V19a15 15 0 0130 0v12M12 35V19a10 10 0 0120 0v16M17 30V19a5 5 0 0110 0v11m-5-9v18m20-20v6" />
      </svg>
      <span>
        VocaLine <b>AI</b>
      </span>
    </a>
  );
}
const nav = [
  ["Solutions", "solutions"],
  ["Live Demo", "demo"],
  ["How It Works", "how"],
  ["Industries", "industries"],
  ["FAQ", "faq"],
];
export function Book() {
  return (
    <button
      className="btn"
      onClick={() =>
        document
          .querySelector<HTMLDialogElement>(
            "dialog[aria-label='Book a consultation']",
          )
          ?.showModal()
      }
    >
      Book a Consultation <ArrowUpRight size={18} />
    </button>
  );
}
export function Header() {
  const [open, toggle] = useState(false);
  return (
    <header>
      <div className="wrap flex items-center justify-between">
        <Logo />
        <nav className={open ? "open" : ""}>
          {nav.map(([title, id]) => (
            <a key={id} href={"#" + id} onClick={() => toggle(false)}>
              {title}
            </a>
          ))}
        </nav>
        <div
          className="flex items-center gap-3"
          onClick={() => open && toggle(false)}
        >
          <Book />
          <button
            aria-expanded={open}
            aria-label="Menu"
            className="menu"
            onClick={(e) => {
              e.stopPropagation();
              toggle(!open);
            }}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
    </header>
  );
}
export function Wave({
  active = false,
  level = 0,
}: {
  active?: boolean;
  level?: number;
}) {
  return (
    <span className={"wave " + (active ? "playing" : "")} aria-hidden>
      {Array.from({ length: 53 }, (_, i) => (
        <i
          key={i}
          style={{
            animationDelay: -(i % 7) * 0.13 + "s",
            height:
              Math.round(
                (4 + Math.abs(Math.sin(i * 3.9) * Math.cos(i * 0.29)) * 23) *
                  (1 + level),
              ) + "px",
          }}
        />
      ))}
    </span>
  );
}
export function HeroActions() {
  return (
    <>
      <div className="actions flex flex-wrap gap-3">
        <a className="btn" href="#demo">
          Try Live Demo <ArrowDown size={17} />
        </a>
        <Book />
      </div>
    </>
  );
}
export function Sample() {
  const [playing, set] = useState(false),
    [error, fail] = useState(false),
    controller = useRef<AbortController | null>(null),
    meter = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const hero = meter.current?.closest<HTMLElement>(".hero");
    if (!hero) return;
    const motion = matchMedia(
      "(prefers-reduced-motion: no-preference) and (pointer: fine)",
    );
    const move = (event: PointerEvent) => {
      if (!motion.matches || event.pointerType !== "mouse") return;
      const { top, height } = hero.getBoundingClientRect();
      const lift = (event.clientY - top) / height - 0.4;
      const side = event.clientX / window.innerWidth - 0.5;
      hero.style.setProperty("--left-y", lift * 21 + side * 13 + "px");
      hero.style.setProperty("--right-y", lift * 21 - side * 13 + "px");
    };
    const reset = () => {
      hero.style.removeProperty("--left-y");
      hero.style.removeProperty("--right-y");
    };
    const hide = () => {
      if (document.hidden) {
        controller.current?.abort();
        set(false);
      }
    };
    hero.addEventListener("pointermove", move);
    hero.addEventListener("pointerleave", reset);
    document.addEventListener("visibilitychange", hide);
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) {
        controller.current?.abort();
        set(false);
      }
    });
    observer.observe(hero);
    return () => {
      hero.removeEventListener("pointermove", move);
      hero.removeEventListener("pointerleave", reset);
      document.removeEventListener("visibilitychange", hide);
      observer.disconnect();
      controller.current?.abort();
    };
  }, []);
  return (
    <>
      <button
        className="sample"
        aria-pressed={playing}
        aria-label={playing ? "Stop sample" : "Hear a sample"}
        onClick={async () => {
          if (playing) {
            controller.current?.abort();
            set(false);
            return;
          }
          const c = new AbortController();
          controller.current = c;
          set(true);
          fail(false);
          const ok = await speak(
            "Hello, you’ve reached Field and Stem. I’m Rose, your AI receptionist. Would you like to order a bouquet or arrange a delivery?",
            c.signal,
            audioSession(c.signal),
            (energy) =>
              meter.current?.style.setProperty("--energy", String(energy)),
          );
          if (!c.signal.aborted) {
            c.abort();
            set(false);
            fail(!ok);
          }
        }}
      >
        <span aria-hidden className="voiceMark" ref={meter}>
          {[
            5, 9, 14, 10, 20, 27, 13, 21, 36, 49, 26, 18, 31, 59, 43, 27, 39,
            66, 46, 20, 30, 49, 31, 18, 14, 26, 18, 10, 15, 8, 5,
          ].map((height, i) => (
            <i
              key={i}
              style={{
                height: height + "%",
                animationDelay: -(i % 7) * 0.096 + "s",
              }}
            />
          ))}
        </span>
        <span className="sampleText">
          {playing ? (
            <Square size={11} fill="currentColor" />
          ) : (
            <Play size={12} fill="currentColor" />
          )}
          {playing ? "Stop sample" : "Hear a sample"}
        </span>
      </button>
      {error && (
        <small role="status" className="audioerror">
          Speech unavailable. Try the chat below.
        </small>
      )}
    </>
  );
}
export function Consultation() {
  const [status, set] = useState(""),
    ref = useRef<HTMLDialogElement>(null);
  return (
    <dialog
      ref={ref}
      aria-label="Book a consultation"
      onClose={() => {
        if (status === "done") {
          ref.current?.querySelector("form")?.reset();
          set("");
        }
      }}
      onClick={(e) => {
        if (e.target === ref.current) ref.current.close();
      }}
    >
      <div>
        <button
          className="close"
          aria-label="Close"
          onClick={() => ref.current?.close()}
        >
          <X />
        </button>

        {status === "done" ? (
          <>
            <h2>Request received.</h2>
            <p>We’ll email you to confirm a time for your free call.</p>
            <button className="btn mt-6" onClick={() => ref.current?.close()}>
              <Check /> Done
            </button>
          </>
        ) : (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              set("saving");
              try {
                const r = await fetch("/api/consultation", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify(
                    Object.fromEntries(new FormData(e.currentTarget)),
                  ),
                });
                set(r.ok ? "done" : "failed");
              } catch {
                set("failed");
              }
            }}
          >
            <h2>Book a consultation</h2>
            <p>
              Tell us about your business and request a free 20-minute call.
            </p>
            {["name", "email", "business", "time"].map((key, i) => (
              <label key={key}>
                {
                  [
                    "Full name",
                    "Work email",
                    "Business name",
                    "Preferred day and time",
                  ][i]
                }
                <input
                  name={key}
                  type={i === 1 ? "email" : "text"}
                  required
                  minLength={2}
                  maxLength={150}
                  placeholder={i === 3 ? "e.g. Tuesday at 11 AM ET" : ""}
                />
              </label>
            ))}
            {status === "failed" && (
              <p role="alert">
                Couldn’t save your request. Check the fields and try again.
              </p>
            )}
            <button className="btn mt-6" disabled={status === "saving"}>
              {status === "saving" ? "Sending…" : "Request consultation"}{" "}
              <ArrowUpRight />
            </button>
          </form>
        )}
      </div>
    </dialog>
  );
}
export function Calculator() {
  const [calls, a] = useState(10),
    [rate, b] = useState(30),
    [value, c] = useState(100);
  return (
    <section className="sand">
      <div className="wrap split">
        <div>
          <h2>What do missed calls cost you?</h2>
          <p>Estimate the value of missed bookings over four weeks.</p>
        </div>
        <div className="calc">
          {[
            ["Missed calls per week", calls, 50, a],
            ["Calls that would book (%)", rate, 100, b],
            ["Booking value ($)", value, 1000, c],
          ].map(([label, n, max, change]) => (
            <label key={String(label)}>
              {String(label)}
              <strong className="float-right">{Number(n)}</strong>
              <input
                type="range"
                min={0}
                max={Number(max)}
                value={Number(n)}
                onChange={(e) => (change as typeof a)(+e.target.value)}
              />
            </label>
          ))}
          <h3>
            Estimated total · $
            {((calls * rate * value * 4) / 100).toLocaleString("en-US")}
          </h3>
        </div>
      </div>
    </section>
  );
}
