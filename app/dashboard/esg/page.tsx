"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import EnterpriseModal, { F } from "@/components/enterprise/EnterpriseModal";

type Metric = {
  id: string; project_name: string; category: string; indicator: string;
  unit: string | null; target: number; actual: number; period: string;
  status: string; certification: string | null; notes: string | null;
  reporting_standard: string | null; assurance: string | null;
  baseline: number | null; data_source: string | null;
};

const empty = {
  project_name: "", category: "environment", indicator: "", unit: "",
  target: "0", actual: "0", period: "2026-Q4", status: "on_track",
  certification: "", notes: "", reporting_standard: "", assurance: "",
  baseline: "", data_source: "",
};

const CAT: Record<string, { l: string; icon: string; cls: string }> = {
  environment: { l: "Lingkungan", icon: "🌱", cls: "pill-green" },
  social: { l: "Sosial", icon: "🤝", cls: "pill-blue" },
  governance: { l: "Tata Kelola", icon: "🏛️", cls: "pill-gray" },
};
const STATUS: Record<string, { l: string; p: string }> = {
  on_track: { l: "Sesuai Target", p: "pill-green" },
  at_risk: { l: "Berisiko", p: "pill-amber" },
  off_track: { l: "Meleset", p: "pill-red" },
};
const STANDARD_LABEL: Record<string, string> = {
  GRI: "GRI Standards", SASB: "SASB", TCFD: "TCFD", ISSB: "ISSB (IFRS S1/S2)",
  SDGs: "UN SDGs", CSRD: "CSRD/ESRS",
};
const ASSURANCE_LABEL: Record<string, string> = {
  none: "Tanpa assurance", internal: "Internal audit", limited: "Limited assurance", reasonable: "Reasonable assurance",
};

export default function DashboardEsg() {
  const [rows, setRows] = useState<Metric[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<any>(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [cat, setCat] = useState("all");

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from("esg_metrics").select("*").order("category").order("project_name");
    setRows(data ?? []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const payload = {
      project_name: form.project_name, category: form.category, indicator: form.indicator,
      unit: form.unit || null, target: Number(form.target) || 0, actual: Number(form.actual) || 0,
      period: form.period, status: form.status,
      certification: form.certification || null, notes: form.notes || null,
      reporting_standard: form.reporting_standard || null,
      assurance: form.assurance || null,
      baseline: form.baseline ? Number(form.baseline) : null,
      data_source: form.data_source || null,
    };
    const res = editing
      ? await supabase.from("esg_metrics").update(payload).eq("id", editing)
      : await supabase.from("esg_metrics").insert(payload);
    if (res.error) setError(res.error.message);
    else { setOpen(false); setEditing(null); setForm(empty); load(); }
  };

  const del = async (id: string) => {
    if (!confirm("Hapus indikator ini?")) return;
    await supabase.from("esg_metrics").delete().eq("id", id);
    load();
  };

  const filtered = rows.filter((r) => cat === "all" || r.category === cat);
  const onTrack = rows.filter((r) => r.status === "on_track").length;
  const risk = rows.filter((r) => r.status !== "on_track").length;
  const score = rows.length ? Math.round((onTrack / rows.length) * 100) : 100;

  const tTarget = Number(form.target) || 0;
  const tActual = Number(form.actual) || 0;
  const tPct = tTarget ? Math.round((tActual / tTarget) * 100) : 100;

  return (
    <>
      <h1>ESG &amp; Sustainability Dashboard</h1>
      <p className="desc">
        Modul S11 — indikator hijau per proyek dengan baseline, sumber data,
        standar pelaporan (GRI/TCFD/ISSB), dan tingkat assurance.
        {" "}<strong style={{ color: score >= 80 ? "#047857" : score >= 60 ? "#b45309" : "#dc2626" }}>
          Skor keberlanjutan {score}%
        </strong> • {onTrack} sesuai target • {risk} perlu intervensi.
      </p>

      <div className="toolbar">
        <select value={cat} onChange={(e) => setCat(e.target.value)} style={{ width: "auto" }}>
          <option value="all">Semua Kategori</option>
          <option value="environment">🌱 Lingkungan</option>
          <option value="social">🤝 Sosial</option>
          <option value="governance">🏛️ Tata Kelola</option>
        </select>
        <span style={{ flex: 1 }} />
        <button className="btn" onClick={() => { setForm(empty); setEditing(null); setOpen(true); }}>+ Indikator</button>
      </div>

      {loading ? <p className="loading">Memuat...</p> : filtered.length === 0 ? (
        <p className="empty">Tidak ada indikator.</p>
      ) : (
        <div className="grid grid-3">
          {filtered.map((m) => {
            const pct = m.target ? Math.round((m.actual / m.target) * 100) : 100;
            const good = m.status === "on_track";
            return (
              <div className="card" key={m.id} style={{ borderTop: `3px solid ${good ? "#10b981" : m.status === "at_risk" ? "#f59e0b" : "#ef4444"}` }}>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span className={`pill ${CAT[m.category].cls}`}>{CAT[m.category].icon} {CAT[m.category].l}</span>
                  <span className={`pill ${STATUS[m.status].p}`}>{STATUS[m.status].l}</span>
                </div>
                <h3 style={{ marginTop: 10, fontSize: 18 }}>{m.indicator}</h3>
                <p style={{ fontSize: 13.5, color: "var(--muted)" }}>
                  {m.project_name} • {m.period}
                  {m.reporting_standard && <> • 📊 {STANDARD_LABEL[m.reporting_standard] ?? m.reporting_standard}</>}
                </p>
                <div style={{ display: "flex", gap: 18, margin: "12px 0 8px" }}>
                  <div>
                    <div style={{ fontSize: 12, color: "var(--muted)" }}>Target</div>
                    <strong style={{ fontSize: 20, color: "var(--navy)" }}>{m.target}</strong>
                    <span style={{ fontSize: 12, color: "var(--muted)" }}> {m.unit}</span>
                  </div>
                  <div>
                    <div style={{ fontSize: 12, color: "var(--muted)" }}>Aktual</div>
                    <strong style={{ fontSize: 20, color: good ? "#047857" : "#dc2626" }}>{m.actual}</strong>
                    <span style={{ fontSize: 12, color: "var(--muted)" }}> {m.unit}</span>
                  </div>
                  {m.baseline != null && (
                    <div>
                      <div style={{ fontSize: 12, color: "var(--muted)" }}>Baseline</div>
                      <strong style={{ fontSize: 20, color: "var(--navy)" }}>{m.baseline}</strong>
                      <span style={{ fontSize: 12, color: "var(--muted)" }}> {m.unit}</span>
                    </div>
                  )}
                </div>
                <div style={{ background: "#e2e8f0", borderRadius: 999, height: 8, overflow: "hidden" }}>
                  <div style={{ width: `${Math.min(100, pct)}%`, height: "100%", background: good ? "#10b981" : m.status === "at_risk" ? "#f59e0b" : "#ef4444" }} />
                </div>
                {m.certification && <p style={{ fontSize: 13, marginTop: 8 }}>🏅 {m.certification}{m.assurance && m.assurance !== "none" && <> • 🔍 {ASSURANCE_LABEL[m.assurance] ?? m.assurance}</>}</p>}
                {m.data_source && <p style={{ fontSize: 12.5, color: "var(--muted)", marginTop: 6 }}>🗂 Sumber data: {m.data_source}</p>}
                {m.notes && <p style={{ fontSize: 13, color: "var(--muted)", marginTop: 6 }}>{m.notes}</p>}
                <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                  <button className="btn btn-outline btn-sm" onClick={() => {
                    setForm({ ...m, unit: m.unit ?? "", target: String(m.target), actual: String(m.actual), certification: m.certification ?? "", notes: m.notes ?? "", reporting_standard: m.reporting_standard ?? "", assurance: m.assurance ?? "", baseline: m.baseline != null ? String(m.baseline) : "", data_source: m.data_source ?? "" });
                    setEditing(m.id); setOpen(true);
                  }}>Edit</button>
                  <button className="btn btn-danger btn-sm" onClick={() => del(m.id)}>Hapus</button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <EnterpriseModal
        open={open}
        title={editing ? "Edit Indikator" : "Indikator ESG Baru"}
        standard="ESG measurement · baseline & target, sumber data, standar pelaporan (GRI/TCFD/ISSB/SDGs), dan tingkat assurance."
        onClose={() => { setOpen(false); setEditing(null); }}
        onSubmit={save}
        submitLabel="Simpan Indikator"
        error={error}
        sections={[
          {
            title: "Objek Pengukuran",
            fields: (
              <>
                <F label="Proyek" required>
                  <input required value={form.project_name} onChange={(e) => setForm({ ...form, project_name: e.target.value })} />
                </F>
                <F label="Kategori" required>
                  <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                    <option value="environment">Lingkungan</option>
                    <option value="social">Sosial</option>
                    <option value="governance">Tata Kelola</option>
                  </select>
                </F>
                <F label="Indikator" required hint="mis. Intensitas emisi operasional.">
                  <input required value={form.indicator} onChange={(e) => setForm({ ...form, indicator: e.target.value })} />
                </F>
                <F label="Periode" hint="Format: 2026-Q4 / 2026-12.">
                  <input value={form.period} onChange={(e) => setForm({ ...form, period: e.target.value })} placeholder="2026-Q4" />
                </F>
              </>
            ),
          },
          {
            title: "Baseline, Target & Aktual",
            hint: "Baseline = titik awal pengukuran; aktual dibandingkan ke target.",
            fields: (
              <>
                <F label="Satuan"><input value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} placeholder="tCO2e" /></F>
                <F label="Baseline"><input type="number" step="0.01" value={form.baseline} onChange={(e) => setForm({ ...form, baseline: e.target.value })} placeholder="mis. 120" /></F>
                <F label="Target"><input type="number" step="0.01" value={form.target} onChange={(e) => setForm({ ...form, target: e.target.value })} /></F>
                <F label="Aktual"><input type="number" step="0.01" value={form.actual} onChange={(e) => setForm({ ...form, actual: e.target.value })} /></F>
                <F label="Status" required>
                  <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                    <option value="on_track">Sesuai Target</option>
                    <option value="at_risk">Berisiko</option>
                    <option value="off_track">Meleset</option>
                  </select>
                </F>
                <F label="Capaian" hint="aktual ÷ target (otomatis).">
                  <div className="ent-computed">{tPct}%</div>
                </F>
              </>
            ),
          },
          {
            title: "Standar Pelaporan & Assurance",
            hint: "Kerangka pengungkapan keberlanjutan dan tingkat verifikasi independen.",
            fields: (
              <>
                <F label="Standar Pelaporan">
                  <select value={form.reporting_standard} onChange={(e) => setForm({ ...form, reporting_standard: e.target.value })}>
                    <option value="">— pilih —</option>
                    {Object.entries(STANDARD_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </F>
                <F label="Assurance">
                  <select value={form.assurance} onChange={(e) => setForm({ ...form, assurance: e.target.value })}>
                    <option value="">— pilih —</option>
                    {Object.entries(ASSURANCE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </F>
                <F label="Sumber Data" hint="mis. meteran energi, Laporan Bulanan K3.">
                  <input value={form.data_source} onChange={(e) => setForm({ ...form, data_source: e.target.value })} placeholder="Utility bill bulanan" />
                </F>
                <F label="Sertifikasi (opsional)" hint="mis. GREEN/EDGE/LEED/ISO 14001.">
                  <input value={form.certification} onChange={(e) => setForm({ ...form, certification: e.target.value })} />
                </F>
                <F label="Catatan" span={2}>
                  <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
                </F>
              </>
            ),
          },
        ]}
      />
    </>
  );
}
