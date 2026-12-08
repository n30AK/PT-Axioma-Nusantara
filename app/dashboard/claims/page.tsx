"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { formatIDR, formatDate } from "@/lib/format";
import EnterpriseModal, { F } from "@/components/enterprise/EnterpriseModal";

type Claim = {
  id: string; claim_number: string; project_name: string; kind: string;
  description: string | null; notice_date: string | null; delay_days: number;
  claimed_amount: number; approved_amount: number; status: string;
  due_date: string | null; notes: string | null;
  fidic_clause: string | null; quantum_method: string | null;
  expert: string | null; response_deadline: string | null;
};

const empty = {
  claim_number: "", project_name: "", kind: "delay", description: "", notice_date: "",
  delay_days: "0", claimed_amount: "", approved_amount: "0", status: "notice",
  due_date: "", notes: "", fidic_clause: "", quantum_method: "", expert: "", response_deadline: "",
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
const QUANTUM_LABEL: Record<string, string> = {
  actual_cost: "Actual Cost", total_cost: "Total Cost", earned_value: "Earned Value",
  milestone: "Milestone", lump_sum: "Lump Sum",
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
    if (Number(form.approved_amount) > Number(form.claimed_amount)) {
      setError("Nilai disetujui tidak boleh melebihi nilai ditagih.");
      return;
    }
    const payload = {
      claim_number: form.claim_number, project_name: form.project_name, kind: form.kind,
      description: form.description || null, notice_date: form.notice_date || null,
      delay_days: Number(form.delay_days) || 0,
      claimed_amount: Number(form.claimed_amount) || 0,
      approved_amount: Number(form.approved_amount) || 0,
      status: form.status, due_date: form.due_date || null, notes: form.notes || null,
      fidic_clause: form.fidic_clause || null,
      quantum_method: form.quantum_method || null,
      expert: form.expert || null,
      response_deadline: form.response_deadline || null,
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
        Modul S8 — notice FIDIC, timeline keterlambatan, klausul kontrak, metode kuantum,
        dan quantum working papers. Ditagih <strong>{formatIDR(totals.claimed)}</strong> • disetujui{" "}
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
                  {c.fidic_clause && <span className="pill pill-blue" title="Klausul FIDIC">{c.fidic_clause}</span>}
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
                {c.quantum_method && <span><strong>Metode:</strong> {QUANTUM_LABEL[c.quantum_method] ?? c.quantum_method}</span>}
                {c.expert && <span><strong>Expert:</strong> {c.expert}</span>}
              </div>
              {c.notes && (
                <p style={{ marginTop: 8, fontSize: 13.5, background: "#f8fafc", border: "1px solid var(--border)", borderRadius: 8, padding: "8px 12px" }}>
                  📝 {c.notes}
                </p>
              )}
              <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                <button className="btn btn-outline btn-sm" onClick={() => {
                  setForm({ ...c, delay_days: String(c.delay_days), claimed_amount: String(c.claimed_amount), approved_amount: String(c.approved_amount), notice_date: c.notice_date ?? "", due_date: c.due_date ?? "", description: c.description ?? "", notes: c.notes ?? "", fidic_clause: c.fidic_clause ?? "", quantum_method: c.quantum_method ?? "", expert: c.expert ?? "", response_deadline: c.response_deadline ?? "" });
                  setEditing(c.id); setOpen(true);
                }}>Edit</button>
                <button className="btn btn-danger btn-sm" onClick={() => del(c.id)}>Hapus</button>
              </div>
            </div>
          ))}
        </div>
      )}

      <EnterpriseModal
        open={open}
        title={editing ? "Edit Klaim" : "Catat Klaim Baru"}
        standard="Claims management (FIDIC) — notice period, klausul kontrak, timeline keterlambatan, metode kuantum, dan quantum working papers."
        onClose={() => { setOpen(false); setEditing(null); }}
        onSubmit={save}
        submitLabel="Simpan Klaim"
        error={error}
        sections={[
          {
            title: "Identitas Klaim",
            fields: (
              <>
                <F label="Nomor Klaim" required hint="mis. CLM-2026-016.">
                  <input required value={form.claim_number} onChange={(e) => setForm({ ...form, claim_number: e.target.value })} placeholder="CLM-2026-016" />
                </F>
                <F label="Proyek" required>
                  <input required value={form.project_name} onChange={(e) => setForm({ ...form, project_name: e.target.value })} />
                </F>
                <F label="Jenis" required>
                  <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
                    {Object.entries(KIND_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </F>
                <F label="Status" required>
                  <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                    {Object.entries(STATUS_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </F>
                <F label="Deskripsi" span={2}>
                  <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
                </F>
              </>
            ),
          },
          {
            title: "Dasar Kontraktual",
            hint: "Klausul FIDIC (2017) yang mendasari hak klaim.",
            fields: (
              <>
                <F label="Klausul FIDIC" hint="mis. Cl.8.4 (delay), Cl.8.5 (payment), Cl.20.1 (claims).">
                  <input value={form.fidic_clause} onChange={(e) => setForm({ ...form, fidic_clause: e.target.value })} placeholder="Cl.8.4" />
                </F>
                <F label="Metode Kuantum" hint="Dasar perhitungan nilai klaim.">
                  <select value={form.quantum_method} onChange={(e) => setForm({ ...form, quantum_method: e.target.value })}>
                    <option value="">— pilih —</option>
                    {Object.entries(QUANTUM_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </F>
                <F label="Expert / Konsultan" hint="Ahli yang ditugaskan (bila ada).">
                  <input value={form.expert} onChange={(e) => setForm({ ...form, expert: e.target.value })} placeholder="mis. Dr. Ir. Sutanto (Delay Analyst)" />
                </F>
                <F label="Batas Tanggapan" hint="Deadline resmi tanggapan pihak lawan.">
                  <input type="date" value={form.response_deadline} onChange={(e) => setForm({ ...form, response_deadline: e.target.value })} />
                </F>
              </>
            ),
          },
          {
            title: "Timeline & Nilai",
            hint: "Notice period, hitung mundur, dan komposisi nilai.",
            fields: (
              <>
                <F label="Tanggal Notice"><input type="date" value={form.notice_date} onChange={(e) => setForm({ ...form, notice_date: e.target.value })} /></F>
                <F label="Delay (hari)"><input type="number" min="0" value={form.delay_days} onChange={(e) => setForm({ ...form, delay_days: e.target.value })} /></F>
                <F label="Deadline Proses"><input type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} /></F>
                <F label="Nilai Ditagih (Rp)" required><input type="number" min="0" value={form.claimed_amount} onChange={(e) => setForm({ ...form, claimed_amount: e.target.value })} /></F>
                <F label="Nilai Disetujui (Rp)" hint="≤ nilai ditagih (divalidasi)."><input type="number" min="0" value={form.approved_amount} onChange={(e) => setForm({ ...form, approved_amount: e.target.value })} /></F>
                <F label="Catatan / Working Papers" span={2}>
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
