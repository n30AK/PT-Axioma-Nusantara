"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";

const MENU = [
  { href: "/dashboard", label: "📊 Overview" },
  { href: "/dashboard/klarifikasi", label: "🔍 Klarifikasi (S1)" },
  { href: "/dashboard/mediasi", label: "🕊️ Mediasi (S2)" },
  { href: "/dashboard/dokumen", label: "🗂️ CDE Dokumen (S3)" },
  { href: "/dashboard/ai-quality", label: "🤖 Zero Error (AI)" },
  { href: "/dashboard/crm", label: "📈 CRM Pipeline" },
  { href: "/dashboard/erp", label: "📦 ERP (PO & Stok)" },
  { href: "/dashboard/hrd", label: "🧑‍💼 HRD & Payroll" },
  { href: "/dashboard/accounting", label: "📒 Accounting" },
  { href: "/dashboard/layanan", label: "🧭 Layanan S1–S16" },
  { href: "/dashboard/konsultasi", label: "🤝 Permintaan Konsultasi" },
  { href: "/dashboard/engagements", label: "📋 Engagement Klien" },
  { href: "/dashboard/coi", label: "🛡️ Register COI" },
  { href: "/dashboard/pengaduan", label: "📢 Pengaduan" },
  { href: "/dashboard/kepatuhan", label: "⚖️ Kepatuhan & Retensi" },
  { href: "/dashboard/projects", label: "🏗️ Proyek & Tugas" },
  { href: "/dashboard/insurance", label: "🛡️ Insurance & Bond" },
  { href: "/dashboard/claims", label: "⚖️ Claims & Delay" },
  { href: "/dashboard/legal", label: "⚖️ Legal Registry" },
  { href: "/dashboard/tender", label: "🗳️ Tender Evaluation" },
  { href: "/dashboard/invoices", label: "💰 Invoice" },
  { href: "/dashboard/academy", label: "🎓 Academy" },
  { href: "/dashboard/esg", label: "🌱 ESG" },
  { href: "/dashboard/employees", label: "👥 Tim" },
  { href: "/dashboard/messages", label: "✉️ Pesan Masuk" },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [checked, setChecked] = useState(false);
  const [email, setEmail] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (!data.user) router.push("/login");
      else {
        setEmail(data.user.email ?? null);
        setChecked(true);
      }
    });
  }, [router]);

  const logout = async () => {
    await supabase.auth.signOut();
    router.push("/login");
  };

  if (!checked) return <p className="loading">Memeriksa sesi...</p>;

  return (
    <div className="dash">
      <aside className="sidebar">
        <div className="sidebar-brand">SIGAP <small>Project Advisory Console</small></div>
        {MENU.map((m) => (
          <Link key={m.href} href={m.href} className={pathname === m.href ? "active" : ""}>
            {m.label}
          </Link>
        ))}
        <div className="sidebar-footer">
          {email && <small className="sidebar-user">{email}</small>}
          <button className="btn btn-ghost btn-sm" onClick={logout} style={{ width: "100%" }}>
            🚪 Keluar
          </button>
        </div>
      </aside>
      <div className="dash-main">{children}</div>
    </div>
  );
}
