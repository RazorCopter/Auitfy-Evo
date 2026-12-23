"use client";

import { useEffect, useRef } from "react";

export type ParticleCoreState = "waiting" | "writing" | "saving";

type RGB = [number, number, number];

const COUNT = 220;
const TAU = Math.PI * 2;
const TILT = (24 * Math.PI) / 180;
/** Le forme sono disegnate per un raggio di 74, poi scalate alla dimensione richiesta. */
const RING_RADIUS = 74;

const COLORS: Record<"dark" | "light", Record<ParticleCoreState, RGB>> = {
  dark: { waiting: [96, 165, 250], writing: [45, 212, 191], saving: [74, 222, 128] },
  light: { waiting: [37, 99, 235], writing: [13, 122, 112], saving: [21, 128, 61] },
};

/** Posizione e intensità di una particella: due orbite in attesa, un vortice mentre l'IA scrive, un anello alla fine. */
function target(state: ParticleCoreState, i: number, t: number): RGB {
  const u = i / COUNT;
  if (state === "writing") {
    const fall = (u * 3 + t * 0.4) % 1;
    const radius = 40 * (1 - fall) + 26;
    const angle = u * TAU * 5 + t * 2 + fall * 4;
    const fade = fall < 0.12 ? fall / 0.12 : 1 - fall * 0.6;
    return [radius * Math.cos(angle), radius * Math.sin(angle) * 0.9, fade];
  }
  if (state === "saving") {
    const inner = i % 3 === 0;
    const angle = TAU * u + t * 0.35 * (inner ? -1 : 1);
    const radius = inner ? 36 : 56;
    return [radius * Math.cos(angle), radius * Math.sin(angle), 0.9];
  }
  const second = i % 2 === 1;
  const angle = TAU * (Math.floor(i / 2) / (COUNT / 2)) + (second ? t / 8 : -t / 12) * TAU;
  const tilt = second ? TILT : -TILT;
  const x = 64 * Math.cos(angle);
  const y = 24 * Math.sin(angle);
  return [
    x * Math.cos(tilt) - y * Math.sin(tilt),
    x * Math.sin(tilt) + y * Math.cos(tilt),
    0.45 + 0.55 * ((Math.sin(angle) + 1) / 2),
  ];
}

function drawSprite(sprite: HTMLCanvasElement, color: RGB, glow: boolean) {
  const pen = sprite.getContext("2d");
  if (!pen) return;
  const rgb = color.map(Math.round).join(",");
  const light = color.map((v) => Math.round(v + (255 - v) * 0.6)).join(",");
  pen.clearRect(0, 0, 32, 32);
  const fill = pen.createRadialGradient(16, 16, 0, 16, 16, 16);
  if (glow) {
    fill.addColorStop(0, `rgba(${light},1)`);
    fill.addColorStop(0.22, `rgba(${rgb},0.95)`);
    fill.addColorStop(0.3, `rgba(${rgb},0.35)`);
  } else {
    fill.addColorStop(0, `rgba(${rgb},1)`);
    fill.addColorStop(0.6, `rgba(${rgb},0.9)`);
  }
  fill.addColorStop(1, `rgba(${rgb},0)`);
  pen.fillStyle = fill;
  pen.fillRect(0, 0, 32, 32);
}

interface ParticleCoreProps {
  state: ParticleCoreState;
  size?: number;
  /** Contenuto al centro, per esempio il tempo trascorso. */
  children?: React.ReactNode;
}

/** Nucleo di particelle ispirato a KYBER: la forma cambia con la fase reale del lavoro. */
export function ParticleCore({ state, size = 220, children }: ParticleCoreProps) {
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
    const scale = size / 2 / (RING_RADIUS + 10);
    const sprite = document.createElement("canvas");
    sprite.width = sprite.height = 32;

    const isDark = () => document.documentElement.classList.contains("dark");
    const xs = new Float32Array(COUNT);
    const ys = new Float32Array(COUNT);
    const alphas = new Float32Array(COUNT);
    const color: RGB = [...COLORS[isDark() ? "dark" : "light"][stateRef.current]];
    let previous: number | null = null;
    let time = 0;
    let frame = 0;

    const draw = (dt: number, snap: boolean) => {
      time += dt;
      const dark = isDark();
      const wanted = COLORS[dark ? "dark" : "light"][stateRef.current];
      const colorEase = snap ? 1 : 1 - Math.exp(-dt / 0.25);
      for (let k = 0; k < 3; k++) color[k] += (wanted[k] - color[k]) * colorEase;
      drawSprite(sprite, color, dark);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);
      ctx.translate(size / 2, size / 2);
      ctx.strokeStyle = `rgba(${color.map(Math.round).join(",")},0.45)`;
      ctx.lineWidth = 1.5;
      ctx.setLineDash(stateRef.current === "writing" ? [6 * scale, 9 * scale] : []);
      ctx.lineDashOffset = -time * 30;
      ctx.beginPath();
      ctx.arc(0, 0, RING_RADIUS * scale, 0, TAU);
      ctx.stroke();

      // In scuro le luci si sommano; in chiaro sbiancherebbero.
      ctx.globalCompositeOperation = dark ? "lighter" : "source-over";
      const ease = snap ? 1 : 1 - Math.exp(-dt / 0.14);
      for (let i = 0; i < COUNT; i++) {
        const [x, y, alpha] = target(stateRef.current, i, time);
        xs[i] += (x * scale - xs[i]) * ease;
        ys[i] += (y * scale - ys[i]) * ease;
        alphas[i] += (alpha - alphas[i]) * ease;
        const radius = (1.1 + 1.3 * alphas[i]) * Math.sqrt(scale) * (dark ? 4 : 1.6);
        ctx.globalAlpha = Math.min(1, alphas[i]);
        ctx.drawImage(sprite, xs[i] - radius, ys[i] - radius, radius * 2, radius * 2);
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

    const animate = (now: number) => {
      draw(previous === null ? 0 : Math.min((now - previous) / 1000, 0.05), previous === null);
      previous = now;
      frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [size]);

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <canvas ref={canvasRef} aria-hidden="true" className="block h-full w-full" />
      <div className="absolute inset-0 flex items-center justify-center">{children}</div>
    </div>
  );
}
