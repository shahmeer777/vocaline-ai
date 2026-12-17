import { timingSafeEqual, createHash } from "node:crypto";
import { businesses } from "../../../lib/business";
import { database, hosted, library } from "../../../lib/knowledge";

const hash = (value: string) => createHash("sha256").update(value).digest();
export async function POST(req: Request) {
  const secret = process.env.TRAINING_SECRET;
  const origin = req.headers.get("origin");
  const local =
    process.env.NODE_ENV === "development" &&
    /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin || "");
  if (
    !origin ||
    !URL.canParse(origin) ||
    req.headers.get("host") !== new URL(origin).host ||
    !req.headers.get("content-type")?.startsWith("application/json") ||
    !(secret
      ? secret.length >= 32 &&
        timingSafeEqual(
          hash(secret),
          hash(req.headers.get("x-training-key") || ""),
        )
      : local)
  )
    return new Response(null, { status: 401 });
  const { id, action, question, answer, profile } =
    (await req.json().catch(() => null)) || {};
  const business = businesses[id]?.name;
  if (
    !Number.isInteger(id) ||
    !business ||
    !["list", "save", "remove", "profile"].includes(action) ||
    (action === "profile" &&
      (typeof profile !== "string" || profile.length > 24000)) ||
    (["save", "remove"].includes(action) &&
      (typeof question !== "string" ||
        question.trim().length < 3 ||
        question.length > 180)) ||
    (action === "save" &&
      (typeof answer !== "string" || !answer.trim() || answer.length > 420))
  )
    return new Response(null, { status: 400 });
  try {
    const db = await database();
    if (action === "profile")
      await db.execute({
        sql: "INSERT INTO profiles (business,body) VALUES (?,?) ON CONFLICT(business) DO UPDATE SET body=excluded.body",
        args: [business, profile.trim()],
      });
    if (action === "save")
      await db.execute({
        sql: "INSERT INTO faq VALUES(?,?,?) ON CONFLICT(business,question) DO UPDATE SET answer=excluded.answer",
        args: [business, question.trim(), answer.trim()],
      });
    if (action === "remove")
      await db.execute({
        sql: "DELETE FROM faq WHERE business=? AND question=?",
        args: [business, question.trim()],
      });
    return Response.json(
      { ...(await library(business)), hosted },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return new Response(null, { status: 503 });
  }
}
