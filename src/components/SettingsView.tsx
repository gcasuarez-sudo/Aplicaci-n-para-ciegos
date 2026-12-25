import { useEffect, useState } from "react";
import { RotateCcw, Volume2, WifiOff } from "lucide-react";
import type { AccessibilitySettings, Contact, ContrastTheme, TextScale, TouchMode } from "../types";
import { getSpanishVoices } from "../utils/audio";
import { IncomingCallAnnouncer } from "./IncomingCallAnnouncer";
import { PWAInstallButton } from "./PWAInstallButton";

interface SettingsViewProps {
  settings: AccessibilitySettings;
  contacts: Contact[];
  isOnline: boolean;
  onUpdateSettings: (patch: Partial<AccessibilitySettings>) => void;
  onResetSettings: () => void;
  onSpeakText: (text: string) => void;
}

const VOICE_GUIDE_TEXT =
  "Comandos de voz disponibles incluso sin Internet: Di Llamar a seguido del nombre del contacto. Di Llamar por WhatsApp a seguido del nombre para abrir su chat y llamar en WhatsApp. Di Poner música o Poner música de salsa para abrir el navegador Brave en YouTube. Di Abrir Instagram, Abrir Facebook, Abrir TikTok, Abrir Telegram o cualquier app que agregues. Di Qué hora es, Qué día es o Batería. Di Linterna para encender o apagar la luz. Di Más rápido o Más lento para ajustar la voz. Di Silencio para callar o Repetir para volver a escuchar.";

export function SettingsView({
  settings,
  contacts,
  isOnline,
  onUpdateSettings,
  onResetSettings,
  onSpeakText,
}: SettingsViewProps) {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  useEffect(() => {
    const update = () => setVoices(getSpanishVoices());
    update();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.addEventListener("voiceschanged", update);
      return () => window.speechSynthesis.removeEventListener("voiceschanged", update);
    }
    return undefined;
  }, []);

  const themes: Array<{ id: ContrastTheme; label: string; desc: string }> = [
    { id: "yellow", label: "Negro / Amarillo", desc: "Máximo contraste para baja visión" },
    { id: "white", label: "Negro / Blanco", desc: "Contraste monocromático puro" },
    { id: "light", label: "Claro / Negro", desc: "Fondo claro para luz solar" },
  ];

  const scales: Array<{ id: TextScale; label: string }> = [
    { id: "normal", label: "Normal" },
    { id: "large", label: "Grande" },
    { id: "xl", label: "Extra grande" },
  ];

  const rates = [0.75, 1.0, 1.25, 1.5];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold">Ajustes de accesibilidad</h1>
          <p className="mt-1 text-base vg-text-muted">
            Personaliza uso sin Internet, anuncio de llamadas, voz y contraste.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            onResetSettings();
            onSpeakText("Ajustes restablecidos a los valores recomendados.");
          }}
          className="vg-surface-interactive rounded-xl px-5 py-3 font-bold text-base flex items-center justify-center gap-2 cursor-pointer min-h-[50px] shrink-0"
        >
          <RotateCcw className="w-5 h-5" aria-hidden="true" />
          <span>Restablecer</span>
        </button>
      </div>

      {/* Offline & PWA Install Panel */}
      <section aria-label="Uso sin Internet e instalación" className="vg-surface rounded-2xl p-5 sm:p-6 flex flex-col gap-4">
        <div className="flex items-start gap-3">
          <WifiOff className="w-8 h-8 shrink-0 mt-0.5" style={{ color: "var(--vg-accent)" }} aria-hidden="true" />
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold leading-tight">
              Uso sin Internet (Instalación en celular)
            </h2>
            <p className="mt-1 text-sm sm:text-base vg-text-muted">
              {isOnline
                ? "Conectado ahora. VozGuía guarda sus archivos y comandos locales para abrir y funcionar aunque no tengas datos ni Wi-Fi."
                : "Sin conexión ahora. VozGuía está funcionando completamente en modo local."}
            </p>
          </div>
        </div>

        <PWAInstallButton onSpeakText={onSpeakText} variant="accent" />

        <label className="pt-3 border-t vg-divider flex items-center justify-between gap-4 cursor-pointer min-h-[56px]">
          <div>
            <div className="font-bold text-base">Modo solo sin Internet</div>
            <div className="text-sm vg-text-muted">
              Procesa todas las órdenes únicamente en tu teléfono sin enviar texto al servidor
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.offlineOnly}
            onChange={(e) => {
              onUpdateSettings({ offlineOnly: e.target.checked });
              onSpeakText(
                e.target.checked
                  ? "Modo solo sin Internet activado. Todo se procesará de forma local."
                  : "Modo híbrido activado."
              );
            }}
            className="w-7 h-7 accent-yellow-400 shrink-0 cursor-pointer"
          />
        </label>
      </section>

      {/* Incoming Call Voice Announcer */}
      <IncomingCallAnnouncer
        contacts={contacts}
        earconsEnabled={settings.earconsEnabled}
        vibrationEnabled={settings.vibrationEnabled}
        repeatAlert={settings.repeatIncomingAlert}
        onToggleRepeatAlert={(value) => onUpdateSettings({ repeatIncomingAlert: value })}
        onSpeakText={onSpeakText}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Visual contrast & text scale */}
        <section className="vg-surface rounded-2xl p-5 sm:p-6 flex flex-col gap-5">
          <h2 className="font-display text-xl font-bold">Pantalla y contraste</h2>

          <div className="flex flex-col gap-2.5">
            <span className="text-sm font-bold vg-text-muted">Tema de color</span>
            <div className="grid grid-cols-1 gap-2.5">
              {themes.map((t) => {
                const active = settings.theme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      onUpdateSettings({ theme: t.id });
                      onSpeakText(`Tema ${t.label} activado.`);
                    }}
                    className={`${
                      active ? "vg-accent-btn" : "vg-surface-interactive"
                    } rounded-xl px-4 py-3.5 text-left flex items-center justify-between gap-3 cursor-pointer min-h-[58px]`}
                  >
                    <div>
                      <div className="font-bold text-base">{t.label}</div>
                      <div className={`text-sm ${active ? "opacity-90" : "vg-text-muted"}`}>
                        {t.desc}
                      </div>
                    </div>
                    {active && <span className="text-sm font-bold shrink-0">Activo</span>}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-2.5 pt-2 border-t vg-divider">
            <span className="text-sm font-bold vg-text-muted">Tamaño de letra</span>
            <div className="grid grid-cols-3 gap-2">
              {scales.map((s) => {
                const active = settings.textScale === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      onUpdateSettings({ textScale: s.id });
                      onSpeakText(`Tamaño de letra ${s.label}.`);
                    }}
                    className={`${
                      active ? "vg-accent-btn" : "vg-surface-interactive"
                    } rounded-xl py-3 px-2 font-bold text-sm sm:text-base cursor-pointer min-h-[50px]`}
                  >
                    {s.label}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Voice settings */}
        <section className="vg-surface rounded-2xl p-5 sm:p-6 flex flex-col gap-5">
          <h2 className="font-display text-xl font-bold">Voz en español</h2>

          <div className="flex flex-col gap-2.5">
            <span className="text-sm font-bold vg-text-muted">Velocidad de lectura</span>
            <div className="grid grid-cols-4 gap-2">
              {rates.map((r) => {
                const active = Math.abs(settings.speechRate - r) < 0.05;
                return (
                  <button
                    key={r}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      onUpdateSettings({ speechRate: r });
                      onSpeakText(`Velocidad ${r} aplicada.`);
                    }}
                    className={`${
                      active ? "vg-accent-btn" : "vg-surface-interactive"
                    } rounded-xl py-3 font-mono-num font-bold text-base cursor-pointer min-h-[50px]`}
                  >
                    {r}x
                  </button>
                );
              })}
            </div>
          </div>

          <label className="flex flex-col gap-2">
            <span className="text-sm font-bold vg-text-muted">Voz del dispositivo</span>
            <select
              value={settings.voiceURI}
              onChange={(e) => {
                onUpdateSettings({ voiceURI: e.target.value });
                onSpeakText("Voz cambiada.");
              }}
              className="vg-surface rounded-xl px-4 py-3 text-base min-h-[52px]"
            >
              <option value="">Automática (mejor voz en español)</option>
              {voices.map((v) => (
                <option key={v.voiceURI} value={v.voiceURI}>
                  {v.name} ({v.lang})
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={() =>
              onSpeakText(
                "Hola, soy VozGuía. Esta es la velocidad y la voz configurada para ayudarte a controlar tu celular sin Internet."
              )
            }
            className="vg-accent-btn rounded-xl px-5 py-3.5 font-bold text-base flex items-center justify-center gap-2 cursor-pointer min-h-[52px]"
          >
            <Volume2 className="w-5 h-5" aria-hidden="true" />
            <span>Probar voz ahora</span>
          </button>
        </section>

        {/* Touch mode & safety */}
        <section className="vg-surface rounded-2xl p-5 sm:p-6 flex flex-col gap-5">
          <h2 className="font-display text-xl font-bold">Tacto, sonidos y seguridad</h2>

          <div className="flex flex-col gap-2.5">
            <span className="text-sm font-bold vg-text-muted">Modo de toque</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {(
                [
                  { id: "direct", label: "Toque directo", desc: "1 toque activa la opción" },
                  { id: "explore", label: "Explorar tocando", desc: "1 toque lee, 2 activan" },
                ] as Array<{ id: TouchMode; label: string; desc: string }>
              ).map((m) => {
                const active = settings.touchMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      onUpdateSettings({ touchMode: m.id });
                      onSpeakText(
                        m.id === "explore"
                          ? "Modo explorar activado. Un toque lee el botón y dos toques lo activan."
                          : "Modo toque directo activado."
                      );
                    }}
                    className={`${
                      active ? "vg-accent-btn" : "vg-surface-interactive"
                    } rounded-xl px-4 py-3 text-left cursor-pointer min-h-[64px]`}
                  >
                    <div className="font-bold text-base">{m.label}</div>
                    <div className={`text-sm ${active ? "opacity-90" : "vg-text-muted"}`}>{m.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="divide-y vg-divider">
            {(
              [
                {
                  key: "confirmBeforeCall",
                  label: "Confirmar antes de llamar",
                  desc: "Cuenta atrás hablada de 5 segundos para evitar llamadas accidentales",
                },
                {
                  key: "earconsEnabled",
                  label: "Sonidos guía",
                  desc: "Pitidos suaves al enfocar, escuchar o confirmar acciones",
                },
                {
                  key: "vibrationEnabled",
                  label: "Vibración háptica",
                  desc: "Respuesta física al tocar controles en celulares compatibles",
                },
                {
                  key: "autoAnnounceScreens",
                  label: "Anunciar cambio de pantalla",
                  desc: "Dice en voz alta en qué sección te encuentras al cambiar de pestaña",
                },
              ] as const
            ).map((item) => {
              const checked = settings[item.key];
              return (
                <label
                  key={item.key}
                  className="py-3.5 first:pt-1 flex items-center justify-between gap-4 cursor-pointer min-h-[60px]"
                >
                  <div>
                    <div className="font-bold text-base">{item.label}</div>
                    <div className="text-sm vg-text-muted">{item.desc}</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => {
                      onUpdateSettings({ [item.key]: e.target.checked });
                      onSpeakText(`${item.label}: ${e.target.checked ? "activado" : "desactivado"}.`);
                    }}
                    className="w-7 h-7 accent-yellow-400 shrink-0 cursor-pointer"
                  />
                </label>
              );
            })}
          </div>

          <label className="flex flex-col gap-2 pt-2 border-t vg-divider">
            <span className="text-sm font-bold vg-text-muted">Número de emergencia SOS local</span>
            <input
              type="tel"
              value={settings.emergencyNumber}
              onChange={(e) => onUpdateSettings({ emergencyNumber: e.target.value })}
              placeholder="Ej. 911 o 112"
              className="vg-surface font-mono-num rounded-xl px-4 py-3 text-lg font-bold min-h-[52px]"
            />
          </label>
        </section>

        {/* Voice command & shortcut guide */}
        <section className="vg-surface rounded-2xl p-5 sm:p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-xl font-bold">Guía de voz y atajos</h2>
            <button
              type="button"
              onClick={() => onSpeakText(VOICE_GUIDE_TEXT)}
              className="vg-accent-btn rounded-xl px-4 py-2 font-bold text-sm flex items-center gap-1.5 cursor-pointer min-h-[44px] shrink-0"
            >
              <Volume2 className="w-4 h-4" aria-hidden="true" />
              <span>Escuchar guía</span>
            </button>
          </div>

          <ul className="divide-y vg-divider text-base">
            <li className="py-2.5 flex justify-between gap-4">
              <span className="font-bold">“Llamar por WhatsApp a Mamá”</span>
              <span className="vg-text-muted text-right">Abre WhatsApp listo para llamar</span>
            </li>
            <li className="py-2.5 flex justify-between gap-4">
              <span className="font-bold">“Poner música” / “Música de salsa”</span>
              <span className="vg-text-muted text-right">Abre Brave en YouTube</span>
            </li>
            <li className="py-2.5 flex justify-between gap-4">
              <span className="font-bold">“Abrir Instagram / TikTok / Facebook”</span>
              <span className="vg-text-muted text-right">Abre la red social instalada</span>
            </li>
            <li className="py-2.5 flex justify-between gap-4">
              <span className="font-bold">“Llamar a Mamá”</span>
              <span className="vg-text-muted text-right">Llamada telefónica normal</span>
            </li>
            <li className="py-2.5 flex justify-between gap-4">
              <span className="font-bold">“¿Qué hora es?” / “Batería”</span>
              <span className="vg-text-muted text-right">Lee estado en voz alta</span>
            </li>
            <li className="py-2.5 flex justify-between gap-4">
              <span className="font-bold">“Linterna”</span>
              <span className="vg-text-muted text-right">Enciende o apaga luz</span>
            </li>
            <li className="py-2.5 flex justify-between gap-4">
              <span className="font-bold">“Más rápido” / “Silencio”</span>
              <span className="vg-text-muted text-right">Controla la voz</span>
            </li>
            <li className="py-2.5 flex justify-between gap-4">
              <span className="font-bold">Tecla Escape</span>
              <span className="vg-text-muted text-right">Callar voz o cancelar</span>
            </li>
          </ul>
        </section>
      </div>
    </div>
  );
}
