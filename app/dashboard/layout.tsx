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
  { href: "/dashboard/risiko", label: "🧭 Risk Register" },
  { href: "/dashboard/cost", label: "💰 Cost & QS" },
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
  { href: "/dashboard/audit", label: "🧾 Audit Trail" },
  { href: "/dashboard/access", label: "👥 Access & Portal" },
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
  const [palOpen, setPalOpen] = useState(false);
  const [pq, setPq] = useState("");

  // ═══ Command Palette — Ctrl/Cmd+K ═══
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalOpen((v) => !v);
        setPq("");
      }
      if (e.key === "Escape") setPalOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const palHits = MENU.filter((m) => m.label.toLowerCase().includes(pq.toLowerCase()));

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
        <button
          onClick={() => { setPalOpen(true); setPq(""); }}
          style={{
            margin: "0 12px 10px", padding: "8px 12px", borderRadius: 10, cursor: "pointer",
            border: "1px solid rgba(255,255,255,0.18)", background: "rgba(255,255,255,0.08)",
            color: "rgba(255,255,255,0.75)", fontSize: 13, textAlign: "left", width: "calc(100% - 24px)",
            display: "flex", justifyContent: "space-between", alignItems: "center",
          }}
        >
          <span>🔍 Cari menu…</span>
          <kbd style={{ fontSize: 10, background: "rgba(0,0,0,0.25)", padding: "2px 6px", borderRadius: 4 }}>Ctrl K</kbd>
        </button>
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

      {/* ═══ Command Palette overlay ═══ */}
      {palOpen && (
        <div
          style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.55)", zIndex: 1000, display: "flex", justifyContent: "center", paddingTop: "12vh" }}
          onClick={() => setPalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ width: "min(520px, 92vw)", background: "#fff", borderRadius: 16, boxShadow: "0 24px 64px rgba(0,0,0,0.3)", overflow: "hidden", alignSelf: "flex-start" }}
          >
            <input
              autoFocus
              value={pq}
              onChange={(e) => setPq(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && palHits[0]) {
                  router.push(palHits[0].href);
                  setPalOpen(false);
                }
              }}
              placeholder="Ketik untuk mencari menu… (Esc untuk tutup)"
              style={{ width: "100%", padding: "16px 18px", fontSize: 16, border: "none", outline: "none", boxSizing: "border-box" }}
            />
            <div style={{ maxHeight: 340, overflowY: "auto", borderTop: "1px solid #e2e8f0" }}>
              {palHits.length === 0 && (
                <div style={{ padding: 18, color: "#94a3b8", fontSize: 14 }}>Tidak ada menu yang cocok.</div>
              )}
              {palHits.map((m, i) => (
                <button
                  key={m.href}
                  onClick={() => { router.push(m.href); setPalOpen(false); }}
                  style={{
                    display: "block", width: "100%", textAlign: "left", padding: "11px 18px",
                    border: "none", background: i === 0 && pq ? "#f0fdfa" : "transparent",
                    fontSize: 14, fontWeight: 600, cursor: "pointer", color: "#0f172a",
                  }}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <div style={{ padding: "8px 18px", background: "#f8fafc", fontSize: 11, color: "#94a3b8", display: "flex", gap: 12 }}>
              <span>↵ buka</span><span>Esc tutup</span><span style={{ marginLeft: "auto" }}>SIGAP Command Palette</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
