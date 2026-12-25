import React, { useEffect, useRef, useState } from "react";
import {
  Camera,
  Copy,
  Eye,
  FileText,
  Pill,
  Square,
  Trash2,
  Upload,
  Volume2,
} from "lucide-react";
import type { ReadingHistoryItem, TouchMode, VisionMode } from "../types";
import { AccessibleButton } from "./AccessibleTile";

interface CameraReaderViewProps {
  mode: VisionMode;
  onModeChange: (mode: VisionMode) => void;
  history: ReadingHistoryItem[];
  onAddReading: (item: ReadingHistoryItem) => void;
  onClearHistory: () => void;
  onSpeakText: (text: string) => void;
  onStopSpeech: () => void;
  touchMode: TouchMode;
  exploreId: string | null;
  onExplore: (id: string, label: string) => void;
}

const MODE_LABELS: Record<VisionMode, string> = {
  text: "Texto",
  scene: "Entorno",
  medicine: "Medicamento",
};

const MODE_DESCRIPTIONS: Record<VisionMode, string> = {
  text: "Lee cartas, carteles, recibos o menús en voz alta.",
  scene: "Describe objetos, personas, puertas o posibles obstáculos al frente.",
  medicine: "Extrae nombre, dosis y fecha de vencimiento de etiquetas o cajas.",
};

export function CameraReaderView({
  mode,
  onModeChange,
  history,
  onAddReading,
  onClearHistory,
  onSpeakText,
  onStopSpeech,
  touchMode,
  exploreId,
  onExplore,
}: CameraReaderViewProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [resultText, setResultText] = useState("");
  const [errorText, setErrorText] = useState("");
  const [copied, setCopied] = useState(false);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const startCamera = async () => {
    setCameraError("");
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== "function") {
      const msg = "Este navegador no ofrece acceso directo a la cámara. Usa el botón Subir foto.";
      setCameraError(msg);
      onSpeakText(msg);
      return;
    }
    try {
      stopCamera();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
      onSpeakText("Cámara encendida. Apunta al objeto o texto y pulsa Capturar y leer.");
    } catch {
      const msg = "No se pudo abrir la cámara. Verifica el permiso o usa Subir foto.";
      setCameraError(msg);
      onSpeakText(msg);
    }
  };

  const sendImageToReader = async (imageBase64: string, mimeType: string) => {
    setIsAnalyzing(true);
    setErrorText("");
    setResultText("");
    setCopied(false);
    onSpeakText("Analizando imagen, un momento por favor.");

    try {
      const response = await fetch("/api/vision/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageBase64, mimeType, mode }),
      });
      const data = (await response.json()) as { text?: string; error?: string };

      if (!response.ok || !data.text) {
        const msg = data.error || "No se pudo leer la imagen. Intenta con otra foto.";
        setErrorText(msg);
        onSpeakText(msg);
        return;
      }

      setResultText(data.text);
      onSpeakText(data.text);
      onAddReading({
        id: `r-${Date.now()}`,
        mode,
        text: data.text,
        createdAt: new Date().toISOString(),
      });
    } catch {
      const msg = "Error de conexión al analizar la imagen. Revisa tu internet e intenta otra vez.";
      setErrorText(msg);
      onSpeakText(msg);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleCapture = async () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !cameraActive) {
      await startCamera();
      return;
    }
    const vw = video.videoWidth || 1280;
    const vh = video.videoHeight || 720;
    const maxDim = 1280;
    const scale = Math.min(1, maxDim / Math.max(vw, vh));
    canvas.width = Math.round(vw * scale);
    canvas.height = Math.round(vh * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.86);
    await sendImageToReader(dataUrl, "image/jpeg");
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const allowed = ["image/jpeg", "image/png", "image/webp"];
    if (!allowed.includes(file.type)) {
      const msg = "Formato no compatible. Elige una foto JPG, PNG o WEBP.";
      setErrorText(msg);
      onSpeakText(msg);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        void sendImageToReader(reader.result, file.type);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCopy = async () => {
    if (!resultText) return;
    try {
      await navigator.clipboard.writeText(resultText);
      setCopied(true);
      onSpeakText("Texto copiado al portapapeles.");
    } catch {
      onSpeakText("No se pudo copiar el texto.");
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 flex flex-col gap-5">
        <div>
          <h1 className="font-display text-3xl font-extrabold">Lector de cámara</h1>
          <p className="mt-1 text-base vg-text-muted">{MODE_DESCRIPTIONS[mode]}</p>
        </div>

        {/* Mode segmented buttons */}
        <div role="tablist" aria-label="Modo de lectura" className="grid grid-cols-3 gap-2">
          {(["text", "scene", "medicine"] as VisionMode[]).map((m) => {
            const active = mode === m;
            const Icon = m === "text" ? FileText : m === "scene" ? Eye : Pill;
            return (
              <button
                key={m}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => {
                  onModeChange(m);
                  onSpeakText(`Modo ${MODE_LABELS[m]}. ${MODE_DESCRIPTIONS[m]}`);
                }}
                className={`${
                  active ? "vg-accent-btn" : "vg-surface-interactive"
                } rounded-xl py-3 px-2 font-bold text-sm sm:text-base flex flex-col sm:flex-row items-center justify-center gap-1.5 cursor-pointer min-h-[54px] whitespace-nowrap`}
              >
                <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>{MODE_LABELS[m]}</span>
              </button>
            );
          })}
        </div>

        {/* Camera viewport */}
        <div className="vg-surface rounded-2xl overflow-hidden relative aspect-[4/3] sm:aspect-video flex items-center justify-center bg-black">
          <video
            ref={videoRef}
            playsInline
            muted
            className={`w-full h-full object-cover ${cameraActive ? "block" : "hidden"}`}
          />
          <canvas ref={canvasRef} className="hidden" />

          {!cameraActive && (
            <div className="p-6 text-center max-w-md flex flex-col items-center gap-3">
              <Camera className="w-12 h-12" style={{ color: "var(--vg-accent)" }} aria-hidden="true" />
              <p className="text-lg font-bold">
                {cameraError || "Enciende la cámara o sube una foto para leer en voz alta."}
              </p>
              <p className="text-sm vg-text-muted">
                La imagen se analiza en el momento y se lee automáticamente en español.
              </p>
            </div>
          )}
        </div>

        {/* Primary camera controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <AccessibleButton
            id="camera-capture-btn"
            spokenLabel={
              cameraActive
                ? `Capturar foto y leer en modo ${MODE_LABELS[mode]}`
                : "Encender cámara"
            }
            touchMode={touchMode}
            exploreId={exploreId}
            onExplore={onExplore}
            disabled={isAnalyzing}
            onActivate={() => void handleCapture()}
            className="vg-accent-btn rounded-2xl px-6 py-4 font-display text-xl font-extrabold flex items-center justify-center gap-3 cursor-pointer min-h-[68px]"
          >
            <Camera className="w-7 h-7" aria-hidden="true" />
            <span>
              {isAnalyzing
                ? "Analizando..."
                : cameraActive
                ? "Capturar y leer"
                : "Encender cámara"}
            </span>
          </AccessibleButton>

          <button
            type="button"
            disabled={isAnalyzing}
            onClick={() => fileInputRef.current?.click()}
            className="vg-surface-interactive rounded-2xl px-6 py-4 font-bold text-lg flex items-center justify-center gap-3 cursor-pointer min-h-[68px] disabled:opacity-50"
          >
            <Upload className="w-6 h-6" aria-hidden="true" />
            <span>Subir foto</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={handleFileChange}
          />
        </div>

        {cameraActive && (
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onSpeakText("Cámara apagada.");
            }}
            className="vg-surface-interactive rounded-xl px-5 py-3 font-bold text-base cursor-pointer min-h-[48px] self-start"
          >
            Apagar cámara
          </button>
        )}
      </div>

      {/* Right Column: Result + Reading History */}
      <div className="lg:col-span-5 flex flex-col gap-5">
        <section aria-label="Resultado de lectura" className="vg-surface rounded-2xl p-5 sm:p-6 flex flex-col gap-4">
          <h2 className="font-display text-xl font-bold">Lectura actual</h2>

          {errorText && (
            <p role="alert" className="text-base font-bold" style={{ color: "var(--vg-danger)" }}>
              {errorText}
            </p>
          )}

          <div
            aria-live="assertive"
            className="text-lg leading-relaxed min-h-[110px] whitespace-pre-wrap"
          >
            {isAnalyzing
              ? "Leyendo la imagen..."
              : resultText || "Aquí aparecerá y se escuchará el texto o la descripción de la foto."}
          </div>

          {resultText && (
            <div className="grid grid-cols-3 gap-2 pt-2 border-t vg-divider">
              <button
                type="button"
                onClick={() => onSpeakText(resultText)}
                className="vg-accent-btn rounded-xl py-2.5 px-2 font-bold text-sm flex items-center justify-center gap-1.5 cursor-pointer min-h-[48px]"
              >
                <Volume2 className="w-4 h-4" aria-hidden="true" />
                <span>Repetir</span>
              </button>
              <button
                type="button"
                onClick={onStopSpeech}
                className="vg-surface-interactive rounded-xl py-2.5 px-2 font-bold text-sm flex items-center justify-center gap-1.5 cursor-pointer min-h-[48px]"
              >
                <Square className="w-4 h-4" aria-hidden="true" />
                <span>Callar</span>
              </button>
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="vg-surface-interactive rounded-xl py-2.5 px-2 font-bold text-sm flex items-center justify-center gap-1.5 cursor-pointer min-h-[48px]"
              >
                <Copy className="w-4 h-4" aria-hidden="true" />
                <span>{copied ? "Copiado" : "Copiar"}</span>
              </button>
            </div>
          )}
        </section>

        <section aria-label="Historial de lecturas" className="vg-surface rounded-2xl p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold">Lecturas recientes</h2>
            {history.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  onClearHistory();
                  onSpeakText("Historial de lecturas borrado.");
                }}
                className="text-sm font-bold flex items-center gap-1 vg-text-muted hover:opacity-80 cursor-pointer min-h-[44px] px-2"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                <span>Limpiar</span>
              </button>
            )}
          </div>

          {history.length === 0 ? (
            <p className="text-sm vg-text-muted">Todavía no hay lecturas guardadas.</p>
          ) : (
            <div className="divide-y vg-divider">
              {history.slice(0, 5).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setResultText(item.text);
                    onSpeakText(item.text);
                  }}
                  className="w-full py-3 first:pt-1 last:pb-0 text-left cursor-pointer hover:opacity-85 transition-opacity"
                >
                  <div className="text-xs font-bold vg-text-muted flex items-center gap-2">
                    <span>{MODE_LABELS[item.mode]}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num">
                      {new Intl.DateTimeFormat("es-ES", {
                        hour: "2-digit",
                        minute: "2-digit",
                      }).format(new Date(item.createdAt))}
                    </span>
                  </div>
                  <p className="mt-1 text-base line-clamp-2">{item.text}</p>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
