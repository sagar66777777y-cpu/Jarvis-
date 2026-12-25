import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Code2, Mic, MicOff, Send, Volume2, VolumeX } from 'lucide-react';
import { OrbCanvas } from './OrbCanvas';
import { OrbState } from '../lib/orbMath';
import { WAKE_PHRASES } from '../data/androidProject';

interface ToolAction {
  type: string;
  label: string;
  payload: string;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  toolAction?: ToolAction | null;
  audioBase64?: string;
  mimeType?: string;
}

interface AssistantViewProps {
  onOpenOrbCode: () => void;
  grantedPermissions: Record<string, boolean>;
}

const VOICES = ['Kore', 'Zephyr', 'Puck', 'Charon', 'Fenrir'] as const;

type SpeechRecognitionLike = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

export const AssistantView: React.FC<AssistantViewProps> = ({
  onOpenOrbCode,
  grantedPermissions,
}) => {
  const [orbState, setOrbState] = useState<OrbState>('idle');
  const [manualAmp, setManualAmp] = useState(0);
  const [liveAmp, setLiveAmp] = useState(0);
  const [dotCount, setDotCount] = useState(220);
  const [voice, setVoice] = useState<(typeof VOICES)[number]>('Kore');
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [isMicActive, setIsMicActive] = useState(false);
  const [wakeOnlyMode, setWakeOnlyMode] = useState(false);
  const [input, setInput] = useState('');
  const [interimText, setInterimText] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Hello. I am Jarvis. Tap the orb or speak a wake phrase whenever you are ready.',
    },
  ]);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const micRafRef = useRef<number>(0);
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const messagesRef = useRef<ChatMessage[]>(messages);
  const activeAudioRafRef = useRef<number>(0);
  const sendCommandRef = useRef<(raw: string) => void>(() => {});

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  const effectiveAmplitude = Math.max(manualAmp, liveAmp);

  const stopAudioPlayback = useCallback(() => {
    cancelAnimationFrame(activeAudioRafRef.current);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = '';
      audioRef.current = null;
    }
    setLiveAmp(0);
  }, []);

  const playBase64Audio = useCallback(
    async (base64: string, mimeType = 'audio/wav') => {
      stopAudioPlayback();
      const audio = new Audio(`data:${mimeType};base64,${base64}`);
      audioRef.current = audio;
      setOrbState('speaking');

      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!audioCtxRef.current && AudioCtx) {
          audioCtxRef.current = new AudioCtx();
        }
        const ctx = audioCtxRef.current;
        if (ctx) {
          if (ctx.state === 'suspended') await ctx.resume();
          const source = ctx.createMediaElementSource(audio);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 256;
          source.connect(analyser);
          analyser.connect(ctx.destination);
          const data = new Uint8Array(analyser.frequencyBinCount);

          const pump = () => {
            if (!audioRef.current || audioRef.current.paused || audioRef.current.ended) {
              setLiveAmp(0);
              return;
            }
            analyser.getByteTimeDomainData(data);
            let sum = 0;
            for (let i = 0; i < data.length; i++) {
              const v = (data[i] - 128) / 128;
              sum += v * v;
            }
            const rms = Math.sqrt(sum / data.length);
            setLiveAmp(Math.min(1, rms * 4.2));
            activeAudioRafRef.current = requestAnimationFrame(pump);
          };

          audio.onplay = () => {
            activeAudioRafRef.current = requestAnimationFrame(pump);
          };
        }
      } catch {
        // Fallback: audio still plays cleanly without analyser visualization
      }

      audio.onended = () => {
        setLiveAmp(0);
        setOrbState(isMicActive ? 'listening' : 'idle');
      };
      audio.onerror = () => {
        setLiveAmp(0);
        setOrbState('idle');
      };

      try {
        await audio.play();
      } catch {
        setLiveAmp(0);
        setOrbState('idle');
      }
    },
    [isMicActive, stopAudioPlayback],
  );

  const sendCommand = useCallback(
    async (rawText: string) => {
      const cleaned = rawText.trim();
      if (!cleaned || isSending) return;
      setErrorMsg(null);
      setInput('');
      setInterimText('');
      setIsSending(true);
      setOrbState('thinking');

      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        text: cleaned,
      };
      setMessages((prev) => [...prev, userMsg]);

      try {
        const history = messagesRef.current.slice(-8).map((m) => ({
          role: m.role,
          text: m.text,
        }));

        const res = await fetch('/api/jarvis', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: cleaned, history }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || 'Request failed');
        }

        let audioBase64: string | undefined;
        let mimeType: string | undefined;

        if (ttsEnabled && data.reply) {
          try {
            const ttsRes = await fetch('/api/tts', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ text: data.reply, voice }),
            });
            if (ttsRes.ok) {
              const ttsData = await ttsRes.json();
              audioBase64 = ttsData.audioBase64;
              mimeType = ttsData.mimeType || 'audio/wav';
            }
          } catch {
            // Keep text reply even if TTS is temporarily unavailable
          }
        }

        const assistantMsg: ChatMessage = {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: data.reply,
          toolAction: data.toolAction || null,
          audioBase64,
          mimeType,
        };
        setMessages((prev) => [...prev, assistantMsg]);

        if (audioBase64) {
          await playBase64Audio(audioBase64, mimeType);
        } else {
          setOrbState('speaking');
          setTimeout(() => setOrbState('idle'), Math.min(2600, Math.max(900, data.reply.length * 28)));
        }
      } catch (err: unknown) {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to reach Jarvis.');
        setOrbState('idle');
      } finally {
        setIsSending(false);
      }
    },
    [isSending, playBase64Audio, ttsEnabled, voice],
  );

  useEffect(() => {
    sendCommandRef.current = sendCommand;
  }, [sendCommand]);

  const stopMic = useCallback(() => {
    cancelAnimationFrame(micRafRef.current);
    if (recRef.current) {
      try {
        recRef.current.onend = null;
        recRef.current.stop();
      } catch {
        // Ignore stop error
      }
      recRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    setIsMicActive(false);
    setLiveAmp(0);
    setInterimText('');
    setOrbState((prev) => (prev === 'listening' ? 'idle' : prev));
  }, []);

  const startMic = useCallback(async () => {
    if (!grantedPermissions['RECORD_AUDIO']) {
      setErrorMsg('RECORD_AUDIO is disabled in Manifest simulation. Re-enable it in the Manifest tab to test voice capture.');
      return;
    }

    setErrorMsg(null);
    stopAudioPlayback();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;

      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);
        const tick = () => {
          if (!micStreamRef.current) return;
          analyser.getByteTimeDomainData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i++) {
            const v = (data[i] - 128) / 128;
            sum += v * v;
          }
          const rms = Math.sqrt(sum / data.length);
          setLiveAmp(Math.min(1, rms * 5.2));
          micRafRef.current = requestAnimationFrame(tick);
        };
        micRafRef.current = requestAnimationFrame(tick);
      }
    } catch {
      setErrorMsg('Microphone permission was denied. You can still type commands or preview orb states below.');
      return;
    }

    const SpeechCtor =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike; webkitSpeechRecognition?: new () => SpeechRecognitionLike }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionLike }).webkitSpeechRecognition;

    if (SpeechCtor) {
      const recognition = new SpeechCtor();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-US';
      recognition.onresult = (event) => {
        let interim = '';
        let finalText = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const item = event.results[i];
          if (item.isFinal) {
            finalText += item[0].transcript;
          } else {
            interim += item[0].transcript;
          }
        }
        if (interim) setInterimText(interim.trim());
        if (finalText.trim()) {
          const spoken = finalText.trim();
          const lower = spoken.toLowerCase();
          if (wakeOnlyMode) {
            const matched = WAKE_PHRASES.find((phrase) => lower.includes(phrase));
            if (matched) {
              const afterWake = lower.slice(lower.indexOf(matched) + matched.length).trim();
              setInterimText('');
              sendCommandRef.current(afterWake || 'Yes, I heard the wake phrase.');
            }
          } else {
            setInterimText('');
            sendCommandRef.current(spoken);
          }
        }
      };
      recognition.onerror = () => {
        setInterimText('');
      };
      recognition.onend = () => {
        setIsMicActive(false);
        setLiveAmp(0);
      };
      try {
        recognition.start();
        recRef.current = recognition;
      } catch {
        // Keep RMS mic active even if SpeechRecognition fails to start
      }
    }

    setIsMicActive(true);
    setOrbState('listening');
  }, [grantedPermissions, stopAudioPlayback, wakeOnlyMode]);

  useEffect(() => {
    return () => {
      stopMic();
      stopAudioPlayback();
    };
  }, [stopAudioPlayback, stopMic]);

  const toggleMic = () => {
    if (isMicActive) {
      stopMic();
    } else {
      startMic();
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendCommand(input);
  };

  return (
    <div className="mx-auto max-w-6xl px-6 py-8 lg:py-12">
      <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_1fr] gap-10 items-stretch">
        {/* Left: Live 3D Fibonacci Orb Stage */}
        <section className="flex flex-col items-center justify-between bg-black border border-neutral-900 rounded-lg px-6 py-8 min-h-[540px]">
          <div className="w-full flex items-center justify-between text-xs text-neutral-400">
            <span className="capitalize text-neutral-200 font-medium">{orbState}</span>
            <button
              type="button"
              onClick={onOpenOrbCode}
              className="inline-flex items-center gap-1.5 text-neutral-400 hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              <Code2 className="w-3.5 h-3.5" />
              View FibonacciOrb.kt
            </button>
          </div>

          <div className="flex flex-col items-center justify-center py-4">
            <OrbCanvas
              state={orbState}
              amplitude={effectiveAmplitude}
              dotCount={dotCount}
              size={320}
              onClick={toggleMic}
            />
            <p className="mt-2 text-xs text-neutral-500 min-h-[16px] text-center">
              {interimText
                ? `"${interimText}"`
                : isMicActive
                  ? wakeOnlyMode
                    ? `Listening for: ${WAKE_PHRASES.join(', ')}`
                    : 'Microphone live. Speak or drag orb to tilt.'
                  : 'Click orb to listen, or drag to rotate.'}
            </p>
          </div>

          {/* Direct Orb State & Audio Controls */}
          <div className="w-full space-y-4 border-t border-neutral-900 pt-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1 p-1 bg-[#0A0A0A] border border-neutral-900 rounded-lg">
                {(['idle', 'listening', 'thinking', 'speaking'] as OrbState[]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => {
                      if (s !== 'listening' && isMicActive) stopMic();
                      setOrbState(s);
                    }}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap shrink-0 ${
                      orbState === s ? 'bg-white text-black' : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={toggleMic}
                className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                  isMicActive
                    ? 'bg-white text-black border-white'
                    : 'bg-[#0A0A0A] text-white border-neutral-800 hover:border-neutral-600'
                }`}
              >
                {isMicActive ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                {isMicActive ? 'Stop mic' : 'Listen'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <label className="space-y-1.5">
                <div className="flex justify-between text-xs text-neutral-400">
                  <span>Test amplitude</span>
                  <span className="font-mono tabular-nums">{effectiveAmplitude.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={manualAmp}
                  onChange={(e) => setManualAmp(Number(e.target.value))}
                  className="w-full"
                />
              </label>

              <label className="space-y-1.5">
                <div className="flex justify-between text-xs text-neutral-400">
                  <span>Dot count</span>
                  <span className="font-mono tabular-nums">{dotCount}</span>
                </div>
                <input
                  type="range"
                  min={96}
                  max={380}
                  step={8}
                  value={dotCount}
                  onChange={(e) => setDotCount(Number(e.target.value))}
                  className="w-full"
                />
              </label>
            </div>
          </div>
        </section>

        {/* Right: Live Jarvis Voice Session & Settings */}
        <section className="flex flex-col bg-[#070707] border border-neutral-900 rounded-lg overflow-hidden min-h-[540px]">
          <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-neutral-900">
            <div>
              <h2 className="text-sm font-semibold text-white">Voice Preview</h2>
              <p className="text-xs text-neutral-400 mt-0.5">
                com.jarvis.assistant · Default voice {voice}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                aria-label="Assistant voice"
                value={voice}
                onChange={(e) => setVoice(e.target.value as (typeof VOICES)[number])}
                className="bg-black text-white text-xs border border-neutral-800 rounded-md px-2.5 py-1.5 focus:outline-none focus:border-neutral-500"
              >
                {VOICES.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
              <button
                type="button"
                aria-label={ttsEnabled ? 'Mute voice output' : 'Enable voice output'}
                onClick={() => {
                  if (ttsEnabled) stopAudioPlayback();
                  setTtsEnabled(!ttsEnabled);
                }}
                className="p-2 border border-neutral-800 rounded-md text-neutral-300 hover:text-white hover:border-neutral-600 transition-colors"
              >
                {ttsEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`space-y-1.5 ${msg.role === 'user' ? 'text-right' : 'text-left'}`}
              >
                <div className="text-[11px] text-neutral-500">
                  {msg.role === 'user' ? 'You' : `Jarvis · ${voice}`}
                </div>
                <div
                  className={`inline-block max-w-[88%] rounded-lg px-3.5 py-2.5 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-neutral-900 text-white border border-neutral-800'
                      : 'bg-black text-neutral-100 border border-neutral-900'
                  }`}
                >
                  {msg.text}
                </div>

                {msg.toolAction && (
                  <div className="mt-1.5 inline-flex flex-col items-start text-left bg-[#0C0C0C] border border-neutral-800 rounded-md px-3 py-2 text-xs">
                    <span className="text-neutral-200 font-medium">
                      Android Intent Preview · {msg.toolAction.type}
                    </span>
                    <span className="text-neutral-400 mt-0.5">{msg.toolAction.label}</span>
                    <span className="font-mono text-neutral-500 mt-0.5">{msg.toolAction.payload}</span>
                  </div>
                )}

                {msg.audioBase64 && (
                  <div>
                    <button
                      type="button"
                      onClick={() => playBase64Audio(msg.audioBase64!, msg.mimeType)}
                      className="inline-flex items-center gap-1 text-xs text-neutral-400 hover:text-white transition-colors mt-1"
                    >
                      <Volume2 className="w-3 h-3" />
                      Replay audio
                    </button>
                  </div>
                )}
              </div>
            ))}

            {isSending && (
              <div className="text-xs text-neutral-400">Jarvis is thinking…</div>
            )}

            {errorMsg && (
              <div className="text-xs text-neutral-200 bg-neutral-900 border border-neutral-700 rounded-md px-3 py-2">
                {errorMsg}
              </div>
            )}
          </div>

          <div className="px-5 py-3 border-t border-neutral-900 space-y-3 bg-black">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-400">
              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={wakeOnlyMode}
                  onChange={(e) => setWakeOnlyMode(e.target.checked)}
                  className="accent-white rounded"
                />
                Require wake phrase
              </label>
              <span className="font-mono text-[11px] text-neutral-500">
                {WAKE_PHRASES.join(' · ')}
              </span>
            </div>

            <form onSubmit={handleSubmit} className="flex items-center gap-2">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask Jarvis or say 'Set an alarm for 7am'…"
                className="flex-1 bg-[#0B0B0B] text-white placeholder-neutral-500 text-sm px-3.5 py-2.5 rounded-md border border-neutral-800 focus:outline-none focus:border-neutral-500"
              />
              <button
                type="submit"
                disabled={isSending || !input.trim()}
                aria-label="Send message to Jarvis"
                className="inline-flex items-center justify-center px-4 py-2.5 bg-white text-black text-sm font-medium rounded-md disabled:opacity-40 hover:bg-neutral-200 transition-colors shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
};
