import React, { useEffect, useMemo, useRef } from 'react';
import { generateFibonacciSphere, OrbState } from '../lib/orbMath';

interface OrbCanvasProps {
  state: OrbState;
  amplitude: number;
  dotCount?: number;
  size?: number;
  onClick?: () => void;
  className?: string;
}

interface ProjectedDot {
  x: number;
  y: number;
  z: number;
  frontWeight: number;
  radius: number;
}

/**
 * HTML5 Canvas twin of app/src/main/java/com/jarvis/assistant/ui/orb/FibonacciOrb.kt.
 * Renders a pure monochrome white (#FFFFFF) and mid-gray (#808080) Fibonacci dot-sphere
 * with zero glow, zero gradients, and zero colors.
 */
export const OrbCanvas: React.FC<OrbCanvasProps> = ({
  state,
  amplitude,
  dotCount = 220,
  size = 340,
  onClick,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<OrbState>(state);
  const ampRef = useRef<number>(amplitude);
  const dragRef = useRef({ active: false, lastX: 0, lastY: 0, yawOffset: 0, pitchOffset: 0 });

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    ampRef.current = Math.max(0, Math.min(1, amplitude));
  }, [amplitude]);

  const lattice = useMemo(() => generateFibonacciSphere(dotCount), [dotCount]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Pre-allocate dot projection buffer once per dotCount (matches Kotlin ProjectedDot array).
    const buffer: ProjectedDot[] = lattice.map(() => ({
      x: 0,
      y: 0,
      z: 0,
      frontWeight: 0,
      radius: 1,
    }));

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let yaw = 0;
    let smoothSpeed = 0.22;
    let smoothScale = 0.9;
    let smoothWave = 0.015;
    let smoothAmp = 0;

    const renderFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      const currentState = stateRef.current;
      const targetSpeed =
        currentState === 'idle'
          ? 0.22
          : currentState === 'listening'
            ? 0.42
            : currentState === 'thinking'
              ? 1.15
              : 0.58;
      const targetScale =
        currentState === 'idle'
          ? 0.9
          : currentState === 'listening'
            ? 0.95
            : currentState === 'thinking'
              ? 0.88
              : 0.98;
      const targetWave =
        currentState === 'idle'
          ? 0.015
          : currentState === 'listening'
            ? 0.045
            : currentState === 'thinking'
              ? 0.095
              : 0.065;

      const lerpRate = Math.min(1, dt * 6);
      smoothSpeed += (targetSpeed - smoothSpeed) * lerpRate;
      smoothScale += (targetScale - smoothScale) * lerpRate;
      smoothWave += (targetWave - smoothWave) * lerpRate;
      smoothAmp += (ampRef.current - smoothAmp) * Math.min(1, dt * 11);

      if (!prefersReduced) {
        elapsed += dt;
        yaw = (yaw + smoothSpeed * dt) % (Math.PI * 2);
      }

      // Gently damp manual drag offset back toward zero when released
      if (!dragRef.current.active) {
        dragRef.current.pitchOffset *= Math.pow(0.25, dt);
      }

      const cx = size * 0.5;
      const cy = size * 0.5;
      const sphereRadius = size * 0.4 * smoothScale;

      const breathe =
        currentState === 'idle'
          ? 1 + Math.sin(elapsed * 1.4) * 0.025
          : currentState === 'listening'
            ? 1 + Math.sin(elapsed * 3.1) * 0.03 + smoothAmp * 0.14
            : currentState === 'thinking'
              ? 1 + Math.sin(elapsed * 4.8) * 0.035
              : 1 + Math.sin(elapsed * 3.6) * 0.025 + smoothAmp * 0.18;

      const basePitch =
        currentState === 'thinking'
          ? 0.34 + Math.sin(elapsed * 1.6) * 0.22
          : currentState === 'speaking'
            ? 0.2 + Math.sin(elapsed * 1.1) * 0.09
            : currentState === 'listening'
              ? 0.16 + Math.sin(elapsed * 0.9) * 0.06
              : 0.24 + Math.sin(elapsed * 0.5) * 0.05;

      const cosY = Math.cos(yaw + dragRef.current.yawOffset);
      const sinY = Math.sin(yaw + dragRef.current.yawOffset);
      const cosP = Math.cos(basePitch + dragRef.current.pitchOffset);
      const sinP = Math.sin(basePitch + dragRef.current.pitchOffset);

      const minDot = size * 0.0055;
      const maxDot = size * 0.0175;
      const fov = 2.65;

      for (let i = 0; i < lattice.length; i++) {
        const p = lattice[i];
        const dot = buffer[i];

        let wave = 0;
        if (!prefersReduced) {
          if (currentState === 'idle') {
            wave = Math.sin(p.phase * 10 + elapsed * 1.2) * smoothWave;
          } else if (currentState === 'listening') {
            wave = Math.sin(p.y * 6 - elapsed * 5.2) * (smoothWave + smoothAmp * 0.12);
          } else if (currentState === 'thinking') {
            wave =
              Math.sin(p.phase * 18 - elapsed * 6.5) *
              Math.cos(p.x * 4 + elapsed * 2.4) *
              smoothWave;
          } else {
            wave =
              (Math.sin(p.y * 8 + elapsed * 7.2) * 0.5 +
                Math.cos(p.z * 6 - elapsed * 5.1) * 0.5) *
              (smoothWave + smoothAmp * 0.19);
          }
        }

        const radial = breathe + wave;
        const px = p.x * radial;
        const py = p.y * radial;
        const pz = p.z * radial;

        const x1 = px * cosY + pz * sinY;
        const z1 = -px * sinY + pz * cosY;
        const y2 = py * cosP - z1 * sinP;
        const z2 = py * sinP + z1 * cosP;

        const perspective = fov / (fov - z2 * 0.65);
        const depth01 = Math.max(0, Math.min(1, (z2 + 1.2) / 2.4));

        dot.x = cx + x1 * sphereRadius * perspective;
        dot.y = cy + y2 * sphereRadius * perspective;
        dot.z = z2;
        dot.frontWeight = depth01;
        dot.radius = minDot + (maxDot - minDot) * Math.pow(depth01, 1.4);
      }

      buffer.sort((a, b) => a.z - b.z);

      ctx.clearRect(0, 0, size, size);

      for (let i = 0; i < buffer.length; i++) {
        const dot = buffer[i];
        const t = Math.max(0, Math.min(1, dot.frontWeight * 1.15 - 0.15));
        // Monochrome linear interpolation between #808080 (128) and #FFFFFF (255)
        const shade = Math.round(128 + (255 - 128) * t);
        const alpha = 0.28 + 0.72 * dot.frontWeight;

        ctx.fillStyle = `rgba(${shade}, ${shade}, ${shade}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(dot.x, dot.y, dot.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [lattice, size]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    dragRef.current.active = true;
    dragRef.current.lastX = e.clientX;
    dragRef.current.lastY = e.clientY;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.lastX;
    const dy = e.clientY - dragRef.current.lastY;
    dragRef.current.lastX = e.clientX;
    dragRef.current.lastY = e.clientY;
    dragRef.current.yawOffset += dx * 0.008;
    dragRef.current.pitchOffset = Math.max(-0.9, Math.min(0.9, dragRef.current.pitchOffset + dy * 0.008));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    dragRef.current.active = false;
    e.currentTarget.releasePointerCapture(e.pointerId);
  };

  return (
    <canvas
      ref={canvasRef}
      style={{ width: size, height: size }}
      onClick={onClick}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      role="img"
      aria-label={`Jarvis 3D Fibonacci dot-sphere orb in ${state} state`}
      className={`touch-none select-none cursor-grab active:cursor-grabbing ${className}`}
    />
  );
};
