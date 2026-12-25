import React, { useState } from "react";
import {
  MessageSquare,
  Pencil,
  PhoneCall,
  Plus,
  Search,
  Send,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";
import type { ActionChannel, Contact, TouchMode } from "../types";
import { AccessibleButton } from "./AccessibleTile";

interface ContactsViewProps {
  contacts: Contact[];
  onSaveContact: (contact: Contact) => void;
  onDeleteContact: (id: string) => void;
  onStartAction: (contact: Contact, channel: ActionChannel) => void;
  touchMode: TouchMode;
  exploreId: string | null;
  onExplore: (id: string, label: string) => void;
  onAnnounce: (message: string) => void;
}

export function ContactsView({
  contacts,
  onSaveContact,
  onDeleteContact,
  onStartAction,
  touchMode,
  exploreId,
  onExplore,
  onAnnounce,
}: ContactsViewProps) {
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Contact | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [name, setName] = useState("");
  const [relation, setRelation] = useState("");
  const [phone, setPhone] = useState("");
  const [isEmergency, setIsEmergency] = useState(false);
  const [formError, setFormError] = useState("");

  const openNewForm = () => {
    setEditing(null);
    setName("");
    setRelation("");
    setPhone("");
    setIsEmergency(false);
    setFormError("");
    setShowForm(true);
    onAnnounce("Formulario para agregar nuevo contacto.");
  };

  const openEditForm = (contact: Contact) => {
    setEditing(contact);
    setName(contact.name);
    setRelation(contact.relation);
    setPhone(contact.phone);
    setIsEmergency(Boolean(contact.isEmergency));
    setFormError("");
    setShowForm(true);
    onAnnounce(`Editando contacto ${contact.name}.`);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanPhone = phone.trim();
    if (!cleanName) {
      const msg = "Escribe el nombre del contacto.";
      setFormError(msg);
      onAnnounce(msg);
      return;
    }
    if (cleanPhone.replace(/[^\d]/g, "").length < 3) {
      const msg = "Escribe un número de teléfono válido.";
      setFormError(msg);
      onAnnounce(msg);
      return;
    }

    onSaveContact({
      id: editing ? editing.id : `c-${Date.now()}`,
      name: cleanName,
      relation: relation.trim(),
      phone: cleanPhone,
      isEmergency,
    });
    setShowForm(false);
    setEditing(null);
    onAnnounce(editing ? `Contacto ${cleanName} actualizado.` : `Contacto ${cleanName} guardado.`);
  };

  const filtered = contacts.filter((c) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.relation.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q)
    );
  });

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold">Contactos</h1>
          <p className="mt-1 text-base vg-text-muted">
            {contacts.length} {contacts.length === 1 ? "persona guardada" : "personas guardadas"} en este teléfono
          </p>
        </div>
        <AccessibleButton
          id="contacts-add-btn"
          spokenLabel="Agregar nuevo contacto"
          touchMode={touchMode}
          exploreId={exploreId}
          onExplore={onExplore}
          onActivate={openNewForm}
          className="vg-accent-btn rounded-xl px-5 py-3 font-bold text-base flex items-center justify-center gap-2 cursor-pointer min-h-[52px] shrink-0"
        >
          <Plus className="w-5 h-5" aria-hidden="true" />
          <span>Nuevo contacto</span>
        </AccessibleButton>
      </div>

      {/* Search */}
      <div className="relative">
        <Search
          className="w-5 h-5 vg-text-muted absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar por nombre, relación o número"
          aria-label="Buscar contactos"
          className="vg-surface w-full rounded-xl pl-12 pr-4 py-3.5 text-base font-bold placeholder:font-normal placeholder:opacity-70 min-h-[52px]"
        />
      </div>

      {/* Add / Edit Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          aria-label={editing ? "Editar contacto" : "Nuevo contacto"}
          className="vg-surface rounded-2xl p-5 sm:p-6 flex flex-col gap-4"
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-xl font-bold">
              {editing ? "Editar contacto" : "Agregar contacto"}
            </h2>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                onAnnounce("Formulario cerrado.");
              }}
              aria-label="Cerrar formulario"
              className="vg-surface-interactive rounded-xl p-2.5 min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-bold">Nombre</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej. Mamá"
                className="vg-surface rounded-xl px-4 py-3 text-base min-h-[50px]"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-bold">Relación (opcional)</span>
              <input
                type="text"
                value={relation}
                onChange={(e) => setRelation(e.target.value)}
                placeholder="Ej. Familia o Médica"
                className="vg-surface rounded-xl px-4 py-3 text-base min-h-[50px]"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-bold">Teléfono</span>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Ej. +34 600 112 233"
                className="vg-surface font-mono-num rounded-xl px-4 py-3 text-base min-h-[50px]"
              />
            </label>
          </div>

          <label className="flex items-center gap-3 cursor-pointer min-h-[44px]">
            <input
              type="checkbox"
              checked={isEmergency}
              onChange={(e) => setIsEmergency(e.target.checked)}
              className="w-6 h-6 accent-yellow-400 cursor-pointer"
            />
            <span className="text-base font-bold">Marcar como contacto principal de emergencia SOS</span>
          </label>

          {formError && (
            <p role="alert" className="text-base font-bold" style={{ color: "var(--vg-danger)" }}>
              {formError}
            </p>
          )}

          <div className="flex flex-wrap gap-3 pt-1">
            <button
              type="submit"
              className="vg-accent-btn rounded-xl px-6 py-3 font-bold text-base min-h-[50px] cursor-pointer"
            >
              Guardar contacto
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="vg-surface-interactive rounded-xl px-6 py-3 font-bold text-base min-h-[50px] cursor-pointer"
            >
              Cancelar
            </button>
          </div>
        </form>
      )}

      {/* Contacts list */}
      {filtered.length === 0 ? (
        <div className="vg-surface rounded-2xl p-8 text-center">
          <p className="text-lg font-bold">No se encontraron contactos.</p>
          <p className="mt-1 vg-text-muted">Prueba con otro nombre o agrega un nuevo contacto.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((contact) => (
            <article
              key={contact.id}
              className="vg-surface rounded-2xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="font-display text-2xl font-bold truncate">{contact.name}</h2>
                    {contact.isEmergency && (
                      <span
                        className="inline-flex items-center gap-1 text-sm font-bold"
                        style={{ color: "var(--vg-danger)" }}
                      >
                        <ShieldAlert className="w-4 h-4" aria-hidden="true" />
                        SOS
                      </span>
                    )}
                  </div>
                  <div className="mt-1 text-sm vg-text-muted flex items-center gap-2 flex-wrap">
                    <span>{contact.relation || "Contacto"}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num text-base">{contact.phone}</span>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditForm(contact)}
                    aria-label={`Editar a ${contact.name}`}
                    className="vg-surface-interactive rounded-xl p-2.5 min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer"
                  >
                    <Pencil className="w-5 h-5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteContact(contact.id);
                      onAnnounce(`Contacto ${contact.name} eliminado.`);
                    }}
                    aria-label={`Eliminar a ${contact.name}`}
                    className="vg-surface-interactive rounded-xl p-2.5 min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-5 h-5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <AccessibleButton
                  id={`contact-call-${contact.id}`}
                  spokenLabel={`Llamar por teléfono a ${contact.name}`}
                  touchMode={touchMode}
                  exploreId={exploreId}
                  onExplore={onExplore}
                  onActivate={() => onStartAction(contact, "tel")}
                  className="vg-accent-btn rounded-xl py-3 px-2 font-bold text-sm flex items-center justify-center gap-1.5 cursor-pointer min-h-[54px] whitespace-nowrap"
                >
                  <PhoneCall className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Llamar</span>
                </AccessibleButton>

                <AccessibleButton
                  id={`contact-wacall-${contact.id}`}
                  spokenLabel={`Llamar por WhatsApp a ${contact.name}`}
                  touchMode={touchMode}
                  exploreId={exploreId}
                  onExplore={onExplore}
                  onActivate={() => onStartAction(contact, "whatsapp_call")}
                  className="vg-surface-interactive rounded-xl py-3 px-2 font-bold text-sm flex items-center justify-center gap-1.5 cursor-pointer min-h-[54px] whitespace-nowrap"
                >
                  <PhoneCall className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Llamar WA</span>
                </AccessibleButton>

                <AccessibleButton
                  id={`contact-sms-${contact.id}`}
                  spokenLabel={`Enviar SMS a ${contact.name}`}
                  touchMode={touchMode}
                  exploreId={exploreId}
                  onExplore={onExplore}
                  onActivate={() => onStartAction(contact, "sms")}
                  className="vg-surface-interactive rounded-xl py-3 px-2 font-bold text-sm flex items-center justify-center gap-1.5 cursor-pointer min-h-[54px] whitespace-nowrap"
                >
                  <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>SMS</span>
                </AccessibleButton>

                <AccessibleButton
                  id={`contact-wa-${contact.id}`}
                  spokenLabel={`Enviar mensaje de WhatsApp a ${contact.name}`}
                  touchMode={touchMode}
                  exploreId={exploreId}
                  onExplore={onExplore}
                  onActivate={() => onStartAction(contact, "whatsapp")}
                  className="vg-surface-interactive rounded-xl py-3 px-2 font-bold text-sm flex items-center justify-center gap-1.5 cursor-pointer min-h-[54px] whitespace-nowrap"
                >
                  <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Chat WA</span>
                </AccessibleButton>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
