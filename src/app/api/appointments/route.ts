import { createHash } from "node:crypto";
import { businesses } from "../../../lib/business";
import { database } from "../../../lib/knowledge";
import { owner } from "../../../lib/owner";
import { centralNow, shiftDay, slotsFor } from "../../../lib/calendar";

const fail = (status: number) => new Response(null, { status });
const json = (value: unknown) =>
  Response.json(value, { headers: { "Cache-Control": "no-store" } });
const uuid = (s: unknown) =>
  typeof s === "string" &&
  /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(
    s,
  );
const digest = (s: string) => createHash("sha256").update(s).digest("hex");
function validDay(d: unknown): d is string {
  return (
    typeof d === "string" &&
    /^\d{4}-\d\d-\d\d$/.test(d) &&
    Number.isFinite(Date.parse(d)) &&
    shiftDay(d, 0) === d
  );
}
export async function POST(req: Request) {
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    return fail(400);
  const { action, id, day, token, slot, previous, name, phone, service, ref } =
    (await req.json().catch(() => null)) || {};
  const b = businesses[id];
  if (!Number.isInteger(id) || !b) return fail(400);
  const admin = action === "list" || ref !== undefined;
  if (admin && !owner(req)) return fail(401);
  const now = centralNow(),
    today = now.slice(0, 10);
  try {
    const db = await database();
    if (action === "list" || action === "availability") {
      if (!validDay(day)) return fail(400);
      const end = shiftDay(day, action === "list" ? 7 : 1);
      const { rows } = await db.execute({
        sql:
          action === "list"
            ? "SELECT id,business,name,phone,slot,service,cancelled FROM appointments WHERE business=? AND slot>=? AND slot<? ORDER BY slot"
            : "SELECT slot FROM appointments WHERE business=? AND slot>=? AND slot<? AND cancelled=0",
        args: [b.name, day, end],
      });
      if (action === "list") return json({ rows, now });
      const taken = new Set(rows.map((r) => r.slot));
      return json({
        slots: slotsFor(b, day).filter((s) => s > now && !taken.has(s)),
      });
    }
    if (!admin && !uuid(token)) return fail(400);
    const key = admin ? ref : digest(token);
    if (typeof key !== "string" || !/^[0-9a-f]{64}$/.test(key))
      return fail(400);
    if (action === "status" && !admin) {
      const { rows } = await db.execute({
        sql: "SELECT slot,cancelled FROM appointments WHERE id=? AND business=?",
        args: [key, b.name],
      });
      return rows.length ? json(rows[0]) : fail(404);
    }
    if (action === "cancel" && typeof previous === "string") {
      const result = await db.execute({
        sql: "UPDATE appointments SET cancelled=1 WHERE id=? AND business=? AND slot=? AND cancelled=0",
        args: [key, b.name, previous],
      });
      return result.rowsAffected ? json({ ok: true }) : fail(409);
    }
    if (
      typeof slot !== "string" ||
      !validDay(slot.slice(0, 10)) ||
      slot <= now ||
      slot.slice(0, 10) > shiftDay(today, 365) ||
      !slotsFor(b, slot.slice(0, 10)).includes(slot)
    )
      return fail(422);
    if (action === "move" && typeof previous === "string") {
      const result = await db.execute({
        sql: "UPDATE OR IGNORE appointments SET slot=? WHERE id=? AND business=? AND slot=? AND cancelled=0",
        args: [slot, key, b.name, previous],
      });
      return result.rowsAffected ? json({ slot }) : fail(409);
    }
    if (
      action !== "book" ||
      admin ||
      typeof name !== "string" ||
      !name.trim() ||
      name.length > 100 ||
      typeof phone !== "string" ||
      !/^[+()\d -]{8,22}$/.test(phone) ||
      !/^.{8,15}$/.test(phone.replace(/\D/g, "")) ||
      typeof service !== "string"
    )
      return fail(400);
    const menu = b.services.map((s) => s.split(/ (?:from )?\$/)[0]);
    const selected = menu
      .filter((s) => service.includes(s))
      .sort((a, c) => service.indexOf(a) - service.indexOf(c));
    if (
      !selected.length ||
      new Intl.ListFormat("en-US").format(selected) !== service
    )
      return fail(400);
    // The unique partial index arbitrates races. An identical retry is safe after a lost response.
    const result = await db.execute({
      sql: "INSERT OR IGNORE INTO appointments(id,business,slot,name,phone,service) VALUES(?,?,?,?,?,?)",
      args: [key, b.name, slot, name, phone, service],
    });
    if (!result.rowsAffected) {
      const check = await db.execute({
        sql: "SELECT 1 FROM appointments WHERE id=? AND business=? AND slot=? AND name=? AND phone=? AND service=? AND cancelled=0",
        args: [key, b.name, slot, name, phone, service],
      });
      if (!check.rows.length) return fail(409);
    }
    return json({ slot });
  } catch {
    return fail(503);
  }
}
