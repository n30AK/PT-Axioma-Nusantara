"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { AGENTS, runAllAgents, type Finding, type Severity } from "@/lib/agents";
import { formatDate } from "@/lib/format";
import EnterpriseModal, { F } from "@/components/enterprise/EnterpriseModal";

type Run = {
  id: string; score: number; critical_count: number; warning_count: number;
  info_count: number; agents_run: number; created_at: string;
  scope: string | null; triggered_by: string | null;
};
type FindingRow = Finding & {
  id: string; resolved: boolean; created_at: string;
  root_cause: string | null; remediation_notes: string | null;
  assignee: string | null; due_date: string | null; verified: boolean;
};

const SEV_META: Record<Severity, { label: string; cls: string; weight: number }> = {
  critical: { label: "KRITIS", cls: "pill-red", weight: 15 },
  warning: { label: "PERINGATAN", cls: "pill-amber", weight: 6 },
  info: { label: "INFO", cls: "pill-blue", weight: 2 },
};

function scoreColor(s: number) {
  if (s >= 95) return "#047857";
  if (s >= 80) return "#b45309";
  return "#dc2626";
}
function scoreLabel(s: number) {
  if (s >= 100) return "ZERO ERROR ✅";
  if (s >= 95) return "Hampir Sempurna";
  if (s >= 80) return "Perlu Perbaikan";
  return "Risiko Tinggi";
}

export default function AiQualityPage() {
  const [runs, setRuns] = useState<Run[]>([]);
  const [findings, setFindings] = useState<FindingRow[]>([]);
  const [running, setRunning] = useState(false);
  const [activeAgent, setActiveAgent] = useState<string | null>(null);
  const [agentDone, setAgentDone] = useState<Record<string, boolean>>({});
  const [lastScore, setLastScore] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | Severity | "open">("all");
  const [editing, setEditing] = useState<FindingRow | null>(null);
  const [form, setForm] = useState({
    root_cause: "", remediation_notes: "", assignee: "", due_date: "", verified: false,
  });
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    const [r, f] = await Promise.all([
      supabase.from("ai_audit_runs").select("*").order("created_at", { ascending: false }).limit(10),
      supabase.from("ai_findings").select("*").order("created_at", { ascending: false }).limit(200),
    ]);
    setRuns(r.data ?? []);
    setFindings(f.data ?? []);
    if ((r.data ?? []).length > 0) setLastScore(Number(r.data![0].score));
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const run = async () => {
    setRunning(true);
    setAgentDone({});
    setActiveAgent(null);
    const res = await runAllAgents((id) => {
      setActiveAgent(id);
      setAgentDone((p) => ({ ...p, [id]: true }));
    });
    setLastScore(res.score);
    setActiveAgent(null);
    await load();
    setRunning(false);
  };

  const toggleResolved = async (f: FindingRow) => {
    await supabase.from("ai_findings").update({ resolved: !f.resolved }).eq("id", f.id);
    load();
  };

  const openCapa = (f: FindingRow) => {
    setEditing(f);
    setForm({
      root_cause: f.root_cause ?? "", remediation_notes: f.remediation_notes ?? "",
      assignee: f.assignee ?? "", due_date: f.due_date ?? "", verified: f.verified ?? false,
    });
    setError("");
  };

  const saveCapa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (form.verified && !form.remediation_notes.trim()) {
      setError("Verifikasi menuntut bukti remediasi — isi catatan remediasi.");
      return;
    }
    const { error: err } = await supabase.from("ai_findings").update({
      root_cause: form.root_cause.trim() || null,
      remediation_notes: form.remediation_notes.trim() || null,
      assignee: form.assignee.trim() || null,
      due_date: form.due_date || null,
      verified: form.verified,
      resolved: form.verified ? true : editing.resolved,
    }).eq("id", editing.id);
    if (err) { setError(err.message); return; }
    setEditing(null);
    load();
  };

  const openFindings = findings.filter((f) => !f.resolved);
  const shown = findings.filter((f) =>
    filter === "all" ? true : filter === "open" ? !f.resolved : f.severity === filter
  );
  const latest = runs[0];
  const score = lastScore;

  return (
    <>
      <h1>Zero Error Console — Multi-Agent AI</h1>
      <p className="desc">
        Sistem manajemen mutu berbasis 6 agen audit independen (SOP-DQ-001 s/d SOP-INS-005).
        Setiap temuan ditangani dengan siklus <strong>CAPA</strong> (Corrective & Preventive Action):
        akar penyebab → remediasi → verifikasi.
      </p>

      {/* ===== SCORE BOARD ===== */}
      <div className="qe-board">
        <div className="qe-score" style={{ borderColor: score == null ? "var(--border)" : scoreColor(score) }}>
          <span className="qe-score-num" style={{ color: score == null ? "var(--muted)" : scoreColor(score) }}>
            {score == null ? "—" : score}
          </span>
          <span className="qe-score-label">
            {score == null ? "Belum diaudit" : scoreLabel(score)}
          </span>
          {latest && (
            <span className="qe-score-sub">
              Audit terakhir {formatDate(latest.created_at)} • {latest.critical_count} kritis •{" "}
              {latest.warning_count} peringatan • {latest.info_count} info
            </span>
          )}
        </div>

        <div className="qe-agents">
          {AGENTS.map((a) => {
            const done = agentDone[a.id];
            const isActive = activeAgent === a.id;
            const count = openFindings.filter((f) => f.agent === a.id).length;
            return (
              <div key={a.id} className={`qe-agent ${isActive ? "qe-agent-active" : ""} ${done ? "qe-agent-done" : ""}`}>
                <span className="qe-agent-icon">{a.icon}</span>
                <div>
                  <strong>{a.name}</strong>
                  <small>{a.sop} • {a.desc}</small>
                </div>
                <span className={`pill ${done ? (count ? "pill-amber" : "pill-green") : "pill-gray"}`}>
                  {isActive ? "berjalan…" : done ? (count ? `${count} temuan` : "bersih") : "siap"}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div style={{ display: "flex", gap: 12, alignItems: "center", margin: "22px 0 18px", flexWrap: "wrap" }}>
        <button className="btn btn-uppercase" onClick={run} disabled={running}>
          {running ? "🤖 Audit berjalan…" : "▶ Jalankan Audit Multi-Agent"}
        </button>
        <span style={{ color: "var(--muted)", fontSize: 14 }}>
          {running
            ? "Enam agen sedang mengaudit seluruh tabel…"
            : `${openFindings.length} temuan terbuka dari ${findings.length} total`}
        </span>
        <span style={{ flex: 1 }} />
        <select value={filter} onChange={(e) => setFilter(e.target.value as any)} style={{ width: "auto" }}>
          <option value="all">Semua temuan</option>
          <option value="open">Terbuka saja</option>
          <option value="critical">Kritis</option>
          <option value="warning">Peringatan</option>
          <option value="info">Info</option>
        </select>
      </div>

      {/* ===== PDCA STRIP ===== */}
      <div className="qe-pdca">
        <div><strong>PLAN</strong><span>6 SOP terotomasi menjadi agen audit</span></div>
        <div><strong>DO</strong><span>Audit dijalankan satu klik ke seluruh tabel</span></div>
        <div><strong>CHECK</strong><span>Temuan berbobot: kritis −15, peringatan −6, info −2</span></div>
        <div><strong>ACT</strong><span>CAPA: akar penyebab → remediasi → verifikasi</span></div>
      </div>

      {/* ===== FINDINGS ===== */}
      {loading ? (
        <p className="loading">Memuat riwayat audit…</p>
      ) : shown.length === 0 ? (
        <p className="empty">
          {findings.length === 0
            ? "Belum ada audit. Tekan “Jalankan Audit Multi-Agent” untuk memulai."
            : "Tidak ada temuan pada filter ini — sistem bersih."}
        </p>
      ) : (
        <div className="grid" style={{ gap: 12 }}>
          {shown.map((f) => {
            const agent = AGENTS.find((a) => a.id === f.agent);
            return (
              <div
                key={f.id}
                className="card"
                style={{
                  opacity: f.resolved ? 0.55 : 1,
                  borderLeft: `4px solid ${f.severity === "critical" ? "#dc2626" : f.severity === "warning" ? "#f59e0b" : "#3b82f6"}`,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                  <strong style={{ textDecoration: f.resolved ? "line-through" : "none" }}>
                    {f.title}
                  </strong>
                  <span style={{ display: "flex", gap: 6 }}>
                    <span className={`pill ${SEV_META[f.severity as Severity].cls}`}>
                      {SEV_META[f.severity as Severity].label}
                    </span>
                    <span className="pill pill-gray">{agent ? `${agent.icon} ${agent.name}` : f.agent}</span>
                    {f.verified && <span className="pill pill-green">Terverifikasi</span>}
                  </span>
                </div>
                <p style={{ marginTop: 6, color: "var(--muted)", fontSize: 14.5 }}>{f.detail}</p>
                <p style={{ marginTop: 6, fontSize: 14 }}>
                  <strong>💡 Tindakan:</strong> {f.recommendation}
                </p>
                {f.root_cause && (
                  <p style={{ marginTop: 4, fontSize: 13.5, color: "var(--muted)" }}>
                    <strong>Akar penyebab:</strong> {f.root_cause}
                    {f.assignee && <> · 👤 {f.assignee}</>}
                    {f.due_date && <> · 📅 {f.due_date}</>}
                  </p>
                )}
                <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                  <button
                    className={`btn btn-sm ${f.resolved ? "btn-outline" : ""}`}
                    onClick={() => toggleResolved(f)}
                  >
                    {f.resolved ? "↺ Buka Kembali" : "✓ Tandai Selesai"}
                  </button>
                  <button className="btn btn-sm btn-outline" onClick={() => openCapa(f)}>
                    Form CAPA
                  </button>
                  <span style={{ fontSize: 13, color: "var(--muted)", alignSelf: "center" }}>
                    {formatDate(f.created_at)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ===== CAPA MODAL ===== */}
      <EnterpriseModal
        open={!!editing}
        title="CAPA Temuan — Corrective & Preventive Action"
        standard="ISO 9001 §10.2 — akar penyebab, tindakan korektif/pencegahan, dan verifikasi keefektifan."
        onClose={() => setEditing(null)}
        onSubmit={saveCapa}
        submitLabel="Simpan CAPA"
        error={error}
        sections={[
          {
            title: "Temuan Audit",
            fields: (
              <>
                <F label="Judul" span={2}><input value={editing?.title ?? ""} disabled /></F>
                <F label="Agen Auditor" hint="SOP sumber temuan.">
                  <input value={editing ? `${AGENTS.find((a) => a.id === editing.agent)?.name ?? editing.agent} (${editing.agent})` : ""} disabled />
                </F>
                <F label="Severity">
                  <input value={editing ? SEV_META[editing.severity as Severity].label : ""} disabled />
                </F>
                <F label="Detail" span={2}><textarea rows={3} value={editing?.detail ?? ""} disabled /></F>
                <F label="Rekomendasi" span={2}><textarea rows={2} value={editing?.recommendation ?? ""} disabled /></F>
              </>
            ),
          },
          {
            title: "Akar Penyebab & Remedi",
            hint: "Analisis 5-Whys atau diagram sebab-akar untuk temuan kritis.",
            fields: (
              <>
                <F label="Akar Penyebab (Root Cause)" span={2}>
                  <textarea rows={2} value={form.root_cause} onChange={(e) => setForm({ ...form, root_cause: e.target.value })} placeholder="mis. Tidak ada validasi server-side pada kolom X…" />
                </F>
                <F label="Tindakan Korektif & Pencegahan" span={2}>
                  <textarea rows={3} value={form.remediation_notes} onChange={(e) => setForm({ ...form, remediation_notes: e.target.value })} placeholder="mis. Tambah constraint CHECK + unit test regresi…" />
                </F>
              </>
            ),
          },
          {
            title: "Penugasan & Verifikasi",
            hint: "Temuan hanya ditutup setelah verifikasi keefektan tercatat.",
            fields: (
              <>
                <F label="Penanggung Jawab">
                  <input value={form.assignee} onChange={(e) => setForm({ ...form, assignee: e.target.value })} placeholder="mis. Tim QA" />
                </F>
                <F label="Tenggat Perbaikan">
                  <input type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} />
                </F>
                <F label="Status Verifikasi" hint="Centang bila bukti keefektan sudah diperiksa.">
                  <select value={form.verified ? "1" : "0"} onChange={(e) => setForm({ ...form, verified: e.target.value === "1" })}>
                    <option value="0">Belum diverifikasi</option>
                    <option value="1">Terverifikasi — tutup temuan</option>
                  </select>
                </F>
                <F label="Skor Dampak" hint="Penalti temuan pada skor audit.">
                  <div className="ent-computed">
                    {editing ? `−${SEV_META[editing.severity as Severity].weight} poin` : "—"}
                  </div>
                </F>
              </>
            ),
          },
        ]}
      />

      {/* ===== RUN HISTORY ===== */}
      {runs.length > 0 && (
        <div style={{ marginTop: 36 }}>
          <h2 style={{ fontSize: 20, color: "var(--navy)", marginBottom: 12 }}>Riwayat Audit</h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Waktu</th><th>Skor</th><th>Kritis</th><th>Peringatan</th><th>Info</th><th>Agen</th></tr>
              </thead>
              <tbody>
                {runs.map((r) => (
                  <tr key={r.id}>
                    <td>{formatDate(r.created_at)}</td>
                    <td><strong style={{ color: scoreColor(Number(r.score)) }}>{Number(r.score)}</strong></td>
                    <td>{r.critical_count}</td><td>{r.warning_count}</td><td>{r.info_count}</td>
                    <td>{r.agents_run}/6</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}
