import type { ActionChannel, Contact, ParsedVoiceCommand, SocialApp } from "../types";
import { findSocialAppByQuery, normalizeAppSearch } from "./appLauncher";

function normalizeText(value: string): string {
  return normalizeAppSearch(value);
}

export function findContactByQuery(query: string, contacts: Contact[]): Contact | undefined {
  const q = normalizeText(query);
  if (!q) return undefined;

  const exact = contacts.find(
    (c) => normalizeText(c.name) === q || (c.relation && normalizeText(c.relation) === q)
  );
  if (exact) return exact;

  return contacts.find((c) => {
    const n = normalizeText(c.name);
    const r = normalizeText(c.relation);
    return n.includes(q) || q.includes(n) || (r && (r.includes(q) || q.includes(r)));
  });
}

export function getSpanishTimeText(date: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat("es-ES", {
    hour: "numeric",
    minute: "2-digit",
    hour12: false,
  });
  return `Son las ${formatter.format(date)}.`;
}

export function getSpanishDateText(date: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  return `Hoy es ${formatter.format(date)}.`;
}

export async function getBatteryStatusText(): Promise<string> {
  const nav = navigator as Navigator & {
    getBattery?: () => Promise<{ level: number; charging: boolean }>;
  };
  if (typeof nav.getBattery !== "function") {
    return "Tu navegador no permite leer el porcentaje de batería directamente. Puedes consultarlo en la barra superior de tu celular.";
  }
  try {
    const battery = await nav.getBattery();
    const pct = Math.round(battery.level * 100);
    const status = battery.charging ? "y se está cargando" : "sin cargador conectado";
    return `La batería está al ${pct} por ciento ${status}.`;
  } catch {
    return "No fue posible consultar el nivel de batería en este momento.";
  }
}

export function parseLocalVoiceCommand(
  rawTranscript: string,
  contacts: Contact[],
  socialApps: SocialApp[] = []
): ParsedVoiceCommand | null {
  const text = normalizeText(rawTranscript);
  if (!text) return null;

  // Emergency / SOS
  if (
    text === "sos" ||
    text.includes("emergencia") ||
    text.includes("auxilio") ||
    text.includes("necesito ayuda urgente")
  ) {
    return {
      action: "sos",
      spokenFeedback: "Activando modo de emergencia.",
    };
  }

  // Stop / Silence
  if (
    text === "silencio" ||
    text === "callar" ||
    text === "callate" ||
    text === "detener voz" ||
    text === "para de hablar" ||
    text === "basta"
  ) {
    return {
      action: "stop_speech",
      spokenFeedback: "",
    };
  }

  // Repeat
  if (text === "repetir" || text === "repite" || text.includes("otra vez") || text.includes("no escuche")) {
    return {
      action: "repeat",
      spokenFeedback: "",
    };
  }

  // Speech speed
  if (text.includes("mas rapido") || text.includes("habla mas rapido") || text.includes("acelerar voz")) {
    return {
      action: "speech_faster",
      spokenFeedback: "Aumentando la velocidad de la voz.",
    };
  }
  if (text.includes("mas lento") || text.includes("mas despacio") || text.includes("habla mas lento")) {
    return {
      action: "speech_slower",
      spokenFeedback: "Reduciendo la velocidad de la voz.",
    };
  }

  // Time / Date / Battery
  if (text.includes("hora")) {
    return {
      action: "time",
      spokenFeedback: getSpanishTimeText(),
    };
  }
  if (text.includes("que dia") || text.includes("fecha")) {
    return {
      action: "date",
      spokenFeedback: getSpanishDateText(),
    };
  }
  if (text.includes("bateria") || text.includes("carga")) {
    return {
      action: "battery",
      spokenFeedback: "Consultando batería.",
    };
  }

  // Flashlight
  if (text.includes("linterna") || text.includes("luz") || text.includes("flash")) {
    return {
      action: "flashlight",
      spokenFeedback: "Cambiando estado de la linterna.",
    };
  }

  // Music -> Open Brave directly on YouTube
  const musicMatch = text.match(
    /(?:pon|poner|reproducir|reproduce|escuchar|buscar)\s+(?:la\s+)?(?:musica|cancion|canciones|video|videos)(?:\s+(?:de|en youtube|en brave)\s*(.*))?/
  );
  if (
    musicMatch ||
    text.includes("youtube en brave") ||
    text.includes("brave en youtube") ||
    text === "musica" ||
    text === "pon musica"
  ) {
    let query = (musicMatch?.[1] ?? "").trim();
    query = query.replace(/\ben\s+(?:youtube|brave)\b/g, "").trim();
    return {
      action: "play_music_brave",
      musicQuery: query || undefined,
      spokenFeedback: query
        ? `Abriendo Brave en YouTube para buscar música de ${query}.`
        : "Abriendo el navegador Brave en la página de YouTube para poner música.",
    };
  }

  // WhatsApp CALL by contact name (checked BEFORE generic WhatsApp chat & generic call!)
  const waCallPatterns = [
    /(?:llamar|llama|llame|llamale|llamada|videollamada)\s+(?:por|en|de|con)\s+(?:whatsapp|guasap|wasap)\s+(?:a|al|a la|para)?\s*(.+)/,
    /(?:whatsapp|guasap|wasap)\s+(?:llamar|llama|llamada|videollamada)\s+(?:a|al|a la|para)?\s*(.+)/,
    /(?:llamar|llama|llame|llamale)\s+(?:a|al|a la)\s+(.+?)\s+(?:por|en)\s+(?:whatsapp|guasap|wasap)/,
  ];
  for (const regex of waCallPatterns) {
    const match = text.match(regex);
    if (match) {
      const targetName = match[1].trim();
      const contact = findContactByQuery(targetName, contacts);
      if (contact) {
        return {
          action: "whatsapp_call",
          contactId: contact.id,
          spokenFeedback: `Abriendo WhatsApp con ${contact.name} para realizar la llamada.`,
        };
      }
      return {
        action: "unknown",
        spokenFeedback: `No encontré a ${targetName} en tus contactos para llamar por WhatsApp. Dime el nombre exacto o agrégalo en Contactos.`,
      };
    }
  }

  // WhatsApp Message
  const waMatch = text.match(/(?:whatsapp|guasap|wasap)\s+(?:a|para)\s+(.+)/);
  if (waMatch) {
    const rest = waMatch[1].trim();
    const parts = rest.split(/\s+(?:diciendo|que diga|mensaje)\s+/);
    const contact = findContactByQuery(parts[0], contacts);
    if (contact) {
      return {
        action: "whatsapp_contact",
        contactId: contact.id,
        messageText: parts[1] ?? "",
        spokenFeedback: `Preparando WhatsApp para ${contact.name}.`,
      };
    }
  }

  // SMS / Message
  const smsMatch = text.match(/(?:mensaje|sms|escribir|mandar mensaje|enviar mensaje)\s+(?:a|para)\s+(.+)/);
  if (smsMatch) {
    const rest = smsMatch[1].trim();
    const parts = rest.split(/\s+(?:diciendo|que diga|texto)\s+/);
    const contact = findContactByQuery(parts[0], contacts);
    if (contact) {
      return {
        action: "sms_contact",
        contactId: contact.id,
        messageText: parts[1] ?? "",
        spokenFeedback: `Preparando mensaje de texto para ${contact.name}.`,
      };
    }
  }

  // Call contact or dial digits
  const callMatch = text.match(/(?:llamar|llama|llame|llamale|marcar|marca|telefono)\s+(?:a|al|a la|el|numero)?\s*(.+)/);
  if (callMatch) {
    const target = callMatch[1].trim();
    const digits = target.replace(/[^\d+]/g, "");
    if (digits.length >= 3) {
      return {
        action: "call_number",
        phoneNumber: digits,
        spokenFeedback: `Preparando llamada al número ${digits.split("").join(" ")}.`,
      };
    }
    const contact = findContactByQuery(target, contacts);
    if (contact) {
      return {
        action: "call_contact",
        contactId: contact.id,
        spokenFeedback: `Preparando llamada a ${contact.name}.`,
      };
    }
  }

  // Open installed social apps or Brave
  const openMatch = text.match(/(?:abrir|abre|entra a|entrar a|iniciar|inicia|ir a)\s+(?:la\s+app\s+de\s+|aplicacion\s+de\s+|aplicacion\s+|app\s+|el\s+navegador\s+)?(.+)/);
  if (openMatch) {
    const target = openMatch[1].trim();
    if (target.includes("brave") || target.includes("youtube")) {
      return {
        action: "play_music_brave",
        spokenFeedback: "Abriendo Brave en la página de YouTube.",
      };
    }
    if (target.includes("contactos") || target.includes("agenda")) {
      return { action: "navigate", targetTab: "contacts", spokenFeedback: "Abriendo contactos." };
    }
    if (target.includes("teclado") || target.includes("marcador")) {
      return { action: "navigate", targetTab: "dialer", spokenFeedback: "Abriendo teclado numérico." };
    }
    if (target.includes("camara") || target.includes("lector")) {
      return { action: "navigate", targetTab: "camera", spokenFeedback: "Abriendo el lector de cámara." };
    }
    if (target.includes("ajustes") || target.includes("configuracion")) {
      return { action: "navigate", targetTab: "settings", spokenFeedback: "Abriendo ajustes de accesibilidad." };
    }
    if (target.includes("redes") || target.includes("apps") || target.includes("aplicaciones")) {
      return { action: "navigate", targetTab: "apps", spokenFeedback: "Abriendo aplicaciones y redes sociales." };
    }

    const foundApp = findSocialAppByQuery(target, socialApps);
    if (foundApp) {
      return {
        action: "open_app",
        appId: foundApp.id,
        spokenFeedback: `Abriendo ${foundApp.name}.`,
      };
    }
  }

  // Direct mention of a social app name
  const directApp = findSocialAppByQuery(text, socialApps);
  if (directApp && text.split(" ").length <= 3) {
    if (directApp.id === "youtube-brave") {
      return {
        action: "play_music_brave",
        spokenFeedback: "Abriendo el navegador Brave en YouTube.",
      };
    }
    return {
      action: "open_app",
      appId: directApp.id,
      spokenFeedback: `Abriendo ${directApp.name}.`,
    };
  }

  // Camera reader
  if (
    text.includes("medicamento") ||
    text.includes("pastilla") ||
    text.includes("etiqueta") ||
    text.includes("receta")
  ) {
    return {
      action: "camera_read",
      cameraMode: "medicine",
      spokenFeedback: "Abriendo lector de medicamentos y etiquetas.",
    };
  }
  if (text.includes("que hay aqui") || text.includes("describir") || text.includes("entorno") || text.includes("que ves")) {
    return {
      action: "camera_read",
      cameraMode: "scene",
      spokenFeedback: "Abriendo cámara para describir el entorno.",
    };
  }
  if (text.includes("camara") || text.includes("leer texto") || text.includes("lee esto") || text.includes("lector")) {
    return {
      action: "camera_read",
      cameraMode: "text",
      spokenFeedback: "Abriendo el lector de texto por cámara.",
    };
  }

  // Incoming call announcer test
  if (text.includes("llamada entrante") || text.includes("quien llama") || text.includes("anunciar llamada")) {
    return {
      action: "test_incoming_call",
      spokenFeedback: "Abriendo el anunciador de llamadas entrantes.",
    };
  }

  // Navigation
  if (text.includes("redes") || text.includes("apps") || text.includes("aplicaciones")) {
    return { action: "navigate", targetTab: "apps", spokenFeedback: "Abriendo aplicaciones y redes sociales." };
  }
  if (text.includes("contactos") || text.includes("agenda")) {
    return { action: "navigate", targetTab: "contacts", spokenFeedback: "Abriendo contactos." };
  }
  if (text.includes("teclado") || text.includes("marcar") || text.includes("marcador")) {
    return { action: "navigate", targetTab: "dialer", spokenFeedback: "Abriendo teclado numérico." };
  }
  if (text.includes("ajustes") || text.includes("configuracion") || text.includes("opciones")) {
    return { action: "navigate", targetTab: "settings", spokenFeedback: "Abriendo ajustes de accesibilidad." };
  }
  if (text.includes("inicio") || text.includes("principal") || text.includes("volver")) {
    return { action: "navigate", targetTab: "home", spokenFeedback: "Volviendo a la pantalla principal." };
  }

  return null;
}

export function buildPhoneHref(phone: string, channel: ActionChannel, messageText?: string): string {
  const clean = phone.replace(/[^\d+]/g, "");
  if (channel === "tel") return `tel:${clean}`;
  if (channel === "sms") {
    return messageText ? `sms:${clean}?body=${encodeURIComponent(messageText)}` : `sms:${clean}`;
  }
  const waDigits = clean.replace(/^\+/, "");
  if (channel === "whatsapp_call") {
    // Opens the WhatsApp chat directly on Android/iOS so the user can tap the call icon immediately
    const ua = typeof navigator !== "undefined" ? navigator.userAgent.toLowerCase() : "";
    const isMobile = /android|iphone|ipad|ipod/.test(ua);
    if (isMobile) {
      return `whatsapp://send?phone=${waDigits}`;
    }
    return `https://wa.me/${waDigits}`;
  }
  return messageText
    ? `https://wa.me/${waDigits}?text=${encodeURIComponent(messageText)}`
    : `https://wa.me/${waDigits}`;
}
