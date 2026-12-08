"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";
import { formatIDR } from "@/lib/format";

type Stats = {
  services: number; consultations: number; newConsultations: number; coiPending: number;
  engagements: number; activeEngagements: number; contractValue: number;
  employees: number; projects: number; invoices: number; unread: number;
  urgentMessages: number;
  openClaims: number; claimValue: number; expiringPolicies: number;
  legalDocs: number; tenders: number; redFlags: number;
  zeroScore: number | null; openFindings: number;
  crmOpen: number; crmValue: number; crmWeighted: number;
  poActive: number; payrollNet: number; trialBalanced: boolean | null;
  rfiOpen: number; rfiOverdue: number; rfiNoResponse: number;
  medOpen: number; medOverdue: number; medNoCoi: number; cdeDocs: number;
  coiActive: number; coiExpiring: number; coiExpired: number;
  reportsOpen: number; reportsAging: number;
  obligationsDue: number; obligationsLate: number;
  riskKritis: number; riskOpen: number;
  costRab: number; costActual: number; costCommitted: number;
};

const emptyStats: Stats = {
  services: 0, consultations: 0, newConsultations: 0, coiPending: 0,
  engagements: 0, activeEngagements: 0, contractValue: 0,
  employees: 0, projects: 0, invoices: 0, unread: 0, urgentMessages: 0,
  openClaims: 0, claimValue: 0, expiringPolicies: 0,
  legalDocs: 0, tenders: 0, redFlags: 0,
  zeroScore: null, openFindings: 0,
  crmOpen: 0, crmValue: 0, crmWeighted: 0,
  poActive: 0, payrollNet: 0, trialBalanced: null,
  rfiOpen: 0, rfiOverdue: 0, rfiNoResponse: 0,
  medOpen: 0, medOverdue: 0, medNoCoi: 0, cdeDocs: 0,
  coiActive: 0, coiExpiring: 0, coiExpired: 0,
  reportsOpen: 0, reportsAging: 0,
  obligationsDue: 0, obligationsLate: 0,
  riskKritis: 0, riskOpen: 0,
  costRab: 0, costActual: 0, costCommitted: 0,
};

export default function OverviewPage() {
  const [stats, setStats] = useState<Stats>(emptyStats);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const [svc, cons, eng, emp, proj, inv, msg, clm, ins, leg, tnd, ai, crm, po, pay, je, find, rfi, med, cde, coiR, whis, cmp, riskR, costR] = await Promise.all([
        supabase.from("services").select("id", { count: "exact", head: true }).eq("is_active", true),
        supabase.from("consultation_requests").select("id,status,coi_checked", { count: "exact" }),
        supabase.from("engagements").select("id,status,contract_value", { count: "exact" }),
        supabase.from("employees").select("id", { count: "exact", head: true }),
        supabase.from("projects").select("id", { count: "exact", head: true }),
        supabase.from("invoices").select("id", { count: "exact", head: true }),
        supabase.from("contact_messages").select("id,priority", { count: "exact" }).eq("is_read", false),
        supabase.from("claims").select("id,status,claimed_amount"),
        supabase.from("insurance_bonds").select("id,status"),
        supabase.from("legal_documents").select("id", { count: "exact", head: true }),
        supabase.from("tender_evaluations").select("id,red_flags"),
        supabase.from("ai_audit_runs").select("score").order("created_at", { ascending: false }).limit(1),
        supabase.from("crm_opportunities").select("stage,value,probability"),
        supabase.from("erp_purchase_orders").select("status"),
        supabase.from("hrm_payroll").select("net_amount,status,period").eq("status", "paid").order("period", { ascending: false }).limit(1),
        supabase.from("acct_journal_entries").select("status, acct_journal_lines(debit, credit)"),
        supabase.from("ai_findings").select("id", { count: "exact", head: true }).eq("resolved", false),
        supabase.from("clarification_rfis").select("id,status,due_date,response_date,submitted_date"),
        supabase.from("mediation_cases").select("id,status,deadline_date,stage,mediator_coi_checked"),
        supabase.from("cde_documents").select("id", { count: "exact", head: true }),
        supabase.from("coi_declarations").select("status,valid_until").neq("status", "dicabut").limit(300),
        supabase.from("whistleblower_reports").select("status,severity,created_at").limit(300),
        supabase.from("compliance_obligations").select("status,due_date").limit(300),
        supabase.from("risk_register").select("inherent_likelihood,inherent_impact,status").limit(300),
        supabase.from("cost_items").select("amount,actual_cost,committed_cost").limit(500),
      ]);
      const engagements = eng.data ?? [];
      const claims = clm.data ?? [];
      const crmRows = crm.data ?? [];
      const jeRows = je.data ?? [];
      const posted = jeRows.filter((e) => e.status === "posted");
      const totalDR = posted.reduce((s, e) => s + (e.acct_journal_lines ?? []).reduce((x, l) => x + Number(l.debit), 0), 0);
      const totalCR = posted.reduce((s, e) => s + (e.acct_journal_lines ?? []).reduce((x, l) => x + Number(l.credit), 0), 0);
      const openCrm = crmRows.filter((r) => !["won", "lost"].includes(r.stage));
      const consRows = cons.data ?? [];
      setStats({
        services: svc.count ?? 0,
        consultations: cons.count ?? 0,
        newConsultations: consRows.filter((c) => c.status === "new").length,
        coiPending: consRows.filter((c) => !c.coi_checked && c.status !== "lost").length,
        engagements: engagements.length,
        activeEngagements: engagements.filter((e) => e.status === "active").length,
        contractValue: engagements.reduce((s, e) => s + Number(e.contract_value ?? 0), 0),
        employees: emp.count ?? 0,
        projects: proj.count ?? 0,
        invoices: inv.count ?? 0,
        unread: msg.count ?? 0,
        urgentMessages: (msg.data ?? []).filter((m) => m.priority === "urgent" || m.priority === "high").length,
        openClaims: claims.filter((c) => !["settled", "rejected"].includes(c.status)).length,
        claimValue: claims.reduce((s, c) => s + Number(c.claimed_amount ?? 0), 0),
        expiringPolicies: (ins.data ?? []).filter((i) => i.status === "expiring" || i.status === "claimed").length,
        legalDocs: leg.count ?? 0,
        tenders: (tnd.data ?? []).length,
        redFlags: (tnd.data ?? []).filter((t) => t.red_flags).length,
        zeroScore: (ai.data ?? []).length > 0 ? Number(ai.data![0].score) : null,
        openFindings: find.count ?? 0,
        crmOpen: openCrm.length,
        crmValue: openCrm.reduce((s, r) => s + Number(r.value), 0),
        crmWeighted: openCrm.reduce((s, r) => s + Number(r.value) * (Number(r.probability) / 100), 0),
        poActive: (po.data ?? []).filter((p) => p.status !== "cancelled").length,
        payrollNet: (pay.data ?? []).reduce((s, p) => s + Number(p.net_amount), 0),
        trialBalanced: posted.length > 0 ? Math.abs(totalDR - totalCR) < 0.5 : null,
        rfiOpen: (rfi.data ?? []).filter((r) => ["diajukan", "diterima", "dalam_klarifikasi", "menunggu_persetujuan", "ditangguhkan"].includes(r.status)).length,
        rfiOverdue: (rfi.data ?? []).filter((r) =>
          !["disetujui", "ditolak"].includes(r.status) && r.due_date && r.due_date < today
        ).length,
        rfiNoResponse: (rfi.data ?? []).filter((r) =>
          ["diajukan", "diterima"].includes(r.status) && !r.response_date &&
          Math.floor((Date.now() - new Date(r.submitted_date + "T00:00:00").getTime()) / 86400000) >= 1
        ).length,
        medOpen: (med.data ?? []).filter((m) => m.status === "open").length,
        medOverdue: (med.data ?? []).filter((m) => m.status === "open" && m.deadline_date && m.deadline_date < today).length,
        medNoCoi: (med.data ?? []).filter((m) =>
          m.status === "open" && ["penyampaian_posisi", "sesi_1", "sesi_2", "sesi_lanjutan", "closing"].includes(m.stage) && !m.mediator_coi_checked
        ).length,
        cdeDocs: cde.count ?? 0,
        coiExpired: (coiR.data ?? []).filter((c) => c.valid_until && c.valid_until < today).length,
        coiExpiring: (coiR.data ?? []).filter((c) => c.valid_until && c.valid_until >= today && (new Date(c.valid_until).getTime() - new Date(today).getTime()) / 86400000 <= 30).length,
        coiActive: (coiR.data ?? []).filter((c) => c.status === "aktif" && (!c.valid_until || c.valid_until >= today)).length,
        reportsOpen: (whis.data ?? []).filter((r) => !["selesai", "tidak_terbukti"].includes(r.status)).length,
        reportsAging: (whis.data ?? []).filter((r) => !["selesai", "tidak_terbukti"].includes(r.status) && (Date.now() - new Date(r.created_at).getTime()) / 86400000 >= 14).length,
        obligationsDue: (cmp.data ?? []).filter((o) => o.status !== "selesai" && o.due_date >= today && o.due_date <= new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)).length,
        obligationsLate: (cmp.data ?? []).filter((o) => o.status !== "selesai" && o.due_date < today).length,
        riskKritis: (riskR.data ?? []).filter((r) => r.status !== "ditutup" && r.inherent_likelihood * r.inherent_impact >= 15).length,
        riskOpen: (riskR.data ?? []).filter((r) => r.status !== "ditutup").length,
        costRab: (costR.data ?? []).reduce((s, c) => s + Number(c.amount ?? 0), 0),
        costActual: (costR.data ?? []).reduce((s, c) => s + Number(c.actual_cost ?? 0), 0),
        costCommitted: (costR.data ?? []).reduce((s, c) => s + Number(c.committed_cost ?? 0), 0),
      });
      setLoading(false);
    })();
  }, []);

  // ===== Action Center: hanya item yang menuntut aksi =====
  const today = new Date().toISOString().slice(0, 10);
  const actions: { label: string; href: string; critical?: boolean }[] = [];
  if (stats.trialBalanced === false) actions.push({ label: "Trial balance TIDAK seimbang", href: "/dashboard/accounting", critical: true });
  if (stats.coiPending > 0) actions.push({ label: `${stats.coiPending} intake konsultasi belum cek COI`, href: "/dashboard/konsultasi", critical: true });
  if (stats.rfiNoResponse > 0) actions.push({ label: `${stats.rfiNoResponse} RFI lewat SLA respons (≤1 hari)`, href: "/dashboard/klarifikasi", critical: true });
  if (stats.medNoCoi > 0) actions.push({ label: `${stats.medNoCoi} sesi mediasi tanpa COI mediator`, href: "/dashboard/mediasi", critical: true });
  if (stats.coiExpired > 0) actions.push({ label: `${stats.coiExpired} deklarasi COI kedaluwarsa`, href: "/dashboard/coi", critical: true });
  if (stats.reportsAging > 0) actions.push({ label: `${stats.reportsAging} pengaduan aging ≥14 hari`, href: "/dashboard/pengaduan", critical: true });
  if (stats.obligationsLate > 0) actions.push({ label: `${stats.obligationsLate} kewajiban kepatuhan terlambat`, href: "/dashboard/kepatuhan", critical: true });
  if (stats.zeroScore != null && stats.zeroScore < 95) actions.push({ label: `Zero Error Score ${stats.zeroScore} — di bawah target`, href: "/dashboard/ai-quality", critical: true });
  if (stats.urgentMessages > 0) actions.push({ label: `${stats.urgentMessages} pesan prioritas tinggi`, href: "/dashboard/messages", critical: true });
  if (stats.redFlags > 0) actions.push({ label: `${stats.redFlags} red flag tender`, href: "/dashboard/tender", critical: true });
  if (stats.riskKritis > 0) actions.push({ label: `${stats.riskKritis} risiko kritis (skor ≥15)`, href: "/dashboard/risiko", critical: true });
  if (stats.costActual > stats.costCommitted && stats.costCommitted > 0) actions.push({ label: "Realisasi biaya melampaui komitmen", href: "/dashboard/cost", critical: true });
  if (stats.rfiOverdue > 0) actions.push({ label: `${stats.rfiOverdue} RFI lewat tenggat`, href: "/dashboard/klarifikasi" });
  if (stats.medOverdue > 0) actions.push({ label: `${stats.medOverdue} mediasi lewat SLA 30 hari`, href: "/dashboard/mediasi" });
  if (stats.coiExpiring > 0) actions.push({ label: `${stats.coiExpiring} COI berakhir ≤30 hari`, href: "/dashboard/coi" });
  if (stats.obligationsDue > 0) actions.push({ label: `${stats.obligationsDue} kewajiban jatuh tempo ≤7 hari`, href: "/dashboard/kepatuhan" });
  if (stats.newConsultations > 0) actions.push({ label: `${stats.newConsultations} konsultasi baru`, href: "/dashboard/konsultasi" });
  if (stats.unread > 0) actions.push({ label: `${stats.unread} pesan belum dibaca`, href: "/dashboard/messages" });
  if (stats.expiringPolicies > 0) actions.push({ label: `${stats.expiringPolicies} polis perlu atensi`, href: "/dashboard/insurance" });
  if (stats.openFindings > 0) actions.push({ label: `${stats.openFindings} temuan audit terbuka`, href: "/dashboard/ai-quality" });

  const salesCards = [
    { label: "CRM Pipeline Terbuka", value: `${stats.crmOpen} peluang`, sub: formatIDR(stats.crmValue), href: "/dashboard/crm", icon: "📈" },
    { label: "Weighted Forecast", value: formatIDR(stats.crmWeighted), sub: " nilai × probabilitas", href: "/dashboard/crm", icon: "🎯" },
    { label: "Permintaan Konsultasi", value: `${stats.consultations}${stats.newConsultations ? ` (${stats.newConsultations} baru)` : ""}`, sub: `${stats.coiPending} menunggu COI`, href: "/dashboard/konsultasi", icon: "🤝" },
    { label: "Engagement Aktif", value: `${stats.activeEngagements}/${stats.engagements}`, sub: formatIDR(stats.contractValue), href: "/dashboard/engagements", icon: "📋" },
    { label: "Layanan Aktif", value: stats.services, sub: "katalog S1–S16", href: "/dashboard/layanan", icon: "🧭" },
    { label: "Paket Tender", value: stats.tenders, sub: stats.redFlags ? `${stats.redFlags} red flag` : "tanpa flag", href: "/dashboard/tender", icon: "🗳️" },
  ];
  const financeCards = [
    { label: "PO Aktif (ERP)", value: stats.poActive, sub: "procure-to-pay", href: "/dashboard/erp", icon: "📦" },
    { label: "Invoice", value: stats.invoices, sub: "accounts receivable", href: "/dashboard/invoices", icon: "💰" },
    { label: "Klaim Berjalan", value: stats.openClaims, sub: formatIDR(stats.claimValue), href: "/dashboard/claims", icon: "⚖️" },
    { label: "Polis Perlu Atensi", value: stats.expiringPolicies, sub: "insurance & bond", href: "/dashboard/insurance", icon: "🛡️" },
    { label: "Dokumen Legal", value: stats.legalDocs, sub: "contract registry", href: "/dashboard/legal", icon: "📑" },
    { label: "Payroll Dibayar", value: formatIDR(stats.payrollNet), sub: "periode terakhir", href: "/dashboard/hrd", icon: "🧑‍💼" },
  ];
  const opsCards = [
    { label: "Proyek Dipantau", value: stats.projects, sub: "PMBOK governance", href: "/dashboard/projects", icon: "🏗️" },
    { label: "Tim Ahli", value: stats.employees, sub: "HRIS master", href: "/dashboard/employees", icon: "👥" },
    { label: "Pesan Belum Dibaca", value: stats.unread, sub: "helpdesk", href: "/dashboard/messages", icon: "✉️" },
    { label: "Temuan Audit Terbuka", value: stats.openFindings, sub: "CAPA pipeline", href: "/dashboard/ai-quality", icon: "🔍" },
    { label: "Zero Error Score", value: stats.zeroScore == null ? "belum audit" : `${stats.zeroScore}${stats.zeroScore >= 100 ? " ✅" : ""}`, sub: "6 agen multi-agent", href: "/dashboard/ai-quality", icon: "🤖", warn: stats.zeroScore != null && stats.zeroScore < 95 },
    { label: "Indikator ESG", value: "S11", sub: "GRI · TCFD · ISSB", href: "/dashboard/esg", icon: "🌱" },
  ];

  return (
    <>
      <h1>Overview</h1>
      <p className="desc">SIGAP Executive Console — ringkasan operasional &amp; pusat aksi AXIOMA.</p>

      {loading ? (
        <p className="loading">Memuat statistik...</p>
      ) : (
        <>
          {/* ===== EXECUTIVE BAND ===== */}
          <div className="exec-grid">
            <Link href="/dashboard/crm" className="exec-card">
              <div className="exec-val">{formatIDR(stats.crmWeighted)}</div>
              <div className="exec-label">Weighted Pipeline</div>
              <div className="exec-sub">{stats.crmOpen} peluang terbuka • nilai {formatIDR(stats.crmValue)}</div>
            </Link>
            <Link href="/dashboard/engagements" className="exec-card">
              <div className="exec-val">{formatIDR(stats.contractValue)}</div>
              <div className="exec-label">Nilai Kontrak</div>
              <div className="exec-sub">{stats.activeEngagements} engagement aktif</div>
            </Link>
            <Link
              href="/dashboard/accounting"
              className={`exec-card ${stats.trialBalanced === false ? "exec-bad" : stats.trialBalanced == null ? "exec-warn" : ""}`}
            >
              <div className="exec-val">
                {stats.trialBalanced == null ? "Belum ada jurnal" : stats.trialBalanced ? "Seimbang ✓" : "TIDAK seimbang ✗"}
              </div>
              <div className="exec-label">Trial Balance</div>
              <div className="exec-sub">double-entry • IFRS-conceptual</div>
            </Link>
            <Link
              href="/dashboard/ai-quality"
              className={`exec-card ${stats.zeroScore != null && stats.zeroScore < 80 ? "exec-bad" : stats.zeroScore != null && stats.zeroScore < 95 ? "exec-warn" : ""}`}
            >
              <div className="exec-val">{stats.zeroScore == null ? "Belum audit" : stats.zeroScore}</div>
              <div className="exec-label">Zero Error Score</div>
              <div className="exec-sub">{stats.openFindings} temuan terbuka • target 100</div>
            </Link>
          </div>

          {/* ===== ACTION CENTER ===== */}
          {actions.length > 0 ? (
            <div className="action-center">
              <h3>🚨 Action Center — perlu ditindaklanjuti</h3>
              <div className="action-list">
                {actions.map((a) => (
                  <Link key={a.label} href={a.href} className={`action-item ${a.critical ? "action-critical" : ""}`}>
                    {a.critical ? "⚠" : "•"} {a.label}
                  </Link>
                ))}
              </div>
            </div>
          ) : (
            <div className="action-empty">✅ Tidak ada aksi tertunda — semua indikator dalam batas aman.</div>
          )}

          {/* ===== LAYANAN INTI (S1–S3) ===== */}
          <div className="domain-h">🧭 Layanan Inti — Klarifikasi • Mediasi • Data</div>
          <div className="grid grid-3">
            <Link href="/dashboard/klarifikasi" className="card" style={{ textDecoration: "none", ...(stats.rfiOverdue || stats.rfiNoResponse ? { border: "2px solid #f59e0b" } : {}) }}>
              <div style={{ fontSize: 24 }}>🔍</div>
              <div className="kpi">{stats.rfiOpen}</div>
              <div className="kpi-label">RFI Terbuka (S1)</div>
              <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 4 }}>
                {stats.rfiOverdue ? `${stats.rfiOverdue} lewat tenggat` : "tenggat aman"}
                {stats.rfiNoResponse ? ` • ${stats.rfiNoResponse} SLA respons` : " • SLA respons aman"}
              </div>
            </Link>
            <Link href="/dashboard/mediasi" className="card" style={{ textDecoration: "none", ...(stats.medOverdue || stats.medNoCoi ? { border: "2px solid #f59e0b" } : {}) }}>
              <div style={{ fontSize: 24 }}>🕊️</div>
              <div className="kpi">{stats.medOpen}</div>
              <div className="kpi-label">Mediasi Berjalan (S2)</div>
              <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 4 }}>
                {stats.medOverdue ? `${stats.medOverdue} lewat SLA 30 hari` : "SLA aman"}
                {stats.medNoCoi ? ` • ${stats.medNoCoi} tanpa COI` : ""}
              </div>
            </Link>
            <Link href="/dashboard/dokumen" className="card" style={{ textDecoration: "none" }}>
              <div style={{ fontSize: 24 }}>🗂️</div>
              <div className="kpi">{stats.cdeDocs}</div>
              <div className="kpi-label">Dokumen di CDE (S3)</div>
              <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 4 }}>single source of truth • ISO 19650</div>
            </Link>
          </div>

          {/* ===== KEPATUHAN & TATA KELOLA ===== */}
          <div className="domain-h">⚖️ Kepatuhan &amp; Tata Kelola</div>
          <div className="grid grid-3">
            <Link href="/dashboard/coi" className="card" style={{ textDecoration: "none", ...(stats.coiExpired ? { border: "2px solid #dc2626" } : {}) }}>
              <div style={{ fontSize: 24 }}>🛡️</div>
              <div className="kpi">{stats.coiActive}</div>
              <div className="kpi-label">Deklarasi COI Aktif</div>
              <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 4 }}>
                {stats.coiExpired ? `${stats.coiExpired} kedaluwarsa` : "tidak ada yg kedaluwarsa"}
                {stats.coiExpiring ? ` • ${stats.coiExpiring} ≤30 hari` : ""}
              </div>
            </Link>
            <Link href="/dashboard/pengaduan" className="card" style={{ textDecoration: "none", ...(stats.reportsAging ? { border: "2px solid #f59e0b" } : {}) }}>
              <div style={{ fontSize: 24 }}>📢</div>
              <div className="kpi">{stats.reportsOpen}</div>
              <div className="kpi-label">Pengaduan Terbuka</div>
              <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 4 }}>
                {stats.reportsAging ? `${stats.reportsAging} aging ≥14 hari` : "dalam SLA penanganan"}
              </div>
            </Link>
            <Link href="/dashboard/kepatuhan" className="card" style={{ textDecoration: "none", ...(stats.obligationsLate ? { border: "2px solid #dc2626" } : {}) }}>
              <div style={{ fontSize: 24 }}>⚖️</div>
              <div className="kpi">{stats.obligationsDue}</div>
              <div className="kpi-label">Kewajiban Jatuh Tempo ≤7 Hari</div>
              <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 4 }}>
                {stats.obligationsLate ? `${stats.obligationsLate} TERLAMBAT` : "tidak ada keterlambatan"}
              </div>
            </Link>
          </div>

          {/* ===== RISK & COST ===== */}
          <div className="domain-h">🧭 Risk Register &amp; Cost Engineering</div>
          <div className="grid grid-2">
            <Link href="/dashboard/risiko" className="card" style={{ textDecoration: "none", ...(stats.riskKritis ? { border: "2px solid #dc2626" } : {}) }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <div>
                  <div className="kpi">{stats.riskOpen}</div>
                  <div className="kpi-label">Risiko Terbuka (ISO 31000)</div>
                  <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 4 }}>
                    {stats.riskKritis ? `${stats.riskKritis} KRITIS (skor ≥15)` : "tidak ada skor kritis"}
                  </div>
                </div>
                <div style={{ fontSize: 30 }}>🧭</div>
              </div>
            </Link>
            <Link href="/dashboard/cost" className="card" style={{ textDecoration: "none" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <div>
                  <div className="kpi">{stats.costRab ? Math.round((stats.costActual / stats.costRab) * 100) : 0}%</div>
                  <div className="kpi-label">Realisasi BOQ terhadap RAB</div>
                  <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 4 }}>
                    {stats.costActual > stats.costCommitted && stats.costCommitted > 0
                      ? "⚠ aktual melampaui komitmen"
                      : "dalam batas komitmen"}
                  </div>
                </div>
                <div style={{ fontSize: 30 }}>💰</div>
              </div>
            </Link>
          </div>

          {/* ===== SALES & KLIEN ===== */}
          <div className="domain-h">📈 Sales &amp; Klien</div>
          <div className="grid grid-3">
            {salesCards.map((c) => (
              <Link href={c.href} className="card" key={c.label} style={{ textDecoration: "none" }}>
                <div style={{ fontSize: 24 }}>{c.icon}</div>
                <div className="kpi">{c.value}</div>
                <div className="kpi-label">{c.label}</div>
                <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 4 }}>{c.sub}</div>
              </Link>
            ))}
          </div>

          {/* ===== FINANCE & RISIKO ===== */}
          <div className="domain-h">💵 Finance &amp; Risiko</div>
          <div className="grid grid-3">
            {financeCards.map((c) => (
              <Link href={c.href} className="card" key={c.label} style={{ textDecoration: "none" }}>
                <div style={{ fontSize: 24 }}>{c.icon}</div>
                <div className="kpi">{c.value}</div>
                <div className="kpi-label">{c.label}</div>
                <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 4 }}>{c.sub}</div>
              </Link>
            ))}
          </div>

          {/* ===== OPERASI & ORANG ===== */}
          <div className="domain-h">⚙️ Operasi &amp; Orang</div>
          <div className="grid grid-3">
            {opsCards.map((c) => (
              <Link
                href={c.href}
                className="card"
                key={c.label}
                style={{ textDecoration: "none", ...(c.warn ? { border: "2px solid #f59e0b" } : {}) }}
              >
                <div style={{ fontSize: 24 }}>{c.icon}</div>
                <div className="kpi">{c.value}</div>
                <div className="kpi-label">{c.label}</div>
                <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 4 }}>{c.sub}</div>
              </Link>
            ))}
          </div>
        </>
      )}
    </>
  );
}
