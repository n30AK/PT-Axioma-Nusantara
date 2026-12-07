"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { formatIDR, formatDate } from "@/lib/format";

type Claim = {
  id: string; claim_number: string; project_name: string; kind: string;
  description: string | null; notice_date: string | null; delay_days: number;
  claimed_amount: number; approved_amount: number; status: string;
  due_date: string | null; notes: string | null;
};

const empty = {
  claim_number: "", project_name: "", kind: "delay", description: "", notice_date: "",
  delay_days: "0", claimed_amount: "", approved_amount: "0", status: "notice", due_date: "", notes: "",
};

const KIND_LABEL: Record<string, string> = {
  delay: "Delay", quantum: "Quantum", disruption: "Disruption", other: "Lainnya",
};
const STATUS_LABEL: Record<string, string> = {
  notice: "Notice", analysis: "Analisis", negotiation: "Negosiasi", settled: "Selesai", rejected: "Ditolak",
};
const STATUS_PILL: Record<string, string> = {
  notice: "pill-amber", analysis: "pill-blue", negotiation: "pill-blue",
  settled: "pill-green", rejected: "pill-red",
};

export default function DashboardClaims() {
  const [rows, setRows] = useState<Claim[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<any>(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from("claims").select("*").order("notice_date", { ascending: false });
    setRows(data ?? []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const payload = {
      claim_number: form.claim_number, project_name: form.project_name, kind: form.kind,
      description: form.description || null, notice_date: form.notice_date || null,
      delay_days: Number(form.delay_days) || 0,
      claimed_amount: Number(form.claimed_amount) || 0,
      approved_amount: Number(form.approved_amount) || 0,
      status: form.status, due_date: form.due_date || null, notes: form.notes || null,
    };
    const res = editing
      ? await supabase.from("claims").update(payload).eq("id", editing)
      : await supabase.from("claims").insert(payload);
    if (res.error) setError(res.error.message);
    else { setOpen(false); setEditing(null); setForm(empty); load(); }
  };

  const del = async (id: string) => {
    if (!confirm("Hapus klaim ini?")) return;
    await supabase.from("claims").delete().eq("id", id);
    load();
  };

  const filtered = rows.filter((c) => filter === "all" || c.status === filter || c.kind === filter);

  const totals = useMemo(() => {
    const claimed = rows.reduce((s, c) => s + Number(c.claimed_amount), 0);
    const approved = rows.reduce((s, c) => s + Number(c.approved_amount), 0);
    const open = rows.filter((c) => !["settled", "rejected"].includes(c.status)).length;
    return { claimed, approved, open };
  }, [rows]);

  return (
    <>
      <h1>Claims &amp; Delay Tracker</h1>
      <p className="desc">
        Modul S8 — notice, timeline keterlambatan, dan quantum working papers.
        {" "}Ditagih <strong>{formatIDR(totals.claimed)}</strong> • disetujui{" "}
        <strong style={{ color: "#047857" }}>{formatIDR(totals.approved)}</strong> •{" "}
        <strong>{totals.open} klaim berjalan</strong>.
      </p>

      <div className="toolbar">
        <select value={filter} onChange={(e) => setFilter(e.target.value)} style={{ width: "auto" }}>
          <option value="all">Semua</option>
          {Object.entries(STATUS_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          <option value="delay">Jenis: Delay</option>
          <option value="quantum">Jenis: Quantum</option>
          <option value="disruption">Jenis: Disruption</option>
        </select>
        <span style={{ flex: 1 }} />
        <button className="btn" onClick={() => { setForm(empty); setEditing(null); setOpen(true); }}>+ Catat Klaim</button>
      </div>

      {loading ? <p className="loading">Memuat...</p> : filtered.length === 0 ? (
        <p className="empty">Tidak ada klaim (RLS: hanya staff/admin).</p>
      ) : (
        <div className="grid" style={{ gap: 14 }}>
          {filtered.map((c) => (
            <div className="card" key={c.id}>
              <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                <strong>{c.claim_number} — {c.project_name}</strong>
                <span style={{ display: "flex", gap: 6 }}>
                  <span className="pill pill-gray">{KIND_LABEL[c.kind]}</span>
                  <span className={`pill ${STATUS_PILL[c.status]}`}>{STATUS_LABEL[c.status]}</span>
                </span>
              </div>
              <p style={{ marginTop: 6, color: "var(--muted)" }}>{c.description}</p>
              <div style={{ display: "flex", gap: 20, flexWrap: "wrap", marginTop: 10, fontSize: 14 }}>
                <span><strong>Notice:</strong> {formatDate(c.notice_date)}</span>
                {c.delay_days > 0 && <span><strong>Delay:</strong> {c.delay_days} hari</span>}
                <span><strong>Ditagih:</strong> {formatIDR(c.claimed_amount)}</span>
                <span><strong>Disetujui:</strong> {formatIDR(c.approved_amount)}</span>
                <span><strong>Deadline:</strong> {formatDate(c.due_date)}</span>
              </div>
              {c.notes && (
                <p style={{ marginTop: 8, fontSize: 13.5, background: "#f8fafc", border: "1px solid var(--border)", borderRadius: 8, padding: "8px 12px" }}>
                  📝 {c.notes}
                </p>
              )}
              <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                <button className="btn btn-outline btn-sm" onClick={() => {
                  setForm({ ...c, delay_days: String(c.delay_days), claimed_amount: String(c.claimed_amount), approved_amount: String(c.approved_amount), notice_date: c.notice_date ?? "", due_date: c.due_date ?? "", description: c.description ?? "", notes: c.notes ?? "" });
                  setEditing(c.id); setOpen(true);
                }}>Edit</button>
                <button className="btn btn-danger btn-sm" onClick={() => del(c.id)}>Hapus</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {open && (
        <div className="modal-overlay" onClick={() => setOpen(false)}>
          <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={save}>
            <h3>{editing ? "Edit Klaim" : "Catat Klaim Baru"}</h3>
            {error && <div className="error-msg">{error}</div>}
            <div className="field"><label>Nomor Klaim</label><input required value={form.claim_number} onChange={(e) => setForm({ ...form, claim_number: e.target.value })} placeholder="CLM-2026-016" /></div>
            <div className="field"><label>Proyek</label><input required value={form.project_name} onChange={(e) => setForm({ ...form, project_name: e.target.value })} /></div>
            <div className="field" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div><label>Jenis</label>
                <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
                  <option value="delay">Delay</option><option value="quantum">Quantum</option>
                  <option value="disruption">Disruption</option><option value="other">Lainnya</option>
                </select>
              </div>
              <div><label>Status</label>
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  <option value="notice">Notice</option><option value="analysis">Analisis</option>
                  <option value="negotiation">Negosiasi</option><option value="settled">Selesai</option>
                  <option value="rejected">Ditolak</option>
                </select>
              </div>
            </div>
            <div className="field"><label>Deskripsi</label><textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
            <div className="field" style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
              <div><label>Tanggal Notice</label><input type="date" value={form.notice_date} onChange={(e) => setForm({ ...form, notice_date: e.target.value })} /></div>
              <div><label>Delay (hari)</label><input type="number" min="0" value={form.delay_days} onChange={(e) => setForm({ ...form, delay_days: e.target.value })} /></div>
              <div><label>Deadline</label><input type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} /></div>
            </div>
            <div className="field" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div><label>Nilai Ditagih (Rp)</label><input type="number" min="0" value={form.claimed_amount} onChange={(e) => setForm({ ...form, claimed_amount: e.target.value })} /></div>
              <div><label>Nilai Disetujui (Rp)</label><input type="number" min="0" value={form.approved_amount} onChange={(e) => setForm({ ...form, approved_amount: e.target.value })} /></div>
            </div>
            <div className="field"><label>Catatan / Working Papers</label><textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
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
