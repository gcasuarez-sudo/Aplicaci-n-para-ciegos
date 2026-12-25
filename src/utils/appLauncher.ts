import type { SocialApp } from "../types";

export const DEFAULT_SOCIAL_APPS: SocialApp[] = [
  {
    id: "youtube-brave",
    name: "Música (YouTube en Brave)",
    aliases: ["musica", "youtube", "brave", "youtube en brave", "canciones", "radio"],
    category: "musica",
    schemeUrl: "brave://open-url?url=https%3A%2F%2Fwww.youtube.com%2F",
    webUrl: "https://www.youtube.com/",
    androidPackage: "com.brave.browser",
    description: "Abre el navegador Brave directamente en la página de YouTube.",
  },
  {
    id: "whatsapp",
    name: "WhatsApp",
    aliases: ["whatsapp", "guasap", "wasap", "chats"],
    category: "mensajeria",
    schemeUrl: "whatsapp://",
    webUrl: "https://web.whatsapp.com/",
    androidPackage: "com.whatsapp",
    description: "Chats, mensajes de voz y llamadas por WhatsApp.",
  },
  {
    id: "facebook",
    name: "Facebook",
    aliases: ["facebook", "face", "feisbuk"],
    category: "social",
    schemeUrl: "fb://",
    webUrl: "https://m.facebook.com/",
    androidPackage: "com.facebook.katana",
    description: "Red social Facebook.",
  },
  {
    id: "instagram",
    name: "Instagram",
    aliases: ["instagram", "insta", "ig"],
    category: "social",
    schemeUrl: "instagram://",
    webUrl: "https://www.instagram.com/",
    androidPackage: "com.instagram.android",
    description: "Fotos, historias y mensajes en Instagram.",
  },
  {
    id: "tiktok",
    name: "TikTok",
    aliases: ["tiktok", "tik tok"],
    category: "social",
    schemeUrl: "snssdk1233://",
    webUrl: "https://www.tiktok.com/",
    androidPackage: "com.zhiliaoapp.musically",
    description: "Videos cortos en TikTok.",
  },
  {
    id: "telegram",
    name: "Telegram",
    aliases: ["telegram"],
    category: "mensajeria",
    schemeUrl: "tg://",
    webUrl: "https://web.telegram.org/",
    androidPackage: "org.telegram.messenger",
    description: "Mensajes y grupos en Telegram.",
  },
  {
    id: "messenger",
    name: "Messenger",
    aliases: ["messenger", "facebook messenger"],
    category: "mensajeria",
    schemeUrl: "fb-messenger://",
    webUrl: "https://www.messenger.com/",
    androidPackage: "com.facebook.orca",
    description: "Mensajes y llamadas de Messenger.",
  },
  {
    id: "x-twitter",
    name: "X (Twitter)",
    aliases: ["twitter", "tuiter", "x"],
    category: "social",
    schemeUrl: "twitter://",
    webUrl: "https://x.com/",
    androidPackage: "com.twitter.android",
    description: "Noticias y publicaciones en X.",
  },
  {
    id: "spotify",
    name: "Spotify",
    aliases: ["spotify", "espotifi"],
    category: "musica",
    schemeUrl: "spotify://",
    webUrl: "https://open.spotify.com/",
    androidPackage: "com.spotify.music",
    description: "Música y podcasts en Spotify.",
  },
  {
    id: "threads",
    name: "Threads",
    aliases: ["threads"],
    category: "social",
    schemeUrl: "barcelona://",
    webUrl: "https://www.threads.net/",
    androidPackage: "com.instagram.barcelona",
    description: "Publicaciones de texto en Threads.",
  },
  {
    id: "snapchat",
    name: "Snapchat",
    aliases: ["snapchat", "snap"],
    category: "social",
    schemeUrl: "snapchat://",
    webUrl: "https://www.snapchat.com/",
    androidPackage: "com.snapchat.android",
    description: "Cámara y chats en Snapchat.",
  },
  {
    id: "linkedin",
    name: "LinkedIn",
    aliases: ["linkedin"],
    category: "social",
    schemeUrl: "linkedin://",
    webUrl: "https://www.linkedin.com/",
    androidPackage: "com.linkedin.android",
    description: "Red profesional LinkedIn.",
  },
  {
    id: "pinterest",
    name: "Pinterest",
    aliases: ["pinterest"],
    category: "social",
    schemeUrl: "pinterest://",
    webUrl: "https://www.pinterest.com/",
    androidPackage: "com.pinterest",
    description: "Ideas y tableros en Pinterest.",
  },
];

function getPlatform(): "android" | "ios" | "desktop" {
  if (typeof navigator === "undefined") return "desktop";
  const ua = navigator.userAgent.toLowerCase();
  if (ua.includes("android")) return "android";
  if (/iphone|ipad|ipod/.test(ua)) return "ios";
  return "desktop";
}

function triggerLink(href: string, openInNewTab = false): void {
  const anchor = document.createElement("a");
  anchor.href = href;
  if (openInNewTab) {
    anchor.target = "_blank";
    anchor.rel = "noopener noreferrer";
  }
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}

/**
 * Builds the best URL to launch a web page specifically inside Brave Browser.
 */
export function buildYouTubeInBraveUrl(searchQuery?: string): {
  primaryUrl: string;
  webUrl: string;
  platform: "android" | "ios" | "desktop";
} {
  const platform = getPlatform();
  const q = searchQuery?.trim();
  const pathAndQuery = q
    ? `results?search_query=${encodeURIComponent(q)}`
    : "";
  const webUrl = `https://www.youtube.com/${pathAndQuery}`;

  if (platform === "android") {
    const encodedFallback = encodeURIComponent(webUrl);
    const primaryUrl = `intent://www.youtube.com/${pathAndQuery}#Intent;scheme=https;package=com.brave.browser;S.browser_fallback_url=${encodedFallback};end`;
    return { primaryUrl, webUrl, platform };
  }

  if (platform === "ios") {
    const primaryUrl = `brave://open-url?url=${encodeURIComponent(webUrl)}`;
    return { primaryUrl, webUrl, platform };
  }

  return { primaryUrl: webUrl, webUrl, platform };
}

export function launchYouTubeInBrave(searchQuery?: string): {
  spokenMessage: string;
  webUrl: string;
} {
  const { primaryUrl, webUrl, platform } = buildYouTubeInBraveUrl(searchQuery);
  const queryLabel = searchQuery?.trim() ? ` buscando ${searchQuery.trim()}` : "";

  if (platform === "android") {
    triggerLink(primaryUrl, false);
    return {
      spokenMessage: `Abriendo el navegador Brave en YouTube${queryLabel}.`,
      webUrl,
    };
  }

  if (platform === "ios") {
    triggerLink(primaryUrl, false);
    window.setTimeout(() => {
      if (document.visibilityState === "visible") {
        triggerLink(webUrl, true);
      }
    }, 1100);
    return {
      spokenMessage: `Abriendo Brave en YouTube${queryLabel}. Si no se abre Brave, se abrirá YouTube en el navegador.`,
      webUrl,
    };
  }

  triggerLink(webUrl, true);
  return {
    spokenMessage: `Abriendo YouTube${queryLabel}. En Android se lanza directamente dentro de la aplicación Brave.`,
    webUrl,
  };
}

/**
 * Launches any installed social app using Android intent://, iOS custom scheme, or web fallback.
 */
export function launchSocialApp(app: SocialApp): { spokenMessage: string; fallbackUrl: string } {
  if (app.id === "youtube-brave") {
    const res = launchYouTubeInBrave();
    return { spokenMessage: res.spokenMessage, fallbackUrl: res.webUrl };
  }

  const platform = getPlatform();
  const safeWeb = app.webUrl.startsWith("http") ? app.webUrl : "";

  if (platform === "android" && app.androidPackage && safeWeb) {
    try {
      const parsed = new URL(safeWeb);
      const intentPath = `${parsed.host}${parsed.pathname}${parsed.search}`;
      const intentUrl = `intent://${intentPath}#Intent;scheme=${parsed.protocol.replace(":", "")};package=${app.androidPackage};S.browser_fallback_url=${encodeURIComponent(safeWeb)};end`;
      triggerLink(intentUrl, false);
      return {
        spokenMessage: `Abriendo ${app.name}.`,
        fallbackUrl: safeWeb,
      };
    } catch {
      // Fallback below
    }
  }

  if ((platform === "ios" || platform === "android") && app.schemeUrl) {
    triggerLink(app.schemeUrl, false);
    if (safeWeb) {
      window.setTimeout(() => {
        if (document.visibilityState === "visible") {
          triggerLink(safeWeb, true);
        }
      }, 1200);
    }
    return {
      spokenMessage: `Abriendo ${app.name}.`,
      fallbackUrl: safeWeb || app.schemeUrl,
    };
  }

  const target = safeWeb || app.schemeUrl;
  triggerLink(target, target.startsWith("http"));
  return {
    spokenMessage: `Abriendo ${app.name}.`,
    fallbackUrl: target,
  };
}

export function normalizeAppSearch(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[¿?¡!.,;:"'()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function findSocialAppByQuery(query: string, apps: SocialApp[]): SocialApp | undefined {
  const q = normalizeAppSearch(query);
  if (!q) return undefined;

  return apps.find((app) => {
    const n = normalizeAppSearch(app.name);
    if (n === q || n.includes(q) || q.includes(n)) return true;
    return app.aliases.some((alias) => {
      const a = normalizeAppSearch(alias);
      return a === q || q.includes(a) || a.includes(q);
    });
  });
}

export function findContactByPhoneNumber(
  incomingNumber: string,
  contacts: Array<{ id: string; name: string; relation: string; phone: string }>
) {
  const digits = incomingNumber.replace(/[^\d]/g, "");
  if (!digits) return undefined;

  return contacts.find((c) => {
    const savedDigits = c.phone.replace(/[^\d]/g, "");
    if (!savedDigits) return false;
    if (savedDigits === digits) return true;
    const minLen = Math.min(savedDigits.length, digits.length);
    if (minLen >= 7) {
      return savedDigits.endsWith(digits.slice(-7)) || digits.endsWith(savedDigits.slice(-7));
    }
    return false;
  });
}
