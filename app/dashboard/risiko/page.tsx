"use client";

// ═══════════════════════════════════════════════════════════════════════════
// 🧭 RISK REGISTER ISO 31000
// Heatmap 5×5 (kemungkinan × dampak), inherent vs residual, KRK,
// treatment (avoid/mitigate/transfer/accept), risk owner & jadwal review.
// ═══════════════════════════════════════════════════════════════════════════
import { Fragment, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { formatDate } from "@/lib/format";
import EnterpriseModal, { F } from "@/components/enterprise/EnterpriseModal";
import { exportCSV } from "@/lib/export";

interface Risk {
  id: string; risk_number: string; title: string; category: string;
  process_ref: string | null; description: string | null;
  inherent_likelihood: number; inherent_impact: number;
  controls: string | null;
  residual_likelihood: number | null; residual_impact: number | null;
  treatment: string; mitigation_plan: string | null; risk_owner: string | null;
  kri_name: string | null; kri_value: string | null; kri_threshold: string | null;
  status: string; review_date: string | null; project_code: string | null;
}

const CAT: Record<string, string> = {
  operasional: "Operasional", keuangan: "Keuangan", teknis: "Teknis",
  hukum: "Hukum", reputasi: "Reputasi", lingkungan: "Lingkungan", pasar: "Pasar",
};
const TREAT: Record<string, string> = {
  avoid: "Hindari", mitigate: "Mitigasi", transfer: "Transfer", accept: "Terima",
};
const ST: Record<string, { bg: string; fg: string }> = {
  terbuka: { bg: "#fef2f2", fg: "#b91c1c" },
  dalam_mitigasi: { bg: "#fffbeb", fg: "#b45309" },
  dipantau: { bg: "#eff6ff", fg: "#1d4ed8" },
  ditutup: { bg: "#ecfdf5", fg: "#065f46" },
};

const empty = {
  risk_number: "", title: "", category: "operasional", process_ref: "", description: "",
  inherent_likelihood: "3", inherent_impact: "3", controls: "",
  residual_likelihood: "", residual_impact: "", treatment: "mitigate",
  mitigation_plan: "", risk_owner: "", kri_name: "", kri_value: "", kri_threshold: "",
  status: "terbuka", review_date: "", project_code: "",
};

function heatColor(score: number) {
  if (score >= 15) return { bg: "#fee2e2", fg: "#991b1b" };
  if (score >= 10) return { bg: "#ffedd5", fg: "#9a3412" };
  if (score >= 5) return { bg: "#fef9c3", fg: "#854d0e" };
  return { bg: "#dcfce7", fg: "#166534" };
}

export default function RiskRegisterPage() {
  const [rows, setRows] = useState<Risk[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<"inheren" | "residual">("inheren");
  const [cellFilter, setCellFilter] = useState<{ l: number; i: number } | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<Record<string, string>>(empty);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from("risk_register").select("*").order("created_at", { ascending: false }).limit(300);
    setRows((data as Risk[]) ?? []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const score = (l: number | null, i: number | null) => (l && i ? l * i : null);
  const shown = (r: Risk) =>
    view === "inheren"
      ? score(r.inherent_likelihood, r.inherent_impact)
      : score(r.residual_likelihood, r.residual_impact);

  const today = new Date().toISOString().slice(0, 10);
  const stats = {
    total: rows.length,
    kritis: rows.filter((r) => (score(r.inherent_likelihood, r.inherent_impact) ?? 0) >= 15 && r.status !== "ditutup").length,
    mitigasi: rows.filter((r) => r.status === "dalam_mitigasi").length,
    review: rows.filter((r) => r.status !== "ditutup" && r.review_date !== null && r.review_date <= today).length,
  };

  // Heatmap 5×5 — hitung per sel
  const heat = useMemo(() => {
    const grid: { l: number; i: number; items: Risk[] }[] = [];
    for (let i = 5; i >= 1; i--)
      for (let l = 1; l <= 5; l++)
        grid.push({ l, i, items: rows.filter((r) => shown(r) !== null && r.status !== "ditutup" &&
          (view === "inheren"
            ? r.inherent_likelihood === l && r.inherent_impact === i
            : r.residual_likelihood === l && r.residual_impact === i)) });
    return grid;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, view]);

  const filtered = cellFilter
    ? rows.filter((r) =>
        r.status !== "ditutup" &&
        (view === "inheren"
          ? r.inherent_likelihood === cellFilter.l && r.inherent_impact === cellFilter.i
          : r.residual_likelihood === cellFilter.l && r.residual_impact === cellFilter.i))
    : rows;

  async function nextNumber(): Promise<string> {
    const year = new Date().getFullYear();
    const { data } = await supabase.from("risk_register").select("risk_number").like("risk_number", `RSK-${year}-%`);
    let max = 0;
    for (const r of data ?? []) {
      const m = /^RSK-\d{4}-(\d+)$/.exec((r as { risk_number: string }).risk_number);
      if (m) max = Math.max(max, parseInt(m[1], 10));
    }
    return `RSK-${year}-${String(max + 1).padStart(3, "0")}`;
  }

  async function openModal() {
    const num = await nextNumber();
    setForm({ ...empty, risk_number: num });
    setError(""); setOpen(true);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    if (!form.title) { setError("Judul risiko wajib diisi."); return; }
    const l = parseInt(form.inherent_likelihood, 10), i = parseInt(form.inherent_impact, 10);
    if (!(l >= 1 && l <= 5 && i >= 1 && i <= 5)) { setError("Kemungkinan & dampak harus 1–5."); return; }
    setSaving(true); setError("");
    const payload = {
      risk_number: form.risk_number, title: form.title, category: form.category,
      process_ref: form.process_ref || null, description: form.description || null,
      inherent_likelihood: l, inherent_impact: i, controls: form.controls || null,
      residual_likelihood: form.residual_likelihood ? parseInt(form.residual_likelihood, 10) : null,
      residual_impact: form.residual_impact ? parseInt(form.residual_impact, 10) : null,
      treatment: form.treatment, mitigation_plan: form.mitigation_plan || null,
      risk_owner: form.risk_owner || null, kri_name: form.kri_name || null,
      kri_value: form.kri_value || null, kri_threshold: form.kri_threshold || null,
      status: form.status, review_date: form.review_date || null,
      project_code: form.project_code || null,
    };
    const { data, error: insErr } = await supabase.from("risk_register").insert(payload).select("id");
    if (insErr) { setError(insErr.message); setSaving(false); return; }
    setRows((p) => [{ ...(payload as unknown as Risk), id: (data as { id: string }[])[0].id }, ...p]);
    setSaving(false); setOpen(false);
  }

  async function patch(id: string, changes: Record<string, unknown>) {
    const { error: uErr } = await supabase.from("risk_register").update(changes).eq("id", id);
    if (uErr) { alert(uErr.message); return; }
    setRows((p) => p.map((r) => (r.id === id ? { ...r, ...changes } as Risk : r)));
  }

  const chip = (label: string, bg: string, fg: string) => (
    <span style={{ fontSize: 12, fontWeight: 700, padding: "2px 9px", borderRadius: 999, background: bg, color: fg }}>{label}</span>
  );

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 16 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800 }}>🧭 Risk Register</h1>
          <div style={{ fontSize: 13, color: "var(--muted)" }}>
            ISO 31000 — heatmap 5×5, inherent vs residual, KRK, treatment & risk owner
          </div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <div style={{ display: "flex", border: "1px solid var(--border, #e2e8f0)", borderRadius: 10, overflow: "hidden" }}>
            {(["inheren", "residual"] as const).map((v) => (
              <button key={v} onClick={() => { setView(v); setCellFilter(null); }}
                style={{ padding: "8px 14px", fontSize: 13, fontWeight: 700, border: "none", cursor: "pointer",
                  background: view === v ? "#0f766e" : "#fff", color: view === v ? "#fff" : "#475569" }}>
                {v === "inheren" ? "Inheren" : "Residual"}
              </button>
            ))}
          </div>
          <button className="btn btn-secondary" onClick={() => exportCSV(rows.map((r) => ({
            no: r.risk_number, judul: r.title, kategori: CAT[r.category], proses: r.process_ref ?? "",
            l_inheren: r.inherent_likelihood, i_inheren: r.inherent_impact, skor_inheren: (r.inherent_likelihood * r.inherent_impact),
            kontrol: r.controls ?? "", l_residu: r.residual_likelihood ?? "", i_residu: r.residual_impact ?? "",
            treatment: TREAT[r.treatment], owner: r.risk_owner ?? "", krk: r.kri_name ?? "", ambang: r.kri_threshold ?? "",
            status: r.status, review: r.review_date ?? "",
          })), "risk-register.csv")}>⬇ Export</button>
          <button className="btn btn-primary" onClick={openModal}>＋ Risiko Baru</button>
        </div>
      </div>

      <div className="grid grid-4" style={{ marginBottom: 16 }}>
        <div className="card"><div className="kpi">{stats.total}</div><div className="kpi-label">Total Risiko</div></div>
        <div className="card" style={stats.kritis ? { border: "2px solid #dc2626" } : {}}>
          <div className="kpi" style={{ color: "#b91c1c" }}>{stats.kritis}</div><div className="kpi-label">Kritis (skor ≥15)</div>
        </div>
        <div className="card"><div className="kpi" style={{ color: "#b45309" }}>{stats.mitigasi}</div><div className="kpi-label">Dalam Mitigasi</div></div>
        <div className="card" style={stats.review ? { border: "2px solid #f59e0b" } : {}}>
          <div className="kpi" style={{ color: "#b45309" }}>{stats.review}</div><div className="kpi-label">Review Jatuh Tempo</div>
        </div>
      </div>

      {/* ── HEATMAP 5×5 ── */}
      <div className="domain-h">
        🗺️ Heatmap {view === "inheren" ? "Risiko Inheren" : "Risiko Residual"}
        {cellFilter ? (
          <span style={{ marginLeft: 10, fontSize: 13 }}>
            filter L{cellFilter.l}×I{cellFilter.i} —{" "}
            <button className="btn btn-secondary" style={{ fontSize: 12, padding: "2px 8px" }} onClick={() => setCellFilter(null)}>reset</button>
          </span>
        ) : null}
      </div>
      <div className="card" style={{ marginBottom: 16, overflowX: "auto" }}>
        <div style={{ display: "grid", gridTemplateColumns: "44px repeat(5, 1fr)", gap: 6, minWidth: 560 }}>
          <div />
          {[1, 2, 3, 4, 5].map((l) => (
            <div key={l} style={{ fontSize: 12, fontWeight: 700, textAlign: "center", color: "var(--muted)" }}>
              {l}<div style={{ fontSize: 10 }}>Kemungkinan</div>
            </div>
          ))}
          {[5, 4, 3, 2, 1].map((i) => (
            <Fragment key={`row${i}`}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 700, color: "var(--muted)" }}>
                {i}
              </div>
              {[1, 2, 3, 4, 5].map((l) => {
                const cell = heat.find((h) => h.l === l && h.i === i)!;
                const sc = l * i;
                const c = heatColor(sc);
                const active = cellFilter?.l === l && cellFilter?.i === i;
                return (
                  <button key={`${l}-${i}`}
                    onClick={() => setCellFilter(active ? null : { l, i })}
                    style={{
                      padding: "14px 6px", borderRadius: 10, cursor: "pointer",
                      background: cell.items.length ? c.bg : "#f8fafc",
                      color: cell.items.length ? c.fg : "#cbd5e1",
                      border: active ? "3px solid #0f766e" : "1px solid rgba(0,0,0,0.06)",
                      fontWeight: 800, fontSize: 15,
                    }}
                    title={`Kemungkinan ${l} × Dampak ${i} = ${sc}`}>
                    {cell.items.length || "·"}
                  </button>
                );
              })}
            </Fragment>
          ))}
        </div>
        <div style={{ display: "flex", gap: 14, marginTop: 12, fontSize: 12, color: "var(--muted)", flexWrap: "wrap" }}>
          <span>🟢 rendah (1–4)</span><span>🟡 sedang (5–9)</span><span>🟠 tinggi (10–14)</span><span>🔴 kritis (15–25)</span>
          <span style={{ marginLeft: "auto" }}>klik sel untuk filter daftar</span>
        </div>
      </div>

      {/* ── DAFTAR ── */}
      {loading ? (
        <div className="empty">Memuat…</div>
      ) : filtered.length === 0 ? (
        <div className="empty">
          <div style={{ fontSize: 32 }}>🧭</div>
          <p>Belum ada risiko terdaftar. Mulai dari risiko proyek & operasional paling kritis.</p>
          <button className="btn btn-primary" onClick={openModal}>＋ Catat Risiko Pertama</button>
        </div>
      ) : (
        <div className="card">
          <div style={{ overflowX: "auto" }}>
            <table>
              <thead>
                <tr>
                  <th>No.</th><th>Risiko</th><th>Inheren</th><th>Residual</th><th>Treatment</th>
                  <th>KRK</th><th>Owner</th><th>Status</th><th>Review</th><th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => {
                  const si = score(r.inherent_likelihood, r.inherent_impact);
                  const sr = score(r.residual_likelihood, r.residual_impact);
                  return (
                    <tr key={r.id}>
                      <td style={{ fontWeight: 700 }}>{r.risk_number}</td>
                      <td style={{ fontSize: 13, maxWidth: 280 }}>
                        <b>{r.title}</b>
                        <div style={{ fontSize: 12, color: "var(--muted)" }}>{CAT[r.category]}{r.process_ref ? ` • ${r.process_ref}` : ""}{r.project_code ? ` • ${r.project_code}` : ""}</div>
                      </td>
                      <td>{si !== null ? chip(`${r.inherent_likelihood}×${r.inherent_impact}=${si}`, heatColor(si).bg, heatColor(si).fg) : "—"}</td>
                      <td>{sr !== null ? chip(`${r.residual_likelihood}×${r.residual_impact}=${sr}`, heatColor(sr).bg, heatColor(sr).fg) : <span style={{ fontSize: 12, color: "var(--muted)" }}>belum dihitung</span>}</td>
                      <td style={{ fontSize: 13 }}>{TREAT[r.treatment]}</td>
                      <td style={{ fontSize: 12 }}>
                        {r.kri_name ? (<><b>{r.kri_name}</b><div style={{ color: "var(--muted)" }}>{r.kri_value ?? "—"} / {r.kri_threshold ?? "—"}</div></>) : "—"}
                      </td>
                      <td style={{ fontSize: 13 }}>{r.risk_owner ?? "—"}</td>
                      <td>{chip(r.status.replace("_", " "), ST[r.status].bg, ST[r.status].fg)}</td>
                      <td style={{ fontSize: 13, color: r.review_date && r.review_date <= today && r.status !== "ditutup" ? "#b91c1c" : undefined }}>
                        {r.review_date ? formatDate(r.review_date) : "—"}
                      </td>
                      <td>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          {r.status === "terbuka" && (
                            <button className="btn btn-secondary" style={{ fontSize: 12, padding: "4px 8px" }}
                              onClick={() => patch(r.id, { status: "dalam_mitigasi" })}>Mitigasi</button>
                          )}
                          {r.status === "dalam_mitigasi" && (
                            <button className="btn btn-secondary" style={{ fontSize: 12, padding: "4px 8px" }}
                              onClick={() => patch(r.id, { status: "dipantau" })}>Pantau</button>
                          )}
                          {r.status !== "ditutup" && (
                            <button className="btn btn-secondary" style={{ fontSize: 12, padding: "4px 8px", color: "#065f46" }}
                              onClick={() => { if (confirm(`Tutup risiko ${r.risk_number}?`)) patch(r.id, { status: "ditutup" }); }}>Tutup</button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <EnterpriseModal
        open={open}
        title="Catat Risiko Baru"
        standard="ISO 31000 — Risk Management"
        submitLabel="Simpan Risiko"
        error={error}
        onClose={() => setOpen(false)}
        onSubmit={submit}
        sections={[
          {
            title: "Identifikasi",
            hint: "Skor = Kemungkinan × Dampak (1–5). Kritis bila ≥15.",
            fields: (
              <>
                <F label="Nomor Risiko" required>
                  <input required value={form.risk_number} onChange={(e) => setForm({ ...form, risk_number: e.target.value })} />
                </F>
                <F label="Kategori" required>
                  <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                    {Object.entries(CAT).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </F>
                <F label="Judul Risiko" required span={2}>
                  <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="mis. Keterlambatan serah terima milestone utama" />
                </F>
                <F label="Proses / Sumber">
                  <input value={form.process_ref} onChange={(e) => setForm({ ...form, process_ref: e.target.value })} placeholder="mis. Procurement, Pengawasan Lapangan" />
                </F>
                <F label="Proyek Terkait">
                  <input value={form.project_code} onChange={(e) => setForm({ ...form, project_code: e.target.value })} placeholder="CGK-CLF" />
                </F>
                <F label="Uraian" span={2}>
                  <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
                </F>
              </>
            ),
          },
          {
            title: "Penilaian Inheren vs Residual",
            hint: "Inheren = sebelum kontrol; residual = setelah kontrol. Skala 1 (rendah) – 5 (ekstrem).",
            fields: (
              <>
                <F label="Kemungkinan (Inheren)" required>
                  <select value={form.inherent_likelihood} onChange={(e) => setForm({ ...form, inherent_likelihood: e.target.value })}>
                    {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </F>
                <F label="Dampak (Inheren)" required>
                  <select value={form.inherent_impact} onChange={(e) => setForm({ ...form, inherent_impact: e.target.value })}>
                    {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </F>
                <F label="Kontrol yang Ada" span={2}>
                  <textarea rows={2} value={form.controls} onChange={(e) => setForm({ ...form, controls: e.target.value })} placeholder="mis. Sipejo mingguan, buffer 10 hari" />
                </F>
                <F label="Kemungkinan (Residual)">
                  <select value={form.residual_likelihood} onChange={(e) => setForm({ ...form, residual_likelihood: e.target.value })}>
                    <option value="">—</option>
                    {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </F>
                <F label="Dampak (Residual)">
                  <select value={form.residual_impact} onChange={(e) => setForm({ ...form, residual_impact: e.target.value })}>
                    <option value="">—</option>
                    {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </F>
              </>
            ),
          },
          {
            title: "Perlakuan & Pemantauan",
            hint: "KRK = Key Risk Indicator dengan ambang batas peringatan dini.",
            fields: (
              <>
                <F label="Treatment" required>
                  <select value={form.treatment} onChange={(e) => setForm({ ...form, treatment: e.target.value })}>
                    {Object.entries(TREAT).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </F>
                <F label="Status" required>
                  <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                    <option value="terbuka">Terbuka</option><option value="dalam_mitigasi">Dalam Mitigasi</option>
                    <option value="dipantau">Dipantau</option><option value="ditutup">Ditutup</option>
                  </select>
                </F>
                <F label="Rencana Mitigasi" span={2}>
                  <textarea rows={2} value={form.mitigation_plan} onChange={(e) => setForm({ ...form, mitigation_plan: e.target.value })} />
                </F>
                <F label="Risk Owner">
                  <input value={form.risk_owner} onChange={(e) => setForm({ ...form, risk_owner: e.target.value })} />
                </F>
                <F label="Review Berikutnya">
                  <input type="date" value={form.review_date} onChange={(e) => setForm({ ...form, review_date: e.target.value })} />
                </F>
                <F label="Nama KRK">
                  <input value={form.kri_name} onChange={(e) => setForm({ ...form, kri_name: e.target.value })} placeholder="mis. Selisih jadwal mingguan" />
                </F>
                <F label="Nilai Saat Ini / Ambang">
                  <div style={{ display: "flex", gap: 6 }}>
                    <input value={form.kri_value} onChange={(e) => setForm({ ...form, kri_value: e.target.value })} placeholder="3 hari" style={{ flex: 1 }} />
                    <input value={form.kri_threshold} onChange={(e) => setForm({ ...form, kri_threshold: e.target.value })} placeholder="≤5 hari" style={{ flex: 1 }} />
                  </div>
                </F>
              </>
            ),
          },
        ]}
      />
    </div>
  );
}
