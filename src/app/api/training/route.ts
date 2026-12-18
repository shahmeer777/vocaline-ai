import { owner } from "../../../lib/owner";
import { businesses } from "../../../lib/business";
import { database, hosted, library } from "../../../lib/knowledge";

export async function POST(req: Request) {
  if (!owner(req)) return new Response(null, { status: 401 });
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
