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
        body: JSON.stringify({ id, action, question, answer }),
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
      show(data.hosted ? "Turso" : "Local only");
      lock(false);
      unlock(token);
      if (action !== "list") {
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
            Start with a question callers often ask, like “Is there parking?”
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
            {busy ? "Saving…" : editing ? "Update answer" : "Publish answer"}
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
  );
}
