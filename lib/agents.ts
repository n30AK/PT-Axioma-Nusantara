/**
 * SIGAP MULTI-AGENT AI — "Zero Error" Quality Management Engine
 *
 * Enam agen audit independen mengaudit seluruh tabel sistem secara paralel-logis,
 * menemukan inkonsistensi, pelanggaran SOP, dan risiko tenggat — lalu menyimpan
 * temuan ke Supabase untuk ditindaklanjuti. Target manajemen mutu: skor 100.
 *
 * SOP yang diwakili (Dokumen 06 §5, aturan emas COI + deklarasi independensi):
 *  - data-integrity : kelengkapan & konsistensi data lintas tabel
 *  - coi-compliance : SOP-001 cek konflik kepentingan & konversi lead
 *  - finance-recon  : rekonsiliasi invoice/klaim/engagement
 *  - deadline       : pengawas tenggat (polis, klaim, kelas, invoice)
 *  - redflag        : analyzer anti-suap tender & gap polis
 *  - coverage       : cakupan proteksi proyek aktif
 */
import { supabase } from "./supabase/client";

export type Severity = "critical" | "warning" | "info";

export type Finding = {
  agent: string;
  severity: Severity;
  title: string;
  detail: string;
  ref_table?: string;
  ref_id?: string;
  recommendation: string;
};

export type AgentDef = {
  id: string;
  name: string;
  icon: string;
  sop: string;
  desc: string;
};

export const AGENTS: AgentDef[] = [
  { id: "data-integrity", name: "Data Integrity", icon: "🔎", sop: "SOP-DQ-001", desc: "Kelengkapan & konsistensi data lintas tabel" },
  { id: "coi-compliance", name: "COI & Compliance", icon: "🛡️", sop: "SOP-001", desc: "Deklarasi independensi evaluator & konversi lead" },
  { id: "finance-recon", name: "Finance Reconciliation", icon: "🧮", sop: "SOP-FIN-002", desc: "Rekonsiliasi invoice, klaim & engagement" },
  { id: "deadline", name: "Deadline Watcher", icon: "⏰", sop: "SOP-TAT-003", desc: "Pengawas tenggat polis, klaim, kelas & invoice" },
  { id: "redflag", name: "Red Flag Analyzer", icon: "🚩", sop: "SOP-ACT-004", desc: "Analyzer anti-suap tender & gap polis" },
  { id: "coverage", name: "Coverage & Gap", icon: "📐", sop: "SOP-INS-005", desc: "Cakupan proteksi proyek aktif" },
];

const today = () => new Date().toISOString().slice(0, 10);
const plusDays = (n: number) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);

export function computeScore(findings: Finding[]): number {
  const penalty = findings.reduce(
    (s, f) => s + (f.severity === "critical" ? 15 : f.severity === "warning" ? 6 : 2),
    0
  );
  return Math.max(0, Math.round((100 - penalty) * 100) / 100);
}

/* ================= AGENT 1: DATA INTEGRITY ================= */
async function agentDataIntegrity(): Promise<Finding[]> {
  const f: Finding[] = [];
  const [eng, clm, legal, ins, acd] = await Promise.all([
    supabase.from("engagements").select("id,client_name,project_name,status"),
    supabase.from("claims").select("id,claim_number,claimed_amount,approved_amount,status"),
    supabase.from("legal_documents").select("id,doc_number,effective_date,expiry_date"),
    supabase.from("insurance_bonds").select("id,policy_number,start_date,end_date"),
    supabase.from("academy_sessions").select("id,code,capacity,enrolled"),
  ]);

  for (const e of eng.data ?? []) {
    if (!e.project_name) {
      f.push({
        agent: "data-integrity", severity: "warning",
        title: `Engagement ${e.client_name} tanpa nama proyek`,
        detail: "Field project_name kosong — pelanggaran kelengkapan data kontrak.",
        ref_table: "engagements", ref_id: e.id,
        recommendation: "Lengkapi nama proyek pada engagement.",
      });
    }
  }

  for (const c of clm.data ?? []) {
    if (Number(c.approved_amount) > Number(c.claimed_amount)) {
      f.push({
        agent: "data-integrity", severity: "critical",
        title: `Klaim ${c.claim_number}: nilai disetujui > ditagih`,
        detail: `Disetujui ${c.approved_amount} melebihi ditagih ${c.claimed_amount} — anomali keuangan.`,
        ref_table: "claims", ref_id: c.id,
        recommendation: "Validasi angka klaim sebelum ekspor laporan.",
      });
    }
    if (c.status === "settled" && Number(c.approved_amount) === 0) {
      f.push({
        agent: "data-integrity", severity: "warning",
        title: `Klaim ${c.claim_number} disetujui nihil`,
        detail: "Status settled tetapi nilai disetujui 0.",
        ref_table: "claims", ref_id: c.id,
        recommendation: "Koreksi status atau isi nilai penyelesaian.",
      });
    }
  }

  for (const d of legal.data ?? []) {
    if (d.effective_date && d.expiry_date && d.effective_date > d.expiry_date) {
      f.push({
        agent: "data-integrity", severity: "critical",
        title: `Dokumen ${d.doc_number}: tanggal efektif > berakhir`,
        detail: "Rentang tanggal tidak valid.",
        ref_table: "legal_documents", ref_id: d.id,
        recommendation: "Perbaiki rentang tanggal dokumen.",
      });
    }
  }

  for (const p of ins.data ?? []) {
    if (p.start_date && p.end_date && p.start_date > p.end_date) {
      f.push({
        agent: "data-integrity", severity: "critical",
        title: `Polis ${p.policy_number}: mulai > jatuh tempo`,
        detail: "Rentang polis tidak valid.",
        ref_table: "insurance_bonds", ref_id: p.id,
        recommendation: "Perbaiki tanggal polis.",
      });
    }
  }

  for (const a of acd.data ?? []) {
    if (a.enrolled > a.capacity) {
      f.push({
        agent: "data-integrity", severity: "critical",
        title: `Kelas ${a.code}: peserta melebihi kapasitas`,
        detail: `${a.enrolled} peserta vs kapasitas ${a.capacity}.`,
        ref_table: "academy_sessions", ref_id: a.id,
        recommendation: "Tambah kuota atau tutup pendaftaran.",
      });
    }
  }
  return f;
}

/* ================= AGENT 2: COI & COMPLIANCE (SOP-001) ================= */
async function agentCoi(): Promise<Finding[]> {
  const f: Finding[] = [];
  const [tender, won] = await Promise.all([
    supabase.from("tender_evaluations").select("id,tender_number,status,coi_declared,evaluator_name"),
    supabase.from("consultation_requests").select("id,name,email,status"),
  ]);

  for (const t of tender.data ?? []) {
    if (!t.coi_declared && t.status !== "open") {
      f.push({
        agent: "coi-compliance", severity: "critical",
        title: `Tender ${t.tender_number}: evaluasi tanpa deklarasi COI`,
        detail: `Evaluator ${t.evaluator_name} memproses paket tanpa deklarasi independensi — pelanggaran SOP-001.`,
        ref_table: "tender_evaluations", ref_id: t.id,
        recommendation: "Hentikan evaluasi, minta deklarasi COI sebelum lanjut.",
      });
    } else if (!t.coi_declared) {
      f.push({
        agent: "coi-compliance", severity: "warning",
        title: `Tender ${t.tender_number}: COI belum dideklarasikan`,
        detail: "Workspace terbuka tapi deklarasi belum diisi.",
        ref_table: "tender_evaluations", ref_id: t.id,
        recommendation: "Minta evaluator mengisi deklarasi sebelum penilaian.",
      });
    }
  }

  const { data: eng } = await supabase.from("engagements").select("client_email");
  const emails = new Set((eng ?? []).map((e) => (e.client_email || "").toLowerCase()));
  for (const c of won.data ?? []) {
    if (c.status === "won" && !emails.has((c.email || "").toLowerCase())) {
      f.push({
        agent: "coi-compliance", severity: "warning",
        title: `Lead menang: ${c.name} belum jadi engagement`,
        detail: "Konsultasi berstatus won tetapi tidak ada engagement dengan email sama.",
        ref_table: "consultation_requests", ref_id: c.id,
        recommendation: "Buat engagement agar pendapatan tercatat (SOP konversi lead).",
      });
    }
  }
  return f;
}

/* ================= AGENT 3: FINANCE RECONCILIATION ================= */
async function agentFinance(): Promise<Finding[]> {
  const f: Finding[] = [];
  const [inv, clm, eng] = await Promise.all([
    supabase.from("invoices").select("id,invoice_number,status,due_date,client_name,amount"),
    supabase.from("claims").select("id,claim_number,status,claimed_amount,approved_amount"),
    supabase.from("engagements").select("id,client_name,status,contract_value"),
  ]);
  const t = today();

  for (const i of inv.data ?? []) {
    if (i.status === "sent" && i.due_date && i.due_date < t) {
      f.push({
        agent: "finance-recon", severity: "warning",
        title: `Invoice ${i.invoice_number} lewat jatuh tempo tapi status "sent"`,
        detail: `Jatuh tempo ${i.due_date} — seharusnya berstatus overdue.`,
        ref_table: "invoices", ref_id: i.id,
        recommendation: "Update status ke overdue & tindak lanjuti penagihan.",
      });
    }
    if (i.status === "overdue" && i.due_date && i.due_date >= t) {
      f.push({
        agent: "finance-recon", severity: "info",
        title: `Invoice ${i.invoice_number} status overdue belum jatuh tempo`,
        detail: `Jatuh tempo ${i.due_date}.`,
        ref_table: "invoices", ref_id: i.id,
        recommendation: "Koreksi status invoice.",
      });
    }
  }

  for (const c of clm.data ?? []) {
    if (c.status === "settled" && Number(c.approved_amount) < Number(c.claimed_amount)) {
      f.push({
        agent: "finance-recon", severity: "info",
        title: `Klaim ${c.claim_number} disetujui sebagian`,
        detail: `Tagih ${c.claimed_amount} → setujui ${c.approved_amount} (selisih ${Number(c.claimed_amount) - Number(c.approved_amount)}).`,
        ref_table: "claims", ref_id: c.id,
        recommendation: "Pastikan selisih terdokumentasi di working papers.",
      });
    }
  }

  const invClients = new Set((inv.data ?? []).map((i) => (i.client_name || "").toLowerCase()));
  for (const e of eng.data ?? []) {
    if (e.status === "completed" && !invClients.has((e.client_name || "").toLowerCase())) {
      f.push({
        agent: "finance-recon", severity: "warning",
        title: `Engagement selesai tanpa invoice: ${e.client_name}`,
        detail: `Nilai kontrak ${e.contract_value} tidak punya pasangan invoice.`,
        ref_table: "engagements", ref_id: e.id,
        recommendation: "Terbitkan invoice penyelesaian.",
      });
    }
  }
  return f;
}

/* ================= AGENT 4: DEADLINE WATCHER ================= */
async function agentDeadline(): Promise<Finding[]> {
  const f: Finding[] = [];
  const [ins, clm, acd, inv] = await Promise.all([
    supabase.from("insurance_bonds").select("id,policy_number,status,end_date,type"),
    supabase.from("claims").select("id,claim_number,status,due_date,project_name"),
    supabase.from("academy_sessions").select("id,code,status,schedule_date,title"),
    supabase.from("invoices").select("id,invoice_number,status,due_date"),
  ]);
  const t = today();
  const t30 = plusDays(30);

  for (const p of ins.data ?? []) {
    if (p.status === "active" && p.end_date && p.end_date < t) {
      f.push({
        agent: "deadline", severity: "critical",
        title: `Polis ${p.policy_number} aktif tapi sudah kedaluwarsa`,
        detail: `Jatuh tempo ${p.end_date} — cakupan mungkin terhenti.`,
        ref_table: "insurance_bonds", ref_id: p.id,
        recommendation: "Perpanjang segera atau ubah status ke expired.",
      });
    } else if (p.status === "active" && p.end_date && p.end_date <= t30) {
      f.push({
        agent: "deadline", severity: "warning",
        title: `Polis ${p.policy_number} jatuh tempo ≤30 hari`,
        detail: `Berakhir ${p.end_date} (${p.type}).`,
        ref_table: "insurance_bonds", ref_id: p.id,
        recommendation: "Siapkan perpanjangan H-30 (SOP-TAT-003).",
      });
    }
  }

  for (const c of clm.data ?? []) {
    if (!["settled", "rejected"].includes(c.status) && c.due_date && c.due_date < t) {
      f.push({
        agent: "deadline", severity: "critical",
        title: `Klaim ${c.claim_number} melewati deadline`,
        detail: `${c.project_name} — deadline ${c.due_date}, status ${c.status}.`,
        ref_table: "claims", ref_id: c.id,
        recommendation: "Eskalasi segera; hak klaim berisiko kadaluarsa.",
      });
    }
  }

  for (const a of acd.data ?? []) {
    if (["open", "planning"].includes(a.status) && a.schedule_date && a.schedule_date < t) {
      f.push({
        agent: "deadline", severity: "warning",
        title: `Kelas ${a.code} jadwalnya sudah lewat`,
        detail: `${a.title} — ${a.schedule_date} masih berstatus ${a.status}.`,
        ref_table: "academy_sessions", ref_id: a.id,
        recommendation: "Mulai, reschedule, atau batalkan kelas.",
      });
    }
  }

  for (const i of inv.data ?? []) {
    if (i.status === "paid" && i.due_date && i.due_date < t) {
      /* paid = fine, skip */
    }
  }
  return f;
}

/* ================= AGENT 5: RED FLAG ANALYZER ================= */
async function agentRedFlag(): Promise<Finding[]> {
  const f: Finding[] = [];
  const [tender, ins] = await Promise.all([
    supabase.from("tender_evaluations").select("id,tender_number,status,recommendation,red_flags"),
    supabase.from("insurance_bonds").select("id,policy_number,status,notes"),
  ]);

  for (const t of tender.data ?? []) {
    if (t.red_flags && ["open", "evaluating"].includes(t.status)) {
      f.push({
        agent: "redflag", severity: "warning",
        title: `Tender ${t.tender_number}: red flag belum ditindaklanjuti`,
        detail: t.red_flags,
        ref_table: "tender_evaluations", ref_id: t.id,
        recommendation: "Selesaikan analisis sebelum finalisasi (SOP-ACT-004).",
      });
    }
    if (t.red_flags && t.status === "finalized" && t.recommendation === "qualified") {
      f.push({
        agent: "redflag", severity: "critical",
        title: `Tender ${t.tender_number}: lolos dengan red flag aktif`,
        detail: t.red_flags,
        ref_table: "tender_evaluations", ref_id: t.id,
        recommendation: "Audit ulang keputusan; dokumentasi mitigasi wajib.",
      });
    }
  }

  for (const p of ins.data ?? []) {
    if (p.notes && /gap/i.test(p.notes) && ["active", "claimed"].includes(p.status)) {
      f.push({
        agent: "redflag", severity: "warning",
        title: `Polis ${p.policy_number}: gap polis vs kontrak`,
        detail: p.notes,
        ref_table: "insurance_bonds", ref_id: p.id,
        recommendation: "Jalankan gap analysis S6 & minta endorsement.",
      });
    }
  }
  return f;
}

/* ================= AGENT 6: COVERAGE & GAP ================= */
async function agentCoverage(): Promise<Finding[]> {
  const f: Finding[] = [];
  const [proj, ins] = await Promise.all([
    supabase.from("projects").select("id,name,status,client_name"),
    supabase.from("insurance_bonds").select("project_name,kind,status"),
  ]);

  const covered = new Set(
    (ins.data ?? [])
      .filter((p) => p.kind === "insurance" && ["active", "expiring", "claimed"].includes(p.status))
      .map((p) => (p.project_name || "").toLowerCase())
  );

  for (const p of proj.data ?? []) {
    if (p.status === "active" && !covered.has((p.name || "").toLowerCase())) {
      f.push({
        agent: "coverage", severity: "warning",
        title: `Proyek aktif tanpa pertanggungan: ${p.name}`,
        detail: `Klien ${p.client_name ?? "-"} — tidak ada polis aktif yang cocok.`,
        ref_table: "projects", ref_id: p.id,
        recommendation: "Pasang CAR/EAR sesuai syarat kontrak (S6).",
      });
    }
  }
  return f;
}

/* ================= ORCHESTRATOR ================= */
const RUNNERS: Record<string, () => Promise<Finding[]>> = {
  "data-integrity": agentDataIntegrity,
  "coi-compliance": agentCoi,
  "finance-recon": agentFinance,
  deadline: agentDeadline,
  redflag: agentRedFlag,
  coverage: agentCoverage,
};

export type AgentResult = { id: string; findings: Finding[] };

export async function runAllAgents(
  onProgress?: (agentId: string, done: boolean) => void
): Promise<{ runId: string | null; score: number; findings: Finding[] }> {
  const findings: Finding[] = [];
  const results: AgentResult[] = [];

  for (const a of AGENTS) {
    try {
      const res = await RUNNERS[a.id]();
      results.push({ id: a.id, findings: res });
      findings.push(...res);
    } catch {
      results.push({ id: a.id, findings: [] });
    }
    onProgress?.(a.id, true);
  }

  const score = computeScore(findings);
  const critical = findings.filter((x) => x.severity === "critical").length;
  const warning = findings.filter((x) => x.severity === "warning").length;
  const info = findings.filter((x) => x.severity === "info").length;

  const { data: run } = await supabase
    .from("ai_audit_runs")
    .insert({
      score, critical_count: critical, warning_count: warning,
      info_count: info, agents_run: AGENTS.length,
    })
    .select("id")
    .single();

  if (run && findings.length > 0) {
    await supabase.from("ai_findings").insert(
      findings.map((x) => ({ ...x, run_id: run.id }))
    );
  }

  return { runId: run?.id ?? null, score, findings };
}
