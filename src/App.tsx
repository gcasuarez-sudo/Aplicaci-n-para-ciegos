import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  Home,
  LayoutGrid,
  Settings,
  Users,
  Volume2,
  WifiOff,
} from "lucide-react";
import { AppsView } from "./components/AppsView";
import { CameraReaderView } from "./components/CameraReaderView";
import { ContactsView } from "./components/ContactsView";
import { DialerView } from "./components/DialerView";
import { HomeView } from "./components/HomeView";
import { SafetyOverlay } from "./components/SafetyOverlay";
import { SettingsView } from "./components/SettingsView";
import { useOnlineStatus } from "./hooks/useOnlineStatus";
import type {
  AccessibilitySettings,
  ActionChannel,
  AppTab,
  Contact,
  ParsedVoiceCommand,
  PendingCall,
  ReadingHistoryItem,
  SocialApp,
  SpokenLogEntry,
  VisionMode,
} from "./types";
import { launchSocialApp, launchYouTubeInBrave } from "./utils/appLauncher";
import { playEarcon, speakText, stopSpeaking, vibratePattern } from "./utils/audio";
import {
  DEFAULT_SETTINGS,
  getAllSocialApps,
  loadContacts,
  loadCustomApps,
  loadReadings,
  loadSettings,
  saveContacts,
  saveCustomApps,
  saveReadings,
  saveSettings,
} from "./utils/storage";
import {
  buildPhoneHref,
  getBatteryStatusText,
  getSpanishDateText,
  getSpanishTimeText,
  parseLocalVoiceCommand,
} from "./utils/voiceCommands";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

const TAB_ORDER: AppTab[] = ["home", "contacts", "apps", "camera", "settings"];

const TAB_LABELS: Record<AppTab, string> = {
  home: "Inicio",
  contacts: "Contactos",
  apps: "Apps",
  dialer: "Teclado",
  camera: "Lector",
  settings: "Ajustes",
};

const TAB_ANNOUNCEMENTS: Record<AppTab, string> = {
  home: "Pantalla de inicio. Control principal por voz, música en Brave y accesos rápidos.",
  contacts: "Contactos. Llama por teléfono, llama por WhatsApp o envía mensajes.",
  apps: "Aplicaciones y redes sociales. Abre WhatsApp, Facebook, Instagram, TikTok o música en Brave.",
  dialer: "Teclado numérico. Marca cualquier número escuchando cada dígito.",
  camera: "Lector de cámara. Toma o sube una foto para leerla en voz alta.",
  settings: "Ajustes de accesibilidad, modo sin Internet y anunciador de llamadas entrantes.",
};

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export default function App() {
  const isOnline = useOnlineStatus();
  const [settings, setSettings] = useState<AccessibilitySettings>(() => loadSettings());
  const [contacts, setContacts] = useState<Contact[]>(() => loadContacts());
  const [customApps, setCustomApps] = useState<SocialApp[]>(() => loadCustomApps());
  const [readings, setReadings] = useState<ReadingHistoryItem[]>(() => loadReadings());
  const [activeTab, setActiveTab] = useState<AppTab>("home");
  const [cameraMode, setCameraMode] = useState<VisionMode>("text");
  const [exploreId, setExploreId] = useState<string | null>(null);

  const [isListening, setIsListening] = useState(false);
  const [isProcessingCommand, setIsProcessingCommand] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState("");
  const [recentLog, setRecentLog] = useState<SpokenLogEntry[]>([]);
  const [pendingCall, setPendingCall] = useState<PendingCall | null>(null);

  const [flashlightOn, setFlashlightOn] = useState(false);
  const [screenFlashlight, setScreenFlashlight] = useState(false);
  const torchStreamRef = useRef<MediaStream | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const latestTranscriptRef = useRef("");
  const lastSpokenRef = useRef("Bienvenido a VozGuía. Toca Hablar comando o explora los botones grandes.");
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const prevOnlineRef = useRef(isOnline);

  const allApps = useMemo(() => getAllSocialApps(customApps), [customApps]);
  const speechSupported = Boolean(getSpeechRecognitionCtor());

  // Apply theme & text scale attributes to root HTML
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-theme", settings.theme);
    root.setAttribute("data-text-scale", settings.textScale);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute(
        "content",
        settings.theme === "light" ? "#f6f6f2" : settings.theme === "white" ? "#000000" : "#050505"
      );
    }
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveContacts(contacts);
  }, [contacts]);

  useEffect(() => {
    saveCustomApps(customApps);
  }, [customApps]);

  useEffect(() => {
    saveReadings(readings);
  }, [readings]);

  // Clean up camera torch on unmount
  useEffect(() => {
    return () => {
      if (torchStreamRef.current) {
        torchStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (recognitionRef.current) {
        recognitionRef.current.abort();
      }
    };
  }, []);

  const announce = useCallback(
    (text: string, kind: SpokenLogEntry["kind"] = "info", earcon?: "confirm" | "error" | "sos") => {
      const clean = text.trim();
      if (!clean) return;
      lastSpokenRef.current = clean;
      setRecentLog((prev) => [
        {
          id: `log-${Date.now()}-${Math.random()}`,
          text: clean,
          timestamp: new Date().toISOString(),
          kind,
        },
        ...prev.slice(0, 7),
      ]);
      if (earcon) playEarcon(earcon, settings.earconsEnabled);
      speakText(clean, settings);
    },
    [settings]
  );

  // Announce connectivity changes by voice
  useEffect(() => {
    if (prevOnlineRef.current === isOnline) return;
    prevOnlineRef.current = isOnline;
    if (!isOnline) {
      announce(
        "Sin conexión a Internet. VozGuía continúa funcionando en modo local para llamadas, contactos, teclado, linterna y abrir aplicaciones instaladas.",
        "info"
      );
    } else {
      announce("Conexión a Internet recuperada.", "info");
    }
  }, [announce, isOnline]);

  const handleExplore = useCallback(
    (id: string, label: string) => {
      setExploreId(id);
      playEarcon("focus", settings.earconsEnabled);
      vibratePattern(18, settings.vibrationEnabled);
      speakText(label, settings);
    },
    [settings]
  );

  const navigateTo = useCallback(
    (tab: AppTab, silent = false) => {
      setExploreId(null);
      setActiveTab(tab);
      playEarcon("confirm", settings.earconsEnabled);
      vibratePattern(22, settings.vibrationEnabled);
      if (!silent && settings.autoAnnounceScreens) {
        announce(TAB_ANNOUNCEMENTS[tab], "action");
      }
    },
    [announce, settings.autoAnnounceScreens, settings.earconsEnabled, settings.vibrationEnabled]
  );

  const openExternalHref = useCallback((href: string, channel: ActionChannel) => {
    const anchor = document.createElement("a");
    anchor.href = href;
    if (channel === "whatsapp" || (channel === "whatsapp_call" && href.startsWith("https://"))) {
      anchor.target = "_blank";
      anchor.rel = "noopener noreferrer";
    }
    anchor.style.display = "none";
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  }, []);

  const startContactAction = useCallback(
    (
      target: { name: string; phone: string },
      channel: ActionChannel,
      messageText?: string
    ) => {
      vibratePattern([30, 40, 30], settings.vibrationEnabled);
      if (settings.confirmBeforeCall) {
        setPendingCall({
          name: target.name,
          phone: target.phone,
          channel,
          messageText,
          secondsLeft: 5,
        });
        const verb =
          channel === "tel"
            ? "Llamando a"
            : channel === "whatsapp_call"
            ? "Abriendo WhatsApp para llamar a"
            : channel === "sms"
            ? "Abriendo SMS para"
            : "Abriendo WhatsApp para";
        announce(`${verb} ${target.name} en 5 segundos. Pulsa Cancelar para detener.`, "action", "confirm");
        return;
      }
      const href = buildPhoneHref(target.phone, channel, messageText);
      const msg =
        channel === "whatsapp_call"
          ? `Abriendo WhatsApp con ${target.name}. Toca el botón de llamar arriba.`
          : `Abriendo ${channel === "tel" ? "llamada" : "mensaje"} para ${target.name}.`;
      announce(msg, "action", "confirm");
      openExternalHref(href, channel);
    },
    [announce, openExternalHref, settings.confirmBeforeCall, settings.vibrationEnabled]
  );

  // Spoken countdown for pending call / SMS / WhatsApp
  useEffect(() => {
    if (!pendingCall) return;
    if (pendingCall.secondsLeft <= 0) {
      const href = buildPhoneHref(pendingCall.phone, pendingCall.channel, pendingCall.messageText);
      const { channel, name } = pendingCall;
      setPendingCall(null);
      announce(
        channel === "whatsapp_call"
          ? `Abriendo WhatsApp con ${name}. Toca el botón de llamada.`
          : `Conectando con ${name}.`,
        "action"
      );
      openExternalHref(href, channel);
      return;
    }

    const timer = window.setTimeout(() => {
      setPendingCall((prev) => (prev ? { ...prev, secondsLeft: prev.secondsLeft - 1 } : null));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [pendingCall, openExternalHref, announce]);

  const handlePlayMusicInBrave = useCallback(
    (query?: string) => {
      vibratePattern(30, settings.vibrationEnabled);
      const { spokenMessage } = launchYouTubeInBrave(query);
      announce(spokenMessage, "action", "confirm");
    },
    [announce, settings.vibrationEnabled]
  );

  const handleLaunchApp = useCallback(
    (app: SocialApp) => {
      vibratePattern(30, settings.vibrationEnabled);
      const { spokenMessage } = launchSocialApp(app);
      announce(spokenMessage, "action", "confirm");
    },
    [announce, settings.vibrationEnabled]
  );

  const toggleFlashlight = useCallback(async () => {
    if (flashlightOn || screenFlashlight) {
      if (torchStreamRef.current) {
        torchStreamRef.current.getTracks().forEach((t) => t.stop());
        torchStreamRef.current = null;
      }
      setFlashlightOn(false);
      setScreenFlashlight(false);
      announce("Linterna apagada.", "action", "confirm");
      return;
    }

    vibratePattern(35, settings.vibrationEnabled);

    if (navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === "function") {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
        const track = stream.getVideoTracks()[0];
        const caps = track.getCapabilities?.() as { torch?: boolean } | undefined;
        if (caps?.torch) {
          await track.applyConstraints({
            advanced: [{ torch: true } as MediaTrackConstraintSet],
          });
          torchStreamRef.current = stream;
          setFlashlightOn(true);
          announce("Linterna trasera encendida.", "action", "confirm");
          return;
        }
        stream.getTracks().forEach((t) => t.stop());
      } catch {
        // Fallback to high-brightness white screen lantern below
      }
    }

    setFlashlightOn(true);
    setScreenFlashlight(true);
    announce(
      "Tu navegador no controla el flash físico. Encendiendo linterna de pantalla blanca. Toca en cualquier lugar para apagar.",
      "action",
      "confirm"
    );
  }, [announce, flashlightOn, screenFlashlight, settings.vibrationEnabled]);

  const triggerSos = useCallback(() => {
    vibratePattern([200, 100, 200, 100, 200], settings.vibrationEnabled);
    playEarcon("sos", settings.earconsEnabled);
    const emergencyContact = contacts.find((c) => c.isEmergency);
    const target = emergencyContact
      ? { name: `${emergencyContact.name} (Emergencia)`, phone: emergencyContact.phone }
      : { name: "Emergencias", phone: settings.emergencyNumber || "911" };
    setPendingCall({
      name: target.name,
      phone: target.phone,
      channel: "tel",
      secondsLeft: 5,
    });
    announce(
      `Emergencia SOS activada. Llamando a ${target.name} en 5 segundos. Pulsa Cancelar si fue un error.`,
      "action"
    );
  }, [announce, contacts, settings.earconsEnabled, settings.emergencyNumber, settings.vibrationEnabled]);

  const handleSpeakClockSummary = useCallback(async () => {
    vibratePattern(20, settings.vibrationEnabled);
    const batteryText = await getBatteryStatusText();
    announce(`${getSpanishTimeText()} ${getSpanishDateText()} ${batteryText}`, "info", "confirm");
  }, [announce, settings.vibrationEnabled]);

  const executeCommand = useCallback(
    async (cmd: ParsedVoiceCommand) => {
      switch (cmd.action) {
        case "stop_speech":
          stopSpeaking();
          break;
        case "repeat":
          speakText(lastSpokenRef.current, settings);
          break;
        case "speech_faster":
          setSettings((prev) => ({ ...prev, speechRate: Math.min(1.5, Number((prev.speechRate + 0.25).toFixed(2))) }));
          announce(cmd.spokenFeedback, "action", "confirm");
          break;
        case "speech_slower":
          setSettings((prev) => ({ ...prev, speechRate: Math.max(0.75, Number((prev.speechRate - 0.25).toFixed(2))) }));
          announce(cmd.spokenFeedback, "action", "confirm");
          break;
        case "time":
          announce(getSpanishTimeText(), "info", "confirm");
          break;
        case "date":
          announce(getSpanishDateText(), "info", "confirm");
          break;
        case "battery": {
          const msg = await getBatteryStatusText();
          announce(msg, "info", "confirm");
          break;
        }
        case "flashlight":
          await toggleFlashlight();
          break;
        case "play_music_brave":
          handlePlayMusicInBrave(cmd.musicQuery);
          break;
        case "open_app": {
          const app = allApps.find((a) => a.id === cmd.appId);
          if (app) {
            handleLaunchApp(app);
          } else {
            navigateTo("apps", true);
            announce("Abriendo lista de aplicaciones instaladas.", "action");
          }
          break;
        }
        case "test_incoming_call":
          navigateTo("settings", true);
          announce("En Ajustes puedes probar y configurar el anunciador de llamadas entrantes.", "action");
          break;
        case "sos":
          triggerSos();
          break;
        case "camera_read":
          if (cmd.cameraMode) setCameraMode(cmd.cameraMode);
          navigateTo("camera", true);
          announce(cmd.spokenFeedback, "action");
          break;
        case "navigate":
          if (cmd.targetTab) navigateTo(cmd.targetTab, true);
          announce(cmd.spokenFeedback, "action");
          break;
        case "whatsapp_call": {
          const found = contacts.find((c) => c.id === cmd.contactId);
          if (found) {
            startContactAction(found, "whatsapp_call");
          } else {
            announce("No encontré ese contacto para llamar por WhatsApp.", "error", "error");
          }
          break;
        }
        case "call_contact": {
          const found = contacts.find((c) => c.id === cmd.contactId);
          if (found) {
            startContactAction(found, "tel");
          } else {
            announce("No encontré ese contacto en tu agenda.", "error", "error");
          }
          break;
        }
        case "call_number":
          if (cmd.phoneNumber) {
            startContactAction({ name: "Número marcado", phone: cmd.phoneNumber }, "tel");
          } else {
            announce("No entendí el número de teléfono.", "error", "error");
          }
          break;
        case "sms_contact": {
          const found = contacts.find((c) => c.id === cmd.contactId);
          if (found) {
            startContactAction(found, "sms", cmd.messageText);
          } else {
            announce("No encontré ese contacto para enviar el mensaje.", "error", "error");
          }
          break;
        }
        case "whatsapp_contact": {
          const found = contacts.find((c) => c.id === cmd.contactId);
          if (found) {
            startContactAction(found, "whatsapp", cmd.messageText);
          } else {
            announce("No encontré ese contacto para WhatsApp.", "error", "error");
          }
          break;
        }
        default:
          announce(
            cmd.spokenFeedback ||
              "No entendí la orden. Puedes decir: llamar por WhatsApp a mamá, poner música en Brave, abrir Instagram, qué hora es o linterna.",
            "error",
            "error"
          );
      }
    },
    [
      allApps,
      announce,
      contacts,
      handleLaunchApp,
      handlePlayMusicInBrave,
      navigateTo,
      settings,
      startContactAction,
      toggleFlashlight,
      triggerSos,
    ]
  );

  const handleRunCommandText = useCallback(
    async (rawText: string) => {
      const cleaned = rawText.trim();
      if (!cleaned) return;
      setLiveTranscript(cleaned);

      // 1. Offline-first instant Spanish parser (works with ZERO Internet)
      const localMatch = parseLocalVoiceCommand(cleaned, contacts, allApps);
      if (localMatch) {
        await executeCommand(localMatch);
        return;
      }

      // 2. If offline or user enabled offline-only mode, give immediate helpful spoken guidance
      if (!isOnline || settings.offlineOnly) {
        announce(
          "Modo sin Internet: no reconocí esa frase. Di: llamar a, llamar por WhatsApp a, poner música, abrir Instagram, qué hora es, batería o linterna.",
          "error",
          "error"
        );
        return;
      }

      // 3. Optional online natural-language fallback
      setIsProcessingCommand(true);
      try {
        const response = await fetch("/api/command/parse", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ transcript: cleaned, contacts }),
        });
        const data = (await response.json()) as ParsedVoiceCommand & { error?: string };
        if (!response.ok || !data.action) {
          announce(
            data.error ||
              "No reconocí esa orden. Prueba decir: llamar por WhatsApp a mamá, poner música en Brave o qué hora es.",
            "error",
            "error"
          );
          return;
        }
        await executeCommand(data);
      } catch {
        announce(
          "No hay conexión para interpretar frases libres. Usa órdenes directas como llamar a, llamar por WhatsApp a, poner música o abrir Instagram.",
          "error",
          "error"
        );
      } finally {
        setIsProcessingCommand(false);
      }
    },
    [allApps, announce, contacts, executeCommand, isOnline, settings.offlineOnly]
  );

  const toggleListening = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      announce(
        "El reconocimiento de voz no está disponible en este navegador. Usa los botones grandes o las órdenes rápidas.",
        "error",
        "error"
      );
      return;
    }

    if (isListening && recognitionRef.current) {
      playEarcon("listen_stop", settings.earconsEnabled);
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    stopSpeaking();
    playEarcon("listen_start", settings.earconsEnabled);
    vibratePattern(50, settings.vibrationEnabled);
    setLiveTranscript("");
    latestTranscriptRef.current = "";

    const recognition = new Ctor();
    recognition.lang = "es-ES";
    recognition.continuous = false;
    recognition.interimResults = true;

    recognition.onresult = (event) => {
      let transcript = "";
      for (let i = 0; i < event.results.length; i += 1) {
        transcript += event.results[i][0].transcript;
      }
      latestTranscriptRef.current = transcript;
      setLiveTranscript(transcript);
    };

    recognition.onerror = (event) => {
      setIsListening(false);
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        announce(
          "Permiso de micrófono denegado. Habilita el micrófono en el navegador para usar comandos de voz.",
          "error",
          "error"
        );
      } else if (event.error === "no-speech") {
        announce("No se escuchó ninguna voz. Toca Hablar comando e inténtalo de nuevo.", "info");
      }
    };

    recognition.onend = () => {
      setIsListening(false);
      const captured = latestTranscriptRef.current.trim();
      if (captured) {
        void handleRunCommandText(captured);
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
      setIsListening(true);
    } catch {
      setIsListening(false);
      announce("No se pudo iniciar el micrófono. Inténtalo de nuevo.", "error", "error");
    }
  }, [announce, handleRunCommandText, isListening, settings.earconsEnabled, settings.vibrationEnabled]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (screenFlashlight) {
          setScreenFlashlight(false);
          setFlashlightOn(false);
          return;
        }
        if (pendingCall) {
          setPendingCall(null);
          announce("Acción cancelada.", "action");
          return;
        }
        stopSpeaking();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [announce, pendingCall, screenFlashlight]);

  const handleTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    const touch = e.touches[0];
    swipeStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLElement>) => {
    if (!swipeStartRef.current) return;
    const touch = e.changedTouches[0];
    const dx = touch.clientX - swipeStartRef.current.x;
    const dy = touch.clientY - swipeStartRef.current.y;
    swipeStartRef.current = null;
    if (Math.abs(dx) < 75 || Math.abs(dy) > 55) return;

    const currentIdx = TAB_ORDER.indexOf(activeTab === "dialer" ? "contacts" : activeTab);
    if (dx < 0 && currentIdx < TAB_ORDER.length - 1) {
      navigateTo(TAB_ORDER[currentIdx + 1]);
    } else if (dx > 0 && currentIdx > 0) {
      navigateTo(TAB_ORDER[currentIdx - 1]);
    }
  };

  const handleSaveContact = (contact: Contact) => {
    setContacts((prev) => {
      const exists = prev.some((c) => c.id === contact.id);
      const next = exists ? prev.map((c) => (c.id === contact.id ? contact : c)) : [contact, ...prev];
      if (contact.isEmergency) {
        return next.map((c) => ({ ...c, isEmergency: c.id === contact.id }));
      }
      return next;
    });
  };

  const handleDeleteContact = (id: string) => {
    setContacts((prev) => prev.filter((c) => c.id !== id));
  };

  const navItems: Array<{ id: AppTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: "home", label: "Inicio", icon: Home },
    { id: "contacts", label: "Contactos", icon: Users },
    { id: "apps", label: "Apps", icon: LayoutGrid },
    { id: "camera", label: "Lector", icon: Camera },
    { id: "settings", label: "Ajustes", icon: Settings },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      <a href="#main-content" className="skip-link">
        Saltar al contenido principal
      </a>

      {/* Top Bar: 3-zone contract on desktop, ultra-compact 48px on mobile */}
      <header
        className="sticky top-0 z-30 border-b vg-divider backdrop-blur-md"
        style={{ backgroundColor: "var(--vg-topbar)" }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-12 lg:h-16 flex items-center justify-between gap-8">
          <a
            href="#inicio"
            onClick={(e) => {
              e.preventDefault();
              navigateTo("home");
            }}
            className="font-display text-xl lg:text-2xl font-extrabold tracking-tight whitespace-nowrap shrink-0"
          >
            VozGuía
          </a>

          <nav aria-label="Navegación principal" className="hidden lg:flex items-center gap-6">
            {navItems.map((item) => {
              const active = activeTab === item.id || (item.id === "contacts" && activeTab === "dialer");
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  aria-current={active ? "page" : undefined}
                  className={`text-base font-bold whitespace-nowrap shrink-0 py-1 cursor-pointer transition-colors ${
                    active ? "underline underline-offset-8 decoration-4" : "vg-text-muted hover:opacity-100"
                  }`}
                  style={active ? { color: "var(--vg-accent)" } : undefined}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => {
              playEarcon("focus", settings.earconsEnabled);
              speakText(lastSpokenRef.current, settings);
            }}
            aria-label="Repetir último mensaje de voz"
            className="vg-accent-btn rounded-xl px-3.5 py-1.5 lg:px-4 lg:py-2 text-sm lg:text-base font-bold flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer min-h-[38px] lg:min-h-[44px]"
          >
            <Volume2 className="w-4 h-4 lg:w-5 lg:h-5" aria-hidden="true" />
            <span>Repetir</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main
        id="main-content"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 pt-5 pb-24 lg:py-8"
      >
        {!isOnline && (
          <div
            role="status"
            aria-live="polite"
            className="mb-5 vg-surface rounded-xl px-4 py-3 flex items-center gap-3 font-bold text-sm sm:text-base"
            style={{ borderColor: "var(--vg-accent)" }}
          >
            <WifiOff className="w-5 h-5 shrink-0" style={{ color: "var(--vg-accent)" }} aria-hidden="true" />
            <span>Modo sin Internet — Todas las funciones locales siguen activas.</span>
          </div>
        )}

        {activeTab === "home" && (
          <HomeView
            touchMode={settings.touchMode}
            exploreId={exploreId}
            onExplore={handleExplore}
            onNavigate={navigateTo}
            isListening={isListening}
            isProcessingCommand={isProcessingCommand}
            liveTranscript={liveTranscript}
            speechSupported={speechSupported}
            onToggleListening={toggleListening}
            onRunCommandText={(t) => void handleRunCommandText(t)}
            onSpeakClockSummary={() => void handleSpeakClockSummary()}
            flashlightOn={flashlightOn}
            onToggleFlashlight={() => void toggleFlashlight()}
            onPlayMusicInBrave={() => handlePlayMusicInBrave()}
            onTriggerSos={triggerSos}
            contacts={contacts}
            onStartAction={(contact, channel) => startContactAction(contact, channel)}
            recentLog={recentLog}
            onSpeakText={(t) => announce(t, "info")}
            emergencyNumber={settings.emergencyNumber}
          />
        )}

        {activeTab === "contacts" && (
          <ContactsView
            contacts={contacts}
            onSaveContact={handleSaveContact}
            onDeleteContact={handleDeleteContact}
            onStartAction={(contact, channel) => startContactAction(contact, channel)}
            touchMode={settings.touchMode}
            exploreId={exploreId}
            onExplore={handleExplore}
            onAnnounce={(msg) => announce(msg, "info")}
          />
        )}

        {activeTab === "apps" && (
          <AppsView
            apps={allApps}
            onLaunchApp={handleLaunchApp}
            onPlayMusicInBrave={handlePlayMusicInBrave}
            onAddCustomApp={(app) => setCustomApps((prev) => [app, ...prev])}
            onDeleteCustomApp={(id) => setCustomApps((prev) => prev.filter((a) => a.id !== id))}
            touchMode={settings.touchMode}
            exploreId={exploreId}
            onExplore={handleExplore}
            onAnnounce={(msg) => announce(msg, "info")}
          />
        )}

        {activeTab === "dialer" && (
          <DialerView
            earconsEnabled={settings.earconsEnabled}
            onSpeakText={(text) => speakText(text, settings)}
            onDialNumber={(phone) => startContactAction({ name: "Número marcado", phone }, "tel")}
            contacts={contacts}
            touchMode={settings.touchMode}
          />
        )}

        {activeTab === "camera" && (
          <CameraReaderView
            mode={cameraMode}
            onModeChange={setCameraMode}
            history={readings}
            onAddReading={(item) => setReadings((prev) => [item, ...prev.slice(0, 11)])}
            onClearHistory={() => setReadings([])}
            onSpeakText={(text) => announce(text, "info")}
            onStopSpeech={stopSpeaking}
            touchMode={settings.touchMode}
            exploreId={exploreId}
            onExplore={handleExplore}
          />
        )}

        {activeTab === "settings" && (
          <SettingsView
            settings={settings}
            contacts={contacts}
            isOnline={isOnline}
            onUpdateSettings={(patch) => setSettings((prev) => ({ ...prev, ...patch }))}
            onResetSettings={() => setSettings(DEFAULT_SETTINGS)}
            onSpeakText={(text) => announce(text, "info")}
          />
        )}
      </main>

      {/* Mobile Bottom Thumb-Zone Tab Bar (64px + compact 48px header = 112px <= 15% of viewport) */}
      <nav
        aria-label="Navegación inferior"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t vg-divider backdrop-blur-md pb-safe"
        style={{ backgroundColor: "var(--vg-topbar)" }}
      >
        <div className="grid grid-cols-5 h-16 items-stretch">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id || (item.id === "contacts" && activeTab === "dialer");
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? "page" : undefined}
                aria-label={TAB_LABELS[item.id]}
                onClick={() => navigateTo(item.id)}
                className="flex flex-col items-center justify-center gap-0.5 cursor-pointer min-h-[48px] transition-colors"
                style={{
                  color: active ? "var(--vg-accent)" : "var(--vg-fg-muted)",
                  borderTop: active ? "3px solid var(--vg-accent)" : "3px solid transparent",
                }}
              >
                <Icon className="w-6 h-6" aria-hidden="true" />
                <span className="text-[11px] font-bold leading-none whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Pending Call / Message Safety Countdown & White-Screen Flashlight */}
      <SafetyOverlay
        pendingCall={pendingCall}
        onCancelCall={() => {
          setPendingCall(null);
          announce("Acción cancelada.", "action", "confirm");
        }}
        onConfirmCallNow={() => {
          setPendingCall(null);
          announce("Abriendo ahora.", "action");
        }}
        screenFlashlight={screenFlashlight}
        onCloseScreenFlashlight={() => {
          setScreenFlashlight(false);
          setFlashlightOn(false);
          announce("Linterna apagada.", "action", "confirm");
        }}
      />
    </div>
  );
}
