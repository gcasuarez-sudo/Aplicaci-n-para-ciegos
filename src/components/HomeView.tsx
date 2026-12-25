import { useEffect, useState } from "react";
import {
  Camera,
  Clock,
  Flashlight,
  FlashlightOff,
  Grid3x3,
  LayoutGrid,
  Mic,
  MicOff,
  Music2,
  PhoneCall,
  PhoneIncoming,
  ShieldAlert,
  Volume2,
} from "lucide-react";
import type { ActionChannel, AppTab, Contact, SpokenLogEntry, TouchMode } from "../types";
import { AccessibleButton } from "./AccessibleTile";

interface HomeViewProps {
  touchMode: TouchMode;
  exploreId: string | null;
  onExplore: (id: string, label: string) => void;
  onNavigate: (tab: AppTab) => void;
  isListening: boolean;
  isProcessingCommand: boolean;
  liveTranscript: string;
  speechSupported: boolean;
  onToggleListening: () => void;
  onRunCommandText: (text: string) => void;
  onSpeakClockSummary: () => void;
  flashlightOn: boolean;
  onToggleFlashlight: () => void;
  onPlayMusicInBrave: () => void;
  onTriggerSos: () => void;
  contacts: Contact[];
  onStartAction: (contact: Contact, channel: ActionChannel) => void;
  recentLog: SpokenLogEntry[];
  onSpeakText: (text: string) => void;
  emergencyNumber: string;
}

const EXAMPLE_COMMANDS = [
  "Llamar por WhatsApp a Mamá",
  "Poner música en Brave",
  "Abrir Instagram",
  "¿Qué hora es?",
];

export function HomeView({
  touchMode,
  exploreId,
  onExplore,
  onNavigate,
  isListening,
  isProcessingCommand,
  liveTranscript,
  speechSupported,
  onToggleListening,
  onRunCommandText,
  onSpeakClockSummary,
  flashlightOn,
  onToggleFlashlight,
  onPlayMusicInBrave,
  onTriggerSos,
  contacts,
  onStartAction,
  recentLog,
  onSpeakText,
  emergencyNumber,
}: HomeViewProps) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 15000);
    return () => window.clearInterval(timer);
  }, []);

  const timeFormatted = new Intl.DateTimeFormat("es-ES", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(now);

  const dateFormatted = new Intl.DateTimeFormat("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(now);

  const emergencyContact = contacts.find((c) => c.isEmergency) ?? contacts[0];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-stretch">
      {/* Left Column: Clock + Primary Voice Control + Transcript */}
      <div className="lg:col-span-5 flex flex-col gap-5">
        <AccessibleButton
          id="home-clock"
          spokenLabel={`Son las ${timeFormatted}. ${dateFormatted}. Toca para escuchar la hora, fecha y batería.`}
          touchMode={touchMode}
          exploreId={exploreId}
          onExplore={onExplore}
          onActivate={onSpeakClockSummary}
          className="vg-surface-interactive w-full rounded-2xl p-5 sm:p-6 text-left flex items-center justify-between gap-4 cursor-pointer min-h-[100px]"
        >
          <div className="min-w-0">
            <div className="font-mono-num text-4xl sm:text-5xl font-bold tracking-tight leading-none">
              {timeFormatted}
            </div>
            <p className="mt-2 text-base vg-text-muted capitalize truncate">
              {dateFormatted}
            </p>
          </div>
          <div className="flex flex-col items-end shrink-0 gap-1">
            <Clock className="w-8 h-8" style={{ color: "var(--vg-accent)" }} aria-hidden="true" />
            <span className="text-sm font-bold" style={{ color: "var(--vg-accent)" }}>
              Escuchar
            </span>
          </div>
        </AccessibleButton>

        <AccessibleButton
          id="home-voice-trigger"
          spokenLabel={
            isListening
              ? "Escuchando tu voz. Toca para detener y ejecutar el comando."
              : "Hablar comando de voz. Puedes decir: llamar por WhatsApp a mamá, poner música en Brave, abrir Instagram o qué hora es."
          }
          touchMode={touchMode}
          exploreId={exploreId}
          onExplore={onExplore}
          onActivate={onToggleListening}
          className={`${
            isListening ? "vg-danger-btn" : "vg-accent-btn"
          } w-full rounded-3xl p-7 sm:p-8 flex flex-col items-center justify-center text-center gap-4 cursor-pointer min-h-[205px] sm:min-h-[225px]`}
        >
          <div className="w-20 h-20 rounded-full border-4 border-current flex items-center justify-center">
            {isListening ? (
              <MicOff className="w-10 h-10" aria-hidden="true" />
            ) : (
              <Mic className="w-10 h-10" aria-hidden="true" />
            )}
          </div>

          <div>
            <div className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
              {isProcessingCommand
                ? "Interpretando orden..."
                : isListening
                ? "Escuchando..."
                : "Hablar comando"}
            </div>
            <p className="mt-1.5 text-base font-bold opacity-90">
              {isListening
                ? "Toca de nuevo para enviar"
                : speechSupported
                ? "Funciona sin Internet para tus órdenes"
                : "Usa las órdenes rápidas de abajo"}
            </p>
          </div>

          {isListening && (
            <div className="flex items-center justify-center gap-1.5 h-8" aria-hidden="true">
              {[0, 0.14, 0.28, 0.42, 0.2].map((delay, i) => (
                <span
                  key={i}
                  className="vg-wave-bar w-1.5 h-7 rounded-full bg-current"
                  style={{ animationDelay: `${delay}s` }}
                />
              ))}
            </div>
          )}
        </AccessibleButton>

        {/* Live transcript & quick phrases */}
        <section
          aria-label="Órdenes rápidas y último mensaje"
          className="vg-surface rounded-2xl p-5 flex flex-col gap-4 flex-1"
        >
          <div>
            <h2 className="font-display text-lg font-bold">Último aviso de voz</h2>
            <p className="mt-1.5 text-base vg-text-muted leading-snug" aria-live="polite">
              {liveTranscript
                ? `Escuchado: “${liveTranscript}”`
                : recentLog[0]?.text ??
                  "Pulsa Hablar comando o toca cualquier botón para escuchar una guía clara."}
            </p>
          </div>

          <div className="pt-3 border-t vg-divider">
            <p className="text-sm font-bold vg-text-muted mb-2.5">Órdenes rápidas para probar</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {EXAMPLE_COMMANDS.map((cmd, idx) => (
                <AccessibleButton
                  key={cmd}
                  id={`home-cmd-${idx}`}
                  spokenLabel={`Ejecutar orden: ${cmd}`}
                  touchMode={touchMode}
                  exploreId={exploreId}
                  onExplore={onExplore}
                  onActivate={() => onRunCommandText(cmd)}
                  className="vg-surface-interactive rounded-xl px-3.5 py-3 text-left text-sm font-bold cursor-pointer min-h-[48px] flex items-center justify-between gap-2"
                >
                  <span className="truncate">{cmd}</span>
                  <Volume2 className="w-4 h-4 shrink-0 opacity-80" aria-hidden="true" />
                </AccessibleButton>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Right Column: Primary Action Tiles + Quick Contacts + SOS */}
      <div className="lg:col-span-7 flex flex-col gap-5">
        <section aria-label="Acciones principales del celular" className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
          <AccessibleButton
            id="home-act-music"
            spokenLabel="Poner música. Abre la aplicación buscador Brave directamente en YouTube."
            touchMode={touchMode}
            exploreId={exploreId}
            onExplore={onExplore}
            onActivate={onPlayMusicInBrave}
            className="vg-accent-btn rounded-2xl p-5 flex flex-col items-start justify-between gap-4 text-left cursor-pointer min-h-[132px]"
          >
            <Music2 className="w-9 h-9" aria-hidden="true" />
            <div>
              <div className="font-display text-lg sm:text-xl font-extrabold leading-tight">Música</div>
              <p className="mt-0.5 text-sm font-bold opacity-90">Brave · YouTube</p>
            </div>
          </AccessibleButton>

          <AccessibleButton
            id="home-act-apps"
            spokenLabel="Apps y redes sociales. Abre WhatsApp, Facebook, Instagram, TikTok, Telegram o agrega tus propias apps."
            touchMode={touchMode}
            exploreId={exploreId}
            onExplore={onExplore}
            onActivate={() => onNavigate("apps")}
            className="vg-surface-interactive rounded-2xl p-5 flex flex-col items-start justify-between gap-4 text-left cursor-pointer min-h-[132px]"
          >
            <LayoutGrid className="w-9 h-9" style={{ color: "var(--vg-accent)" }} aria-hidden="true" />
            <div>
              <div className="font-display text-lg sm:text-xl font-bold leading-tight">Redes y apps</div>
              <p className="mt-0.5 text-sm vg-text-muted">Abrir instaladas</p>
            </div>
          </AccessibleButton>

          <AccessibleButton
            id="home-act-dialer"
            spokenLabel="Teclado numérico. Marca cualquier número escuchando cada dígito."
            touchMode={touchMode}
            exploreId={exploreId}
            onExplore={onExplore}
            onActivate={() => onNavigate("dialer")}
            className="vg-surface-interactive rounded-2xl p-5 flex flex-col items-start justify-between gap-4 text-left cursor-pointer min-h-[132px]"
          >
            <Grid3x3 className="w-9 h-9" style={{ color: "var(--vg-accent)" }} aria-hidden="true" />
            <div>
              <div className="font-display text-lg sm:text-xl font-bold leading-tight">Teclado</div>
              <p className="mt-0.5 text-sm vg-text-muted">Marcar número</p>
            </div>
          </AccessibleButton>

          <AccessibleButton
            id="home-act-camera"
            spokenLabel="Lector de cámara. Lee carteles, cartas, medicamentos o describe lo que tienes delante. Requiere Internet."
            touchMode={touchMode}
            exploreId={exploreId}
            onExplore={onExplore}
            onActivate={() => onNavigate("camera")}
            className="vg-surface-interactive rounded-2xl p-5 flex flex-col items-start justify-between gap-4 text-left cursor-pointer min-h-[132px]"
          >
            <Camera className="w-9 h-9" style={{ color: "var(--vg-accent)" }} aria-hidden="true" />
            <div>
              <div className="font-display text-lg sm:text-xl font-bold leading-tight">Lector cámara</div>
              <p className="mt-0.5 text-sm vg-text-muted">Leer texto</p>
            </div>
          </AccessibleButton>

          <AccessibleButton
            id="home-act-incoming"
            spokenLabel="Anunciar llamadas entrantes. Prueba el aviso por voz de contactos y números desconocidos, y mira cómo activarlo en Android o iPhone."
            touchMode={touchMode}
            exploreId={exploreId}
            onExplore={onExplore}
            onActivate={() => onNavigate("settings")}
            className="vg-surface-interactive rounded-2xl p-5 flex flex-col items-start justify-between gap-4 text-left cursor-pointer min-h-[132px]"
          >
            <PhoneIncoming className="w-9 h-9" style={{ color: "var(--vg-accent)" }} aria-hidden="true" />
            <div>
              <div className="font-display text-lg sm:text-xl font-bold leading-tight">Quién llama</div>
              <p className="mt-0.5 text-sm vg-text-muted">Aviso de voz</p>
            </div>
          </AccessibleButton>

          <AccessibleButton
            id="home-act-flashlight"
            spokenLabel={
              flashlightOn
                ? "Linterna encendida. Toca para apagar la luz."
                : "Linterna apagada. Toca para encender la luz."
            }
            touchMode={touchMode}
            exploreId={exploreId}
            onExplore={onExplore}
            onActivate={onToggleFlashlight}
            className={`${
              flashlightOn ? "vg-accent-btn" : "vg-surface-interactive"
            } rounded-2xl p-5 flex flex-col items-start justify-between gap-4 text-left cursor-pointer min-h-[132px]`}
          >
            {flashlightOn ? (
              <FlashlightOff className="w-9 h-9" aria-hidden="true" />
            ) : (
              <Flashlight className="w-9 h-9" style={{ color: "var(--vg-accent)" }} aria-hidden="true" />
            )}
            <div>
              <div className="font-display text-lg sm:text-xl font-bold leading-tight">
                {flashlightOn ? "Apagar luz" : "Linterna"}
              </div>
              <p className={`mt-0.5 text-sm ${flashlightOn ? "opacity-90 font-bold" : "vg-text-muted"}`}>
                {flashlightOn ? "Encendida" : "Flash o pantalla"}
              </p>
            </div>
          </AccessibleButton>
        </section>

        {/* Quick Dial Contacts with both Phone and WhatsApp Call */}
        <section aria-label="Llamada rápida" className="vg-surface rounded-2xl p-5 flex flex-col gap-3 flex-1">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-xl font-bold">Llamada rápida</h2>
            <button
              type="button"
              onClick={() => {
                onSpeakText(`Tienes ${contacts.length} contactos guardados.`);
                onNavigate("contacts");
              }}
              className="text-sm font-bold underline underline-offset-4 cursor-pointer min-h-[44px] px-2 flex items-center"
              style={{ color: "var(--vg-accent)" }}
            >
              Ver todos
            </button>
          </div>

          {contacts.length === 0 ? (
            <p className="text-base vg-text-muted py-4">
              Aún no hay contactos guardados. Agrega un contacto en la pestaña Contactos.
            </p>
          ) : (
            <div className="divide-y vg-divider">
              {contacts.slice(0, 3).map((contact) => (
                <div
                  key={contact.id}
                  className="py-3 first:pt-1 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-lg truncate">{contact.name}</div>
                    <div className="text-sm vg-text-muted flex items-center gap-2">
                      <span>{contact.relation || "Contacto"}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num">{contact.phone}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <AccessibleButton
                      id={`home-quick-call-${contact.id}`}
                      spokenLabel={`Llamar por teléfono a ${contact.name}`}
                      touchMode={touchMode}
                      exploreId={exploreId}
                      onExplore={onExplore}
                      onActivate={() => onStartAction(contact, "tel")}
                      className="vg-accent-btn rounded-xl px-4 py-2.5 font-bold text-sm sm:text-base flex items-center gap-1.5 cursor-pointer min-h-[48px]"
                    >
                      <PhoneCall className="w-4 h-4" aria-hidden="true" />
                      <span>Llamar</span>
                    </AccessibleButton>
                    <AccessibleButton
                      id={`home-quick-wa-${contact.id}`}
                      spokenLabel={`Llamar por WhatsApp a ${contact.name}`}
                      touchMode={touchMode}
                      exploreId={exploreId}
                      onExplore={onExplore}
                      onActivate={() => onStartAction(contact, "whatsapp_call")}
                      className="vg-surface-interactive rounded-xl px-3.5 py-2.5 font-bold text-sm sm:text-base flex items-center gap-1.5 cursor-pointer min-h-[48px]"
                    >
                      <span>WhatsApp</span>
                    </AccessibleButton>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Emergency SOS Banner */}
        <AccessibleButton
          id="home-sos"
          spokenLabel={`Botón de emergencia SOS. Llama a ${
            emergencyContact ? emergencyContact.name : emergencyNumber
          } con confirmación de seguridad.`}
          touchMode={touchMode}
          exploreId={exploreId}
          onExplore={onExplore}
          onActivate={onTriggerSos}
          className="vg-danger-btn w-full rounded-2xl px-6 py-5 flex items-center justify-between gap-4 text-left cursor-pointer min-h-[80px]"
        >
          <div className="flex items-center gap-4 min-w-0">
            <ShieldAlert className="w-10 h-10 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <div className="font-display text-xl sm:text-2xl font-extrabold leading-tight">
                Emergencia SOS
              </div>
              <p className="text-sm sm:text-base font-bold opacity-95 truncate">
                {emergencyContact
                  ? `Contactar a ${emergencyContact.name} o ${emergencyNumber}`
                  : `Llamar al ${emergencyNumber}`}
              </p>
            </div>
          </div>
          <span className="font-mono-num text-lg font-bold shrink-0">{emergencyNumber}</span>
        </AccessibleButton>
      </div>
    </div>
  );
}
