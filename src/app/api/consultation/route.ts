import { mkdir, appendFile } from "node:fs/promises";
export async function POST(req: Request) {
  const { name, email, business, time } =
    (await req.json().catch(() => ({}))) || {};
  if (
    ![name, email, business, time].every(
      (v) => typeof v === "string" && v.trim().length > 1 && v.length <= 150,
    ) ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  )
    return new Response(null, { status: 400 });
  const data = JSON.stringify({
    name,
    email,
    business,
    time,
    created: new Date(),
  });
  try {
    const url = process.env.CONSULTATION_WEBHOOK;
    if (url) {
      if (
        !url.startsWith("https://") ||
        !(
          await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: data,
            signal: AbortSignal.timeout(9000),
          })
        ).ok
      )
        throw Error();
    } else {
      await mkdir(".private", { recursive: true });
      await appendFile(".private/consultations.jsonl", data + "\n", {
        mode: 0o600,
      });
    }
    return Response.json({ ok: true });
  } catch {
    return new Response(null, { status: 503 });
  }
}
