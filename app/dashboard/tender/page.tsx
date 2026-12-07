"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { formatIDR, formatDate } from "@/lib/format";

type Tender = {
  id: string; tender_number: string; tender_name: string; procuring_party: string;
  method: string; bid_budget: number; evaluator_name: string;
  coi_declared: boolean; coi_notes: string | null;
  technical_score: number; price_score: number; total_score: number;
  recommendation: string | null; red_flags: string | null;
  status: string; evaluation_date: string | null; notes: string | null;
};

const empty = {
  tender_number: "", tender_name: "", procuring_party: "", method: "tender",
  bid_budget: "", evaluator_name: "", coi_declared: false, coi_notes: "",
  technical_score: "0", price_score: "0", total_score: "0",
  recommendation: "pending", red_flags: "", status: "open", evaluation_date: "", notes: "",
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

  return (
    <>
      <h1>Tender Evaluation Workspace</h1>
      <p className="desc">
        Modul S12 — penilaian independen, deklarasi COI evaluator, dan red-flag anti-suap.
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
                  setForm({ ...r, bid_budget: String(r.bid_budget), technical_score: String(r.technical_score), price_score: String(r.price_score), total_score: String(r.total_score), coi_notes: r.coi_notes ?? "", red_flags: r.red_flags ?? "", evaluation_date: r.evaluation_date ?? "", notes: r.notes ?? "", recommendation: r.recommendation ?? "pending" });
                  setEditing(r.id); setOpen(true);
                }}>Edit</button>
                <button className="btn btn-danger btn-sm" onClick={() => del(r.id)}>Hapus</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {open && (
        <div className="modal-overlay" onClick={() => setOpen(false)}>
          <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={save}>
            <h3>{editing ? "Edit Paket Evaluasi" : "Tambah Paket Evaluasi"}</h3>
            {error && <div className="error-msg">{error}</div>}
            <div className="field"><label>Nomor Tender</label><input required value={form.tender_number} onChange={(e) => setForm({ ...form, tender_number: e.target.value })} placeholder="TND-2026-047" /></div>
            <div className="field"><label>Nama Paket</label><input required value={form.tender_name} onChange={(e) => setForm({ ...form, tender_name: e.target.value })} /></div>
            <div className="field" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div><label>Pihak Pemberi</label><input required value={form.procuring_party} onChange={(e) => setForm({ ...form, procuring_party: e.target.value })} /></div>
              <div><label>Metode</label>
                <select value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })}>
                  <option value="tender">Tender</option>
                  <option value="penunjukan langsung">Penunjukan Langsung</option>
                  <option value="pra-kualifikasi">Pra-Kualifikasi</option>
                </select>
              </div>
            </div>
            <div className="field" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div><label>Anggaran Paket (Rp)</label><input type="number" min="0" value={form.bid_budget} onChange={(e) => setForm({ ...form, bid_budget: e.target.value })} /></div>
              <div><label>Evaluator</label><input required value={form.evaluator_name} onChange={(e) => setForm({ ...form, evaluator_name: e.target.value })} /></div>
            </div>
            <div className="field">
              <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <input type="checkbox" style={{ width: "auto" }} checked={form.coi_declared}
                  onChange={(e) => setForm({ ...form, coi_declared: e.target.checked })} />
                Deklarasi COI evaluator (wajib sebelum evaluasi)
              </label>
              <textarea rows={2} placeholder="Catatan independensi..." value={form.coi_notes} onChange={(e) => setForm({ ...form, coi_notes: e.target.value })} />
            </div>
            <div className="field" style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
              <div><label>Skor Teknis (0–100)</label><input type="number" min="0" max="100" step="0.01" value={form.technical_score} onChange={(e) => setForm({ ...form, technical_score: e.target.value })} /></div>
              <div><label>Skor Harga (0–100)</label><input type="number" min="0" max="100" step="0.01" value={form.price_score} onChange={(e) => setForm({ ...form, price_score: e.target.value })} /></div>
              <div><label>Skor Total</label><input type="number" min="0" max="100" step="0.01" value={form.total_score} onChange={(e) => setForm({ ...form, total_score: e.target.value })} /></div>
            </div>
            <div className="field" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div><label>Rekomendasi</label>
                <select value={form.recommendation} onChange={(e) => setForm({ ...form, recommendation: e.target.value })}>
                  <option value="pending">Menunggu</option>
                  <option value="qualified">Lolos</option>
                  <option value="disqualified">Diskualifikasi</option>
                </select>
              </div>
              <div><label>Status Workspace</label>
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  <option value="open">Terbuka</option>
                  <option value="evaluating">Evaluasi</option>
                  <option value="finalized">Final</option>
                </select>
              </div>
            </div>
            <div className="field"><label>Red Flag Anti-Suap</label><textarea rows={2} placeholder="mis. dua peserta harga identik..." value={form.red_flags} onChange={(e) => setForm({ ...form, red_flags: e.target.value })} /></div>
            <div className="field" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div><label>Tanggal Evaluasi</label><input type="date" value={form.evaluation_date} onChange={(e) => setForm({ ...form, evaluation_date: e.target.value })} /></div>
            </div>
            <div className="field"><label>Catatan</label><textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
            <div className="modal-actions">
              <button type="button" className="btn btn-outline" onClick={() => setOpen(false)}>Batal</button>
              <button className="btn">Simpan</button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
