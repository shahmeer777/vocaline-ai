import { createClient, type Client } from "@libsql/client";
import { mkdir } from "node:fs/promises";

export const hosted = Boolean(
  process.env.TURSO_DATABASE_URL && process.env.TURSO_AUTH_TOKEN,
);
let connection: Promise<Client> | undefined;
async function connect() {
  const url = process.env.TURSO_DATABASE_URL,
    authToken = process.env.TURSO_AUTH_TOKEN;
  if (authToken) {
    if (!url?.startsWith("libsql://") || !authToken)
      throw Error("Incomplete Turso settings");
  } else {
    if (process.env.NODE_ENV !== "development")
      throw Error("Hosted storage required");
    await mkdir(".private", { recursive: true });
  }
  const db = createClient({
    url: hosted ? url! : "file:.private/vocaline.db",
    authToken: authToken || undefined,
  });
  await db.batch(
    [
      "CREATE TABLE IF NOT EXISTS faq (business TEXT NOT NULL, question TEXT NOT NULL COLLATE NOCASE, answer TEXT NOT NULL, PRIMARY KEY(business,question))",
      "CREATE TABLE IF NOT EXISTS profiles (business TEXT PRIMARY KEY, body TEXT NOT NULL)",
      "CREATE TABLE IF NOT EXISTS appointments (id TEXT PRIMARY KEY, business TEXT NOT NULL, slot TEXT NOT NULL, name TEXT NOT NULL, phone TEXT NOT NULL, service TEXT NOT NULL, cancelled INTEGER NOT NULL DEFAULT 0, created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)",
      "CREATE UNIQUE INDEX IF NOT EXISTS occupied ON appointments(business,slot) WHERE cancelled=0",
    ],
    "write",
  );
  return db;
}
export async function database() {
  return (connection ??= connect().catch((e) => {
    connection = undefined;
    throw e;
  }));
}
function normalize(s: string) {
  return s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}
function terms(s: string) {
  return new Set(
    normalize(s)
      .split(" ")
      .filter(
        (w) =>
          w.length > 1 &&
          !/^(is|there|can|do|you|have|we|your|the|are|for|to|at|what|how|where|when|my|me|please|tell|about|any|it|does|offer|available)$/.test(
            w,
          ),
      ),
  );
}
export async function library(business: string) {
  const db = await database();
  const [faqs, profile] = await db.batch(
    [
      {
        sql: "SELECT question,answer FROM faq WHERE business=? ORDER BY question",
        args: [business],
      },
      { sql: "SELECT body FROM profiles WHERE business=?", args: [business] },
    ],
    "read",
  );
  return {
    entries: faqs.rows.map((r) => ({
      question: String(r.question),
      answer: String(r.answer),
    })),
    profile: String(profile.rows[0]?.body ?? ""),
  };
}
export async function lookup(
  business: string,
  input: string,
): Promise<{ answer?: string; context?: string }> {
  const { entries, profile } = await library(business);
  const exact = entries.find((e) => normalize(e.question) === normalize(input));
  if (exact) return { answer: exact.answer };
  const words = terms(input);
  if (!words.size) return {};
  // Only use unambiguous paraphrases. Keep extra qualifiers like “weekend” meaningful.
  const matches = entries.filter((e) => {
    const q = terms(e.question);
    return words.size === q.size && [...words].every((w) => q.has(w));
  });
  if (matches.length === 1) return { answer: matches[0].answer };
  // Retrieve only the most relevant public excerpts. Never send the entire PDF.
  const rank = (s: string) => [...terms(s)].filter((w) => words.has(w)).length;
  const candidates = [
    ...entries.map((e) => ({
      text: e.question + " " + e.answer,
      score: rank(e.question) * 3 + rank(e.answer),
    })),
    ...profile
      .split(/\n+|(?<=[.!?])\s+/)
      .flatMap((line) => line.match(/.{1,500}/gu) ?? [])
      .map((text) => ({ text, score: rank(text) * 2 })),
  ]
    .filter((c) => c.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4);
  return candidates.length
    ? { context: JSON.stringify(candidates.map((c) => c.text)) }
    : {};
}
