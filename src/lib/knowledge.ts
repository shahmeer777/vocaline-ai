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
  await db.execute(
    "CREATE TABLE IF NOT EXISTS faq (business TEXT NOT NULL, question TEXT NOT NULL COLLATE NOCASE, answer TEXT NOT NULL, PRIMARY KEY(business,question))",
  );
  return db;
}
export async function database() {
  return (connection ??= connect().catch((e) => {
    connection = undefined;
    throw e;
  }));
}
export async function listAnswers(business: string) {
  const db = await database();
  const result = await db.execute({
    sql: "SELECT question, answer FROM faq WHERE business=? ORDER BY question",
    args: [business],
  });
  return result.rows.map((r) => ({
    question: String(r.question),
    answer: String(r.answer),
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
export async function lookup(business: string, input: string) {
  const entries = await listAnswers(business);
  const exact = entries.find((e) => normalize(e.question) === normalize(input));
  if (exact) return exact.answer;
  const words = terms(input);
  if (!words.size) return;
  // Only use unambiguous paraphrases. Keep extra qualifiers like “weekend” meaningful.
  const matches = entries.filter((e) => {
    const q = terms(e.question);
    return words.size === q.size && [...words].every((w) => q.has(w));
  });
  if (matches.length === 1) return matches[0].answer;
}
