"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { formatIDR, formatDate } from "@/lib/format";

type PO = {
  id: string; po_number: string; supplier: string; category: string; incoterm: string | null;
  amount: number; currency: string; order_date: string; expected_date: string | null;
  status: string; notes: string | null;
};
type Item = {
  id: string; sku: string; name: string; category: string; unit: string;
  qty: number; reorder_level: number; unit_cost: number; location: string | null;
};

const emptyPO = {
  po_number: "", supplier: "", category: "general", incoterm: "", amount: "",
  currency: "IDR", order_date: "", expected_date: "", status: "draft", notes: "",
};
const emptyItem = { sku: "", name: "", category: "general", unit: "pcs", qty: "", reorder_level: "", unit_cost: "", location: "" };

const INCOTERMS = ["EXW", "FCA", "CPT", "CIP", "DAP", "DPU", "DDP", "FOB", "CFR", "CIF"];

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

  return (
    <>
      <h1>ERP — Procurement &amp; Inventory</h1>
      <p className="desc">
        Purchase order lifecycle + Incoterms 2020, kontrol stok reorder-point.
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
              <thead><tr><th>No. PO</th><th>Supplier</th><th>Kategori</th><th>Incoterm</th><th>Jumlah</th><th>Order</th><th>Est. Terima</th><th>Status</th><th>Aksi</th></tr></thead>
              <tbody>
                {pos.map((r) => (
                  <tr key={r.id}>
                    <td><strong>{r.po_number}</strong>{r.notes && <div style={{ fontSize: 12, color: "var(--muted)" }}>{r.notes}</div>}</td>
                    <td>{r.supplier}</td>
                    <td>{r.category}</td>
                    <td>{r.incoterm ?? <span style={{ color: "var(--muted)" }}>—</span>}</td>
                    <td>{r.currency === "IDR" ? formatIDR(r.amount) : `${r.currency} ${Number(r.amount).toLocaleString("en-US")}`}</td>
                    <td>{formatDate(r.order_date)}</td>
                    <td>{formatDate(r.expected_date)}</td>
                    <td><span className={`pill ${r.status === "received" || r.status === "invoiced" ? "pill-green" : r.status === "ordered" ? "pill-blue" : r.status === "cancelled" ? "pill-red" : "pill-gray"}`}>{r.status}</span></td>
                    <td>
                      <button className="btn btn-outline btn-sm" onClick={() => { setForm({ ...r, amount: String(r.amount), expected_date: r.expected_date ?? "", incoterm: r.incoterm ?? "", notes: r.notes ?? "" }); setEditing(r.id); setOpen(true); }}>Edit</button>{" "}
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
            <thead><tr><th>SKU</th><th>Nama</th><th>Kategori</th><th>Stok</th><th>Reorder</th><th>Unit Cost</th><th>Nilai</th><th>Lokasi</th><th>Status</th><th>Aksi</th></tr></thead>
            <tbody>
              {items.map((r) => {
                const low = Number(r.qty) <= Number(r.reorder_level);
                return (
                  <tr key={r.id}>
                    <td><strong>{r.sku}</strong></td>
                    <td>{r.name}</td>
                    <td>{r.category}</td>
                    <td>{r.qty} {r.unit}</td>
                    <td>{r.reorder_level}</td>
                    <td>{formatIDR(r.unit_cost)}</td>
                    <td>{formatIDR(Number(r.qty) * Number(r.unit_cost))}</td>
                    <td>{r.location ?? "-"}</td>
                    <td><span className={`pill ${low ? "pill-amber" : "pill-green"}`}>{low ? "reorder" : "ok"}</span></td>
                    <td>
                      <button className="btn btn-outline btn-sm" onClick={() => { setForm({ ...r, qty: String(r.qty), reorder_level: String(r.reorder_level), unit_cost: String(r.unit_cost), location: r.location ?? "" }); setEditing(r.id); setOpen(true); }}>Edit</button>{" "}
                      <button className="btn btn-danger btn-sm" onClick={() => { setEditing(r.id); setTimeout(() => del(), 0); }}>Hapus</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {open && (
        <div className="modal-overlay" onClick={() => setOpen(false)}>
          <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={tab === "po" ? savePO : saveItem}>
            <h3>{editing ? "Edit" : tab === "po" ? "Tambah Purchase Order" : "Tambah Item Inventory"}</h3>
            {error && <div className="error-msg">{error}</div>}
            {tab === "po" ? (
              <>
                <div className="field"><label>No. PO *</label><input required value={form.po_number} onChange={(e) => setForm({ ...form, po_number: e.target.value })} /></div>
                <div className="field"><label>Supplier *</label><input required value={form.supplier} onChange={(e) => setForm({ ...form, supplier: e.target.value })} /></div>
                <div className="field"><label>Kategori</label>
                  <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                    {["general", "equipment", "software", "services", "logistics", "construction"].map((c) => <option key={c}>{c}</option>)}
                  </select>
                </div>
                <div className="field"><label>Incoterm 2020 (opsional)</label>
                  <select value={form.incoterm} onChange={(e) => setForm({ ...form, incoterm: e.target.value })}>
                    <option value="">—</option>
                    {INCOTERMS.map((i) => <option key={i}>{i}</option>)}
                  </select>
                </div>
                <div className="field"><label>Jumlah *</label><input required type="number" min="0" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></div>
                <div className="field"><label>Mata Uang</label>
                  <select value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })}>
                    {["IDR", "USD", "SGD", "EUR"].map((c) => <option key={c}>{c}</option>)}
                  </select>
                </div>
                <div className="field"><label>Tanggal Order</label><input type="date" value={form.order_date} onChange={(e) => setForm({ ...form, order_date: e.target.value })} /></div>
                <div className="field"><label>Estimasi Terima</label><input type="date" value={form.expected_date} onChange={(e) => setForm({ ...form, expected_date: e.target.value })} /></div>
                <div className="field"><label>Status</label>
                  <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                    {["draft", "ordered", "received", "invoiced", "cancelled"].map((s) => <option key={s}>{s}</option>)}
                  </select>
                </div>
                <div className="field"><label>Catatan</label><textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
              </>
            ) : (
              <>
                <div className="field"><label>SKU *</label><input required value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} /></div>
                <div className="field"><label>Nama *</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
                <div className="field"><label>Kategori</label><input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} /></div>
                <div className="field"><label>Satuan</label><input value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} /></div>
                <div className="field"><label>Qty</label><input type="number" min="0" step="0.01" value={form.qty} onChange={(e) => setForm({ ...form, qty: e.target.value })} /></div>
                <div className="field"><label>Reorder Level</label><input type="number" min="0" step="0.01" value={form.reorder_level} onChange={(e) => setForm({ ...form, reorder_level: e.target.value })} /></div>
                <div className="field"><label>Unit Cost (Rp)</label><input type="number" min="0" value={form.unit_cost} onChange={(e) => setForm({ ...form, unit_cost: e.target.value })} /></div>
                <div className="field"><label>Lokasi</label><input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></div>
              </>
            )}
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
