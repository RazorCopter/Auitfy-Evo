"use client";

import { useEffect, useRef } from "react";

export type ParticleSphereState = "scanning" | "paused" | "waiting" | "writing" | "saving";

type RGB = [number, number, number];

const COUNT = 2400;
const TAU = Math.PI * 2;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
const TILT_COS = Math.cos(0.38);
const TILT_SIN = Math.sin(0.38);
/** Distanza dell'osservatore, in raggi della sfera: più è piccola, più la profondità si nota. */
const CAMERA = 3;

/** Sfumatura che attraversa la sfera, colore della fascia di scansione e colore finale. */
const PALETTE: Record<"dark" | "light", { from: RGB; middle: RGB; to: RGB; flash: RGB; done: RGB }> = {
  dark: {
    from: [94, 234, 212],
    middle: [96, 165, 250],
    to: [192, 132, 252],
    flash: [255, 255, 255],
    done: [110, 231, 160],
  },
  light: {
    from: [13, 148, 136],
    middle: [37, 99, 235],
    to: [147, 51, 234],
    flash: [15, 23, 42],
    done: [21, 128, 61],
  },
};

/** Giri al secondo, altezza delle onde, raggio, fascia di scansione e colore finale per ogni fase. */
const MOTION: Record<
  ParticleSphereState,
  { spin: number; wave: number; radius: number; scan: number; done: number }
> = {
  scanning: { spin: 0.08, wave: 0.01, radius: 0.96, scan: 1, done: 0 },
  paused: { spin: 0.03, wave: 0.015, radius: 0.9, scan: 0, done: 0 },
  waiting: { spin: 0.06, wave: 0.02, radius: 0.9, scan: 0, done: 0 },
  writing: { spin: 0.1, wave: 0.026, radius: 0.94, scan: 0, done: 0 },
  saving: { spin: 0.18, wave: 0.01, radius: 0.76, scan: 0, done: 1 },
};

/** Grana irregolare ma stabile tra 0 e 1: niente numeri casuali, il disegno è sempre lo stesso. */
const grainOf = (index: number) => Math.abs((Math.sin(index * 12.9898) * 43758.5453) % 1);

const POINTS = Array.from({ length: COUNT }, (_, index) => {
  const grain = grainOf(index + 1);
  const y = 1 - (2 * (index + 0.5)) / COUNT;
  const ring = Math.sqrt(1 - y * y);
  // Un piccolo scarto rompe la griglia regolare dei punti.
  const angle = index * GOLDEN_ANGLE + (grain - 0.5) * 0.09;
  return { x: ring * Math.cos(angle), y, z: ring * Math.sin(angle), grain };
});

interface ParticleSphereProps {
  state: ParticleSphereState;
  size?: number;
}

/** Sfera di particelle in tre dimensioni: il movimento cambia con la fase reale del lavoro. */
export function ParticleSphere({ state, size = 260 }: ParticleSphereProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef(state);
  const redrawRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    stateRef.current = state;
    redrawRef.current?.();
  }, [state]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = canvas.height = Math.round(size * dpr);
    const sphere = size * 0.36;
    const now = { ...MOTION[stateRef.current] };
    let turn = 0;
    let time = 0;
    let previous: number | null = null;
    let frame = 0;

    const draw = (dt: number, snap: boolean) => {
      const wanted = MOTION[stateRef.current];
      const ease = snap ? 1 : 1 - Math.exp(-dt / 0.45);
      for (const key of Object.keys(now) as (keyof typeof now)[]) {
        now[key] += (wanted[key] - now[key]) * ease;
      }
      time += dt;
      turn += dt * now.spin * TAU;

      const dark = document.documentElement.classList.contains("dark");
      const { from, middle, to, flash, done } = PALETTE[dark ? "dark" : "light"];
      const cos = Math.cos(turn);
      const sin = Math.sin(turn);
      const band = Math.cos(time * 1.6) * 1.1;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);
      ctx.translate(size / 2, size / 2);

      // Luce interna: dà corpo alla sfera senza bisogno di un riquadro.
      const core = middle.map((v, k) => Math.round(v + (done[k] - v) * now.done)).join(",");
      const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, sphere * 1.35 * now.radius);
      glow.addColorStop(0, `rgba(${core},${dark ? 0.3 : 0.16})`);
      glow.addColorStop(0.65, `rgba(${core},${dark ? 0.1 : 0.06})`);
      glow.addColorStop(1, `rgba(${core},0)`);
      ctx.fillStyle = glow;
      ctx.fillRect(-size / 2, -size / 2, size, size);

      // In scuro le luci si sommano; in chiaro sbiancherebbero.
      ctx.globalCompositeOperation = dark ? "lighter" : "source-over";
      for (const point of POINTS) {
        // Creste che scorrono dal polo verso il basso mentre il modello scrive.
        const crest = Math.sin(point.y * 10 + 0.9 * Math.sin(point.x * 2 + time * 0.6) - time * 3);
        // Fascia che passa sulla sfera mentre il testo viene anonimizzato.
        const lit = now.scan * Math.exp(-(((point.y - band) / 0.11) ** 2));
        const r = now.radius * (1 + now.wave * crest + 0.02 * point.grain + 0.045 * lit);

        const x = (point.x * cos + point.z * sin) * r;
        const spun = (point.z * cos - point.x * sin) * r;
        const y = point.y * r * TILT_COS - spun * TILT_SIN;
        const z = spun * TILT_COS + point.y * r * TILT_SIN;
        const near = Math.max(0, Math.min(1, (z + 1) / 2));
        const zoom = CAMERA / (CAMERA - z);

        const blend = Math.max(0, Math.min(1, 0.5 + 0.38 * x + 0.38 * y)) * 2;
        const light = Math.min(1, lit * 0.8 + Math.max(0, crest) * now.wave * 20);
        const mix = (k: number) => {
          const tint =
            blend < 1
              ? from[k] + (middle[k] - from[k]) * blend
              : middle[k] + (to[k] - middle[k]) * (blend - 1);
          const base = tint + (done[k] - tint) * now.done;
          return Math.round(base + (flash[k] - base) * light);
        };
        ctx.globalAlpha = Math.min(1, 0.1 + near ** 1.6 * 0.9 + lit * 0.4);
        ctx.fillStyle = `rgb(${mix(0)},${mix(1)},${mix(2)})`;
        ctx.beginPath();
        ctx.arc(
          x * zoom * sphere,
          y * zoom * sphere,
          (0.35 + near * (0.55 + 0.65 * point.grain) + light * 0.4) * (size / 260),
          0,
          TAU
        );
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    };

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      redrawRef.current = () => draw(0, true);
      redrawRef.current();
      return () => {
        redrawRef.current = null;
      };
    }

    const animate = (at: number) => {
      draw(previous === null ? 0 : Math.min((at - previous) / 1000, 0.05), previous === null);
      previous = at;
      frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [size]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="block shrink-0"
      style={{ width: size, height: size }}
    />
  );
}
