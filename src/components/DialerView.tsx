import { useState } from "react";
import { Delete, PhoneCall, Trash2, Volume2 } from "lucide-react";
import type { Contact, TouchMode } from "../types";
import { playDtmf, spellPhoneNumber } from "../utils/audio";

interface DialerViewProps {
  earconsEnabled: boolean;
  onSpeakText: (text: string) => void;
  onDialNumber: (phone: string) => void;
  contacts: Contact[];
  touchMode: TouchMode;
}

const KEYS: Array<{ value: string; letters: string; spoken: string }> = [
  { value: "1", letters: "·", spoken: "uno" },
  { value: "2", letters: "ABC", spoken: "dos" },
  { value: "3", letters: "DEF", spoken: "tres" },
  { value: "4", letters: "GHI", spoken: "cuatro" },
  { value: "5", letters: "JKL", spoken: "cinco" },
  { value: "6", letters: "MNO", spoken: "seis" },
  { value: "7", letters: "PQRS", spoken: "siete" },
  { value: "8", letters: "TUV", spoken: "ocho" },
  { value: "9", letters: "WXYZ", spoken: "nueve" },
  { value: "*", letters: "", spoken: "asterisco" },
  { value: "0", letters: "+", spoken: "cero" },
  { value: "#", letters: "", spoken: "numeral" },
];

export function DialerView({
  earconsEnabled,
  onSpeakText,
  onDialNumber,
  contacts,
}: DialerViewProps) {
  const [digits, setDigits] = useState("");

  const matchingContact = digits.length >= 3
    ? contacts.find((c) => c.phone.replace(/[^\d]/g, "").endsWith(digits.replace(/[^\d]/g, "")))
    : undefined;

  const handlePress = (val: string, spoken: string) => {
    playDtmf(val, earconsEnabled);
    setDigits((prev) => (prev.length < 22 ? prev + val : prev));
    onSpeakText(spoken);
  };

  const handleBackspace = () => {
    if (!digits) {
      onSpeakText("No hay dígitos para borrar.");
      return;
    }
    setDigits((prev) => prev.slice(0, -1));
    onSpeakText("Borrado.");
  };

  const handleClear = () => {
    setDigits("");
    onSpeakText("Número borrado por completo.");
  };

  const handleCall = () => {
    if (!digits.trim()) {
      onSpeakText("Marca primero un número de teléfono.");
      return;
    }
    onDialNumber(digits);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-5 flex flex-col gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold">Teclado numérico</h1>
          <p className="mt-1 text-base vg-text-muted">
            Cada tecla pronuncia su número y emite su tono clásico.
          </p>
        </div>

        <div className="vg-surface rounded-2xl p-6 min-h-[140px] flex flex-col justify-between gap-3">
          <div className="text-sm font-bold vg-text-muted">Número marcado</div>
          <div
            aria-live="polite"
            className="font-mono-num text-3xl sm:text-4xl font-bold tracking-wider break-all min-h-[48px]"
          >
            {digits || "—"}
          </div>
          {matchingContact && (
            <div className="text-base font-bold" style={{ color: "var(--vg-accent)" }}>
              Coincide con {matchingContact.name}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() =>
              digits
                ? onSpeakText(`El número marcado es ${spellPhoneNumber(digits)}`)
                : onSpeakText("No hay ningún número marcado todavía.")
            }
            className="vg-surface-interactive rounded-xl px-4 py-3.5 font-bold text-base flex items-center justify-center gap-2 cursor-pointer min-h-[54px]"
          >
            <Volume2 className="w-5 h-5" aria-hidden="true" />
            <span>Leer número</span>
          </button>

          <button
            type="button"
            onClick={handleClear}
            className="vg-surface-interactive rounded-xl px-4 py-3.5 font-bold text-base flex items-center justify-center gap-2 cursor-pointer min-h-[54px]"
          >
            <Trash2 className="w-5 h-5" aria-hidden="true" />
            <span>Vaciar</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => handlePress("+", "más")}
          className="vg-surface-interactive rounded-xl px-4 py-3 font-bold text-base cursor-pointer min-h-[48px]"
        >
          Añadir prefijo + (internacional)
        </button>
      </div>

      <div className="lg:col-span-7 flex flex-col gap-4">
        <div
          role="group"
          aria-label="Botones numéricos de teléfono"
          className="grid grid-cols-3 gap-3 sm:gap-4"
        >
          {KEYS.map((key) => (
            <button
              key={key.value}
              type="button"
              onClick={() => handlePress(key.value, key.spoken)}
              aria-label={`Número ${key.spoken}`}
              className="vg-surface-interactive rounded-2xl py-4 sm:py-5 flex flex-col items-center justify-center cursor-pointer min-h-[78px] sm:min-h-[88px]"
            >
              <span className="font-mono-num text-3xl sm:text-4xl font-bold leading-none">
                {key.value}
              </span>
              {key.letters && (
                <span className="mt-1 text-xs font-bold vg-text-muted tracking-widest">
                  {key.letters}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-3 gap-3 sm:gap-4">
          <button
            type="button"
            onClick={handleBackspace}
            aria-label="Borrar último dígito"
            className="vg-surface-interactive rounded-2xl py-4 font-bold text-base flex items-center justify-center gap-2 cursor-pointer min-h-[68px]"
          >
            <Delete className="w-6 h-6" aria-hidden="true" />
            <span>Borrar</span>
          </button>

          <button
            type="button"
            onClick={handleCall}
            aria-label={digits ? `Llamar al ${spellPhoneNumber(digits)}` : "Llamar"}
            className="col-span-2 vg-accent-btn rounded-2xl py-4 font-display text-2xl font-extrabold flex items-center justify-center gap-3 cursor-pointer min-h-[68px]"
          >
            <PhoneCall className="w-7 h-7" aria-hidden="true" />
            <span>Llamar</span>
          </button>
        </div>
      </div>
    </div>
  );
}
