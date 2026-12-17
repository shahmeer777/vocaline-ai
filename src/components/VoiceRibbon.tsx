import { gsap } from "gsap";
import { useEffect, useRef } from "react";

function line(index: number, phase: number, energy: number) {
  const layer = index / 22;
  let d = "";
  for (let i = 0; i <= 120; i++) {
    const x = i / 120,
      envelope = Math.sin(x * Math.PI) ** 2;
    const angle = x * 12 + layer * 3.2 + phase;
    const y =
      90 +
      envelope *
        energy *
        (Math.sin(angle) * 50 +
          Math.sin(x * 21 - layer * 2 - phase * 0.68) * 18 +
          Math.cos(x * 7 + phase) * 9);
    d += (i ? "L" : "M") + i * 4 + " " + y.toFixed(2);
  }
  return d;
}
export default function VoiceRibbon({
  status,
  level,
}: {
  status: string;
  level: number;
}) {
  const svg = useRef<SVGSVGElement>(null);
  const values = useRef({ energy: 0.85, speed: 0.55, level: 0 });
  useEffect(() => {
    values.current.level = level;
  }, [level]);
  useEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const speaking = status === "Speaking…",
      quiet = status === "Muted",
      listening = /Listening|Hearing/.test(status);
    const tween = gsap.to(values.current, {
      energy: quiet ? 0.08 : listening ? 0.28 : speaking ? 0.95 : 0.82,
      speed: quiet ? 0 : speaking ? 3 : status ? 1.65 : 0.55,
      duration: reduced.matches ? 0 : 0.55,
      ease: "power2.out",
    });
    return () => {
      tween.kill();
    };
  }, [status]);
  useEffect(() => {
    const element = svg.current!,
      paths = element.querySelectorAll("path");
    let phase = 0,
      elapsed = 0,
      visible = false;
    const draw = (_: number, delta: number) => {
      elapsed += delta;
      if (elapsed < 33) return;
      const v = values.current;
      phase += (Math.min(elapsed, 100) * v.speed) / 1000;
      elapsed = 0;
      paths.forEach((p, i) =>
        p.setAttribute(
          "d",
          line(i, phase, Math.min(1.1, v.energy + v.level * 2)),
        ),
      );
    };
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      gsap.ticker.remove(draw);
      if (visible && !reduced.matches) gsap.ticker.add(draw);
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    observer.observe(element);
    reduced.addEventListener("change", sync);
    return () => {
      observer.disconnect();
      gsap.ticker.remove(draw);
      reduced.removeEventListener("change", sync);
    };
  }, []);
  return (
    <svg
      className="voiceRibbon"
      viewBox="0 0 480 180"
      ref={svg}
      aria-hidden="true"
      fill="none"
    >
      <defs>
        <linearGradient id="soundInk">
          <stop stopColor="#e9804b" stopOpacity="0" />
          <stop offset=".2" stopColor="#f4834c" />
          <stop offset=".58" stopColor="#bc3915" />
          <stop offset=".82" stopColor="#ef7444" />
          <stop offset="1" stopColor="#e9804b" stopOpacity="0" />
        </linearGradient>
      </defs>
      {Array.from({ length: 23 }, (_, i) => (
        <path
          key={i}
          stroke="url(#soundInk)"
          opacity={0.45 + i * 0.018}
          d={line(i, 0, 0.85)}
        />
      ))}
    </svg>
  );
}
