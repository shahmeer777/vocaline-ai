import { localListener } from "./listener";
import { Business, Message, instructions, greeting } from "./business";

// Resume synchronously in the button click, before fetching or requesting mic access.
export function audioSession(signal: AbortSignal) {
  if (!window.AudioContext) return;
  const ctx = new AudioContext();
  void ctx.resume().catch(() => {});
  signal.addEventListener(
    "abort",
    () => {
      void ctx.close();
    },
    { once: true },
  );
  return ctx;
}

function ring(ctx: AudioContext | undefined) {
  if (!ctx) return;
  const now = ctx.currentTime;
  for (const frequency of [400, 450]) {
    const tone = ctx.createOscillator(),
      gain = ctx.createGain();
    tone.frequency.value = frequency;
    gain.gain.value = 0;
    for (const offset of [0, 0.6]) {
      const t = now + offset;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.065, t + 0.018);
      gain.gain.setValueAtTime(0.065, t + 0.37);
      gain.gain.linearRampToValueAtTime(0, t + 0.4);
    }
    tone.connect(gain).connect(ctx.destination);
    tone.start(now);
    tone.stop(now + 1.05);
  }
}

export async function speak(
  text: string,
  signal: AbortSignal,
  ctx?: AudioContext,
  onLevel?: (n: number) => void,
  speaker?: GainNode,
): Promise<boolean> {
  if (signal.aborted) return false;
  if (ctx)
    try {
      const res = await fetch("/api/voice", {
        method: "POST",
        body: JSON.stringify({ text }),
        signal,
      });
      if (res.status === 200) {
        const buffer = await ctx.decodeAudioData(await res.arrayBuffer());
        if (signal.aborted) return false;
        if (ctx.state === "running") {
          const source = ctx.createBufferSource();
          source.buffer = buffer;
          source.connect(speaker ?? ctx.destination);
          let frame = 0;
          if (
            onLevel &&
            !window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ) {
            const meter = ctx.createAnalyser();
            meter.fftSize = 512;
            source.connect(meter);
            const samples = new Float32Array(meter.fftSize);
            function measure() {
              meter.getFloatTimeDomainData(samples);
              let total = 0;
              for (const n of samples) total += n * n;
              onLevel?.(Math.min(1, Math.sqrt(total / samples.length) * 6));
              frame = requestAnimationFrame(measure);
            }
            measure();
          }
          return await new Promise<boolean>((resolve) => {
            const stop = () => {
              cancelAnimationFrame(frame);
              source.stop();
              resolve(false);
            };
            signal.addEventListener("abort", stop, { once: true });
            source.onended = () => {
              cancelAnimationFrame(frame);
              signal.removeEventListener("abort", stop);
              resolve(true);
            };
            source.start();
          });
        }
      }
    } catch {}
  if (signal.aborted || !window.speechSynthesis) return false;
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text);
    const voices = speechSynthesis.getVoices();
    u.voice =
      voices.find((v) => v.lang === "en-US") ||
      voices.find((v) => v.lang.startsWith("en")) ||
      null;
    u.lang = u.voice?.lang || "en-US";
    const timeout = setTimeout(
      () => cancel(),
      Math.max(8000, text.length * 140),
    );
    function done(ok: boolean) {
      clearTimeout(timeout);
      signal.removeEventListener("abort", cancel);
      resolve(ok);
    }
    function cancel() {
      speechSynthesis.cancel();
      done(false);
    }
    u.onend = () => done(true);
    u.onerror = () => done(false);
    signal.addEventListener("abort", cancel, { once: true });
    speechSynthesis.resume();
    speechSynthesis.speak(u);
  });
}

export type Config = { realtime: boolean; key: string; assistant: string };
type Recognition = {
  continuous: boolean;
  interimResults: boolean;
  onspeechstart: () => void;
  onspeechend: () => void;
  start: () => void;
  abort: () => void;
  lang: string;
  onresult: (event: {
    results: ArrayLike<
      ArrayLike<{ transcript: string }> & { isFinal: boolean }
    >;
  }) => void;
  onerror: (e: { error: string }) => void;
  onend: () => void;
};
type Browser = Window & {
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
};
export function call(
  b: Business,
  config: Config,
  send: (s: string) => Promise<string>,
  append: (m: Message) => void,
  status: (s: string) => void,
  level: (n: number) => void,
  finish: () => void,
  preview: (text: string) => void,
  manualInitially: boolean,
  expectingName: () => boolean,
  returning: boolean,
) {
  const c = new AbortController(),
    signal = c.signal;
  const output = audioSession(signal);
  const welcome = returning ? "I’m here. Go ahead." : greeting(b);
  const speaker = output?.createGain();
  if (output && speaker) speaker.connect(output.destination);
  function duck(lower: boolean) {
    if (speaker && output)
      speaker.gain.setTargetAtTime(lower ? 0.12 : 1, output.currentTime, 0.012);
  }
  let local: Awaited<ReturnType<typeof localListener>> | undefined;
  let manual = manualInitially,
    committed = "",
    partial = "",
    timer: ReturnType<typeof setTimeout> | undefined;
  const cancelTimer = () => clearTimeout(timer);
  const draft = () => [committed, partial].filter(Boolean).join(" ").trim();

  let playback: AbortController | undefined;
  let consumed = 0,
    interrupted = false;
  function interrupt() {
    if (muted || signal.aborted) return;
    cancelTimer();
    interrupted = true;
    playback?.abort();
    playback = undefined;
    note("Hearing you…");
  }
  function schedule() {
    cancelTimer();
    if (!manual && !muted && !waiting && !signal.aborted && draft()) {
      const unfinished =
        /\b(?:want to|like to|need to|to book|to schedule|interested in|my name is|my number is|at|for|and|a|an|the)[,.…\s]*$/i.test(
          draft(),
        );
      timer = setTimeout(submit, unfinished ? 2200 : 1250);
    }
  }
  async function submit() {
    const sentence = draft();
    if (!sentence || waiting || muted || signal.aborted) return;
    waiting = true;
    interrupted = false;
    local?.resume();
    cancelTimer();
    committed = partial = "";
    preview("");
    rec?.abort();
    note("Thinking…");
    const answer = await send(sentence);
    waiting = false;
    if (signal.aborted) return;
    if (interrupted) {
      if (!manual && draft()) void submit();
      return;
    }
    if (answer) await say(answer);
  }
  signal.addEventListener("abort", cancelTimer);
  let stream: MediaStream | undefined,
    muted = false,
    rec: Recognition | undefined,
    waiting = false,
    external: ((m: boolean) => void) | undefined;
  const note = (s: string) => {
    if (!signal.aborted) status(s);
  };
  let opening = !returning;
  const listen = () => {
    if (opening) return;
    if (local && !muted && !signal.aborted) {
      local.resume();
      if (!playback && !waiting) note("Listening…");
      return;
    }
    if (rec && !muted && !signal.aborted) {
      if (!playback && !waiting) note("Listening…");
      try {
        rec.start();
      } catch (error) {
        if (!(
          error instanceof DOMException && error.name === "InvalidStateError"
        ))
          fallback();
      }
    }
  };
  const fallback = () => {
    cancelTimer();
    rec?.abort();
    rec = undefined;
    stream?.getTracks().forEach((t) => t.stop());
    note("Microphone unavailable. Type below for a spoken reply.");
  };
  async function say(text: string) {
    playback?.abort();
    const turn = new AbortController();
    playback = turn;
    note("Speaking…");
    const ok = await speak(
      text,
      AbortSignal.any([signal, turn.signal]),
      output,
      undefined,
      speaker,
    );
    if (signal.aborted || playback !== turn) return;
    playback = undefined;
    if (!ok) {
      fallback();
      note("Speech unavailable. You can still type below.");
      return;
    }
    if (rec || local) note("Listening…");
    else
      note(
        ok
          ? "Type below for a spoken reply."
          : "Speech unavailable. You can still type below.",
      );
  }
  async function introduce() {
    // Keep both recognizers idle during the first greeting only.
    await say(welcome);
    if (opening) {
      opening = false;
      listen();
    }
  }
  async function start() {
    note("Ringing…");
    ring(output);
    if (!config.key && !config.realtime)
      void fetch("/api/voice", { signal }).catch(() => {});
    await new Promise((resolve) => setTimeout(resolve, 1200));
    if (signal.aborted) return;
    note("Connecting…");
    if (config.key) {
      const Vapi = (await import("@vapi-ai/web")).default;
      if (signal.aborted) return;
      const v = new Vapi(config.key);
      external = (m) => v.setMuted(m);
      v.on("message", (m) => {
        if (
          !signal.aborted &&
          m.type === "transcript" &&
          m.transcriptType === "final"
        )
          append({ role: m.role, content: m.transcript });
      });
      v.on("volume-level", level);
      v.on("call-start", () => note("Connected"));
      v.on("call-end", () => {
        if (!signal.aborted) finish();
      });
      v.on("error", () =>
        note("Voice connection failed. End call and try chat."),
      );
      signal.addEventListener("abort", () => {
        void v.stop();
      });
      await v.start(config.assistant, {
        variableValues: { business: instructions(b) },
      });
      return;
    }
    if (!config.realtime) note("Allow microphone access to reply.");
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
    const track = stream.getAudioTracks()[0];
    if (signal.aborted) {
      track.stop();
      return;
    }
    track.enabled = !muted;
    signal.addEventListener("abort", () => track.stop());
    const useLocal =
      !config.realtime &&
      !!window.AudioWorkletNode &&
      (await fetch("/api/transcribe", { signal })
        .then((r) => r.json())
        .then((data) => data.available)
        .catch(() => false));
    if (signal.aborted) return;
    const ctx = new AudioContext(useLocal ? { sampleRate: 16000 } : undefined),
      meter = ctx.createAnalyser();
    ctx.createMediaStreamSource(stream).connect(meter);
    const data = new Uint8Array(128);
    const timer = setInterval(() => {
      meter.getByteFrequencyData(data);
      level(data.reduce((a, n) => a + n, 0) / 9000);
    }, 80);
    signal.addEventListener("abort", () => {
      clearInterval(timer);
      void ctx.close();
    });
    if (config.realtime) {
      const pc = new RTCPeerConnection(),
        audio = new Audio();
      pc.addTrack(track);
      pc.ontrack = (e) => {
        audio.srcObject = e.streams[0];
        void audio.play().catch(() => note("Allow audio playback"));
      };
      const dc = pc.createDataChannel("oai-events");
      signal.addEventListener("abort", () => {
        pc.close();
        audio.pause();
        audio.srcObject = null;
      });
      dc.onopen = () => {
        note("Connected");
        dc.send(
          JSON.stringify({
            type: "response.create",
            response: {
              instructions: "Greet the caller as " + b.agent + " at " + b.name,
            },
          }),
        );
      };
      dc.onmessage = (e) => {
        const m = JSON.parse(e.data);
        if (
          !signal.aborted &&
          m.transcript &&
          [
            "conversation.item.input_audio_transcription.completed",
            "response.output_audio_transcript.done",
          ].includes(m.type)
        )
          append({
            role: m.type.startsWith("conversation") ? "user" : "assistant",
            content: m.transcript,
          });
      };
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      const r = await fetch("/api/realtime", {
        method: "POST",
        body: JSON.stringify({ id: b.id, sdp: offer.sdp }),
        signal,
      });
      if (!r.ok) throw Error();
      await pc.setRemoteDescription({ type: "answer", sdp: await r.text() });
      return;
    }

    if (useLocal) {
      try {
        await ctx.resume();
        local = await localListener(
          ctx,
          stream,
          signal,
          note,
          (text) => {
            committed = [committed, text].filter(Boolean).join(" ");
            preview(draft());
            if (manual || waiting) listen();
            else void submit();
          },
          () => {
            local = undefined;
            browserListener();
            note(
              rec
                ? "Browser listening. Please repeat."
                : "Microphone unavailable. Type below for a spoken reply.",
            );
          },
          interrupt,
          () => !!playback,
          duck,
          expectingName,
          () => {
            if (!waiting && !muted && !playback)
              void say("Sorry, I didn’t catch that. Could you repeat it?");
          },
        );
        listen();
        void introduce();
        return;
      } catch {
        if (signal.aborted) return;
      }
    }
    browserListener();
    void introduce();
  }
  function browserListener() {
    const w = window as Browser,
      R = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!R) {
      fallback();
      return;
    }
    rec = new R();
    rec.lang = navigator.languages.find((l) => /^en[-_]/i.test(l)) || "en-US";
    rec.continuous = true;
    rec.interimResults = true;
    rec.onspeechstart = interrupt;
    rec.onspeechend = schedule;
    rec.onresult = (e) => {
      if (muted || signal.aborted) return;
      // Results are cumulative for one recognition session. Replace revisions
      // and only join with earlier sessions if the browser restarted.
      const parts = Array.from(e.results).slice(consumed);
      if (!parts.length) return;
      interrupt();
      partial = parts
        .map((r) => r[0].transcript.trim())
        .join(" ")
        .trim();
      preview(draft());
      cancelTimer();
      if (parts.every((r) => r.isFinal)) {
        consumed = e.results.length;
        committed = draft();
        partial = "";
        schedule();
      }
    };
    rec.onerror = (e) => {
      if (!["aborted", "no-speech"].includes(e.error)) fallback();
    };
    rec.onend = () => {
      consumed = 0;
      if (!rec || signal.aborted || muted) return;
      if (partial) {
        committed = draft();
        partial = "";
        schedule();
      }
      setTimeout(listen, 80);
    };
    signal.addEventListener("abort", () => rec?.abort());
    listen();
  }
  void start().catch(() => {
    if (!signal.aborted) {
      fallback();
      if (!config.key && !config.realtime) void say(welcome);
    }
  });
  return {
    say,
    submit,
    editDraft: (value: string) => {
      committed = value;
      partial = "";
      preview(value);
    },
    manual: (value: boolean) => {
      manual = value;
      schedule();
    },
    stop: () => c.abort(),
    mute: (m: boolean) => {
      muted = m;
      external?.(m);
      stream?.getAudioTracks().forEach((t) => (t.enabled = !m));
      if (m) {
        local?.pause();
        cancelTimer();
        committed = draft();
        partial = "";
        rec?.abort();
      } else {
        listen();
        schedule();
      }
    },
  };
}
