"use client";

import { useEffect, useRef } from "react";

interface Beacon {
  x: number; // -1..1 world x
  z: number; // 0.08..1.0 depth
  speed: number;
  size: number;
  phase: number;
}

/**
 * Subtle pointer-reactive 3D perspective architectural wireframe grid + acid-lime keyframe beacons.
 * Automatically renders a crisp static frame when `prefers-reduced-motion: reduce` is enabled.
 */
export default function Canvas3DGrid({ className = "" }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = 0;
    let paused = false;

    const pointer = { tx: 0, ty: 0, x: 0, y: 0 };

    const beacons: Beacon[] = Array.from({ length: 18 }, (_, i) => ({
      x: ((i * 37) % 200) / 100 - 1,
      z: 0.1 + ((i * 53) % 90) / 100,
      speed: 0.035 + (i % 5) * 0.008,
      size: 2.5 + (i % 3) * 1.4,
      phase: i * 0.7,
    }));

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      width = parent.clientWidth;
      height = parent.clientHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawFrame = (tSec: number) => {
      if (width === 0 || height === 0) return;
      ctx.clearRect(0, 0, width, height);

      // Subtle atmospheric acid-lime glow behind focal right stage
      const glowX = width * (0.72 + pointer.x * 0.05);
      const glowY = height * (0.34 + pointer.y * 0.04);
      const rad = ctx.createRadialGradient(glowX, glowY, 12, glowX, glowY, Math.max(width, height) * 0.56);
      rad.addColorStop(0, "rgba(215, 255, 0, 0.11)");
      rad.addColorStop(0.45, "rgba(16, 185, 129, 0.045)");
      rad.addColorStop(1, "rgba(5, 5, 5, 0)");
      ctx.fillStyle = rad;
      ctx.fillRect(0, 0, width, height);

      const horizonY = height * (0.58 + pointer.y * 0.05);
      const vanishX = width * (0.52 + pointer.x * 0.09);
      const floorBottom = height + 40;
      const floorSpan = floorBottom - horizonY;

      // Vertical perspective floor rays
      const rayCount = 20;
      for (let i = -rayCount / 2; i <= rayCount / 2; i += 1) {
        const norm = i / (rayCount / 2);
        const bx = vanishX + norm * width * 1.38;
        const alpha = Math.max(0.02, 0.13 - Math.abs(norm) * 0.09);
        ctx.strokeStyle = `rgba(215, 255, 0, ${alpha.toFixed(3)})`;
        ctx.lineWidth = i === 0 ? 1.2 : 0.8;
        ctx.beginPath();
        ctx.moveTo(vanishX, horizonY);
        ctx.lineTo(bx, floorBottom);
        ctx.stroke();
      }

      // Scrolling horizontal depth strata (exponential perspective projection)
      const rows = 14;
      const scroll = reducedMotion ? 0 : (tSec * 0.42) % 1;
      for (let r = 0; r < rows; r += 1) {
        const raw = (r + scroll) / rows;
        const depth = Math.pow(raw, 2.35);
        const y = horizonY + depth * floorSpan;
        const alpha = Math.min(0.22, depth * 0.24);
        ctx.strokeStyle = `rgba(245, 245, 240, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 0.75 + depth * 0.6;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      // Crisp horizon hairline
      const hGrad = ctx.createLinearGradient(0, horizonY, width, horizonY);
      hGrad.addColorStop(0, "rgba(215, 255, 0, 0)");
      hGrad.addColorStop(0.5, "rgba(215, 255, 0, 0.28)");
      hGrad.addColorStop(1, "rgba(215, 255, 0, 0)");
      ctx.strokeStyle = hGrad;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, horizonY);
      ctx.lineTo(width, horizonY);
      ctx.stroke();

      // Subtle upper coordinate crosshair ring (motion-studio viewfinder feel)
      const ringX = width * (0.22 - pointer.x * 0.03);
      const ringY = height * (0.24 - pointer.y * 0.03);
      ctx.strokeStyle = "rgba(245, 245, 240, 0.05)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(ringX, ringY, Math.min(width, height) * 0.16, 0, Math.PI * 2);
      ctx.stroke();

      // Floating keyframe diamond beacons moving toward viewer
      for (const b of beacons) {
        const z = reducedMotion ? b.z : ((b.z + tSec * b.speed) % 0.92) + 0.08;
        const persp = Math.pow(z, 1.9);
        const sx = vanishX + b.x * width * 0.85 * persp;
        const sy = horizonY - (0.35 + Math.sin(tSec * 1.1 + b.phase) * 0.08) * height * 0.6 * (1 - persp * 0.45) + persp * floorSpan * 0.55;
        const pulse = 0.55 + 0.45 * Math.sin(tSec * 2.4 + b.phase);
        const r = b.size * (0.6 + persp * 0.9);
        const alpha = Math.min(0.85, (0.14 + persp * 0.65) * pulse);

        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = `rgba(215, 255, 0, ${alpha.toFixed(3)})`;
        ctx.fillRect(-r / 2, -r / 2, r, r);
        ctx.restore();
      }

      // Vignette fade into obsidian bottom edge
      const fade = ctx.createLinearGradient(0, height * 0.72, 0, height);
      fade.addColorStop(0, "rgba(5, 5, 5, 0)");
      fade.addColorStop(1, "rgba(5, 5, 5, 1)");
      ctx.fillStyle = fade;
      ctx.fillRect(0, height * 0.72, width, height * 0.28);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (width === 0 || height === 0) return;
      pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.ty = (e.clientY / window.innerHeight) * 2 - 1;
    };

    const onVisibility = () => {
      paused = document.hidden;
    };

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);

    if (reducedMotion) {
      drawFrame(1.4);
    } else {
      const start = performance.now();
      const tick = (now: number) => {
        if (!paused) {
          pointer.x += (pointer.tx - pointer.x) * 0.05;
          pointer.y += (pointer.ty - pointer.y) * 0.05;
          drawFrame((now - start) / 1000);
        }
        rafId = window.requestAnimationFrame(tick);
      };
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
    />
  );
}
