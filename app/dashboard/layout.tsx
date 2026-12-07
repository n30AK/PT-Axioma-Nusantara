"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";

const MENU = [
  { href: "/dashboard", label: "📊 Overview" },
  { href: "/dashboard/ai-quality", label: "🤖 Zero Error (AI)" },
  { href: "/dashboard/layanan", label: "🧭 Layanan S1–S16" },
  { href: "/dashboard/konsultasi", label: "🤝 Permintaan Konsultasi" },
  { href: "/dashboard/engagements", label: "📋 Engagement Klien" },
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

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (!data.user) router.push("/login");
      else setChecked(true);
    });
  }, [router]);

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
      </aside>
      <div className="dash-main">{children}</div>
    </div>
  );
}
