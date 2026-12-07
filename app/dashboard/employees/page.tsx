"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { formatIDR, formatDate } from "@/lib/format";

type Employee = {
  id: string; full_name: string; email: string | null; position: string;
  department: string; salary: number; hire_date: string | null; status: string;
};

const empty = { full_name: "", email: "", position: "", department: "", salary: "", hire_date: "", status: "active" };

export default function DashboardEmployees() {
  const [rows, setRows] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<any>(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from("employees").select("*").order("full_name");
    setRows(data ?? []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const payload = {
      full_name: form.full_name, email: form.email || null, position: form.position,
      department: form.department, salary: Number(form.salary) || 0,
      hire_date: form.hire_date || null, status: form.status,
    };
    const res = editing
      ? await supabase.from("employees").update(payload).eq("id", editing)
      : await supabase.from("employees").insert(payload);
    if (res.error) setError(res.error.message);
    else { setOpen(false); setEditing(null); setForm(empty); load(); }
  };

  const del = async (id: string) => {
    if (!confirm("Hapus karyawan ini?")) return;
    await supabase.from("employees").delete().eq("id", id);
    load();
  };

  return (
    <>
      <h1>Tim Ahli</h1>
      <p className="desc">Struktur tim AXIOMA (khusus staff/admin).</p>
      <button className="btn" style={{ marginBottom: 18 }} onClick={() => { setForm(empty); setEditing(null); setOpen(true); }}>+ Tambah Anggota Tim</button>
      {loading ? <p className="loading">Memuat...</p> : rows.length === 0 ? (
        <p className="empty">Tidak ada data karyawan (RLS: hanya staff/admin yang dapat melihat).</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Nama</th><th>Jabatan</th><th>Departemen</th><th>Gaji</th><th>Masuk</th><th>Status</th><th>Aksi</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{r.full_name}<br /><small style={{ color: "var(--muted)" }}>{r.email}</small></td>
                  <td>{r.position}</td><td>{r.department}</td><td>{formatIDR(r.salary)}</td>
                  <td>{formatDate(r.hire_date)}</td>
                  <td><span className={`pill ${r.status === "active" ? "pill-green" : r.status === "on_leave" ? "pill-amber" : "pill-red"}`}>{r.status}</span></td>
                  <td>
                    <button className="btn btn-outline btn-sm" onClick={() => { setForm({ ...r, salary: String(r.salary), hire_date: r.hire_date ?? "" }); setEditing(r.id); setOpen(true); }}>Edit</button>{" "}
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
            <h3>{editing ? "Edit Anggota Tim" : "Tambah Anggota Tim"}</h3>
            {error && <div className="error-msg">{error}</div>}
            <div className="field"><label>Nama Lengkap</label><input required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} /></div>
            <div className="field"><label>Email</label><input type="email" value={form.email ?? ""} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
            <div className="field"><label>Jabatan</label><input required value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })} /></div>
            <div className="field"><label>Departemen</label><input required value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} /></div>
            <div className="field"><label>Gaji (Rp)</label><input type="number" min="0" value={form.salary} onChange={(e) => setForm({ ...form, salary: e.target.value })} /></div>
            <div className="field"><label>Tanggal Masuk</label><input type="date" value={form.hire_date ?? ""} onChange={(e) => setForm({ ...form, hire_date: e.target.value })} /></div>
            <div className="field"><label>Status</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="active">active</option><option value="on_leave">on_leave</option><option value="terminated">terminated</option>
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
