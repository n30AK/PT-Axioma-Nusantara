"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { formatIDR, formatDate } from "@/lib/format";

type Opp = {
  id: string; company: string; contact_name: string | null; email: string | null;
  phone: string | null; source: string; stage: string; value: number;
  probability: number; expected_close: string | null; owner: string | null; notes: string | null;
};

const STAGES = [
  { key: "lead", label: "Lead", color: "pill-gray" },
  { key: "qualified", label: "Qualified", color: "pill-blue" },
  { key: "proposal", label: "Proposal", color: "pill-amber" },
  { key: "negotiation", label: "Negotiation", color: "pill-amber" },
  { key: "won", label: "Won", color: "pill-green" },
  { key: "lost", label: "Lost", color: "pill-red" },
] as const;

const empty = {
  company: "", contact_name: "", email: "", phone: "", source: "inbound",
  stage: "lead", value: "", probability: 10, expected_close: "", owner: "", notes: "",
};

export default function CrmPage() {
  const [rows, setRows] = useState<Opp[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<any>(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from("crm_opportunities").select("*").order("expected_close", { ascending: true, nullsFirst: false });
    setRows(data ?? []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const payload = {
      company: form.company, contact_name: form.contact_name || null, email: form.email || null,
      phone: form.phone || null, source: form.source, stage: form.stage,
      value: Number(form.value) || 0, probability: Number(form.probability) || 0,
      expected_close: form.expected_close || null, owner: form.owner || null, notes: form.notes || null,
    };
    const res = editing
      ? await supabase.from("crm_opportunities").update(payload).eq("id", editing)
      : await supabase.from("crm_opportunities").insert(payload);
    if (res.error) setError(res.error.message);
    else { setOpen(false); setEditing(null); setForm(empty); load(); }
  };

  const del = async (id: string) => {
    if (!confirm("Hapus peluang ini?")) return;
    await supabase.from("crm_opportunities").delete().eq("id", id);
    load();
  };

  const openPipeline = rows.filter((r) => !["won", "lost"].includes(r.stage));
  const pipelineValue = openPipeline.reduce((s, r) => s + Number(r.value), 0);
  const weighted = openPipeline.reduce((s, r) => s + Number(r.value) * (r.probability / 100), 0);
  const wonValue = rows.filter((r) => r.stage === "won").reduce((s, r) => s + Number(r.value), 0);

  return (
    <>
      <h1>CRM — Pipeline Peluang</h1>
      <p className="desc">
        Siklus penjualan B2B (lead → qualified → proposal → negotiation → won/lost).
        Pipeline terbuka <strong>{formatIDR(pipelineValue)}</strong> • weighted forecast <strong>{formatIDR(weighted)}</strong> • won <strong>{formatIDR(wonValue)}</strong>.
      </p>

      <div className="grid grid-4" style={{ marginBottom: 20 }}>
        {STAGES.map((s) => {
          const items = rows.filter((r) => r.stage === s.key);
          const val = items.reduce((sum, r) => sum + Number(r.value), 0);
          return (
            <div className="card" key={s.key}>
              <span className={`pill ${s.color}`}>{s.label}</span>
              <div className="kpi" style={{ fontSize: 22, marginTop: 8 }}>{items.length}</div>
              <div className="kpi-label">{formatIDR(val)}</div>
            </div>
          );
        })}
      </div>

      <button className="btn" style={{ marginBottom: 18 }} onClick={() => { setForm(empty); setEditing(null); setOpen(true); }}>+ Tambah Peluang</button>

      {loading ? <p className="loading">Memuat...</p> : rows.length === 0 ? (
        <p className="empty">Belum ada peluang.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Perusahaan</th><th>Kontak</th><th>Sumber</th><th>Stage</th><th>Nilai</th><th>Prob.</th><th>Close</th><th>Owner</th><th>Aksi</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td><strong>{r.company}</strong>{r.notes && <div style={{ fontSize: 12, color: "var(--muted)" }}>{r.notes}</div>}</td>
                  <td>{r.contact_name ?? "-"}<div style={{ fontSize: 12, color: "var(--muted)" }}>{r.email ?? ""}</div></td>
                  <td>{r.source}</td>
                  <td><span className={`pill ${STAGES.find((s) => s.key === r.stage)?.color ?? "pill-gray"}`}>{r.stage}</span></td>
                  <td>{formatIDR(r.value)}</td>
                  <td>{r.probability}%</td>
                  <td>{formatDate(r.expected_close)}</td>
                  <td>{r.owner ?? "-"}</td>
                  <td>
                    <button className="btn btn-outline btn-sm" onClick={() => { setForm({ ...r, value: String(r.value), expected_close: r.expected_close ?? "", owner: r.owner ?? "", notes: r.notes ?? "", contact_name: r.contact_name ?? "", email: r.email ?? "", phone: r.phone ?? "" }); setEditing(r.id); setOpen(true); }}>Edit</button>{" "}
                    <button className="btn btn-danger btn-sm" onClick={() => del(r.id)}>Hapus</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {open && (
        <div className="modal-overlay" onClick={() => setOpen(false)}>
          <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={save}>
            <h3>{editing ? "Edit Peluang" : "Tambah Peluang"}</h3>
            {error && <div className="error-msg">{error}</div>}
            <div className="field"><label>Perusahaan *</label><input required value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} /></div>
            <div className="field"><label>Nama Kontak</label><input value={form.contact_name} onChange={(e) => setForm({ ...form, contact_name: e.target.value })} /></div>
            <div className="field"><label>Email</label><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
            <div className="field"><label>Telepon</label><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
            <div className="field"><label>Sumber</label>
              <select value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })}>
                {["inbound", "referral", "tender", "outbound", "partner", "website"].map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div className="field"><label>Stage</label>
              <select value={form.stage} onChange={(e) => setForm({ ...form, stage: e.target.value })}>
                {STAGES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
              </select>
            </div>
            <div className="field"><label>Nilai (Rp) *</label><input required type="number" min="0" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} /></div>
            <div className="field"><label>Probabilitas (%)</label><input type="number" min="0" max="100" value={form.probability} onChange={(e) => setForm({ ...form, probability: e.target.value })} /></div>
            <div className="field"><label>Perkiraan Close</label><input type="date" value={form.expected_close} onChange={(e) => setForm({ ...form, expected_close: e.target.value })} /></div>
            <div className="field"><label>Owner</label><input value={form.owner} onChange={(e) => setForm({ ...form, owner: e.target.value })} /></div>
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
