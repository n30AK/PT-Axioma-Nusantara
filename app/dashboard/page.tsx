"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";
import { formatIDR } from "@/lib/format";

export default function OverviewPage() {
  const [stats, setStats] = useState({ products: 0, orders: 0, employees: 0, projects: 0, invoices: 0, revenue: 0, unread: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const [p, o, e, pr, inv, msg] = await Promise.all([
        supabase.from("products").select("id", { count: "exact", head: true }),
        supabase.from("orders").select("id,total_amount", { count: "exact" }),
        supabase.from("employees").select("id", { count: "exact", head: true }),
        supabase.from("projects").select("id", { count: "exact", head: true }),
        supabase.from("invoices").select("id", { count: "exact", head: true }),
        supabase.from("contact_messages").select("id", { count: "exact", head: true }).eq("is_read", false),
      ]);
      const revenue = (o.data ?? []).reduce((s: number, r: any) => s + Number(r.total_amount ?? 0), 0);
      setStats({
        products: p.count ?? 0,
        orders: o.count ?? 0,
        employees: e.count ?? 0,
        projects: pr.count ?? 0,
        invoices: inv.count ?? 0,
        revenue,
        unread: msg.count ?? 0,
      });
      setLoading(false);
    })();
  }, []);

  const cards = [
    { label: "Total Produk", value: stats.products, href: "/dashboard/products", icon: "📦" },
    { label: "Total Pesanan", value: stats.orders, href: "/dashboard/orders", icon: "🧾" },
    { label: "Pendapatan Order", value: formatIDR(stats.revenue), href: "/dashboard/orders", icon: "💵" },
    { label: "Karyawan", value: stats.employees, href: "/dashboard/employees", icon: "👥" },
    { label: "Proyek Aktif", value: stats.projects, href: "/dashboard/projects", icon: "🚀" },
    { label: "Invoice", value: stats.invoices, href: "/dashboard/invoices", icon: "💰" },
    { label: "Pesan Belum Dibaca", value: stats.unread, href: "/dashboard/messages", icon: "✉️" },
  ];

  return (
    <>
      <h1>Overview</h1>
      <p className="desc">Ringkasan bisnis PT Axioma Nusantara — data real-time dari Supabase.</p>
      {loading ? (
        <p className="loading">Memuat statistik...</p>
      ) : (
        <div className="grid grid-4">
          {cards.map((c) => (
            <Link href={c.href} className="card" key={c.label}>
              <div style={{ fontSize: 26 }}>{c.icon}</div>
              <div className="kpi">{c.value}</div>
              <div className="kpi-label">{c.label}</div>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
