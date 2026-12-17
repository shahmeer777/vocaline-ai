import { businesses, instructions } from "../../../lib/business";
export async function POST(req: Request) {
  const { id, sdp } = (await req.json().catch(() => ({}))) || {};
  if (
    process.env.VOICE_PROVIDER !== "realtime" ||
    !process.env.OPENAI_API_KEY ||
    !Number.isInteger(id) ||
    !businesses[id] ||
    typeof sdp !== "string" ||
    sdp.length > 50000
  )
    return new Response(null, { status: 400 });
  const form = new FormData();
  form.set("sdp", sdp);
  form.set(
    "session",
    JSON.stringify({
      type: "realtime",
      model: "gpt-realtime",
      instructions: instructions(businesses[id]),
      audio: { input: { transcription: { model: "gpt-4o-mini-transcribe" } } },
    }),
  );
  const r = await fetch("https://api.openai.com/v1/realtime/calls", {
    method: "POST",
    headers: { Authorization: "Bearer " + process.env.OPENAI_API_KEY },
    body: form,
  });
  return r.ok ? new Response(r.body) : new Response(null, { status: 502 });
}
