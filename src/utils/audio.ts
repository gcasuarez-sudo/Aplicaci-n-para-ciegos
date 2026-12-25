import type { AccessibilitySettings } from "../types";

export type EarconKind = "focus" | "confirm" | "listen_start" | "listen_stop" | "error" | "sos";

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    audioCtx = new Ctor();
  }
  if (audioCtx.state === "suspended") {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  gainPeak: number,
  type: OscillatorType = "sine"
) {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playEarcon(kind: EarconKind, enabled: boolean): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  switch (kind) {
    case "focus":
      playTone(ctx, 520, 0, 0.045, 0.06, "triangle");
      break;
    case "confirm":
      playTone(ctx, 587, 0, 0.09, 0.1, "sine");
      playTone(ctx, 880, 0.08, 0.14, 0.1, "sine");
      break;
    case "listen_start":
      playTone(ctx, 440, 0, 0.08, 0.1, "sine");
      playTone(ctx, 660, 0.07, 0.11, 0.1, "sine");
      break;
    case "listen_stop":
      playTone(ctx, 660, 0, 0.07, 0.09, "sine");
      playTone(ctx, 440, 0.06, 0.11, 0.09, "sine");
      break;
    case "error":
      playTone(ctx, 260, 0, 0.12, 0.11, "triangle");
      playTone(ctx, 200, 0.13, 0.16, 0.11, "triangle");
      break;
    case "sos":
      playTone(ctx, 880, 0, 0.18, 0.14, "sawtooth");
      playTone(ctx, 660, 0.2, 0.18, 0.14, "sawtooth");
      playTone(ctx, 880, 0.4, 0.18, 0.14, "sawtooth");
      break;
  }
}

const DTMF_FREQS: Record<string, [number, number]> = {
  "1": [697, 1209],
  "2": [697, 1336],
  "3": [697, 1477],
  "4": [770, 1209],
  "5": [770, 1336],
  "6": [770, 1477],
  "7": [852, 1209],
  "8": [852, 1336],
  "9": [852, 1477],
  "*": [941, 1209],
  "0": [941, 1336],
  "#": [941, 1477],
  "+": [941, 1633],
};

export function playDtmf(key: string, enabled: boolean): void {
  if (!enabled) return;
  const freqs = DTMF_FREQS[key];
  if (!freqs) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  playTone(ctx, freqs[0], 0, 0.11, 0.055, "sine");
  playTone(ctx, freqs[1], 0, 0.11, 0.055, "sine");
}

export function vibratePattern(pattern: number | number[], enabled: boolean): void {
  if (!enabled) return;
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore unsupported vibrate errors
    }
  }
}

export function getSpanishVoices(): SpeechSynthesisVoice[] {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return [];
  const all = window.speechSynthesis.getVoices();
  const spanish = all.filter((v) => v.lang.toLowerCase().startsWith("es"));
  return spanish.length > 0 ? spanish : all;
}

export function stopSpeaking(): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore cancel errors
  }
}

export function speakText(
  text: string,
  settings: Pick<AccessibilitySettings, "speechRate" | "voiceURI">,
  options?: { interrupt?: boolean; onEnd?: () => void }
): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    options?.onEnd?.();
    return;
  }
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) {
    options?.onEnd?.();
    return;
  }

  try {
    if (options?.interrupt !== false) {
      window.speechSynthesis.cancel();
    }
    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.lang = "es-ES";
    utterance.rate = settings.speechRate;
    utterance.pitch = 1.0;

    const voices = window.speechSynthesis.getVoices();
    const chosen =
      (settings.voiceURI ? voices.find((v) => v.voiceURI === settings.voiceURI) : undefined) ||
      voices.find((v) => v.lang.toLowerCase() === "es-es") ||
      voices.find((v) => v.lang.toLowerCase() === "es-mx") ||
      voices.find((v) => v.lang.toLowerCase().startsWith("es"));

    if (chosen) {
      utterance.voice = chosen;
      utterance.lang = chosen.lang;
    }

    if (options?.onEnd) {
      utterance.onend = () => options.onEnd?.();
      utterance.onerror = () => options.onEnd?.();
    }

    window.speechSynthesis.speak(utterance);
  } catch {
    options?.onEnd?.();
  }
}

export function spellPhoneNumber(phone: string): string {
  const digits = phone.replace(/[^\d+]/g, "");
  return digits
    .split("")
    .map((ch) => (ch === "+" ? "más" : ch))
    .join(" ");
}
