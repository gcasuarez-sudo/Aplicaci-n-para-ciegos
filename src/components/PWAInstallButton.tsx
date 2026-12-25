import { useState } from "react";
import { Download, X } from "lucide-react";
import { usePWAInstall } from "../hooks/usePWAInstall";

interface PWAInstallButtonProps {
  onSpeakText?: (text: string) => void;
  variant?: "accent" | "surface";
}

export function PWAInstallButton({
  onSpeakText,
  variant = "accent",
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return (
      <p className="text-sm font-bold vg-text-muted">
        VozGuía ya está instalada en tu pantalla de inicio y lista para funcionar sin Internet.
      </p>
    );
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={async () => {
          const accepted = await install();
          if (accepted) {
            onSpeakText?.("VozGuía instalada en tu celular para usarse sin Internet.");
          }
        }}
        className={`${
          variant === "accent" ? "vg-accent-btn" : "vg-surface-interactive"
        } rounded-xl px-5 py-3.5 font-bold text-base flex items-center justify-center gap-2 cursor-pointer min-h-[52px] w-full sm:w-auto`}
      >
        <Download className="w-5 h-5 shrink-0" aria-hidden="true" />
        <span>Instalar para usar sin Internet</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => {
            setShowIOSGuide(true);
            onSpeakText?.(
              "Para instalar en iPhone, pulsa el botón Compartir en Safari y selecciona Añadir a pantalla de inicio."
            );
          }}
          className={`${
            variant === "accent" ? "vg-accent-btn" : "vg-surface-interactive"
          } rounded-xl px-5 py-3.5 font-bold text-base flex items-center justify-center gap-2 cursor-pointer min-h-[52px] w-full sm:w-auto`}
        >
          <Download className="w-5 h-5 shrink-0" aria-hidden="true" />
          <span>Cómo instalar en iPhone</span>
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Instrucciones de instalación en iPhone"
            className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          >
            <div className="vg-surface w-full max-w-md rounded-2xl p-6 flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-xl font-bold">Instalar en iPhone / iPad</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Cerrar"
                  className="vg-surface-interactive rounded-xl p-2 min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
              <p className="text-base leading-relaxed">
                1. Toca el botón <strong>Compartir</strong> en la barra inferior de Safari.<br />
                2. Desliza y elige <strong>Añadir a pantalla de inicio</strong>.<br />
                3. Luego podrás abrir VozGuía incluso sin Internet.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="vg-accent-btn rounded-xl py-3 font-bold text-base cursor-pointer min-h-[50px]"
              >
                Entendido
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return (
    <p className="text-sm vg-text-muted">
      Los archivos esenciales se guardan en este navegador para funcionar sin Internet. En Android Chrome o Brave, puedes añadir la app desde el menú “Instalar aplicación” o “Añadir a pantalla de inicio”.
    </p>
  );
}
