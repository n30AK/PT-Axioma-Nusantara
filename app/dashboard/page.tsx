"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";
import { formatIDR } from "@/lib/format";

export default function OverviewPage() {
  const [stats, setStats] = useState({
    services: 0, consultations: 0, newConsultations: 0, engagements: 0,
    activeEngagements: 0, contractValue: 0, employees: 0, projects: 0,
    invoices: 0, unread: 0, openClaims: 0, claimValue: 0, expiringPolicies: 0,
    legalDocs: 0, tenders: 0, redFlags: 0, zeroScore: null as number | null,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const [svc, cons, eng, emp, proj, inv, msg, clm, ins, leg, tnd, ai] = await Promise.all([
        supabase.from("services").select("id", { count: "exact", head: true }).eq("is_active", true),
        supabase.from("consultation_requests").select("id,status", { count: "exact" }),
        supabase.from("engagements").select("id,status,contract_value", { count: "exact" }),
        supabase.from("employees").select("id", { count: "exact", head: true }),
        supabase.from("projects").select("id", { count: "exact", head: true }),
        supabase.from("invoices").select("id", { count: "exact", head: true }),
        supabase.from("contact_messages").select("id", { count: "exact", head: true }).eq("is_read", false),
        supabase.from("claims").select("id,status,claimed_amount"),
        supabase.from("insurance_bonds").select("id,status"),
        supabase.from("legal_documents").select("id", { count: "exact", head: true }),
        supabase.from("tender_evaluations").select("id,red_flags"),
        supabase.from("ai_audit_runs").select("score").order("created_at", { ascending: false }).limit(1),
      ]);
      const engagements = eng.data ?? [];
      const claims = clm.data ?? [];
      setStats({
        services: svc.count ?? 0,
        consultations: cons.count ?? 0,
        newConsultations: (cons.data ?? []).filter((c) => c.status === "new").length,
        engagements: engagements.length,
        activeEngagements: engagements.filter((e) => e.status === "active").length,
        contractValue: engagements.reduce((s, e) => s + Number(e.contract_value ?? 0), 0),
        employees: emp.count ?? 0,
        projects: proj.count ?? 0,
        invoices: inv.count ?? 0,
        unread: msg.count ?? 0,
        openClaims: claims.filter((c) => !["settled", "rejected"].includes(c.status)).length,
        claimValue: claims.reduce((s, c) => s + Number(c.claimed_amount ?? 0), 0),
        expiringPolicies: (ins.data ?? []).filter((i) => i.status === "expiring" || i.status === "claimed").length,
        legalDocs: leg.count ?? 0,
        tenders: (tnd.data ?? []).length,
        redFlags: (tnd.data ?? []).filter((t) => t.red_flags).length,
        zeroScore: (ai.data ?? []).length > 0 ? Number(ai.data![0].score) : null,
      });
      setLoading(false);
    })();
  }, []);

  const cards = [
    {
      label: "Zero Error Score",
      value: stats.zeroScore == null ? "belum audit" : `${stats.zeroScore}${stats.zeroScore >= 100 ? " ✅" : ""}`,
      href: "/dashboard/ai-quality",
      icon: "🤖",
      highlight: stats.zeroScore != null && stats.zeroScore < 95,
    },
    { label: "Layanan Aktif", value: stats.services, href: "/dashboard/layanan", icon: "🧭" },
    { label: "Permintaan Konsultasi", value: `${stats.consultations}${stats.newConsultations ? ` (${stats.newConsultations} baru)` : ""}`, href: "/dashboard/konsultasi", icon: "🤝" },
    { label: "Engagement Klien", value: stats.engagements, href: "/dashboard/engagements", icon: "📋" },
    { label: "Nilai Kontrak", value: formatIDR(stats.contractValue), href: "/dashboard/engagements", icon: "💵" },
    { label: "Klaim Berjalan", value: `${stats.openClaims} • ${formatIDR(stats.claimValue)}`, href: "/dashboard/claims", icon: "⚖️" },
    { label: "Polis Perlu Atensi", value: stats.expiringPolicies, href: "/dashboard/insurance", icon: "🛡️" },
    { label: "Dokumen Legal", value: stats.legalDocs, href: "/dashboard/legal", icon: "📑" },
    { label: "Paket Tender", value: `${stats.tenders}${stats.redFlags ? ` (${stats.redFlags} flag)` : ""}`, href: "/dashboard/tender", icon: "🗳️" },
    { label: "Proyek Dipantau", value: stats.projects, href: "/dashboard/projects", icon: "🏗️" },
    { label: "Tim Ahli", value: stats.employees, href: "/dashboard/employees", icon: "👥" },
    { label: "Invoice", value: stats.invoices, href: "/dashboard/invoices", icon: "💰" },
    { label: "Pesan Belum Dibaca", value: stats.unread, href: "/dashboard/messages", icon: "✉️" },
  ];

  return (
    <>
      <h1>Overview</h1>
      <p className="desc">SIGAP Project Advisory Console — ringkasan operasional AXIOMA.</p>
      {loading ? (
        <p className="loading">Memuat statistik...</p>
      ) : (
        <div className="grid grid-4">
          {cards.map((c) => (
            <Link
              href={c.href}
              className="card"
              key={c.label}
              style={(c as any).highlight ? { border: "2px solid #dc2626" } : (c as any).value === "belum audit" ? { border: "2px dashed var(--border)" } : {}}
            >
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
