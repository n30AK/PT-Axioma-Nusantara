"use client";

import { ReactNode } from "react";

export type FormSection = {
  title: string;
  hint?: string;
  fields: ReactNode;
};

type Props = {
  open: boolean;
  title: string;
  /** Referensi standar enterprise, mis. "ISO 9001 · Procure-to-Pay (P2P)" */
  standard?: string;
  sections: FormSection[];
  error?: string;
  submitLabel?: string;
  size?: "lg" | "xl";
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
};

/**
 * Modal form kelas enterprise: berkelompok (section), grid 2 kolom,
 * penanda field wajib, baris referensi standar, dan footer aksi.
 */
export default function EnterpriseModal({
  open, title, standard, sections, error, submitLabel, size = "lg",
  onClose, onSubmit,
}: Props) {
  if (!open) return null;
  return (
    <div className="modal-overlay" onClick={onClose}>
      <form
        className={`modal ${size === "xl" ? "modal-xl" : "modal-lg"}`}
        onClick={(e) => e.stopPropagation()}
        onSubmit={onSubmit}
      >
        <h3>{title}</h3>
        {standard && <p className="ent-standard">{standard}</p>}
        {error && <div className="error-msg">{error}</div>}
        {sections.map((s) => (
          <section className="ent-section" key={s.title}>
            <div className="ent-section-title">{s.title}</div>
            {s.hint && <p className="ent-section-hint">{s.hint}</p>}
            <div className="ent-grid">{s.fields}</div>
          </section>
        ))}
        <div className="modal-actions">
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Batal
          </button>
          <button type="submit" className="btn">
            {submitLabel ?? "Simpan"}
          </button>
        </div>
      </form>
    </div>
  );
}

/** Field enterprise: label + penanda wajib + hint di bawah input. */
export function F({
  label, required, hint, span, children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  span?: 1 | 2;
  children: ReactNode;
}) {
  return (
    <div className={`field${span === 2 ? " span2" : ""}`}>
      <label>
        {label}
        {required && <span className="req">*</span>}
      </label>
      {children}
      {hint && <small className="hint">{hint}</small>}
    </div>
  );
}
