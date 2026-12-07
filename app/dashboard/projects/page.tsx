"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { formatIDR, formatDate } from "@/lib/format";

type Project = {
  id: string; name: string; description: string | null; client_name: string | null;
  status: string; start_date: string | null; end_date: string | null; budget: number;
};

const empty = { name: "", description: "", client_name: "", status: "planning", start_date: "", end_date: "", budget: "" };

export default function DashboardProjects() {
  const [rows, setRows] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<any>(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from("projects").select("*").order("created_at", { ascending: false });
    setRows(data ?? []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const payload = {
      name: form.name, description: form.description || null, client_name: form.client_name || null,
      status: form.status, start_date: form.start_date || null, end_date: form.end_date || null,
      budget: Number(form.budget) || 0,
    };
    const res = editing
      ? await supabase.from("projects").update(payload).eq("id", editing)
      : await supabase.from("projects").insert(payload);
    if (res.error) setError(res.error.message);
    else { setOpen(false); setEditing(null); setForm(empty); load(); }
  };

  const del = async (id: string) => {
    if (!confirm("Hapus proyek ini?")) return;
    await supabase.from("projects").delete().eq("id", id);
    load();
  };

  return (
    <>
      <h1>Proyek</h1>
      <p className="desc">Manajemen proyek & klien perusahaan.</p>
      <button className="btn" style={{ marginBottom: 18 }} onClick={() => { setForm(empty); setEditing(null); setOpen(true); }}>+ Tambah Proyek</button>
      {loading ? <p className="loading">Memuat...</p> : rows.length === 0 ? (
        <p className="empty">Tidak ada data proyek (RLS: hanya staff/admin).</p>
      ) : (
        <div className="grid grid-3">
          {rows.map((r) => (
            <div className="card" key={r.id}>
              <span className={`pill ${r.status === "active" ? "pill-green" : r.status === "completed" ? "pill-blue" : r.status === "on_hold" ? "pill-red" : "pill-amber"}`}>{r.status}</span>
              <h3 style={{ marginTop: 10 }}>{r.name}</h3>
              <p>{r.description}</p>
              <p style={{ marginTop: 8 }}><strong>Klien:</strong> {r.client_name ?? "-"}</p>
              <p><strong>Periode:</strong> {formatDate(r.start_date)} → {formatDate(r.end_date)}</p>
              <p><strong>Budget:</strong> {formatIDR(r.budget)}</p>
              <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
                <button className="btn btn-outline btn-sm" onClick={() => { setForm({ ...r, start_date: r.start_date ?? "", end_date: r.end_date ?? "", budget: String(r.budget) }); setEditing(r.id); setOpen(true); }}>Edit</button>
                <button className="btn btn-danger btn-sm" onClick={() => del(r.id)}>Hapus</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {open && (
        <div className="modal-overlay" onClick={() => setOpen(false)}>
          <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={save}>
            <h3>{editing ? "Edit Proyek" : "Tambah Proyek"}</h3>
            {error && <div className="error-msg">{error}</div>}
            <div className="field"><label>Nama Proyek</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div className="field"><label>Klien</label><input value={form.client_name ?? ""} onChange={(e) => setForm({ ...form, client_name: e.target.value })} /></div>
            <div className="field"><label>Status</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="planning">planning</option><option value="active">active</option><option value="on_hold">on_hold</option><option value="completed">completed</option>
              </select>
            </div>
            <div className="field"><label>Deskripsi</label><textarea rows={3} value={form.description ?? ""} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
            <div className="field"><label>Tanggal Mulai</label><input type="date" value={form.start_date ?? ""} onChange={(e) => setForm({ ...form, start_date: e.target.value })} /></div>
            <div className="field"><label>Tanggal Selesai</label><input type="date" value={form.end_date ?? ""} onChange={(e) => setForm({ ...form, end_date: e.target.value })} /></div>
            <div className="field"><label>Budget (Rp)</label><input type="number" min="0" value={form.budget} onChange={(e) => setForm({ ...form, budget: e.target.value })} /></div>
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
