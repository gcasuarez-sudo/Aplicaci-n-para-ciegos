import type { AccessibilitySettings, Contact, ReadingHistoryItem, SocialApp } from "../types";
import { DEFAULT_SOCIAL_APPS } from "./appLauncher";

const SETTINGS_KEY = "vozguia_settings_v1";
const CONTACTS_KEY = "vozguia_contacts_v1";
const READINGS_KEY = "vozguia_readings_v1";
const CUSTOM_APPS_KEY = "vozguia_custom_apps_v1";

export const DEFAULT_SETTINGS: AccessibilitySettings = {
  theme: "yellow",
  textScale: "large",
  touchMode: "direct",
  speechRate: 1.0,
  voiceURI: "",
  earconsEnabled: true,
  vibrationEnabled: true,
  confirmBeforeCall: true,
  autoAnnounceScreens: true,
  emergencyNumber: "911",
  offlineOnly: false,
  repeatIncomingAlert: true,
};

export const INITIAL_CONTACTS: Contact[] = [
  {
    id: "c-mama",
    name: "Mamá",
    relation: "Familia",
    phone: "+34600112233",
    isEmergency: true,
  },
  {
    id: "c-hijo",
    name: "Carlos",
    relation: "Hijo",
    phone: "+34600445566",
    isEmergency: false,
  },
  {
    id: "c-doctor",
    name: "Doctora Elena",
    relation: "Médica",
    phone: "+34600778899",
    isEmergency: false,
  },
];

export function loadSettings(): AccessibilitySettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AccessibilitySettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      speechRate:
        typeof parsed.speechRate === "number" && parsed.speechRate >= 0.7 && parsed.speechRate <= 1.8
          ? parsed.speechRate
          : DEFAULT_SETTINGS.speechRate,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AccessibilitySettings): void {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadContacts(): Contact[] {
  try {
    const raw = window.localStorage.getItem(CONTACTS_KEY);
    if (!raw) return INITIAL_CONTACTS;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return INITIAL_CONTACTS;
    return parsed
      .filter((c): c is Contact => {
        if (!c || typeof c !== "object") return false;
        const item = c as Partial<Contact>;
        return typeof item.id === "string" && typeof item.name === "string" && typeof item.phone === "string";
      })
      .map((c) => ({
        id: c.id,
        name: c.name,
        relation: typeof c.relation === "string" ? c.relation : "",
        phone: c.phone,
        isEmergency: Boolean(c.isEmergency),
      }));
  } catch {
    return INITIAL_CONTACTS;
  }
}

export function saveContacts(contacts: Contact[]): void {
  try {
    window.localStorage.setItem(CONTACTS_KEY, JSON.stringify(contacts));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadReadings(): ReadingHistoryItem[] {
  try {
    const raw = window.localStorage.getItem(READINGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, 12) as ReadingHistoryItem[];
  } catch {
    return [];
  }
}

export function saveReadings(items: ReadingHistoryItem[]): void {
  try {
    window.localStorage.setItem(READINGS_KEY, JSON.stringify(items.slice(0, 12)));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadCustomApps(): SocialApp[] {
  try {
    const raw = window.localStorage.getItem(CUSTOM_APPS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SocialApp =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as SocialApp).id === "string" &&
        typeof (item as SocialApp).name === "string"
    );
  } catch {
    return [];
  }
}

export function saveCustomApps(apps: SocialApp[]): void {
  try {
    window.localStorage.setItem(CUSTOM_APPS_KEY, JSON.stringify(apps));
  } catch {
    // Ignore storage quota errors
  }
}

export function getAllSocialApps(customApps: SocialApp[]): SocialApp[] {
  return [...DEFAULT_SOCIAL_APPS, ...customApps];
}
