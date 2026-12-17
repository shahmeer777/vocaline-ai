import { spawn } from "node:child_process";
import { createInterface } from "node:readline";

// Reuse one Windows synthesizer. Only base64-encoded data crosses stdin.
const script = `
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$voice = New-Object System.Speech.Synthesis.SpeechSynthesizer
if ($voice.GetInstalledVoices().VoiceInfo.Name -contains 'Microsoft Zira Desktop') {
 $voice.SelectVoice('Microsoft Zira Desktop')
}
$voice.Rate = 1
while ($null -ne ($line = [Console]::ReadLine())) {
 $memory = New-Object System.IO.MemoryStream
 try {
  $voice.SetOutputToWaveStream($memory)
  $voice.Speak([Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($line)))
  $voice.SetOutputToNull()
  [Console]::WriteLine([Convert]::ToBase64String($memory.ToArray()))
 } finally { $memory.Dispose() }
}
$voice.Dispose()
`;
function createVoice() {
  const proc = spawn(
    "powershell.exe",
    [
      "-NoProfile",
      "-NonInteractive",
      "-EncodedCommand",
      Buffer.from(script, "utf16le").toString("base64"),
    ],
    {
      windowsHide: true,
      env: {
        NODE_ENV: process.env.NODE_ENV,
        SystemRoot: process.env.SystemRoot,
        PATH: process.env.PATH,
        TEMP: process.env.TEMP,
        USERPROFILE: process.env.USERPROFILE,
      },
    },
  );
  let closed = false;
  const pending: ((audio: Buffer | null) => void)[] = [];
  let idle = setTimeout(close, 90000);
  function close() {
    if (closed) return;
    closed = true;
    clearTimeout(idle);
    proc.kill();
    pending.splice(0).forEach((resolve) => resolve(null));
  }
  proc.on("error", close);
  proc.on("exit", close);
  proc.stdin.on("error", close);
  proc.stderr.resume();
  createInterface({ input: proc.stdout }).on("line", (line) => {
    pending.shift()?.(Buffer.from(line, "base64"));
    if (!pending.length) idle = setTimeout(close, 90000);
  });
  return {
    get closed() {
      return closed;
    },
    speak(text: string) {
      clearTimeout(idle);
      return new Promise<Buffer | null>((resolve) => {
        const timer = setTimeout(close, 9000);
        pending.push((audio) => {
          clearTimeout(timer);
          resolve(audio);
        });
        proc.stdin.write(Buffer.from(text).toString("base64") + "\n");
      });
    },
  };
}
const shared = globalThis as typeof globalThis & {
  demoVoice?: ReturnType<typeof createVoice>;
};
async function localVoice(text: string) {
  if (process.platform === "win32" && process.env.NODE_ENV === "development") {
    if (!shared.demoVoice || shared.demoVoice.closed)
      shared.demoVoice = createVoice();
    const audio = await shared.demoVoice.speak(text);
    if (audio && audio.length > 44 && audio.toString("ascii", 0, 4) === "RIFF")
      return new Response(new Uint8Array(audio), {
        headers: { "Content-Type": "audio/wav", "Cache-Control": "no-store" },
      });
  }
  return new Response(null, { status: 204 });
}
export function GET() {
  if (
    process.platform === "win32" &&
    process.env.NODE_ENV === "development" &&
    !process.env.OPENAI_API_KEY &&
    !process.env.ELEVENLABS_API_KEY
  ) {
    if (!shared.demoVoice || shared.demoVoice.closed)
      shared.demoVoice = createVoice();
  }
  return new Response(null, { status: 204 });
}
export async function POST(req: Request) {
  const { text } = (await req.json().catch(() => ({}))) || {};
  if (typeof text !== "string" || text.length > 1200)
    return new Response(null, { status: 400 });
  const {
    ELEVENLABS_API_KEY: e,
    ELEVENLABS_VOICE_ID: v,
    OPENAI_API_KEY: k,
  } = process.env;
  if (!e && !k) return localVoice(text);
  try {
    const r = await fetch(
      e
        ? "https://api.elevenlabs.io/v1/text-to-speech/" +
            (v || "EXAVITQu4vr4xnSDxMaL")
        : "https://api.openai.com/v1/audio/speech",
      {
        method: "POST",
        signal: AbortSignal.timeout(10000),
        headers: {
          "Content-Type": "application/json",
          ...(e ? { "xi-api-key": e } : { Authorization: "Bearer " + k }),
        } as HeadersInit,
        body: JSON.stringify(
          e
            ? { text, model_id: "eleven_multilingual_v2" }
            : { model: "gpt-4o-mini-tts", input: text, voice: "coral" },
        ),
      },
    );
    if (r.ok)
      return new Response(r.body, {
        headers: { "Content-Type": "audio/mpeg" },
      });
  } catch {}
  return localVoice(text);
}
