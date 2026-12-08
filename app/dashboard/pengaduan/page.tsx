"use client";

// ═══════════════════════════════════════════════════════════════════════════
// 📢 PENGADUAN & WHISTLEBLOWING (Doc 06 — kanal pengaduan, kerahasiaan)
// Aturan: pelapor boleh anonim; investigasi wajib ada penanggung jawab;
// penutupan wajib berbasis temuan (resolution + closed_date).
// ═══════════════════════════════════════════════════════════════════════════
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { formatDate } from "@/lib/format";
import EnterpriseModal, { F } from "@/components/enterprise/EnterpriseModal";
import { exportCSV } from "@/lib/export";

interface ReportRow {
  id: string; report_number: string; channel: string; is_anonymous: boolean;
  reporter_name: string | null; reporter_contact: string | null;
  category: string; subject: string; description: string; evidence_ref: string | null;
  severity: string; confidentiality: string; status: string;
  assigned_to: string | null; investigation_notes: string | null;
  resolution: string | null; closed_date: string | null; created_at: string;
}

const CAT_LABEL: Record<string, string> = {
  korupsi: "Korupsi", gratifikasi: "Gratifikasi", diskriminasi: "Diskriminasi",
  pelanggaran_kontrak: "Pelanggaran Kontrak", keselamatan_kerja: "Keselamatan Kerja",
  data_privasi: "Data & Privasi", lainnya: "Lainnya",
};
const SEV_STYLE: Record<string, { bg: string; fg: string }> = {
  low: { bg: "#f5f5f4", fg: "#57534e" },
  normal: { bg: "#eff6ff", fg: "#1d4ed8" },
  high: { bg: "#fffbeb", fg: "#b45309" },
  critical: { bg: "#fef2f2", fg: "#b91c1c" },
};
const ST_STYLE: Record<string, { bg: string; fg: string }> = {
  diterima: { bg: "#eff6ff", fg: "#1d4ed8" },
  diperiksa: { bg: "#fffbeb", fg: "#b45309" },
  investigasi: { bg: "#fef3c7", fg: "#92400e" },
  tindakan: { bg: "#f5f3ff", fg: "#6d28d9" },
  selesai: { bg: "#ecfdf5", fg: "#065f46" },
  tidak_terbukti: { bg: "#f5f5f4", fg: "#57534e" },
};
const CH_LABEL: Record<string, string> = {
  pengaduan_langsung: "Pengaduan Langsung", email: "Email", portal: "Portal", whistleblowing: "Whistleblowing",
};

const empty = {
  report_number: "", channel: "portal", reporter_name: "", reporter_contact: "",
  category: "lainnya", subject: "", description: "", evidence_ref: "",
  severity: "normal", confidentiality: "confidential",
};

export default function PengaduanPage() {
  const [rows, setRows] = useState<ReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<Record<string, string>>(empty);
  const [anon, setAnon] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from("whistleblower_reports").select("*").order("created_at", { ascending: false }).limit(200);
    setRows((data as ReportRow[]) ?? []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const today = new Date().toISOString().slice(0, 10);
  const isOpen = (r: ReportRow) => !["selesai", "tidak_terbukti"].includes(r.status);
  const aging = (r: ReportRow) => Math.floor((Date.now() - new Date(r.created_at).getTime()) / 86400000);

  const stats = {
    total: rows.length,
    open: rows.filter(isOpen).length,
    investigasi: rows.filter((r) => ["investigasi", "tindakan"].includes(r.status)).length,
    aging: rows.filter((r) => isOpen(r) && aging(r) >= 14).length,
    critical: rows.filter((r) => isOpen(r) && r.severity === "critical").length,
  };

  async function nextNumber(): Promise<string> {
    const year = new Date().getFullYear();
    const { data } = await supabase.from("whistleblower_reports").select("report_number").like("report_number", `PENG-${year}-%`);
    let max = 0;
    for (const r of data ?? []) {
      const m = /^PENG-\d{4}-(\d+)$/.exec((r as { report_number: string }).report_number);
      if (m) max = Math.max(max, parseInt(m[1], 10));
    }
    return `PENG-${year}-${String(max + 1).padStart(3, "0")}`;
  }

  async function openModal() {
    const num = await nextNumber();
    setForm({ ...empty, report_number: num });
    setAnon(false); setError(""); setOpen(true);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    if (!form.subject || !form.description) { setError("Subjek & uraian wajib diisi."); return; }
    if (!anon && !form.reporter_name) { setError("Nama pelapor wajib diisi — atau centang Pelapor Anonim."); return; }
    setSaving(true); setError("");
    const payload = {
      report_number: form.report_number, channel: form.channel,
      is_anonymous: anon, reporter_name: anon ? null : (form.reporter_name || null),
      reporter_contact: anon ? null : (form.reporter_contact || null),
      category: form.category, subject: form.subject, description: form.description,
      evidence_ref: form.evidence_ref || null, severity: form.severity,
      confidentiality: form.confidentiality, status: "diterima",
    };
    const { data, error: insErr } = await supabase.from("whistleblower_reports").insert(payload).select("id");
    if (insErr) { setError(insErr.message); setSaving(false); return; }
    setRows((p) => [{ ...(payload as unknown as ReportRow), id: (data as { id: string }[])[0].id, created_at: new Date().toISOString() }, ...p]);
    setSaving(false); setOpen(false);
    load();
  }

  async function patch(id: string, changes: Record<string, unknown>) {
    const { error: uErr } = await supabase.from("whistleblower_reports").update(changes).eq("id", id);
    if (uErr) { alert(uErr.message); return; }
    setRows((p) => p.map((r) => (r.id === id ? { ...r, ...changes } as ReportRow : r)));
  }

  function advance(r: ReportRow) {
    const order = ["diterima", "diperiksa", "investigasi", "tindakan"];
    const next = order[order.indexOf(r.status) + 1];
    if (!next) return;
    if ((next === "investigasi" || next === "tindakan") && !r.assigned_to) {
      const who = prompt("Tunjuk penyidik / penanggung jawab:");
      if (!who) return;
      patch(r.id, { status: next, assigned_to: who });
      return;
    }
    patch(r.id, { status: next });
  }

  function close(r: ReportRow, outcome: "selesai" | "tidak_terbukti") {
    const res = prompt(outcome === "selesai" ? "Tindakan / hasil penyelesaian:" : "Alasan tidak terbukti:");
    if (!res) return;
    patch(r.id, { status: outcome, resolution: res, closed_date: today });
  }

  const chip = (label: string, bg: string, fg: string) => (
    <span style={{ fontSize: 12, fontWeight: 700, padding: "2px 9px", borderRadius: 999, background: bg, color: fg }}>{label}</span>
  );

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 16 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800 }}>📢 Pengaduan &amp; Whistleblowing</h1>
          <div style={{ fontSize: 13, color: "var(--muted)" }}>
            Kanal resmi Doc 06 — kerahasiaan dijamin, pelapor anonim didukung, investigasi berjenjang
          </div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button className="btn btn-secondary" onClick={() => exportCSV(rows.map((r) => ({
            no: r.report_number, kanal: r.channel, anonim: r.is_anonymous ? "ya" : "tidak",
            pelapor: r.is_anonymous ? "Anonim" : (r.reporter_name ?? ""), kategori: r.category,
            subjek: r.subject, severitas: r.severity, kerahasiaan: r.confidentiality,
            status: r.status, penanggung: r.assigned_to ?? "", tutup: r.closed_date ?? "",
          })), "pengaduan.csv")}>⬇ Export</button>
          <button className="btn btn-primary" onClick={openModal}>＋ Catat Pengaduan</button>
        </div>
      </div>

      <div className="grid grid-4" style={{ marginBottom: 16 }}>
        <div className="card"><div className="kpi">{stats.total}</div><div className="kpi-label">Total Laporan</div></div>
        <div className="card" style={stats.open ? { border: "2px solid #f59e0b" } : {}}>
          <div className="kpi" style={{ color: "#b45309" }}>{stats.open}</div><div className="kpi-label">Masih Terbuka</div>
        </div>
        <div className="card"><div className="kpi" style={{ color: "#6d28d9" }}>{stats.investigasi}</div><div className="kpi-label">Dalam Investigasi / Tindakan</div></div>
        <div className="card" style={stats.aging || stats.critical ? { border: "2px solid #dc2626" } : {}}>
          <div className="kpi" style={{ color: "#b91c1c" }}>{stats.aging}</div>
          <div className="kpi-label">Aging ≥14 hari {stats.critical ? `• ${stats.critical} critical` : ""}</div>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 16, background: "#fffbeb", border: "1px solid #fde68a" }}>
        <div style={{ fontSize: 13, color: "#92400e" }}>
          🔒 <b>Proteksi pelapor</b> — identitas pelapor anonim tidak ditampilkan di daftar.
          Setiap penutupan wajib berbasis temuan (hasil investigasi + tanggal).
        </div>
      </div>

      {loading ? (
        <div className="empty">Memuat laporan…</div>
      ) : rows.length === 0 ? (
        <div className="empty">
          <div style={{ fontSize: 32 }}>📢</div>
          <p>Belum ada pengaduan tercatat. Kanal terbuka untuk karyawan, klien, maupun pihak ketiga.</p>
          <button className="btn btn-primary" onClick={openModal}>＋ Catat Pengaduan Pertama</button>
        </div>
      ) : (
        <div className="card">
          <div style={{ overflowX: "auto" }}>
            <table>
              <thead>
                <tr>
                  <th>Nomor</th><th>Subjek</th><th>Kategori</th><th>Pelapor</th>
                  <th>Severitas</th><th>Kerahasiaan</th><th>Status</th><th>Penanggung Jawab</th><th>Aging</th><th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td style={{ fontWeight: 700 }}>
                      {r.report_number}
                      <div style={{ fontSize: 11, color: "var(--muted)" }}>{CH_LABEL[r.channel] ?? r.channel}</div>
                    </td>
                    <td style={{ fontSize: 13, maxWidth: 240 }}>
                      <b>{r.subject}</b>
                      <div style={{ color: "var(--muted)", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{r.description}</div>
                    </td>
                    <td style={{ fontSize: 13 }}>{CAT_LABEL[r.category] ?? r.category}</td>
                    <td style={{ fontSize: 13 }}>
                      {r.is_anonymous ? <span style={{ fontWeight: 700, color: "#6d28d9" }}>🕵️ Anonim</span> : (r.reporter_name ?? "—")}
                    </td>
                    <td>{chip(r.severity, SEV_STYLE[r.severity].bg, SEV_STYLE[r.severity].fg)}</td>
                    <td style={{ fontSize: 12, fontWeight: 700, textTransform: "uppercase", color: r.confidentiality === "restricted" ? "#b91c1c" : r.confidentiality === "confidential" ? "#b45309" : "#57534e" }}>
                      {r.confidentiality}
                    </td>
                    <td>{chip(r.status.replace("_", " "), ST_STYLE[r.status].bg, ST_STYLE[r.status].fg)}</td>
                    <td style={{ fontSize: 13 }}>
                      {r.assigned_to ?? "—"}
                      {r.resolution ? <div style={{ fontSize: 12, color: "var(--muted)" }}>✓ {formatDate(r.closed_date ?? today)}</div> : null}
                    </td>
                    <td style={{ fontSize: 13, fontWeight: 700, color: isOpen(r) && aging(r) >= 14 ? "#b91c1c" : undefined }}>
                      {isOpen(r) ? `${aging(r)} hr` : "—"}
                    </td>
                    <td>
                      {isOpen(r) ? (
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          {["diterima", "diperiksa", "investigasi"].includes(r.status) && (
                            <button className="btn btn-secondary" style={{ fontSize: 12, padding: "4px 8px" }} onClick={() => advance(r)}>
                              {r.status === "diterima" ? "Mulai Periksa" : r.status === "diperiksa" ? "Naikkan Investigasi" : "Catat Tindakan"}
                            </button>
                          )}
                          <button className="btn btn-primary" style={{ fontSize: 12, padding: "4px 8px" }} onClick={() => close(r, "selesai")}>Selesai</button>
                          <button className="btn btn-secondary" style={{ fontSize: 12, padding: "4px 8px" }} onClick={() => close(r, "tidak_terbukti")}>Tidak Terbukti</button>
                        </div>
                      ) : (
                        <span style={{ fontSize: 13, color: "var(--muted)" }}>Ditutup {r.closed_date ? formatDate(r.closed_date) : ""}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <EnterpriseModal
        open={open}
        title="Catat Pengaduan / Whistleblowing"
        standard="Doc 06 — Kanal Pengaduan & Kerahasiaan"
        submitLabel="Simpan Laporan"
        error={error}
        size="xl"
        onClose={() => setOpen(false)}
        onSubmit={submit}
        sections={[
          {
            title: "Identitas Pelapor",
            hint: "Centang anonim bila pelapor tidak ingin diungkap — nama & kontak otomatis dikosongkan.",
            fields: (
              <>
                <F label="Nomor Laporan" required>
                  <input required value={form.report_number} onChange={(e) => setForm({ ...form, report_number: e.target.value })} />
                </F>
                <F label="Kanal" required>
                  <select value={form.channel} onChange={(e) => setForm({ ...form, channel: e.target.value })}>
                    <option value="pengaduan_langsung">Pengaduan Langsung</option>
                    <option value="email">Email</option>
                    <option value="portal">Portal</option>
                    <option value="whistleblowing">Whistleblowing</option>
                  </select>
                </F>
                <F label="Nama Pelapor" required={!anon} hint={anon ? "Disembunyikan (anonim)." : undefined}>
                  <input value={form.reporter_name} disabled={anon} onChange={(e) => setForm({ ...form, reporter_name: e.target.value })} />
                </F>
                <F label="Kontak Pelapor">
                  <input value={form.reporter_contact} disabled={anon} onChange={(e) => setForm({ ...form, reporter_contact: e.target.value })} />
                </F>
                <F label="Pelapor Anonim" span={2} hint="Identitas tidak disimpan pada baris laporan.">
                  <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14, cursor: "pointer" }}>
                    <input type="checkbox" checked={anon} onChange={(e) => setAnon(e.target.checked)} />
                    Sembunyikan identitas pelapor (anonim)
                  </label>
                </F>
              </>
            ),
          },
          {
            title: "Isi Laporan",
            hint: "Kerahasiaan Restricted hanya terlihat oleh komite penanganan.",
            fields: (
              <>
                <F label="Kategori" required>
                  <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                    {Object.entries(CAT_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </F>
                <F label="Tingkat Keparahan" required>
                  <select value={form.severity} onChange={(e) => setForm({ ...form, severity: e.target.value })}>
                    <option value="low">Low</option><option value="normal">Normal</option>
                    <option value="high">High</option><option value="critical">Critical</option>
                  </select>
                </F>
                <F label="Kerahasiaan" required>
                  <select value={form.confidentiality} onChange={(e) => setForm({ ...form, confidentiality: e.target.value })}>
                    <option value="internal">Internal</option>
                    <option value="confidential">Confidential</option>
                    <option value="restricted">Restricted</option>
                  </select>
                </F>
                <F label="Rujukan Bukti" hint="Tautan/berkas — simpan di lokasi terlindungi.">
                  <input value={form.evidence_ref} onChange={(e) => setForm({ ...form, evidence_ref: e.target.value })} />
                </F>
                <F label="Subjek Laporan" required span={2}>
                  <input required value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder="Ringkasan singkat peristiwa" />
                </F>
                <F label="Uraian Kejadian" required span={2}>
                  <textarea rows={4} required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Kronologi, pihak terkait, tanggal kejadian" />
                </F>
              </>
            ),
          },
        ]}
      />
    </div>
  );
}
