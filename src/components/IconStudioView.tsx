import React, { useMemo, useState } from 'react';
import { Check, Copy, RotateCcw } from 'lucide-react';
import {
  AdaptiveIconOptions,
  computeAdaptiveIconDots,
  DEFAULT_ICON_OPTIONS,
  generateAdaptiveIconXml,
  generateLauncherBackgroundXml,
  generateLauncherForegroundXml,
} from '../lib/orbMath';

interface IconStudioViewProps {
  iconOptions: AdaptiveIconOptions;
  onChangeOptions: (next: AdaptiveIconOptions) => void;
}

type MaskShape = 'circle' | 'squircle' | 'rounded' | 'square' | 'teardrop';
type XmlTab = 'foreground' | 'background' | 'adaptive' | 'round';

const MASK_CLASSES: Record<MaskShape, string> = {
  circle: 'rounded-full',
  squircle: 'rounded-[34%]',
  rounded: 'rounded-[22%]',
  square: 'rounded-none',
  teardrop: 'rounded-tl-[50%] rounded-tr-[50%] rounded-bl-[50%] rounded-br-[12%]',
};

export const IconStudioView: React.FC<IconStudioViewProps> = ({
  iconOptions,
  onChangeOptions,
}) => {
  const [mask, setMask] = useState<MaskShape>('squircle');
  const [showSafeZone, setShowSafeZone] = useState(true);
  const [xmlTab, setXmlTab] = useState<XmlTab>('foreground');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const dots = useMemo(() => computeAdaptiveIconDots(iconOptions), [iconOptions]);

  const xmlContent = useMemo(() => {
    switch (xmlTab) {
      case 'foreground':
        return generateLauncherForegroundXml(iconOptions);
      case 'background':
        return generateLauncherBackgroundXml();
      case 'adaptive':
      case 'round':
        return generateAdaptiveIconXml();
    }
  }, [xmlTab, iconOptions]);

  const copyXml = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // Clipboard unavailable in restricted iframe
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-6 py-10 space-y-10">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-neutral-900 pb-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Adaptive Vector Icon
          </h1>
          <p className="mt-1 text-sm text-neutral-400">
            Monochrome Fibonacci dot-sphere on a solid pure black 108x108 Android vector canvas. Safe zone 24..84, zero gradients or glow.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onChangeOptions(DEFAULT_ICON_OPTIONS)}
          className="inline-flex items-center gap-2 self-start sm:self-auto px-4 py-2 text-xs font-medium text-neutral-300 border border-neutral-800 rounded-md hover:border-neutral-600 hover:text-white transition-colors whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset defaults
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.15fr] gap-8 items-start">
        <div className="space-y-6">
          <div className="flex flex-col items-center justify-center bg-[#080808] border border-neutral-900 rounded-lg p-10">
            <div className={`relative w-56 h-56 overflow-hidden bg-black border border-neutral-800 ${MASK_CLASSES[mask]} transition-[border-radius] duration-200`}>
              <svg viewBox="0 0 108 108" className="w-full h-full" aria-label="Jarvis adaptive icon preview">
                <rect x="0" y="0" width="108" height="108" fill="#000000" />
                {dots.map((dot, idx) => (
                  <circle
                    key={idx}
                    cx={dot.cx}
                    cy={dot.cy}
                    r={dot.r}
                    fill={dot.fill}
                  />
                ))}
                {showSafeZone && (
                  <g>
                    <rect
                      x="24"
                      y="24"
                      width="60"
                      height="60"
                      fill="none"
                      stroke="#525252"
                      strokeWidth="0.45"
                      strokeDasharray="2 2"
                    />
                    <circle
                      cx="54"
                      cy="54"
                      r="33"
                      fill="none"
                      stroke="#404040"
                      strokeWidth="0.4"
                      strokeDasharray="1.5 2"
                    />
                    <line x1="54" y1="0" x2="54" y2="108" stroke="#262626" strokeWidth="0.35" />
                    <line x1="0" y1="54" x2="108" y2="54" stroke="#262626" strokeWidth="0.35" />
                  </g>
                )}
              </svg>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-1 p-1 bg-neutral-950 border border-neutral-900 rounded-lg">
              {(['circle', 'squircle', 'rounded', 'square', 'teardrop'] as MaskShape[]).map((shape) => (
                <button
                  key={shape}
                  type="button"
                  onClick={() => setMask(shape)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap shrink-0 ${
                    mask === shape
                      ? 'bg-white text-black'
                      : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  {shape}
                </button>
              ))}
            </div>

            <div className="mt-4 flex items-center gap-4 text-xs text-neutral-400">
              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showSafeZone}
                  onChange={(e) => setShowSafeZone(e.target.checked)}
                  className="accent-white rounded"
                />
                Show 24..84 safe zone
              </label>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{dots.length} visible dots</span>
            </div>
          </div>

          {/* Launcher size strip */}
          <div className="flex items-end justify-around bg-[#080808] border border-neutral-900 rounded-lg p-6">
            {[72, 48, 36].map((px) => (
              <div key={px} className="flex flex-col items-center gap-2">
                <div
                  style={{ width: px, height: px }}
                  className={`overflow-hidden bg-black border border-neutral-800 ${MASK_CLASSES[mask]}`}
                >
                  <svg viewBox="0 0 108 108" className="w-full h-full">
                    <rect x="0" y="0" width="108" height="108" fill="#000000" />
                    {dots.map((dot, idx) => (
                      <circle key={idx} cx={dot.cx} cy={dot.cy} r={dot.r} fill={dot.fill} />
                    ))}
                  </svg>
                </div>
                <span className="text-xs text-neutral-500 font-mono tabular-nums">{px}dp</span>
              </div>
            ))}
          </div>

          {/* Geometry controls */}
          <div className="space-y-4 border-t border-neutral-900 pt-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <label className="space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-neutral-300">Dot density</span>
                  <span className="font-mono text-neutral-400 tabular-nums">{iconOptions.dotCount}</span>
                </div>
                <input
                  type="range"
                  min={64}
                  max={180}
                  step={4}
                  value={iconOptions.dotCount}
                  onChange={(e) => onChangeOptions({ ...iconOptions, dotCount: Number(e.target.value) })}
                  className="w-full"
                />
              </label>

              <label className="space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-neutral-300">Sphere radius (max 30)</span>
                  <span className="font-mono text-neutral-400 tabular-nums">{iconOptions.sphereRadius}</span>
                </div>
                <input
                  type="range"
                  min={22}
                  max={29}
                  step={0.5}
                  value={iconOptions.sphereRadius}
                  onChange={(e) => onChangeOptions({ ...iconOptions, sphereRadius: Number(e.target.value) })}
                  className="w-full"
                />
              </label>

              <label className="space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-neutral-300">Front dot radius (#FFFFFF)</span>
                  <span className="font-mono text-neutral-400 tabular-nums">{iconOptions.maxDotRadius.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={1.8}
                  max={2.6}
                  step={0.05}
                  value={iconOptions.maxDotRadius}
                  onChange={(e) => onChangeOptions({ ...iconOptions, maxDotRadius: Number(e.target.value) })}
                  className="w-full"
                />
              </label>

              <label className="space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-neutral-300">Rim dot radius (#808080)</span>
                  <span className="font-mono text-neutral-400 tabular-nums">{iconOptions.minDotRadius.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0.75}
                  max={1.45}
                  step={0.05}
                  value={iconOptions.minDotRadius}
                  onChange={(e) => onChangeOptions({ ...iconOptions, minDotRadius: Number(e.target.value) })}
                  className="w-full"
                />
              </label>
            </div>
          </div>
        </div>

        {/* Live XML Output */}
        <div className="bg-[#080808] border border-neutral-900 rounded-lg overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-neutral-900">
            <div className="flex items-center gap-1 overflow-x-auto">
              {(
                [
                  { id: 'foreground', label: 'ic_launcher_foreground.xml' },
                  { id: 'background', label: 'ic_launcher_background.xml' },
                  { id: 'adaptive', label: 'ic_launcher.xml' },
                  { id: 'round', label: 'ic_launcher_round.xml' },
                ] as { id: XmlTab; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setXmlTab(tab.id)}
                  className={`px-2.5 py-1.5 text-xs font-mono rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    xmlTab === tab.id
                      ? 'bg-neutral-800 text-white'
                      : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => copyXml(xmlTab, xmlContent)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-300 border border-neutral-800 rounded-md hover:border-neutral-600 hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              {copiedKey === xmlTab ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedKey === xmlTab ? 'Copied' : 'Copy XML'}
            </button>
          </div>
          <pre className="p-4 text-xs font-mono text-neutral-300 overflow-auto max-h-[540px] leading-relaxed">
            <code>{xmlContent}</code>
          </pre>
        </div>
      </div>
    </div>
  );
};
