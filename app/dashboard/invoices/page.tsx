"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { formatIDR, formatDate } from "@/lib/format";

type Invoice = {
  id: string; invoice_number: string; client_name: string; amount: number;
  status: string; issued_date: string; due_date: string | null; notes: string | null;
};

const empty = { invoice_number: "", client_name: "", amount: "", status: "draft", issued_date: "", due_date: "", notes: "" };

export default function DashboardInvoices() {
  const [rows, setRows] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<any>(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from("invoices").select("*").order("issued_date", { ascending: false });
    setRows(data ?? []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const payload = {
      invoice_number: form.invoice_number, client_name: form.client_name,
      amount: Number(form.amount) || 0, status: form.status,
      issued_date: form.issued_date || new Date().toISOString().slice(0, 10),
      due_date: form.due_date || null, notes: form.notes || null,
    };
    const res = editing
      ? await supabase.from("invoices").update(payload).eq("id", editing)
      : await supabase.from("invoices").insert(payload);
    if (res.error) setError(res.error.message);
    else { setOpen(false); setEditing(null); setForm(empty); load(); }
  };

  const del = async (id: string) => {
    if (!confirm("Hapus invoice ini?")) return;
    await supabase.from("invoices").delete().eq("id", id);
    load();
  };

  const totalPaid = rows.filter((r) => r.status === "paid").reduce((s, r) => s + Number(r.amount), 0);

  return (
    <>
      <h1>Invoice</h1>
      <p className="desc">Keuangan: total terbayar <strong>{formatIDR(totalPaid)}</strong> dari {rows.length} invoice.</p>
      <button className="btn" style={{ marginBottom: 18 }} onClick={() => { setForm(empty); setEditing(null); setOpen(true); }}>+ Tambah Invoice</button>
      {loading ? <p className="loading">Memuat...</p> : rows.length === 0 ? (
        <p className="empty">Tidak ada data invoice (RLS: hanya staff/admin).</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Nomor</th><th>Klien</th><th>Jumlah</th><th>Terbit</th><th>Jatuh Tempo</th><th>Status</th><th>Aksi</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{r.invoice_number}</td><td>{r.client_name}</td><td>{formatIDR(r.amount)}</td>
                  <td>{formatDate(r.issued_date)}</td><td>{formatDate(r.due_date)}</td>
                  <td><span className={`pill ${r.status === "paid" ? "pill-green" : r.status === "overdue" ? "pill-red" : r.status === "sent" ? "pill-blue" : "pill-gray"}`}>{r.status}</span></td>
                  <td>
                    <button className="btn btn-outline btn-sm" onClick={() => { setForm({ ...r, amount: String(r.amount), due_date: r.due_date ?? "", notes: r.notes ?? "" }); setEditing(r.id); setOpen(true); }}>Edit</button>{" "}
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
            <h3>{editing ? "Edit Invoice" : "Tambah Invoice"}</h3>
            {error && <div className="error-msg">{error}</div>}
            <div className="field"><label>Nomor Invoice</label><input required value={form.invoice_number} onChange={(e) => setForm({ ...form, invoice_number: e.target.value })} /></div>
            <div className="field"><label>Klien</label><input required value={form.client_name} onChange={(e) => setForm({ ...form, client_name: e.target.value })} /></div>
            <div className="field"><label>Jumlah (Rp)</label><input required type="number" min="0" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></div>
            <div className="field"><label>Status</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="draft">draft</option><option value="sent">sent</option><option value="paid">paid</option><option value="overdue">overdue</option>
              </select>
            </div>
            <div className="field"><label>Tanggal Terbit</label><input type="date" value={form.issued_date} onChange={(e) => setForm({ ...form, issued_date: e.target.value })} /></div>
            <div className="field"><label>Jatuh Tempo</label><input type="date" value={form.due_date ?? ""} onChange={(e) => setForm({ ...form, due_date: e.target.value })} /></div>
            <div className="field"><label>Catatan</label><textarea rows={2} value={form.notes ?? ""} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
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
