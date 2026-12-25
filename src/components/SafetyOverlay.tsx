import { FlashlightOff, PhoneCall, X } from "lucide-react";
import type { PendingCall } from "../types";
import { buildPhoneHref } from "../utils/voiceCommands";

interface SafetyOverlayProps {
  pendingCall: PendingCall | null;
  onCancelCall: () => void;
  onConfirmCallNow: () => void;
  screenFlashlight: boolean;
  onCloseScreenFlashlight: () => void;
}

export function SafetyOverlay({
  pendingCall,
  onCancelCall,
  onConfirmCallNow,
  screenFlashlight,
  onCloseScreenFlashlight,
}: SafetyOverlayProps) {
  if (screenFlashlight) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Linterna de pantalla encendida"
        onClick={onCloseScreenFlashlight}
        className="fixed inset-0 z-50 bg-white text-black flex flex-col items-center justify-center p-8 text-center cursor-pointer select-none"
      >
        <FlashlightOff className="w-20 h-20 mb-6" aria-hidden="true" />
        <h2 className="font-display text-4xl font-extrabold">Linterna encendida</h2>
        <p className="mt-3 text-xl font-bold">Toca cualquier parte de la pantalla para apagar.</p>
      </div>
    );
  }

  if (!pendingCall) return null;

  const channelLabel =
    pendingCall.channel === "tel"
      ? "Llamada telefónica"
      : pendingCall.channel === "whatsapp_call"
      ? "Llamada por WhatsApp"
      : pendingCall.channel === "sms"
      ? "Mensaje SMS"
      : "Mensaje de WhatsApp";

  const href = buildPhoneHref(pendingCall.phone, pendingCall.channel, pendingCall.messageText);
  const openInNewTab =
    pendingCall.channel === "whatsapp" ||
    (pendingCall.channel === "whatsapp_call" && href.startsWith("https://"));

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-call-title"
      aria-describedby="confirm-call-desc"
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-end sm:items-center justify-center p-4"
    >
      <div className="vg-surface w-full max-w-lg rounded-3xl p-6 sm:p-8 flex flex-col gap-5 text-center">
        <div>
          <p className="text-sm font-bold vg-text-muted">{channelLabel}</p>
          <h2 id="confirm-call-title" className="mt-1 font-display text-3xl font-extrabold">
            {pendingCall.name}
          </h2>
          <p className="mt-1 font-mono-num text-xl vg-text-muted">{pendingCall.phone}</p>
        </div>

        <div id="confirm-call-desc" className="py-3">
          <div
            className="font-mono-num text-6xl font-bold leading-none"
            style={{ color: "var(--vg-accent)" }}
            aria-live="assertive"
          >
            {pendingCall.secondsLeft}
          </div>
          <p className="mt-2 text-base font-bold vg-text-muted">
            Abriendo en {pendingCall.secondsLeft}{" "}
            {pendingCall.secondsLeft === 1 ? "segundo" : "segundos"}
          </p>
        </div>

        {pendingCall.messageText && (
          <p className="text-base border-t border-b vg-divider py-3">
            Mensaje: “{pendingCall.messageText}”
          </p>
        )}

        {pendingCall.channel === "whatsapp_call" && (
          <p className="text-sm vg-text-muted">
            Se abrirá el chat en WhatsApp para que toques el ícono de llamada.
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <a
            href={href}
            target={openInNewTab ? "_blank" : undefined}
            rel={openInNewTab ? "noopener noreferrer" : undefined}
            onClick={onConfirmCallNow}
            className="vg-accent-btn rounded-2xl py-4 px-5 font-display text-xl font-extrabold flex items-center justify-center gap-2 min-h-[64px]"
          >
            <PhoneCall className="w-6 h-6" aria-hidden="true" />
            <span>{pendingCall.channel === "whatsapp_call" ? "Ir a WhatsApp" : "Abrir ahora"}</span>
          </a>

          <button
            type="button"
            onClick={onCancelCall}
            className="vg-danger-btn rounded-2xl py-4 px-5 font-display text-xl font-extrabold flex items-center justify-center gap-2 cursor-pointer min-h-[64px]"
          >
            <X className="w-6 h-6" aria-hidden="true" />
            <span>Cancelar</span>
          </button>
        </div>
      </div>
    </div>
  );
}
