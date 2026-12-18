"use client";
import { useEffect, useState } from "react";
import { AudioLines, ArrowUpRight, Plus, Trash2 } from "lucide-react";
import { businesses } from "../../lib/business";
import "./training.css";

type Entry = { question: string; answer: string };
export default function Training() {
  const [id, pick] = useState(0);
  const [key, unlock] = useState("");
  return (
    <main className="training">
      <div className="trainBar">
        <a href="/" className="logo">
          <AudioLines size={32} />
          VocaLine AI
        </a>
        <a href="/calendar">Calendar</a>
        <a href="/#demo">
          Open live demo <ArrowUpRight size={16} />
        </a>
      </div>
      <div className="trainTitle">
        <h1>Receptionist training</h1>
        <label>
          Business
          <select value={id} onChange={(e) => pick(Number(e.target.value))}>
            {businesses.map((b) => (
              <option value={b.id} key={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <Workspace key={id} id={id} secret={key} unlock={unlock} />
    </main>
  );
}
function Workspace({
  id,
  secret,
  unlock,
}: {
  id: number;
  secret: string;
  unlock: (key: string) => void;
}) {
  const [rows, setRows] = useState<Entry[]>([]);
  const [profile, setProfile] = useState("");
  const [saved, setSaved] = useState("");
  const [mode, switchMode] = useState<"faq" | "profile">("faq");
  async function importPdf(file: File) {
    if (file.size > 5000000) {
      note("Choose a PDF under 5 MB.");
      return;
    }
    wait(true);
    note("Reading the PDF in this browser…");
    try {
      const pdf = await import("pdfjs-dist");
      pdf.GlobalWorkerOptions.workerSrc = new URL(
        "pdfjs-dist/build/pdf.worker.min.mjs",
        import.meta.url,
      ).toString();
      const task = pdf.getDocument({
        data: await file.arrayBuffer(),
      });
      try {
        const doc = await task.promise;
        if (doc.numPages > 25) {
          note("Choose a PDF with up to 25 pages.");
          return;
        }
        let text = "";
        for (let i = 1; i <= doc.numPages; i++) {
          const page = await doc.getPage(i);
          const content = await page.getTextContent();
          text +=
            content.items
              .map((item) =>
                "str" in item ? item.str + (item.hasEOL ? "\n" : " ") : "",
              )
              .join("")
              .trim() + "\n";
          if (text.length > 24000) break;
        }
        if (!text.trim()) {
          note("No readable text found. Paste the text from a scan instead.");
          return;
        }
        const draft = [profile.trim(), text.trim()]
          .filter(Boolean)
          .join("\n\n");
        if (draft.length > 24000) {
          note(
            "The combined text exceeds 24,000 characters. Paste just the relevant pages.",
          );
          return;
        }
        setProfile(draft);
        note(
          "Text added to the draft. Check for private details and remove duplicates before publishing.",
        );
      } finally {
        await task.destroy();
      }
    } catch {
      note(
        "Couldn’t read this PDF. Try an unlocked text PDF or paste the content.",
      );
    } finally {
      wait(false);
    }
  }
  const [question, ask] = useState(""),
    [answer, write] = useState(""),
    [editing, edit] = useState(false);
  const [status, note] = useState(""),
    [busy, wait] = useState(true),
    [locked, lock] = useState(false),
    [source, show] = useState("");
  const b = businesses[id];
  async function run(action: string, token = secret, signal?: AbortSignal) {
    wait(true);
    note("");
    try {
      const res = await fetch("/api/training", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-training-key": token,
        },
        body: JSON.stringify(
          action === "profile"
            ? { id, action, profile }
            : { id, action, question, answer },
        ),
        signal,
      });
      if (res.status === 401) {
        lock(true);
        note(
          token
            ? "Check the training key and try again."
            : "Enter the owner key to manage answers.",
        );
        return;
      }
      if (!res.ok) {
        note(
          res.status === 400
            ? "Enter a question and a short answer."
            : "Couldn’t reach storage. Check the database settings and retry.",
        );
        return;
      }
      const data = await res.json();
      setRows(data.entries);
      if (action === "list" || action === "profile") {
        setProfile(data.profile);
        setSaved(data.profile);
      }
      show(data.hosted ? "Turso" : "Local only");
      lock(false);
      unlock(token);
      if (action === "profile")
        note("Business profile published. Try a question in the demo.");
      else if (action !== "list") {
        clear();
        note(
          action === "save"
            ? "Published. Try the question in the live demo."
            : "Answer removed.",
        );
      }
    } catch {
      if (!signal?.aborted) note("Connection interrupted. Try again.");
    } finally {
      if (!signal?.aborted) wait(false);
    }
  }
  function clear() {
    ask("");
    write("");
    edit(false);
    note("");
  }
  useEffect(() => {
    const controller = new AbortController();
    void run("list", secret, controller.signal);
    return () => controller.abort();
  }, []);
  if (locked)
    return (
      <form
        className="trainGate"
        onSubmit={(e) => {
          e.preventDefault();
          void run("list", String(new FormData(e.currentTarget).get("key")));
        }}
      >
        <label>
          Training key
          <input
            name="key"
            type="password"
            required
            autoComplete="current-password"
          />
        </label>
        <button disabled={busy}>Unlock</button>
        <p role="status">{status}</p>
      </form>
    );
  if (!source)
    return (
      <div role="status">
        {busy ? (
          "Loading answers…"
        ) : (
          <>
            {status} <button onClick={() => run("list")}>Retry</button>
          </>
        )}
      </div>
    );
  return (
    <>
      <div className="trainModes">
        <button
          aria-pressed={mode === "faq"}
          disabled={busy}
          onClick={() => {
            switchMode("faq");
            note("");
          }}
        >
          FAQs
        </button>
        <button
          aria-pressed={mode === "profile"}
          disabled={busy}
          onClick={() => {
            switchMode("profile");
            note("");
          }}
        >
          Business profile & PDF{profile !== saved ? " •" : ""}
        </button>
        <a
          href={"/guides/" + id + ".pdf"}
          download={b.name + " - starter guide.pdf"}
        >
          Download starter PDF ↓
        </a>
      </div>
      {mode === "profile" ? (
        <div className="trainDesk">
          <aside>
            <h2>{b.name}</h2>
            <p>{b.hours}</p>
            {b.services.map((s) => (
              <p key={s}>{s}</p>
            ))}
            <p>{b.policy}</p>
            <p>
              These demo settings stay fixed. Add details such as parking,
              accessibility and visit preparation.
            </p>
          </aside>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void run("profile");
            }}
          >
            <div className="trainRow">
              <h2>Business profile</h2>
              <small>{source}</small>
            </div>
            <p>
              Only add public information. Relevant text may go to the
              configured AI provider. The PDF stays in your browser.
            </p>
            <label>
              Add text from a PDF (5 MB, 25 pages max)
              <input
                type="file"
                accept="application/pdf"
                disabled={busy}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) void importPdf(file);
                }}
              />
            </label>
            <label>
              Review and edit public details
              <textarea
                rows={9}
                disabled={busy}
                value={profile}
                onChange={(e) => setProfile(e.target.value)}
                maxLength={24000}
              />
            </label>
            <div className="trainRow">
              <button disabled={busy || profile.trim() === saved}>
                Publish profile
              </button>
              <small>{profile.length} / 24,000</small>
            </div>
            <p role="status">{status}</p>
          </form>
        </div>
      ) : (
        <div className="trainDesk">
          <aside>
            <div className="trainRow">
              <h2>Saved answers ({rows.length})</h2>
              <button aria-label="New answer" onClick={clear} disabled={busy}>
                <Plus />
              </button>
            </div>
            {!rows.length && (
              <p>
                Start with a question callers often ask, like “Is there
                parking?”
              </p>
            )}
            {rows.map((r) => (
              <button
                className="trainItem"
                disabled={busy}
                key={r.question}
                aria-pressed={editing && question === r.question}
                onClick={() => {
                  ask(r.question);
                  write(r.answer);
                  edit(true);
                  note("");
                }}
              >
                {r.question}
              </button>
            ))}
          </aside>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void run("save");
            }}
          >
            <div className="trainRow">
              <h2>{editing ? "Edit answer" : "New answer"}</h2>
              <small>{source}</small>
            </div>
            <p>
              Teach {b.agent} what to say at {b.name}. Anyone using the demo can
              hear this answer. Use fictional details only.
            </p>
            <label>
              Caller’s question
              <input
                required
                minLength={3}
                maxLength={180}
                readOnly={editing}
                value={question}
                onChange={(e) => ask(e.target.value)}
                placeholder="Is there parking?"
              />
            </label>
            <label>
              {b.agent}’s answer
              <textarea
                required
                maxLength={420}
                rows={4}
                value={answer}
                onChange={(e) => write(e.target.value)}
                placeholder="Yes, there’s free parking behind the building."
              />
            </label>
            <div className="trainRow">
              <button
                disabled={busy || question.trim().length < 3 || !answer.trim()}
              >
                {busy
                  ? "Saving…"
                  : editing
                    ? "Update answer"
                    : "Publish answer"}
              </button>
              {editing && (
                <button
                  type="button"
                  className="removeAnswer"
                  disabled={busy}
                  onClick={() => {
                    if (confirm("Remove this answer from the demo?"))
                      void run("remove");
                  }}
                >
                  <Trash2 size={16} /> Remove
                </button>
              )}
            </div>
            <p role="status">{status}</p>
          </form>
        </div>
      )}
    </>
  );
}
