"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { formatIDR, formatDate } from "@/lib/format";
import EnterpriseModal, { F } from "@/components/enterprise/EnterpriseModal";

type Invoice = {
  id: string; invoice_number: string; client_name: string; amount: number;
  status: string; issued_date: string; due_date: string | null; notes: string | null;
  currency: string; tax_rate: number; paid_amount: number;
  payment_terms: string | null; project_ref: string | null; po_reference: string | null;
};

const empty = {
  invoice_number: "", client_name: "", amount: "", status: "draft",
  issued_date: "", due_date: "", notes: "", currency: "IDR", tax_rate: "11",
  paid_amount: "0", payment_terms: "Net 30", project_ref: "", po_reference: "",
};

const STATUS_LABEL: Record<string, string> = {
  draft: "Draft", sent: "Terkirim", paid: "Lunas", overdue: "Jatuh Tempo",
};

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
    const paid = Number(form.paid_amount) || 0;
    if (paid > (Number(form.amount) || 0)) {
      setError("Nilai terbayar tidak boleh melebihi jumlah tagihan.");
      return;
    }
    const payload = {
      invoice_number: form.invoice_number, client_name: form.client_name,
      amount: Number(form.amount) || 0, status: form.status,
      issued_date: form.issued_date || new Date().toISOString().slice(0, 10),
      due_date: form.due_date || null, notes: form.notes || null,
      currency: form.currency, tax_rate: Number(form.tax_rate) || 0,
      paid_amount: paid, payment_terms: form.payment_terms || null,
      project_ref: form.project_ref || null, po_reference: form.po_reference || null,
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
  const outstanding = rows.reduce((s, r) => s + Math.max(0, Number(r.amount) - Number(r.paid_amount ?? 0)), 0);

  const amt = Number(form.amount) || 0;
  const tax = amt * (Number(form.tax_rate) || 0) / 100;
  const grand = amt + tax;

  return (
    <>
      <h1>Invoice</h1>
      <p className="desc">
        Accounts-receivable enterprise — terbayar <strong>{formatIDR(totalPaid)}</strong>,
        outstanding <strong>{formatIDR(outstanding)}</strong> dari {rows.length} invoice.
        Setiap tagihan membawa mata uang, tarif pajak (PPN), termin bayar, dan referensi PO/proyek.
      </p>
      <button className="btn" style={{ marginBottom: 18 }} onClick={() => { setForm(empty); setEditing(null); setOpen(true); }}>+ Tambah Invoice</button>
      {loading ? <p className="loading">Memuat...</p> : rows.length === 0 ? (
        <p className="empty">Tidak ada data invoice (RLS: hanya staff/admin).</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Nomor</th><th>Klien</th><th>Jumlah</th><th>Terbayar</th><th>Terbit</th><th>Jatuh Tempo</th><th>Status</th><th>Aksi</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{r.invoice_number}<br /><small style={{ color: "var(--muted)" }}>{r.currency} · {r.tax_rate}%</small></td>
                  <td>{r.client_name}</td>
                  <td>{formatIDR(r.amount)}</td>
                  <td><span className={`pill ${Number(r.paid_amount) >= Number(r.amount) ? "pill-green" : Number(r.paid_amount) > 0 ? "pill-amber" : "pill-gray"}`}>{formatIDR(r.paid_amount ?? 0)}</span></td>
                  <td>{formatDate(r.issued_date)}</td><td>{formatDate(r.due_date)}</td>
                  <td><span className={`pill ${r.status === "paid" ? "pill-green" : r.status === "overdue" ? "pill-red" : r.status === "sent" ? "pill-blue" : "pill-gray"}`}>{STATUS_LABEL[r.status] ?? r.status}</span></td>
                  <td>
                    <button className="btn btn-outline btn-sm" onClick={() => { setForm({ ...r, amount: String(r.amount), paid_amount: String(r.paid_amount ?? 0), tax_rate: String(r.tax_rate ?? 11), due_date: r.due_date ?? "", notes: r.notes ?? "", payment_terms: r.payment_terms ?? "Net 30", project_ref: r.project_ref ?? "", po_reference: r.po_reference ?? "" }); setEditing(r.id); setOpen(true); }}>Edit</button>{" "}
                    <button className="btn btn-danger btn-sm" onClick={() => del(r.id)}>Hapus</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <EnterpriseModal
        open={open}
        title={editing ? "Edit Invoice" : "Tambah Invoice"}
        standard="Accounts receivable · dokumen pajak dengan PPN, pelunasan bertahap (paid_amount), termin bayar, dan referensi PO/proyek."
        onClose={() => { setOpen(false); setEditing(null); }}
        onSubmit={save}
        submitLabel="Simpan Invoice"
        error={error}
        sections={[
          {
            title: "Identitas Dokumen",
            hint: "Nomor invoice bersifat unik — format internal AXIOMA (INV/TAHUN/URUT).",
            fields: (
              <>
                <F label="Nomor Invoice" required>
                  <input required value={form.invoice_number} onChange={(e) => setForm({ ...form, invoice_number: e.target.value })} placeholder="INV/2026/001" />
                </F>
                <F label="Klien" required>
                  <input required value={form.client_name} onChange={(e) => setForm({ ...form, client_name: e.target.value })} />
                </F>
                <F label="Referensi Proyek" hint="Project code / engagement terkait.">
                  <input value={form.project_ref} onChange={(e) => setForm({ ...form, project_ref: e.target.value })} placeholder="mis. PRJ-AXI-014" />
                </F>
                <F label="Referensi PO Klien" hint="Nomor PO pembeli untuk rekonsiliasi.">
                  <input value={form.po_reference} onChange={(e) => setForm({ ...form, po_reference: e.target.value })} placeholder="mis. PO/CLT/2026/088" />
                </F>
              </>
            ),
          },
          {
            title: "Komposisi Nilai",
            hint: "DPP + PPN (tarif dapat disesuaikan) = total tagihan; hitungan otomatis.",
            fields: (
              <>
                <F label="Jumlah DPP" required>
                  <input required type="number" min="0" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
                </F>
                <F label="Mata Uang">
                  <select value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })}>
                    <option>IDR</option><option>USD</option><option>SGD</option><option>EUR</option>
                  </select>
                </F>
                <F label="Tarif PPN (%)" hint="0 = tanpa PPN; 11 = tarif umum.">
                  <input type="number" min="0" max="100" step="0.5" value={form.tax_rate} onChange={(e) => setForm({ ...form, tax_rate: e.target.value })} />
                </F>
                <F label="Termin Bayar">
                  <select value={form.payment_terms} onChange={(e) => setForm({ ...form, payment_terms: e.target.value })}>
                    <option>COD</option><option>Net 15</option><option>Net 30</option><option>Net 60</option><option>Net 90</option><option>EOM</option>
                  </select>
                </F>
                <F label="Total Tagihan (DPP + PPN)" span={2} hint="Dihitung otomatis — tidak diisi manual.">
                  <div className="ent-computed">{form.currency} {grand.toLocaleString("id-ID")}</div>
                </F>
              </>
            ),
          },
          {
            title: "Pelunasan & Jadwal",
            fields: (
              <>
                <F label="Sudah Dibayar" hint="Nilai pelunasan (boleh bertahap).">
                  <input type="number" min="0" value={form.paid_amount} onChange={(e) => setForm({ ...form, paid_amount: e.target.value })} />
                </F>
                <F label="Status" required>
                  <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                    {Object.entries(STATUS_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </F>
                <F label="Tanggal Terbit">
                  <input type="date" value={form.issued_date} onChange={(e) => setForm({ ...form, issued_date: e.target.value })} />
                </F>
                <F label="Jatuh Tempo" hint="Termin bayar menentukan tanggal jatuh tempo.">
                  <input type="date" value={form.due_date ?? ""} onChange={(e) => setForm({ ...form, due_date: e.target.value })} />
                </F>
                <F label="Catatan" span={2}>
                  <textarea rows={2} value={form.notes ?? ""} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
                </F>
              </>
            ),
          },
        ]}
      />
    </>
  );
}
