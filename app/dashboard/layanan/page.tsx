"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";

type Service = {
  id: string; code: string; name: string; pillar: string;
  description: string | null; scope: string; is_active: boolean;
};

const empty = { code: "", name: "", pillar: "Klarifikasi", description: "", scope: "core", is_active: true };

export default function DashboardServices() {
  const [rows, setRows] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<any>(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from("services").select("*").order("code");
    setRows(data ?? []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const payload = {
      code: form.code.toUpperCase(), name: form.name, pillar: form.pillar,
      description: form.description || null, scope: form.scope, is_active: form.is_active,
    };
    const res = editing
      ? await supabase.from("services").update(payload).eq("id", editing)
      : await supabase.from("services").insert(payload);
    if (res.error) setError(res.error.message);
    else { setOpen(false); setEditing(null); setForm(empty); load(); }
  };

  const del = async (id: string) => {
    if (!confirm("Hapus layanan ini?")) return;
    await supabase.from("services").delete().eq("id", id);
    load();
  };

  return (
    <>
      <h1>Layanan S1–S16</h1>
      <p className="desc">Katalog layanan advisory AXIOMA (enam pilar).</p>
      <button className="btn" style={{ marginBottom: 18 }} onClick={() => { setForm(empty); setEditing(null); setOpen(true); }}>+ Tambah Layanan</button>
      {loading ? <p className="loading">Memuat...</p> : rows.length === 0 ? (
        <p className="empty">Belum ada layanan.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Kode</th><th>Nama</th><th>Pilar</th><th>Status</th><th>Scope</th><th>Aksi</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td><span className="code-pill">{r.code}</span></td>
                  <td>{r.name}</td>
                  <td>{r.pillar}</td>
                  <td><span className={`pill ${r.is_active ? "pill-green" : "pill-gray"}`}>{r.is_active ? "Aktif" : "Nonaktif"}</span></td>
                  <td><span className={`pill ${r.scope === "new" ? "pill-amber" : "pill-blue"}`}>{r.scope === "new" ? "Baru" : "Inti"}</span></td>
                  <td>
                    <button className="btn btn-outline btn-sm" onClick={() => { setForm(r); setEditing(r.id); setOpen(true); }}>Edit</button>{" "}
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
            <h3>{editing ? "Edit Layanan" : "Tambah Layanan"}</h3>
            {error && <div className="error-msg">{error}</div>}
            <div className="field"><label>Kode (S1–S16)</label><input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} /></div>
            <div className="field"><label>Nama Layanan</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div className="field"><label>Pilar</label>
              <select value={form.pillar} onChange={(e) => setForm({ ...form, pillar: e.target.value })}>
                <option>Klarifikasi</option>
                <option>Penyelesaian Sengketa</option>
                <option>Data & Digital</option>
                <option>Advisory & Assurance</option>
                <option>Risk, Legal &amp; Financial Protection</option>
                <option>Sustainability &amp; Capability</option>
              </select>
            </div>
            <div className="field"><label>Deskripsi</label><textarea rows={3} value={form.description ?? ""} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
            <div className="field"><label>Scope</label>
              <select value={form.scope} onChange={(e) => setForm({ ...form, scope: e.target.value })}>
                <option value="core">Inti (S1–S5)</option>
                <option value="new">Baru (S6–S16)</option>
              </select>
            </div>
            <label style={{ display: "flex", gap: 8, alignItems: "center" }}><input type="checkbox" style={{ width: "auto" }} checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} /> Layanan aktif</label>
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
