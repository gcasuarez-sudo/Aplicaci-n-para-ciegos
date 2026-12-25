import React, { useState } from "react";
import {
  ExternalLink,
  Music2,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import type { SocialApp, TouchMode } from "../types";
import { AccessibleButton } from "./AccessibleTile";

interface AppsViewProps {
  apps: SocialApp[];
  onLaunchApp: (app: SocialApp) => void;
  onPlayMusicInBrave: (query?: string) => void;
  onAddCustomApp: (app: SocialApp) => void;
  onDeleteCustomApp: (id: string) => void;
  touchMode: TouchMode;
  exploreId: string | null;
  onExplore: (id: string, label: string) => void;
  onAnnounce: (message: string) => void;
}

type CategoryFilter = "all" | "social" | "mensajeria" | "musica" | "personalizada";

const CATEGORY_LABELS: Record<CategoryFilter, string> = {
  all: "Todas",
  social: "Redes",
  mensajeria: "Mensajes",
  musica: "Música",
  personalizada: "Mis apps",
};

export function AppsView({
  apps,
  onLaunchApp,
  onPlayMusicInBrave,
  onAddCustomApp,
  onDeleteCustomApp,
  touchMode,
  exploreId,
  onExplore,
  onAnnounce,
}: AppsViewProps) {
  const [filter, setFilter] = useState<CategoryFilter>("all");
  const [musicQuery, setMusicQuery] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);

  const [newName, setNewName] = useState("");
  const [newScheme, setNewScheme] = useState("");
  const [newWebUrl, setNewWebUrl] = useState("");
  const [newPackage, setNewPackage] = useState("");
  const [formError, setFormError] = useState("");

  const filteredApps = apps.filter((app) =>
    filter === "all" ? true : app.category === filter
  );

  const handleMusicSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onPlayMusicInBrave(musicQuery.trim() || undefined);
  };

  const handleSaveCustomApp = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newName.trim();
    const cleanScheme = newScheme.trim();
    const cleanWeb = newWebUrl.trim();

    if (!cleanName) {
      const msg = "Escribe el nombre de la aplicación o red social.";
      setFormError(msg);
      onAnnounce(msg);
      return;
    }
    if (!cleanScheme && !cleanWeb) {
      const msg = "Ingresa al menos un enlace web o esquema de la aplicación.";
      setFormError(msg);
      onAnnounce(msg);
      return;
    }

    const safeWeb = cleanWeb
      ? cleanWeb.startsWith("http://") || cleanWeb.startsWith("https://")
        ? cleanWeb
        : `https://${cleanWeb}`
      : "";

    const customApp: SocialApp = {
      id: `custom-${Date.now()}`,
      name: cleanName,
      aliases: [cleanName.toLowerCase()],
      category: "personalizada",
      schemeUrl: cleanScheme || safeWeb,
      webUrl: safeWeb,
      androidPackage: newPackage.trim() || undefined,
      description: `Aplicación personalizada ${cleanName}.`,
      isCustom: true,
    };

    onAddCustomApp(customApp);
    setNewName("");
    setNewScheme("");
    setNewWebUrl("");
    setNewPackage("");
    setFormError("");
    setShowAddForm(false);
    onAnnounce(`Aplicación ${cleanName} agregada. Ya puedes abrirla tocándola o diciendo abrir ${cleanName}.`);
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold">Apps y redes sociales</h1>
          <p className="mt-1 text-base vg-text-muted">
            Abre tus aplicaciones instaladas con un toque o diciendo “Abrir” seguido del nombre.
          </p>
        </div>
        <AccessibleButton
          id="apps-add-custom"
          spokenLabel="Agregar nueva aplicación o red social"
          touchMode={touchMode}
          exploreId={exploreId}
          onExplore={onExplore}
          onActivate={() => {
            setShowAddForm((v) => !v);
            onAnnounce(showAddForm ? "Formulario cerrado." : "Formulario para agregar aplicación.");
          }}
          className="vg-accent-btn rounded-xl px-5 py-3 font-bold text-base flex items-center justify-center gap-2 cursor-pointer min-h-[52px] shrink-0"
        >
          <Plus className="w-5 h-5" aria-hidden="true" />
          <span>Agregar app</span>
        </AccessibleButton>
      </div>

      {/* Prominent Music via Brave + YouTube section */}
      <form
        onSubmit={handleMusicSubmit}
        aria-label="Reproducir música en YouTube usando el navegador Brave"
        className="vg-surface rounded-2xl p-5 sm:p-6 flex flex-col gap-4"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <Music2 className="w-9 h-9 shrink-0" style={{ color: "var(--vg-accent)" }} aria-hidden="true" />
            <div>
              <h2 className="font-display text-2xl font-bold leading-tight">
                Música en YouTube (Brave)
              </h2>
              <p className="text-sm sm:text-base vg-text-muted mt-0.5">
                Abre directamente la aplicación buscador Brave en YouTube.
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-8 relative">
            <Search
              className="w-5 h-5 vg-text-muted absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={musicQuery}
              onChange={(e) => setMusicQuery(e.target.value)}
              placeholder="Opcional: artista o canción (ej. boleros, salsa)"
              aria-label="Buscar canción o artista en YouTube dentro de Brave"
              className="vg-surface w-full rounded-xl pl-12 pr-4 py-3.5 text-base min-h-[54px]"
            />
          </div>
          <button
            type="submit"
            className="md:col-span-4 vg-accent-btn rounded-xl px-5 py-3.5 font-display text-lg font-extrabold flex items-center justify-center gap-2 cursor-pointer min-h-[54px] whitespace-nowrap"
          >
            <Music2 className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>Abrir Brave YouTube</span>
          </button>
        </div>
      </form>

      {/* Add custom app form */}
      {showAddForm && (
        <form
          onSubmit={handleSaveCustomApp}
          aria-label="Agregar aplicación personalizada"
          className="vg-surface rounded-2xl p-5 sm:p-6 flex flex-col gap-4"
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-xl font-bold">Agregar aplicación o red social</h2>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              aria-label="Cerrar formulario"
              className="vg-surface-interactive rounded-xl p-2.5 min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-bold">Nombre de la app</span>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Ej. Radio Nacional o Kwai"
                className="vg-surface rounded-xl px-4 py-3 text-base min-h-[50px]"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-bold">Enlace web (respaldo)</span>
              <input
                type="text"
                value={newWebUrl}
                onChange={(e) => setNewWebUrl(e.target.value)}
                placeholder="Ej. https://www.ejemplo.com"
                className="vg-surface rounded-xl px-4 py-3 text-base min-h-[50px]"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-bold">Esquema de app instalada (opcional)</span>
              <input
                type="text"
                value={newScheme}
                onChange={(e) => setNewScheme(e.target.value)}
                placeholder="Ej. instagram:// o spotify://"
                className="vg-surface rounded-xl px-4 py-3 text-base min-h-[50px]"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-bold">Paquete Android (opcional)</span>
              <input
                type="text"
                value={newPackage}
                onChange={(e) => setNewPackage(e.target.value)}
                placeholder="Ej. com.brave.browser"
                className="vg-surface font-mono-num rounded-xl px-4 py-3 text-base min-h-[50px]"
              />
            </label>
          </div>

          {formError && (
            <p role="alert" className="text-base font-bold" style={{ color: "var(--vg-danger)" }}>
              {formError}
            </p>
          )}

          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              className="vg-accent-btn rounded-xl px-6 py-3 font-bold text-base min-h-[50px] cursor-pointer"
            >
              Guardar app
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="vg-surface-interactive rounded-xl px-6 py-3 font-bold text-base min-h-[50px] cursor-pointer"
            >
              Cancelar
            </button>
          </div>
        </form>
      )}

      {/* Category filter buttons */}
      <div
        role="group"
        aria-label="Filtrar aplicaciones"
        className="flex flex-wrap gap-2"
      >
        {(Object.keys(CATEGORY_LABELS) as CategoryFilter[]).map((cat) => {
          const active = filter === cat;
          return (
            <button
              key={cat}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setFilter(cat);
                onAnnounce(`Mostrando ${CATEGORY_LABELS[cat]}.`);
              }}
              className={`${
                active ? "vg-accent-btn" : "vg-surface-interactive"
              } rounded-xl px-4 py-2.5 text-sm sm:text-base font-bold cursor-pointer min-h-[46px] whitespace-nowrap`}
            >
              {CATEGORY_LABELS[cat]}
            </button>
          );
        })}
      </div>

      {/* App grid */}
      {filteredApps.length === 0 ? (
        <div className="vg-surface rounded-2xl p-8 text-center">
          <p className="text-lg font-bold">No hay aplicaciones en esta categoría.</p>
          <p className="mt-1 vg-text-muted">Usa “Agregar app” para añadir cualquier red social o herramienta.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredApps.map((app) => (
            <article
              key={app.id}
              className="vg-surface rounded-2xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="font-display text-xl font-bold leading-tight">{app.name}</h2>
                  <p className="mt-1 text-sm vg-text-muted">{app.description}</p>
                </div>
                {app.isCustom && (
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteCustomApp(app.id);
                      onAnnounce(`${app.name} eliminada.`);
                    }}
                    aria-label={`Eliminar ${app.name}`}
                    className="vg-surface-interactive rounded-xl p-2 min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-5 h-5" aria-hidden="true" />
                  </button>
                )}
              </div>

              <AccessibleButton
                id={`app-open-${app.id}`}
                spokenLabel={`Abrir ${app.name}. ${app.description}`}
                touchMode={touchMode}
                exploreId={exploreId}
                onExplore={onExplore}
                onActivate={() => onLaunchApp(app)}
                className="vg-accent-btn w-full rounded-xl py-3 px-4 font-bold text-base flex items-center justify-center gap-2 cursor-pointer min-h-[52px]"
              >
                <ExternalLink className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>Abrir</span>
              </AccessibleButton>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
