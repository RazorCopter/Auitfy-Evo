"use client";

import { useEffect, useRef } from "react";

interface AutifyParticleLoaderProps {
  mode?: "orb" | "text";
  height?: number;
  className?: string;
  ariaLabel?: string;
}

interface Particle {
  vertical: number;
  horizontal: number;
  angle: number;
  phase: number;
  radius: number;
  color: string;
  x: number;
  y: number;
  wordX: number;
  wordY: number;
}

const PARTICLE_COLORS = ["#9bc1e6", "#fdd85d", "#98d284", "#f48464", "#e2d7c7"];
const PARTICLE_COUNT = 900;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
const TILT_COS = Math.cos(0.29);
const TILT_SIN = Math.sin(0.29);

function sampleWordPoints(word: string): { x: number; y: number }[] {
  const mask = document.createElement("canvas");
  mask.width = 820;
  mask.height = 230;
  const pen = mask.getContext("2d", { willReadFrequently: true });
  if (!pen) return Array.from({ length: PARTICLE_COUNT }, () => ({ x: 0, y: 0 }));

  pen.font = "800 180px system-ui, sans-serif";
  const metrics = pen.measureText(word);
  const glyphWidth =
    Math.max(1, metrics.actualBoundingBoxLeft + metrics.actualBoundingBoxRight);
  const glyphHeight =
    metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent;
  const left = (mask.width - glyphWidth) / 2;
  const top = (mask.height - glyphHeight) / 2;
  pen.fillText(
    word,
    left + metrics.actualBoundingBoxLeft,
    top + metrics.actualBoundingBoxAscent
  );

  const { data } = pen.getImageData(0, 0, mask.width, mask.height);
  const inkAt = (x: number, y: number) => data[(y * mask.width + x) * 4 + 3] >= 160;
  let inkSamples = 0;
  for (let x = 1; x < mask.width; x += 3) {
    for (let y = 1; y < mask.height; y += 3) {
      if (inkAt(x, y)) inkSamples += 1;
    }
  }

  const spacing = Math.max(
    2,
    Math.floor(3 * Math.sqrt(Math.max(1, inkSamples) / (PARTICLE_COUNT * 1.25)))
  );
  const points: { x: number; y: number }[] = [];
  for (let column = 0; column + spacing <= mask.width; column += spacing) {
    for (let row = 0; row + spacing <= mask.height; row += spacing) {
      const x = column + Math.floor(Math.random() * spacing);
      const y = row + Math.floor(Math.random() * spacing);
      if (!inkAt(x, y)) continue;
      points.push({
        x: (x - mask.width / 2) / glyphWidth,
        y: (y - mask.height / 2) / glyphWidth,
      });
    }
  }

  if (points.length === 0) {
    return Array.from({ length: PARTICLE_COUNT }, () => ({ x: 0, y: 0 }));
  }

  points.sort((a, b) => a.x - b.x);
  return Array.from({ length: PARTICLE_COUNT }, (_, index) =>
    points[Math.floor(((index + 0.5) * points.length) / PARTICLE_COUNT)]
  );
}

export function AutifyParticleLoader({
  mode = "orb",
  height = 170,
  className = "",
  ariaLabel = "Animazione particellare Autify",
}: AutifyParticleLoaderProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const modeRef = useRef<"orb" | "text">(mode);
  modeRef.current = mode;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const wordPoints = sampleWordPoints("Autify");

    const particles: Particle[] = Array.from({ length: PARTICLE_COUNT }, (_, index) => {
      const vertical = 1 - (2 * (index + 0.5)) / PARTICLE_COUNT;
      return {
        vertical,
        horizontal: Math.sqrt(1 - vertical * vertical),
        angle: index * GOLDEN_ANGLE,
        phase: Math.random() * Math.PI * 2,
        radius: 0.85 + Math.random() * 0.85,
        color: PARTICLE_COLORS[index % PARTICLE_COLORS.length],
        x: 0,
        y: 0,
        wordX: wordPoints[index]?.x ?? 0,
        wordY: wordPoints[index]?.y ?? 0,
      };
    });

    let width = 0;
    let canvasHeight = 0;
    let previousTime: number | null = null;
    let elapsed = 0;
    let orbAmount = modeRef.current === "orb" ? 1 : 0.95;
    let frameId: number | null = null;

    const draw = (delta: number, snap = false) => {
      if (!width || !canvasHeight) return;

      if (snap || orbAmount < 0.035) {
        ctx.clearRect(0, 0, width, canvasHeight);
      } else {
        ctx.globalCompositeOperation = "destination-out";
        ctx.globalAlpha = 1 - Math.exp(-delta * 20);
        ctx.fillRect(0, 0, width, canvasHeight);
        ctx.globalCompositeOperation = "source-over";
      }

      const isOrb = modeRef.current === "orb";
      const ease = snap ? 1 : 1 - Math.exp(-delta * 6.8);
      orbAmount += ((isOrb ? 1 : 0) - orbAmount) * ease;
      const centerX = width / 2;
      const centerY = canvasHeight / 2;
      const sphereRadius = Math.min(130, width * 0.32, canvasHeight * 0.38);
      const wordWidth = Math.min(460, width * 0.82, canvasHeight * 2.55);
      const particleScale = Math.min(1, wordWidth / 460);

      for (const particle of particles) {
        const angle = particle.angle + elapsed * 0.82;
        const horizontal = particle.horizontal * Math.cos(angle);
        const z = particle.horizontal * Math.sin(angle);
        const depth = z * TILT_COS + particle.vertical * TILT_SIN;
        const vertical = particle.vertical * TILT_COS - z * TILT_SIN;
        const wave = 1 + 0.067 * Math.sin(elapsed * 1.8 + particle.phase);
        const perspective = (1 + depth * 0.17) * sphereRadius * wave;
        const shimmer = snap ? 0 : 0.85 * particleScale;
        const targetX = isOrb
          ? horizontal * perspective
          : particle.wordX * wordWidth +
            Math.sin(elapsed * 2 + particle.phase) * shimmer;
        const targetY = isOrb
          ? vertical * perspective
          : particle.wordY * wordWidth +
            Math.cos(elapsed * 2 + particle.phase) * shimmer;

        particle.x += (targetX - particle.x) * ease;
        particle.y += (targetY - particle.y) * ease;

        const wordSize = Math.max(0.65, particle.radius * particleScale * 1.35);
        const sphereSize = particle.radius * (1.22 + depth * orbAmount * 0.33);
        const size = wordSize + (sphereSize - wordSize) * orbAmount;
        ctx.globalAlpha = Math.min(1, 0.9 + (depth * 0.27 - 0.26) * orbAmount);
        ctx.fillStyle = particle.color;
        ctx.beginPath();
        ctx.arc(centerX + particle.x, centerY + particle.y, size, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalAlpha = 1;
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      canvasHeight = Math.max(1, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(canvasHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw(1 / 60, true);
    };

    const animate = (now: number) => {
      const delta =
        previousTime === null
          ? 1 / 60
          : Math.min((now - previousTime) / 1000, 0.05);
      previousTime = now;
      elapsed += delta;
      draw(delta);
      frameId = requestAnimationFrame(animate);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    if (!motionQuery.matches) {
      frameId = requestAnimationFrame(animate);
    }

    return () => {
      if (frameId !== null) cancelAnimationFrame(frameId);
      ro.disconnect();
    };
  }, []);

  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl bg-white dark:bg-slate-950/75 border border-border/80 dark:border-slate-800/70 ${className}`}
      style={{ height }}
    >
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={ariaLabel}
        className="absolute inset-0 block h-full w-full"
      />
    </div>
  );
}
