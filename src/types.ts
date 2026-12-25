export type AppTab = "home" | "contacts" | "apps" | "dialer" | "camera" | "settings";

export type ContrastTheme = "yellow" | "white" | "light";

export type TextScale = "normal" | "large" | "xl";

export type TouchMode = "direct" | "explore";

export type VisionMode = "text" | "scene" | "medicine";

export interface Contact {
  id: string;
  name: string;
  relation: string;
  phone: string;
  isEmergency?: boolean;
}

export interface SocialApp {
  id: string;
  name: string;
  aliases: string[];
  category: "social" | "musica" | "mensajeria" | "personalizada";
  /** Native URL scheme (iOS / fallback) */
  schemeUrl: string;
  /** Standard web URL fallback */
  webUrl: string;
  /** Optional Android package name for intent:// launch */
  androidPackage?: string;
  /** Description read aloud */
  description: string;
  isCustom?: boolean;
}

export interface AccessibilitySettings {
  theme: ContrastTheme;
  textScale: TextScale;
  touchMode: TouchMode;
  speechRate: number;
  voiceURI: string;
  earconsEnabled: boolean;
  vibrationEnabled: boolean;
  confirmBeforeCall: boolean;
  autoAnnounceScreens: boolean;
  emergencyNumber: string;
  offlineOnly: boolean;
  repeatIncomingAlert: boolean;
}

export interface ReadingHistoryItem {
  id: string;
  mode: VisionMode;
  text: string;
  createdAt: string;
}

export interface SpokenLogEntry {
  id: string;
  text: string;
  timestamp: string;
  kind: "voice" | "action" | "info" | "error";
}

export interface ParsedVoiceCommand {
  action:
    | "call_contact"
    | "call_number"
    | "whatsapp_call"
    | "sms_contact"
    | "whatsapp_contact"
    | "open_app"
    | "play_music_brave"
    | "test_incoming_call"
    | "navigate"
    | "camera_read"
    | "flashlight"
    | "time"
    | "date"
    | "battery"
    | "sos"
    | "speech_faster"
    | "speech_slower"
    | "repeat"
    | "stop_speech"
    | "unknown";
  contactId?: string;
  phoneNumber?: string;
  messageText?: string;
  appId?: string;
  musicQuery?: string;
  targetTab?: AppTab;
  cameraMode?: VisionMode;
  spokenFeedback: string;
}

export type ActionChannel = "tel" | "sms" | "whatsapp" | "whatsapp_call";

export interface PendingCall {
  name: string;
  phone: string;
  channel: ActionChannel;
  messageText?: string;
  secondsLeft: number;
}
