"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { formatIDR, formatDate } from "@/lib/format";

type Order = {
  id: string; customer_name: string; customer_email: string;
  status: string; total_amount: number; created_at: string;
};

const pill = (s: string) =>
  s === "paid" || s === "delivered" ? "pill-green" :
  s === "cancelled" ? "pill-red" :
  s === "shipped" ? "pill-blue" : "pill-amber";

export default function DashboardOrders() {
  const [rows, setRows] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from("orders").select("*").order("created_at", { ascending: false });
    setRows(data ?? []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const setStatus = async (id: string, status: string) => {
    await supabase.from("orders").update({ status }).eq("id", id);
    load();
  };

  return (
    <>
      <h1>Pesanan</h1>
      <p className="desc">Kelola status pesanan pelanggan.</p>
      {loading ? <p className="loading">Memuat...</p> : rows.length === 0 ? (
        <p className="empty">Belum ada pesanan.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Tanggal</th><th>Pelanggan</th><th>Total</th><th>Status</th><th>Ubah Status</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{formatDate(r.created_at)}</td>
                  <td>{r.customer_name}<br /><small style={{ color: "var(--muted)" }}>{r.customer_email}</small></td>
                  <td>{formatIDR(r.total_amount)}</td>
                  <td><span className={`pill ${pill(r.status)}`}>{r.status}</span></td>
                  <td>
                    <select value={r.status} onChange={(e) => setStatus(r.id, e.target.value)} style={{ width: "auto", padding: "6px 10px" }}>
                      {["pending", "paid", "shipped", "delivered", "cancelled"].map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
