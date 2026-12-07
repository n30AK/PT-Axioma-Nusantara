"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { formatIDR, formatDate } from "@/lib/format";

type Engagement = {
  id: string; client_name: string; client_email: string | null;
  project_name: string | null; status: string; contract_value: number;
  created_at: string;
};

const empty = { client_name: "", client_email: "", project_name: "", status: "proposal", contract_value: "" };

export default function DashboardEngagements() {
  const [rows, setRows] = useState<Engagement[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<any>(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from("engagements").select("*").order("created_at", { ascending: false });
    setRows(data ?? []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const payload = {
      client_name: form.client_name, client_email: form.client_email || null,
      project_name: form.project_name || null, status: form.status,
      contract_value: Number(form.contract_value) || 0,
    };
    const res = editing
      ? await supabase.from("engagements").update(payload).eq("id", editing)
      : await supabase.from("engagements").insert(payload);
    if (res.error) setError(res.error.message);
    else { setOpen(false); setEditing(null); setForm(empty); load(); }
  };

  const del = async (id: string) => {
    if (!confirm("Hapus engagement ini?")) return;
    await supabase.from("engagements").delete().eq("id", id);
    load();
  };

  const total = rows.reduce((s, r) => s + Number(r.contract_value ?? 0), 0);

  return (
    <>
      <h1>Engagement Klien</h1>
      <p className="desc">Kontrak penugasan advisory aktif — total nilai <strong>{formatIDR(total)}</strong>.</p>
      <button className="btn" style={{ marginBottom: 18 }} onClick={() => { setForm(empty); setEditing(null); setOpen(true); }}>+ Tambah Engagement</button>
      {loading ? <p className="loading">Memuat...</p> : rows.length === 0 ? (
        <p className="empty">Belum ada engagement.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Tanggal</th><th>Klien</th><th>Proyek</th><th>Nilai</th><th>Status</th><th>Aksi</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{formatDate(r.created_at)}</td>
                  <td>{r.client_name}<br /><small style={{ color: "var(--muted)" }}>{r.client_email}</small></td>
                  <td>{r.project_name ?? "-"}</td>
                  <td>{formatIDR(r.contract_value)}</td>
                  <td><span className={`pill ${r.status === "active" ? "pill-green" : r.status === "completed" ? "pill-blue" : r.status === "cancelled" ? "pill-red" : "pill-amber"}`}>{r.status}</span></td>
                  <td>
                    <button className="btn btn-outline btn-sm" onClick={() => { setForm({ ...r, contract_value: String(r.contract_value) }); setEditing(r.id); setOpen(true); }}>Edit</button>{" "}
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
            <h3>{editing ? "Edit Engagement" : "Tambah Engagement"}</h3>
            {error && <div className="error-msg">{error}</div>}
            <div className="field"><label>Klien</label><input required value={form.client_name} onChange={(e) => setForm({ ...form, client_name: e.target.value })} /></div>
            <div className="field"><label>Email Klien</label><input type="email" value={form.client_email ?? ""} onChange={(e) => setForm({ ...form, client_email: e.target.value })} /></div>
            <div className="field"><label>Nama Proyek</label><input value={form.project_name ?? ""} onChange={(e) => setForm({ ...form, project_name: e.target.value })} /></div>
            <div className="field"><label>Nilai Kontrak (Rp)</label><input type="number" min="0" value={form.contract_value} onChange={(e) => setForm({ ...form, contract_value: e.target.value })} /></div>
            <div className="field"><label>Status</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="proposal">proposal</option>
                <option value="active">active</option>
                <option value="completed">completed</option>
                <option value="cancelled">cancelled</option>
              </select>
            </div>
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
