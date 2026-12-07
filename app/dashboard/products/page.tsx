"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { formatIDR } from "@/lib/format";

type Product = {
  id: string; name: string; slug: string; description: string | null;
  category: string; price: number; stock: number; is_active: boolean;
};

const empty = { name: "", slug: "", description: "", category: "software", price: "", stock: "", is_active: true };

export default function DashboardProducts() {
  const [rows, setRows] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<any>(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from("products").select("*").order("created_at", { ascending: false });
    setRows(data ?? []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const slug = form.slug || form.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    const payload = {
      name: form.name, slug, description: form.description || null,
      category: form.category, price: Number(form.price) || 0,
      stock: Number(form.stock) || 0, is_active: form.is_active,
    };
    const res = editing
      ? await supabase.from("products").update(payload).eq("id", editing)
      : await supabase.from("products").insert(payload);
    if (res.error) setError(res.error.message);
    else { setOpen(false); setEditing(null); setForm(empty); load(); }
  };

  const del = async (id: string) => {
    if (!confirm("Hapus produk ini?")) return;
    await supabase.from("products").delete().eq("id", id);
    load();
  };

  return (
    <>
      <h1>Produk</h1>
      <p className="desc">Kelola katalog produk e-commerce.</p>
      <button className="btn" style={{ marginBottom: 18 }} onClick={() => { setForm(empty); setEditing(null); setOpen(true); }}>+ Tambah Produk</button>

      {loading ? <p className="loading">Memuat...</p> : rows.length === 0 ? (
        <p className="empty">Belum ada produk. (Akun customer tidak dapat melihat data ini karena RLS — gunakan akun staff/admin.)</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Nama</th><th>Kategori</th><th>Harga</th><th>Stok</th><th>Status</th><th>Aksi</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{r.name}</td><td>{r.category}</td><td>{formatIDR(r.price)}</td><td>{r.stock}</td>
                  <td><span className={`pill ${r.is_active ? "pill-green" : "pill-gray"}`}>{r.is_active ? "Aktif" : "Nonaktif"}</span></td>
                  <td>
                    <button className="btn btn-outline btn-sm" onClick={() => { setForm({ ...r, price: String(r.price), stock: String(r.stock) }); setEditing(r.id); setOpen(true); }}>Edit</button>{" "}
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
            <h3>{editing ? "Edit Produk" : "Tambah Produk"}</h3>
            {error && <div className="error-msg">{error}</div>}
            <div className="field"><label>Nama</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div className="field"><label>Slug (opsional)</label><input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} placeholder="otomatis dari nama" /></div>
            <div className="field"><label>Kategori</label>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                <option value="software">software</option><option value="hardware">hardware</option><option value="services">services</option><option value="general">general</option>
              </select>
            </div>
            <div className="field"><label>Harga (Rp)</label><input required type="number" min="0" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></div>
            <div className="field"><label>Stok</label><input required type="number" min="0" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} /></div>
            <div className="field"><label>Deskripsi</label><textarea rows={3} value={form.description ?? ""} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
            <label style={{ display: "flex", gap: 8, alignItems: "center" }}><input type="checkbox" style={{ width: "auto" }} checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} /> Produk aktif</label>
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
