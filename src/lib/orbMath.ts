export type OrbState = 'idle' | 'listening' | 'thinking' | 'speaking';

export interface SpherePoint {
  x: number;
  y: number;
  z: number;
  /** Index normalized to [0, 1] for deterministic per-dot wave phase. */
  phase: number;
}

export interface AdaptiveIconOptions {
  dotCount: number;
  sphereRadius: number; // viewport units inside 108x108 (safe zone 24..84 => max radius 30)
  minDotRadius: number; // rim dots (~0.9 - 1.3)
  maxDotRadius: number; // front/center dots (~2.0 - 2.4)
  yawDeg: number;
  pitchDeg: number;
}

export const DEFAULT_ICON_OPTIONS: AdaptiveIconOptions = {
  dotCount: 112,
  sphereRadius: 27,
  minDotRadius: 0.95,
  maxDotRadius: 2.25,
  yawDeg: 0,
  pitchDeg: 14,
};

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

/**
 * Generates evenly distributed unit-sphere coordinates using the Fibonacci lattice.
 * Matches the exact math inside app/src/main/java/com/jarvis/assistant/ui/orb/FibonacciOrb.kt.
 */
export function generateFibonacciSphere(count: number): SpherePoint[] {
  const safeCount = Math.max(12, Math.floor(count));
  const points: SpherePoint[] = new Array(safeCount);

  for (let i = 0; i < safeCount; i++) {
    const t = safeCount === 1 ? 0.5 : i / (safeCount - 1);
    const y = 1 - t * 2;
    const ringRadius = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = GOLDEN_ANGLE * i;

    points[i] = {
      x: Math.cos(theta) * ringRadius,
      y,
      z: Math.sin(theta) * ringRadius,
      phase: t,
    };
  }

  return points;
}

export interface IconDot {
  cx: number;
  cy: number;
  r: number;
  z: number;
  fill: '#FFFFFF' | '#808080';
  alpha: number;
}

/**
 * Computes front-facing symmetrical dots for the 108x108 Android adaptive icon foreground.
 * Uses pure monochrome white (#FFFFFF) center/front dots and mid-gray (#808080) rim dots.
 * No glow, no gradients, no colors.
 */
export function computeAdaptiveIconDots(options: AdaptiveIconOptions): IconDot[] {
  const points = generateFibonacciSphere(options.dotCount);
  const yaw = (options.yawDeg * Math.PI) / 180;
  const pitch = (options.pitchDeg * Math.PI) / 180;
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);

  const dots: IconDot[] = [];

  for (const p of points) {
    // Rotate around Y (yaw) then X (pitch)
    const x1 = p.x * cosY + p.z * sinY;
    const z1 = -p.x * sinY + p.z * cosY;
    const y2 = p.y * cosP - z1 * sinP;
    const z2 = p.y * sinP + z1 * cosP;

    // Slight orthographic-perspective blend keeps outer silhouette symmetrical inside 24..84
    const depth = (z2 + 1) * 0.5; // 0 = back, 1 = front

    // Skip far rear dots to preserve crisp geometric dot readability at launcher sizes (48dp)
    if (z2 < -0.25) continue;

    const frontWeight = Math.min(1, Math.max(0, (z2 + 0.25) / 1.25));
    const cx = 54 + x1 * options.sphereRadius;
    const cy = 54 + y2 * options.sphereRadius;
    const r = options.minDotRadius + (options.maxDotRadius - options.minDotRadius) * Math.pow(frontWeight, 1.15);

    // Center/front dots pure #FFFFFF; outer rim dots mid-gray #808080
    const isFront = z2 >= 0.28;
    dots.push({
      cx: Number(cx.toFixed(2)),
      cy: Number(cy.toFixed(2)),
      r: Number(r.toFixed(2)),
      z: z2,
      fill: isFront ? '#FFFFFF' : '#808080',
      alpha: Number((0.45 + 0.55 * depth).toFixed(2)),
    });
  }

  dots.sort((a, b) => a.z - b.z);
  return dots;
}

/** Formats a circle vector path string compatible with Android VectorDrawable (<path android:pathData="...">). */
function circlePathData(cx: number, cy: number, r: number): string {
  const startX = (cx - r).toFixed(2);
  const cyStr = cy.toFixed(2);
  const rStr = r.toFixed(2);
  const dStr = (r * 2).toFixed(2);
  return `M${startX},${cyStr}a${rStr},${rStr} 0 1,0 ${dStr},0a${rStr},${rStr} 0 1,0 -${dStr},0`;
}

export function generateLauncherBackgroundXml(): string {
  return `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:fillColor="#000000"
        android:pathData="M0,0h108v108h-108z" />
</vector>
`;
}

export function generateLauncherForegroundXml(options: AdaptiveIconOptions): string {
  const dots = computeAdaptiveIconDots(options);
  const whitePaths = dots
    .filter((d) => d.fill === '#FFFFFF')
    .map((d) => `        <path\n            android:fillColor="#FFFFFF"\n            android:pathData="${circlePathData(d.cx, d.cy, d.r)}" />`)
    .join('\n');

  const grayPaths = dots
    .filter((d) => d.fill === '#808080')
    .map((d) => `        <path\n            android:fillColor="#808080"\n            android:pathData="${circlePathData(d.cx, d.cy, d.r)}" />`)
    .join('\n');

  return `<?xml version="1.0" encoding="utf-8"?>
<!--
    Jarvis Adaptive Icon Foreground (108x108 safe zone: 24..84)
    Symmetrical monochrome Fibonacci dot-sphere. No glow, no gradients, no colors.
    Dots: ${dots.length} visible | Radius: ${options.sphereRadius} | Front: #FFFFFF | Rim: #808080
-->
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <group android:name="rim_dots">
${grayPaths}
    </group>
    <group android:name="front_dots">
${whitePaths}
    </group>
</vector>
`;
}

export function generateAdaptiveIconXml(): string {
  return `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/ic_launcher_background" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
    <monochrome android:drawable="@drawable/ic_launcher_foreground" />
</adaptive-icon>
`;
}
