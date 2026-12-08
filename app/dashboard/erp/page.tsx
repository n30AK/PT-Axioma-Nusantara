"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { formatIDR, formatDate } from "@/lib/format";
import EnterpriseModal, { F } from "@/components/enterprise/EnterpriseModal";

type PO = {
  id: string; po_number: string; supplier: string; category: string; incoterm: string | null;
  amount: number; currency: string; order_date: string; expected_date: string | null;
  status: string; notes: string | null;
  payment_terms: string | null; tax_rate: number; approved_by: string | null;
  delivery_address: string | null; warehouse: string | null;
};
type Item = {
  id: string; sku: string; name: string; category: string; unit: string;
  qty: number; reorder_level: number; unit_cost: number; location: string | null;
  supplier: string | null; lead_time_days: number; last_count_date: string | null;
};

const emptyPO = {
  po_number: "", supplier: "", category: "general", incoterm: "", amount: "",
  currency: "IDR", order_date: "", expected_date: "", status: "draft", notes: "",
  payment_terms: "Net 30", tax_rate: "11", approved_by: "", delivery_address: "", warehouse: "",
};
const emptyItem = {
  sku: "", name: "", category: "general", unit: "pcs", qty: "", reorder_level: "",
  unit_cost: "", location: "", supplier: "", lead_time_days: "7", last_count_date: "",
};

const INCOTERMS = ["EXW", "FCA", "CPT", "CIP", "DAP", "DPU", "DDP", "FOB", "CFR", "CIF"];
const PAY_TERMS = ["COD", "Net 15", "Net 30", "Net 60", "Net 90", "CIA", "EOM"];

export default function ErpPage() {
  const [tab, setTab] = useState<"po" | "inv">("po");
  const [pos, setPos] = useState<PO[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<any>(emptyPO);
  const [editing, setEditing] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    const [poRes, invRes] = await Promise.all([
      supabase.from("erp_purchase_orders").select("*").order("order_date", { ascending: false }),
      supabase.from("erp_inventory_items").select("*").order("sku"),
    ]);
    setPos(poRes.data ?? []);
    setItems(invRes.data ?? []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const savePO = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const payload = {
      po_number: form.po_number, supplier: form.supplier, category: form.category,
      incoterm: form.incoterm || null, amount: Number(form.amount) || 0, currency: form.currency,
      order_date: form.order_date || new Date().toISOString().slice(0, 10),
      expected_date: form.expected_date || null, status: form.status, notes: form.notes || null,
      payment_terms: form.payment_terms || null,
      tax_rate: Number(form.tax_rate) || 0,
      approved_by: form.approved_by || null,
      delivery_address: form.delivery_address || null,
      warehouse: form.warehouse || null,
    };
    const res = editing
      ? await supabase.from("erp_purchase_orders").update(payload).eq("id", editing)
      : await supabase.from("erp_purchase_orders").insert(payload);
    if (res.error) setError(res.error.message);
    else { setOpen(false); setEditing(null); setForm(emptyPO); load(); }
  };

  const saveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const payload = {
      sku: form.sku, name: form.name, category: form.category, unit: form.unit,
      qty: Number(form.qty) || 0, reorder_level: Number(form.reorder_level) || 0,
      unit_cost: Number(form.unit_cost) || 0, location: form.location || null,
      supplier: form.supplier || null,
      lead_time_days: Number(form.lead_time_days) || 0,
      last_count_date: form.last_count_date || null,
    };
    const res = editing
      ? await supabase.from("erp_inventory_items").update(payload).eq("id", editing)
      : await supabase.from("erp_inventory_items").insert(payload);
    if (res.error) setError(res.error.message);
    else { setOpen(false); setEditing(null); setForm(emptyItem); load(); }
  };

  const del = async () => {
    if (!confirm("Hapus data ini?")) return;
    if (tab === "po") await supabase.from("erp_purchase_orders").delete().eq("id", editing!);
    else await supabase.from("erp_inventory_items").delete().eq("id", editing!);
    setOpen(false); setEditing(null); load();
  };

  const activePO = pos.filter((p) => !["cancelled"].includes(p.status));
  const poValue = activePO.reduce((s, p) => s + Number(p.amount), 0);
  const lowStock = items.filter((i) => Number(i.qty) <= Number(i.reorder_level));
  const invValue = items.reduce((s, i) => s + Number(i.qty) * Number(i.unit_cost), 0);

  const amt = Number(form.amount) || 0;
  const tax = amt * (Number(form.tax_rate) || 0) / 100;

  return (
    <>
      <h1>ERP — Procurement &amp; Inventory</h1>
      <p className="desc">
        Purchase order lifecycle (procure-to-pay) + Incoterms 2020, payment terms,
        PPN, approval berjenjang, dan kontrol stok reorder-point dengan lead time supplier.
        PO aktif <strong>{activePO.length}</strong> senilai <strong>{formatIDR(poValue)}</strong> • nilai persediaan <strong>{formatIDR(invValue)}</strong>
        {lowStock.length > 0 && <> • <strong style={{ color: "#b45309" }}>{lowStock.length} item di bawah reorder</strong></>}
      </p>

      <div style={{ display: "flex", gap: 8, marginBottom: 18 }}>
        <button className={`btn ${tab === "po" ? "" : "btn-outline"}`} onClick={() => setTab("po")}>📋 Purchase Order</button>
        <button className={`btn ${tab === "inv" ? "" : "btn-outline"}`} onClick={() => setTab("inv")}>📦 Inventory</button>
        <span style={{ flex: 1 }} />
        <button className="btn" onClick={() => { setForm(tab === "po" ? emptyPO : emptyItem); setEditing(null); setError(""); setOpen(true); }}>
          {tab === "po" ? "+ Tambah PO" : "+ Tambah Item"}
        </button>
      </div>

      {loading ? <p className="loading">Memuat...</p> : tab === "po" ? (
        pos.length === 0 ? <p className="empty">Belum ada purchase order.</p> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>No. PO</th><th>Supplier</th><th>Kategori</th><th>Incoterm</th><th>Jumlah</th><th>Term</th><th>Order</th><th>Est. Terima</th><th>Status</th><th>Aksi</th></tr></thead>
              <tbody>
                {pos.map((r) => (
                  <tr key={r.id}>
                    <td><strong>{r.po_number}</strong>{r.notes && <div style={{ fontSize: 12, color: "var(--muted)" }}>{r.notes}</div>}</td>
                    <td>{r.supplier}{r.approved_by && <div style={{ fontSize: 12, color: "var(--muted)" }}>✓ {r.approved_by}</div>}</td>
                    <td>{r.category}</td>
                    <td>{r.incoterm ?? <span style={{ color: "var(--muted)" }}>—</span>}</td>
                    <td>{r.currency === "IDR" ? formatIDR(r.amount) : `${r.currency} ${Number(r.amount).toLocaleString("en-US")}`}{r.tax_rate > 0 && <div style={{ fontSize: 12, color: "var(--muted)" }}>+{r.tax_rate}% PPN</div>}</td>
                    <td><small>{r.payment_terms ?? "—"}</small></td>
                    <td>{formatDate(r.order_date)}</td>
                    <td>{formatDate(r.expected_date)}</td>
                    <td><span className={`pill ${r.status === "received" || r.status === "invoiced" ? "pill-green" : r.status === "ordered" ? "pill-blue" : r.status === "cancelled" ? "pill-red" : "pill-gray"}`}>{r.status}</span></td>
                    <td>
                      <button className="btn btn-outline btn-sm" onClick={() => { setForm({ ...r, amount: String(r.amount), expected_date: r.expected_date ?? "", incoterm: r.incoterm ?? "", notes: r.notes ?? "", payment_terms: r.payment_terms ?? "Net 30", tax_rate: String(r.tax_rate ?? 11), approved_by: r.approved_by ?? "", delivery_address: r.delivery_address ?? "", warehouse: r.warehouse ?? "" }); setEditing(r.id); setOpen(true); }}>Edit</button>{" "}
                      <button className="btn btn-danger btn-sm" onClick={() => { setEditing(r.id); setTimeout(() => del(), 0); }}>Hapus</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : items.length === 0 ? <p className="empty">Belum ada item.</p> : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>SKU</th><th>Nama</th><th>Kategori</th><th>Supplier</th><th>Lead Time</th><th>Stok</th><th>Reorder</th><th>Unit Cost</th><th>Nilai</th><th>Lokasi</th><th>Status</th><th>Aksi</th></tr></thead>
            <tbody>
              {items.map((r) => {
                const low = Number(r.qty) <= Number(r.reorder_level);
                return (
                  <tr key={r.id}>
                    <td><strong>{r.sku}</strong></td>
                    <td>{r.name}</td>
                    <td>{r.category}</td>
                    <td><small>{r.supplier ?? "—"}</small></td>
                    <td><small>{r.lead_time_days ?? 7} hr</small></td>
                    <td>{r.qty} {r.unit}</td>
                    <td>{r.reorder_level}</td>
                    <td>{formatIDR(r.unit_cost)}</td>
                    <td>{formatIDR(Number(r.qty) * Number(r.unit_cost))}</td>
                    <td>{r.location ?? "-"}</td>
                    <td><span className={`pill ${low ? "pill-amber" : "pill-green"}`}>{low ? "reorder" : "ok"}</span></td>
                    <td>
                      <button className="btn btn-outline btn-sm" onClick={() => { setForm({ ...r, qty: String(r.qty), reorder_level: String(r.reorder_level), unit_cost: String(r.unit_cost), location: r.location ?? "", supplier: r.supplier ?? "", lead_time_days: String(r.lead_time_days ?? 7), last_count_date: r.last_count_date ?? "" }); setEditing(r.id); setOpen(true); }}>Edit</button>{" "}
                      <button className="btn btn-danger btn-sm" onClick={() => { setEditing(r.id); setTimeout(() => del(), 0); }}>Hapus</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* ===== PO FORM ===== */}
      <EnterpriseModal
        open={open && tab === "po"}
        title={editing ? "Edit Purchase Order" : "Tambah Purchase Order"}
        standard="Procure-to-pay (P2P) · Incoterms 2020, payment terms, PPN, alamat pengiriman, dan approval berjenjang."
        onClose={() => { setOpen(false); setEditing(null); }}
        onSubmit={savePO}
        submitLabel="Simpan PO"
        error={error}
        sections={[
          {
            title: "Identitas PO",
            fields: (
              <>
                <F label="No. PO" required hint="Format internal PO/TAHUN/URUT.">
                  <input required value={form.po_number} onChange={(e) => setForm({ ...form, po_number: e.target.value })} placeholder="PO/2026/001" />
                </F>
                <F label="Supplier" required>
                  <input required value={form.supplier} onChange={(e) => setForm({ ...form, supplier: e.target.value })} />
                </F>
                <F label="Kategori">
                  <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                    {["general", "equipment", "software", "services", "logistics", "construction"].map((c) => <option key={c}>{c}</option>)}
                  </select>
                </F>
                <F label="Status Lifecycle" hint="draft → ordered → received → invoiced.">
                  <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                    {["draft", "ordered", "received", "invoiced", "cancelled"].map((s) => <option key={s}>{s}</option>)}
                  </select>
                </F>
              </>
            ),
          },
          {
            title: "Komersial",
            hint: "Nilai dasar + tarif PPN → total; Incoterm 2020 menentukan risiko & biaya pengiriman.",
            fields: (
              <>
                <F label="Jumlah (DPP)" required>
                  <input required type="number" min="0" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
                </F>
                <F label="Mata Uang">
                  <select value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })}>
                    {["IDR", "USD", "SGD", "EUR"].map((c) => <option key={c}>{c}</option>)}
                  </select>
                </F>
                <F label="Incoterm 2020" hint="Risiko & biaya antar pihak (ICC 2020).">
                  <select value={form.incoterm} onChange={(e) => setForm({ ...form, incoterm: e.target.value })}>
                    <option value="">—</option>
                    {INCOTERMS.map((i) => <option key={i}>{i}</option>)}
                  </select>
                </F>
                <F label="Payment Terms" hint="Ketentuan pembayaran ke supplier.">
                  <select value={form.payment_terms} onChange={(e) => setForm({ ...form, payment_terms: e.target.value })}>
                    {PAY_TERMS.map((t) => <option key={t}>{t}</option>)}
                  </select>
                </F>
                <F label="Tarif PPN (%)">
                  <input type="number" min="0" max="100" step="0.5" value={form.tax_rate} onChange={(e) => setForm({ ...form, tax_rate: e.target.value })} />
                </F>
                <F label="Total (DPP + PPN)" hint="Dihitung otomatis.">
                  <div className="ent-computed">{form.currency} {(amt + tax).toLocaleString("id-ID")}</div>
                </F>
              </>
            ),
          },
          {
            title: "Pengiriman & Approval",
            fields: (
              <>
                <F label="Tanggal Order">
                  <input type="date" value={form.order_date} onChange={(e) => setForm({ ...form, order_date: e.target.value })} />
                </F>
                <F label="Estimasi Terima">
                  <input type="date" value={form.expected_date} onChange={(e) => setForm({ ...form, expected_date: e.target.value })} />
                </F>
                <F label="Alamat Pengiriman" span={2}>
                  <input value={form.delivery_address} onChange={(e) => setForm({ ...form, delivery_address: e.target.value })} placeholder="mis. Gudang Pusat, Jl. Raya No. 88, Kediri" />
                </F>
                <F label="Gudang / Lokasi Terima">
                  <input value={form.warehouse} onChange={(e) => setForm({ ...form, warehouse: e.target.value })} placeholder="mis. WH-01" />
                </F>
                <F label="Disetujui Oleh" hint="Nama approver (3-way match: PO–GR–Invoice).">
                  <input value={form.approved_by} onChange={(e) => setForm({ ...form, approved_by: e.target.value })} placeholder="mis. Finance Manager" />
                </F>
                <F label="Catatan" span={2}>
                  <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
                </F>
              </>
            ),
          },
        ]}
      />

      {/* ===== ITEM FORM ===== */}
      <EnterpriseModal
        open={open && tab === "inv"}
        title={editing ? "Edit Item" : "Tambah Item Inventory"}
        standard="Inventory master · SKU, reorder point, lead time supplier (MRP-lite), dan siklus stock opname."
        onClose={() => { setOpen(false); setEditing(null); }}
        onSubmit={saveItem}
        submitLabel="Simpan Item"
        error={error}
        sections={[
          {
            title: "Identitas Item",
            fields: (
              <>
                <F label="SKU" required><input required value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} /></F>
                <F label="Nama" required><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></F>
                <F label="Kategori"><input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} /></F>
                <F label="Satuan"><input value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} /></F>
                <F label="Supplier Utama" hint="Pemasok default untuk pembelian ulang.">
                  <input value={form.supplier} onChange={(e) => setForm({ ...form, supplier: e.target.value })} />
                </F>
                <F label="Lead Time (hari)" hint="Waktu tunggu dari order ke terima.">
                  <input type="number" min="0" value={form.lead_time_days} onChange={(e) => setForm({ ...form, lead_time_days: e.target.value })} />
                </F>
              </>
            ),
          },
          {
            title: "Stok & Pengendalian",
            hint: "Reorder point = titik pemicu pembelian ulang; qty ≤ reorder → status 'reorder'.",
            fields: (
              <>
                <F label="Qty Stok"><input type="number" min="0" step="0.01" value={form.qty} onChange={(e) => setForm({ ...form, qty: e.target.value })} /></F>
                <F label="Reorder Level"><input type="number" min="0" step="0.01" value={form.reorder_level} onChange={(e) => setForm({ ...form, reorder_level: e.target.value })} /></F>
                <F label="Unit Cost (Rp)"><input type="number" min="0" value={form.unit_cost} onChange={(e) => setForm({ ...form, unit_cost: e.target.value })} /></F>
                <F label="Lokasi / Rak"><input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="mis. A-03-12" /></F>
                <F label="Stock Opname Terakhir">
                  <input type="date" value={form.last_count_date} onChange={(e) => setForm({ ...form, last_count_date: e.target.value })} />
                </F>
                <F label="Nilai Persediaan" hint="qty × unit cost (otomatis).">
                  <div className="ent-computed">{formatIDR((Number(form.qty) || 0) * (Number(form.unit_cost) || 0))}</div>
                </F>
              </>
            ),
          },
        ]}
      />
    </>
  );
}
