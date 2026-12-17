export async function localListener(
  ctx: AudioContext,
  stream: MediaStream,
  signal: AbortSignal,
  note: (s: string) => void,
  transcript: (s: string) => void,
  failed: () => void,
  onSpeech: () => void,
  playing: () => boolean,
  duck: (lower: boolean) => void,
  expectingName: () => boolean,
  repeat: () => void,
) {
  await ctx.audioWorklet.addModule("/voice-capture.js");
  signal.throwIfAborted();
  const source = ctx.createMediaStreamSource(stream);
  const node = new AudioWorkletNode(ctx, "voice-capture");
  source.connect(node).connect(ctx.destination);
  let frames: Float32Array[] = [],
    active = false,
    silentFrames = 0,
    voice = 0,
    quiet = 0,
    version = 0,
    noise = 0.001;
  let sending = false,
    buffered = "",
    ready = false;
  function resetFrames() {
    voice = quiet = silentFrames = 0;
    frames = [];
    ready = false;
    duck(false);
  }
  function pause() {
    active = false;
    version++;
    sending = false;
    resetFrames();
    buffered = "";
  }
  function close() {
    pause();
    node.port.close();
    source.disconnect();
    node.disconnect();
  }
  signal.addEventListener("abort", close, { once: true });
  function resume() {
    if (!active) {
      active = true;
      silentFrames = 0;
      note("Listening…");
    }
  }
  async function flush() {
    const audio = new Float32Array(
      (frames.length - Math.max(0, quiet - 5)) * 1024,
    );
    frames
      .slice(0, audio.length / 1024)
      .forEach((f, i) => audio.set(f, i * 1024));
    resetFrames();
    sending = true;
    const current = version;
    note("Transcribing…");
    try {
      const r = await fetch("/api/transcribe", {
        method: "POST",
        headers: {
          "Content-Type": "application/octet-stream",
          "X-Speech-Context": expectingName() ? "spelling" : "conversation",
        },
        body: audio.buffer,
        signal: AbortSignal.any([signal, AbortSignal.timeout(25000)]),
      });
      if (!r.ok) throw Error();
      const { text } = await r.json();
      if (current !== version) return;
      sending = false;
      if (text) buffered = [buffered, text].filter(Boolean).join(" ");
      // Keep recording during recognition. Join a continuation before sending the turn.
      if (ready) {
        void flush();
        return;
      }
      if (voice >= 3) return;
      const sentence = buffered;
      buffered = "";
      if (sentence) transcript(sentence);
      else repeat();
    } catch {
      if (current !== version) return;
      sending = false;
      if (current === version) {
        close();
        failed();
      }
    }
  }
  node.port.onmessage = ({ data: f }: MessageEvent<Float32Array>) => {
    if (!active) return;
    const rms = Math.sqrt(f.reduce((sum, x) => sum + x * x, 0) / f.length);
    frames.push(f);
    if (!voice && !playing() && ++silentFrames === 156)
      note("No speech detected. Check your mic.");
    const audible = playing();
    const threshold = Math.max(audible ? 0.014 : 0.004, noise * 3);
    if (rms > threshold) {
      ready = false;
      quiet = 0;
      if (++voice === 1 && audible) duck(true);
      if (voice === 3) {
        onSpeech();
        duck(false);
      }
    } else if (voice) quiet++;
    else {
      noise = noise * 0.95 + rms * 0.05;
      if (frames.length > 7) frames.shift();
    }
    // Duck the speaker briefly on a possible interruption. Echo and clicks
    // should fade when the output drops. Only sustained speech cancels it.
    if (voice < 3 && quiet >= 2) {
      frames = frames.slice(-7);
      voice = quiet = 0;
      duck(false);
    }
    if (quiet >= (expectingName() ? 24 : 16) || frames.length >= 440) {
      if (!sending) void flush();
      else {
        ready = true;
        if (frames.length > 440) frames.length = 440;
      }
    }
  };
  return { pause, resume };
}
