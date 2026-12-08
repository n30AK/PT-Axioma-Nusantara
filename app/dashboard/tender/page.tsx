"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { formatIDR, formatDate } from "@/lib/format";
import EnterpriseModal, { F } from "@/components/enterprise/EnterpriseModal";

type Tender = {
  id: string; tender_number: string; tender_name: string; procuring_party: string;
  method: string; bid_budget: number; evaluator_name: string;
  coi_declared: boolean; coi_notes: string | null;
  technical_score: number; price_score: number; total_score: number;
  recommendation: string | null; red_flags: string | null;
  status: string; evaluation_date: string | null; notes: string | null;
  tender_period: string | null; document_complete: boolean;
  bid_bond: boolean; price_validity_days: number | null;
};

const empty = {
  tender_number: "", tender_name: "", procuring_party: "", method: "tender",
  bid_budget: "", evaluator_name: "", coi_declared: false, coi_notes: "",
  technical_score: "0", price_score: "0", total_score: "0",
  recommendation: "pending", red_flags: "", status: "open", evaluation_date: "", notes: "",
  tender_period: "", document_complete: false, bid_bond: false, price_validity_days: "90",
};

const STATUS_LABEL: Record<string, string> = { open: "Terbuka", evaluating: "Evaluasi", finalized: "Final" };
const STATUS_PILL: Record<string, string> = { open: "pill-gray", evaluating: "pill-amber", finalized: "pill-green" };
const REC_LABEL: Record<string, string> = { qualified: "Lolos", disqualified: "Diskualifikasi", pending: "Menunggu" };
const REC_PILL: Record<string, string> = { qualified: "pill-green", disqualified: "pill-red", pending: "pill-gray" };

export default function DashboardTender() {
  const [rows, setRows] = useState<Tender[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<any>(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from("tender_evaluations").select("*").order("created_at", { ascending: false });
    setRows(data ?? []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!form.coi_declared && form.status !== "open") {
      setError("COI evaluator wajib dideklarasikan sebelum masuk tahap evaluasi/final.");
      return;
    }
    if (Number(form.total_score) !== Number(form.technical_score) + Number(form.price_score)) {
      setError("Skor total harus sama dengan skor teknis + skor harga.");
      return;
    }
    const payload = {
      tender_number: form.tender_number, tender_name: form.tender_name,
      procuring_party: form.procuring_party, method: form.method,
      bid_budget: Number(form.bid_budget) || 0, evaluator_name: form.evaluator_name,
      coi_declared: form.coi_declared, coi_notes: form.coi_notes || null,
      technical_score: Number(form.technical_score) || 0,
      price_score: Number(form.price_score) || 0,
      total_score: Number(form.total_score) || 0,
      recommendation: form.recommendation, red_flags: form.red_flags || null,
      status: form.status, evaluation_date: form.evaluation_date || null,
      notes: form.notes || null,
      tender_period: form.tender_period || null,
      document_complete: form.document_complete,
      bid_bond: form.bid_bond,
      price_validity_days: form.price_validity_days ? Number(form.price_validity_days) : null,
    };
    const res = editing
      ? await supabase.from("tender_evaluations").update(payload).eq("id", editing)
      : await supabase.from("tender_evaluations").insert(payload);
    if (res.error) setError(res.error.message);
    else { setOpen(false); setEditing(null); setForm(empty); load(); }
  };

  const del = async (id: string) => {
    if (!confirm("Hapus workspace evaluasi ini?")) return;
    await supabase.from("tender_evaluations").delete().eq("id", id);
    load();
  };

  const totals = useMemo(() => ({
    redFlags: rows.filter((r) => r.red_flags).length,
    noCoi: rows.filter((r) => !r.coi_declared).length,
    budget: rows.reduce((s, r) => s + Number(r.bid_budget), 0),
  }), [rows]);

  const tTech = Number(form.technical_score) || 0;
  const tPrice = Number(form.price_score) || 0;

  return (
    <>
      <h1>Tender Evaluation Workspace</h1>
      <p className="desc">
        Modul S12 — penilaian independen, deklarasi COI evaluator, kelengkapan dokumen,
        bid bond, dan red-flag anti-suap.
        {" "}<strong>{rows.length}</strong> paket • nilai paket{" "}
        <strong>{formatIDR(totals.budget)}</strong> •{" "}
        <strong style={{ color: totals.redFlags ? "var(--danger)" : undefined }}>{totals.redFlags} red flag</strong>
        {totals.noCoi > 0 && <> • <strong style={{ color: "var(--danger)" }}>{totals.noCoi} tanpa COI</strong></>}
      </p>

      <div className="toolbar">
        <span style={{ flex: 1 }} />
        <button className="btn" onClick={() => { setForm(empty); setEditing(null); setOpen(true); }}>+ Paket Evaluasi</button>
      </div>

      {loading ? <p className="loading">Memuat...</p> : rows.length === 0 ? (
        <p className="empty">Tidak ada paket (RLS: hanya staff/admin).</p>
      ) : (
        <div className="grid" style={{ gap: 14 }}>
          {rows.map((r) => (
            <div className="card" key={r.id} style={!r.coi_declared ? { borderLeft: "4px solid var(--danger)" } : r.red_flags ? { borderLeft: "4px solid var(--amber, #f59e0b)" } : {}}>
              <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                <strong>{r.tender_number} — {r.tender_name}</strong>
                <span style={{ display: "flex", gap: 6 }}>
                  <span className={`pill ${STATUS_PILL[r.status]}`}>{STATUS_LABEL[r.status]}</span>
                  {r.recommendation && <span className={`pill ${REC_PILL[r.recommendation]}`}>{REC_LABEL[r.recommendation]}</span>}
                </span>
              </div>
              <p style={{ marginTop: 6, color: "var(--muted)", fontSize: 14 }}>
                {r.procuring_party} • {r.method} • anggaran {formatIDR(r.bid_budget)} • evaluator <strong>{r.evaluator_name}</strong>
              </p>

              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 10, alignItems: "center" }}>
                <span className={`pill ${r.coi_declared ? "pill-green" : "pill-red"}`}>
                  {r.coi_declared ? "✓ COI Dideklarasikan" : "✗ COI Belum Dideklarasikan"}
                </span>
                <span className={`pill ${r.document_complete ? "pill-green" : "pill-amber"}`}>
                  {r.document_complete ? "✓ Dokumen Lengkap" : "⚠ Dokumen Belum Lengkap"}
                </span>
                {r.bid_bond && <span className="pill pill-blue">💰 Bid Bond</span>}
                <span className="pill pill-blue">Teknis {r.technical_score}</span>
                <span className="pill pill-blue">Harga {r.price_score}</span>
                <span className="pill pill-gray">Total {r.total_score}</span>
                <span className="pill pill-gray">{formatDate(r.evaluation_date)}</span>
              </div>

              {r.coi_notes && <p style={{ fontSize: 13, color: "var(--muted)", marginTop: 8 }}>COI: {r.coi_notes}</p>}
              {r.red_flags && (
                <p style={{ marginTop: 8, fontSize: 13.5, background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 8, padding: "8px 12px", color: "#991b1b" }}>
                  🚩 {r.red_flags}
                </p>
              )}
              {r.notes && <p style={{ fontSize: 13, color: "var(--muted)", marginTop: 6 }}>📝 {r.notes}</p>}

              <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                <button className="btn btn-outline btn-sm" onClick={() => {
                  setForm({ ...r, bid_budget: String(r.bid_budget), technical_score: String(r.technical_score), price_score: String(r.price_score), total_score: String(r.total_score), coi_notes: r.coi_notes ?? "", red_flags: r.red_flags ?? "", evaluation_date: r.evaluation_date ?? "", notes: r.notes ?? "", recommendation: r.recommendation ?? "pending", tender_period: r.tender_period ?? "", price_validity_days: r.price_validity_days != null ? String(r.price_validity_days) : "90" });
                  setEditing(r.id); setOpen(true);
                }}>Edit</button>
                <button className="btn btn-danger btn-sm" onClick={() => del(r.id)}>Hapus</button>
              </div>
            </div>
          ))}
        </div>
      )}

      <EnterpriseModal
        open={open}
        title={editing ? "Edit Paket Evaluasi" : "Tambah Paket Evaluasi"}
        standard="Tender evaluation · LKPP-style — identitas paket, kelengkapan dokumen, bid bond, deklarasi COI, dan scoring teknis+harga."
        size="lg"
        onClose={() => { setOpen(false); setEditing(null); }}
        onSubmit={save}
        submitLabel="Simpan Evaluasi"
        error={error}
        sections={[
          {
            title: "Identitas Paket",
            fields: (
              <>
                <F label="Nomor Tender" required hint="mis. TND-2026-047.">
                  <input required value={form.tender_number} onChange={(e) => setForm({ ...form, tender_number: e.target.value })} placeholder="TND-2026-047" />
                </F>
                <F label="Nama Paket" required>
                  <input required value={form.tender_name} onChange={(e) => setForm({ ...form, tender_name: e.target.value })} />
                </F>
                <F label="Pihak Pemberi" required>
                  <input required value={form.procuring_party} onChange={(e) => setForm({ ...form, procuring_party: e.target.value })} />
                </F>
                <F label="Metode" required>
                  <select value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })}>
                    <option value="tender">Tender</option>
                    <option value="penunjukan langsung">Penunjukan Langsung</option>
                    <option value="pra-kualifikasi">Pra-Kualifikasi</option>
                  </select>
                </F>
                <F label="Periode Tender" hint="mis. 01–15 Des 2026.">
                  <input value={form.tender_period} onChange={(e) => setForm({ ...form, tender_period: e.target.value })} placeholder="01–15 Des 2026" />
                </F>
                <F label="Anggaran Paket (Rp)">
                  <input type="number" min="0" value={form.bid_budget} onChange={(e) => setForm({ ...form, bid_budget: e.target.value })} />
                </F>
              </>
            ),
          },
          {
            title: "Kelengkapan & Jaminan",
            hint: "Ceklis dokumen wajib dan jaminan penawaran (bid bond) sesuai ikhtisar tender.",
            fields: (
              <>
                <F label="Kelengkapan Dokumen">
                  <select value={form.document_complete ? "1" : "0"} onChange={(e) => setForm({ ...form, document_complete: e.target.value === "1" })}>
                    <option value="0">Belum lengkap</option>
                    <option value="1">Lengkap</option>
                  </select>
                </F>
                <F label="Bid Bond / Jaminan">
                  <select value={form.bid_bond ? "1" : "0"} onChange={(e) => setForm({ ...form, bid_bond: e.target.value === "1" })}>
                    <option value="0">Tidak ada</option>
                    <option value="1">Terbit (ada jaminan)</option>
                  </select>
                </F>
                <F label="Masa Berlaku Harga (hari)" hint="Validasi penawaran (price validity).">
                  <input type="number" min="0" value={form.price_validity_days} onChange={(e) => setForm({ ...form, price_validity_days: e.target.value })} />
                </F>
                <F label="Tanggal Evaluasi">
                  <input type="date" value={form.evaluation_date} onChange={(e) => setForm({ ...form, evaluation_date: e.target.value })} />
                </F>
              </>
            ),
          },
          {
            title: "Independensi Evaluator",
            hint: "COI wajib sebelum tahap evaluasi — doktrin anti-suap & kepatuhan.",
            fields: (
              <>
                <F label="Evaluator" required>
                  <input required value={form.evaluator_name} onChange={(e) => setForm({ ...form, evaluator_name: e.target.value })} />
                </F>
                <F label="Deklarasi COI" required>
                  <select value={form.coi_declared ? "1" : "0"} onChange={(e) => setForm({ ...form, coi_declared: e.target.value === "1" })}>
                    <option value="0">Belum dideklarasikan</option>
                    <option value="1">Dideklarasikan — independen</option>
                  </select>
                </F>
                <F label="Catatan COI" span={2}>
                  <textarea rows={2} placeholder="mis. Tidak ada hubungan dengan peserta A/B pada 12 bulan terakhir…" value={form.coi_notes} onChange={(e) => setForm({ ...form, coi_notes: e.target.value })} />
                </F>
              </>
            ),
          },
          {
            title: "Penilaian & Rekomendasi",
            hint: "Skor total = teknis + harga (divalidasi).",
            fields: (
              <>
                <F label="Skor Teknis (0–100)"><input type="number" min="0" max="100" step="0.01" value={form.technical_score} onChange={(e) => setForm({ ...form, technical_score: e.target.value })} /></F>
                <F label="Skor Harga (0–100)"><input type="number" min="0" max="100" step="0.01" value={form.price_score} onChange={(e) => setForm({ ...form, price_score: e.target.value })} /></F>
                <F label="Skor Total" hint={`Otomatis = teknis + harga = ${tTech + tPrice}`}>
                  <input type="number" min="0" max="200" step="0.01" value={form.total_score} onChange={(e) => setForm({ ...form, total_score: e.target.value })} />
                </F>
                <F label="Rekomendasi">
                  <select value={form.recommendation} onChange={(e) => setForm({ ...form, recommendation: e.target.value })}>
                    <option value="pending">Menunggu</option>
                    <option value="qualified">Lolos</option>
                    <option value="disqualified">Diskualifikasi</option>
                  </select>
                </F>
                <F label="Status Workspace" required>
                  <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                    {Object.entries(STATUS_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </F>
                <F label="Red Flag Anti-Suap" span={2} hint="mis. dua peserta harga identik, dokumen terlambat, dsb.">
                  <textarea rows={2} value={form.red_flags} onChange={(e) => setForm({ ...form, red_flags: e.target.value })} />
                </F>
                <F label="Catatan" span={2}>
                  <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
                </F>
              </>
            ),
          },
        ]}
      />
    </>
  );
}
