import { useEffect, useRef, useState } from "react";
import { PhoneIncoming, Square, Volume2 } from "lucide-react";
import type { Contact } from "../types";
import { findContactByPhoneNumber } from "../utils/appLauncher";
import { playEarcon, spellPhoneNumber, stopSpeaking, vibratePattern } from "../utils/audio";

interface IncomingCallAnnouncerProps {
  contacts: Contact[];
  earconsEnabled: boolean;
  vibrationEnabled: boolean;
  repeatAlert: boolean;
  onToggleRepeatAlert: (value: boolean) => void;
  onSpeakText: (text: string) => void;
}

const OS_GUIDE_TEXT =
  "Para que tu celular anuncie con voz todas las llamadas reales incluso con la pantalla apagada: En Android, abre la aplicación Teléfono de Google, toca los tres puntos arriba a la derecha, entra en Ajustes, elige Anunciar identificador de llamadas y selecciona Siempre. En iPhone, entra en Ajustes, luego Teléfono, luego Anunciar llamadas y elige Siempre.";

export function IncomingCallAnnouncer({
  contacts,
  earconsEnabled,
  vibrationEnabled,
  repeatAlert,
  onToggleRepeatAlert,
  onSpeakText,
}: IncomingCallAnnouncerProps) {
  const [testNumber, setTestNumber] = useState("");
  const [activeAlert, setActiveAlert] = useState<{
    known: boolean;
    message: string;
    label: string;
  } | null>(null);
  const timerRef = useRef<number | null>(null);

  const stopAlert = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setActiveAlert(null);
    stopSpeaking();
  };

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
      }
    };
  }, []);

  const triggerAnnouncement = (phone: string) => {
    stopAlert();
    const cleaned = phone.trim();
    if (!cleaned) {
      onSpeakText("Escribe o elige un número para probar el anuncio de llamada entrante.");
      return;
    }

    const match = findContactByPhoneNumber(cleaned, contacts);
    const known = Boolean(match);
    const label = match
      ? `${match.name}${match.relation ? ` · ${match.relation}` : ""}`
      : `Número desconocido · ${cleaned}`;
    const message = match
      ? `Llamada entrante de ${match.name}${match.relation ? `, ${match.relation}` : ""}.`
      : `Atención. Llamada entrante de un número desconocido: ${spellPhoneNumber(cleaned)}.`;

    const speakOnce = () => {
      playEarcon(known ? "confirm" : "sos", earconsEnabled);
      vibratePattern(known ? [120, 80, 120] : [220, 100, 220, 100, 220], vibrationEnabled);
      onSpeakText(message);
    };

    setActiveAlert({ known, message, label });
    speakOnce();

    if (repeatAlert) {
      timerRef.current = window.setInterval(speakOnce, 4500);
    }
  };

  const firstKnownPhone = contacts[0]?.phone ?? "+34600112233";

  return (
    <section
      aria-label="Anunciador de llamadas entrantes por voz"
      className="vg-surface rounded-2xl p-5 sm:p-6 flex flex-col gap-5"
    >
      <div className="flex items-start gap-3">
        <PhoneIncoming
          className="w-8 h-8 shrink-0 mt-0.5"
          style={{ color: "var(--vg-accent)" }}
          aria-hidden="true"
        />
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-bold leading-tight">
            Anunciador de llamadas entrantes
          </h2>
          <p className="mt-1 text-sm sm:text-base vg-text-muted">
            Lee con voz el nombre si está en tu agenda, o avisa claramente si es un número desconocido.
          </p>
        </div>
      </div>

      {/* Active alert status */}
      {activeAlert && (
        <div
          role="alert"
          aria-live="assertive"
          className={`${activeAlert.known ? "vg-accent-btn" : "vg-danger-btn"} rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4`}
        >
          <div className="min-w-0">
            <div className="font-display text-lg font-extrabold">{activeAlert.label}</div>
            <p className="text-sm sm:text-base font-bold opacity-95 mt-0.5">{activeAlert.message}</p>
          </div>
          <button
            type="button"
            onClick={stopAlert}
            className="vg-surface rounded-xl px-4 py-2.5 font-bold text-base flex items-center justify-center gap-2 shrink-0 cursor-pointer min-h-[48px]"
          >
            <Square className="w-4 h-4" aria-hidden="true" />
            <span>Detener</span>
          </button>
        </div>
      )}

      {/* Interactive tester */}
      <div className="flex flex-col gap-3">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-bold vg-text-muted">Probar con un número</span>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="tel"
              value={testNumber}
              onChange={(e) => setTestNumber(e.target.value)}
              placeholder="Ej. +34600112233 o 5550199"
              className="vg-surface font-mono-num rounded-xl px-4 py-3 text-base flex-1 min-h-[50px]"
            />
            <button
              type="button"
              onClick={() => triggerAnnouncement(testNumber)}
              className="vg-accent-btn rounded-xl px-5 py-3 font-bold text-base cursor-pointer min-h-[50px] shrink-0"
            >
              Anunciar número
            </button>
          </div>
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => triggerAnnouncement(firstKnownPhone)}
            className="vg-surface-interactive rounded-xl px-4 py-3 font-bold text-sm sm:text-base cursor-pointer min-h-[50px]"
          >
            Probar llamada conocida
          </button>
          <button
            type="button"
            onClick={() => triggerAnnouncement("699887766")}
            className="vg-surface-interactive rounded-xl px-4 py-3 font-bold text-sm sm:text-base cursor-pointer min-h-[50px]"
          >
            Probar número desconocido
          </button>
        </div>

        <label className="flex items-center justify-between gap-3 cursor-pointer min-h-[48px] pt-1">
          <span className="text-base font-bold">Repetir aviso cada 4 segundos hasta detener</span>
          <input
            type="checkbox"
            checked={repeatAlert}
            onChange={(e) => onToggleRepeatAlert(e.target.checked)}
            className="w-6 h-6 accent-yellow-400 shrink-0 cursor-pointer"
          />
        </label>
      </div>

      {/* OS setup guide for real background cellular calls */}
      <div className="pt-4 border-t vg-divider flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-lg font-bold">
            Activar en llamadas reales del celular
          </h3>
          <button
            type="button"
            onClick={() => onSpeakText(OS_GUIDE_TEXT)}
            className="vg-surface-interactive rounded-xl px-3.5 py-2 text-sm font-bold flex items-center gap-1.5 cursor-pointer min-h-[44px]"
          >
            <Volume2 className="w-4 h-4" aria-hidden="true" />
            <span>Escuchar pasos</span>
          </button>
        </div>
        <p className="text-sm vg-text-muted leading-relaxed">
          Los navegadores web no pueden interceptar llamadas telefónicas cuando la app está cerrada. Para que tu celular anuncie siempre quién llama (o número desconocido), activa la función nativa:
        </p>
        <ul className="space-y-2 text-sm sm:text-base">
          <li>
            <strong>Android:</strong> App Teléfono → Menú (3 puntos) → Ajustes → <strong>Anunciar identificador de llamadas</strong> → <strong>Siempre</strong>.
          </li>
          <li>
            <strong>iPhone:</strong> Ajustes → Teléfono → <strong>Anunciar llamadas</strong> → <strong>Siempre</strong>.
          </li>
        </ul>
      </div>
    </section>
  );
}
