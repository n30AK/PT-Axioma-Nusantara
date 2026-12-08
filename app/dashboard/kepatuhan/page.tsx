"use client";

// ═══════════════════════════════════════════════════════════════════════════
// ⚖️ KEPATUHAN & RETENSI — Compliance Calendar + Early Warning Engine
// (Doc 06 pilar compliance; SOP-002; Doc 02 §7 retensi)
// Bagian: Peringatan Dini lintas modul · Kalender Kewajiban · Jadwal Retensi
// ═══════════════════════════════════════════════════════════════════════════
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { formatDate } from "@/lib/format";
import EnterpriseModal, { F } from "@/components/enterprise/EnterpriseModal";
import { exportCSV } from "@/lib/export";

interface Obligation {
  id: string; obligation_number: string; title: string; obligation_type: string;
  due_date: string; recurrence: string; owner: string | null;
  status: string; evidence: string | null; completed_date: string | null; notes: string | null;
}

const TYPE_LABEL: Record<string, string> = {
  audit_internal: "Audit Internal", coi_recheck: "Re-check COI", lisensi_sertifikat: "Lisensi / Sertifikat",
  laporan_regulator: "Laporan Regulator", pajak: "Pajak", kontrak_kewajiban: "Kewajiban Kontrak",
  smk3: "SMK3", lainnya: "Lainnya",
};
const ST_STYLE: Record<string, { bg: string; fg: string }> = {
  terjadwal: { bg: "#eff6ff", fg: "#1d4ed8" },
  jatuh_tempo: { bg: "#fffbeb", fg: "#b45309" },
  terlambat: { bg: "#fef2f2", fg: "#b91c1c" },
  selesai: { bg: "#ecfdf5", fg: "#065f46" },
};

// Template kewajiban standar (Doc 02 / SOP-002 / Doc 06)
const STANDARD: { title: string; obligation_type: string; recurrence: string; monthsAhead: number }[] = [
  { title: "Audit Internal Tahunan", obligation_type: "audit_internal", recurrence: "tahunan", monthsAhead: 3 },
  { title: "Re-check COI seluruh staf", obligation_type: "coi_recheck", recurrence: "tahunan", monthsAhead: 1 },
  { title: "Perpanjangan Sertifikat ISO / SBU", obligation_type: "lisensi_sertifikat", recurrence: "tahunan", monthsAhead: 6 },
  { title: "Laporan Pajak Masa Bulanan", obligation_type: "pajak", recurrence: "bulanan", monthsAhead: 1 },
  { title: "Audit Kepatuhan SMK3", obligation_type: "smk3", recurrence: "tahunan", monthsAhead: 9 },
  { title: "Evaluasi Kewajiban Kontrak Aktif", obligation_type: "kontrak_kewajiban", recurrence: "kuartalan", monthsAhead: 2 },
];

// ═══ Retensi dokumen (Doc 02 §7 — UJK: kontrak/BA/RFI 10 thn; laporan pertama 5 thn)
const RETENTION = [
  { doc: "Kontrak / SPK & lampiran", period: "10 tahun", basis: "Sejak kontrak berakhir — Doc 02 §7" },
  { doc: "Berita Acara (Klarifikasi, Serah Terima, Mediasi)", period: "10 tahun", basis: "Sejak kasus ditutup — Doc 02 §7" },
  { doc: "Request for Information (RFI) + naskah klarifikasi", period: "10 tahun", basis: "Sejak kasus ditutup — Doc 02 §7" },
  { doc: "Dokumen CDE berevisi (versi superseded)", period: "10 tahun", basis: "SOP-002 — jejak audit ISO 19650" },
  { doc: "Laporan pertama konsultan", period: "5 tahun", basis: "Doc 02 §7 — laporan pertama" },
  { doc: "Deklarasi COI & temuan investigasi pengaduan", period: "10 tahun", basis: "SOP-002 / Doc 06 — jejak kepatuhan" },
];

const empty = {
  obligation_number: "", title: "", obligation_type: "lainnya",
  due_date: "", recurrence: "tahunan", owner: "", notes: "",
};

type Warn = { sev: "critical" | "warn" | "info"; text: string; href: string };

export default function KepatuhanPage() {
  const [rows, setRows] = useState<Obligation[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<Record<string, string>>(empty);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [warnings, setWarnings] = useState<Warn[]>([]);
  const [loadingStd, setLoadingStd] = useState(false);

  const today = new Date().toISOString().slice(0, 10);
  const daysTo = (d: string) => Math.floor((new Date(d).getTime() - new Date(today).getTime()) / 86400000);

  // status efektif: dihitung dari tenggat, bukan hanya kolom status
  const effective = (o: Obligation) => {
    if (o.status === "selesai") return "selesai";
    if (o.due_date < today) return "terlambat";
    if (daysTo(o.due_date) <= 7) return "jatuh_tempo";
    return "terjadwal";
  };

  // ── Early Warning Engine: agregasi lintas modul ──
  async function loadWarnings(obligations: Obligation[]) {
    const warn: Warn[] = [];
    const t = new Date().toISOString().slice(0, 10);

    const [coiR, rfiR, medR, insR, engR] = await Promise.all([
      supabase.from("coi_declarations").select("coi_number,person_name,valid_until,status").neq("status", "dicabut").limit(200),
      supabase.from("clarification_rfis").select("rfi_number,status,due_date,response_date,submitted_date").limit(200),
      supabase.from("mediation_cases").select("case_number,status,deadline_date").eq("status", "open").limit(50),
      supabase.from("insurance_policies").select("policy_number,expiry_date,status").neq("status", "expired").limit(200),
      supabase.from("engagements").select("engagement_code,end_date,status").in("status", ["in_progress", "ongoing"]).limit(100),
    ]);

    for (const c of (coiR.data ?? []) as { coi_number: string; person_name: string; valid_until: string | null; status: string }[]) {
      if (c.valid_until && c.valid_until < t) warn.push({ sev: "critical", text: `COI ${c.coi_number} (${c.person_name}) KEDALUWARSA`, href: "/dashboard/coi" });
      else if (c.valid_until && (new Date(c.valid_until).getTime() - new Date(t).getTime()) / 86400000 <= 30) warn.push({ sev: "warn", text: `COI ${c.coi_number} berakhir ≤30 hari`, href: "/dashboard/coi" });
    }
    for (const r of (rfiR.data ?? []) as { rfi_number: string; status: string; due_date: string | null; response_date: string | null; submitted_date: string }[]) {
      if (["disetujui", "ditolak"].includes(r.status)) continue;
      if (r.due_date && r.due_date < t) warn.push({ sev: "critical", text: `RFI ${r.rfi_number} lewat tenggat`, href: "/dashboard/klarifikasi" });
      else if (!r.response_date && Math.floor((Date.now() - new Date(r.submitted_date + "T00:00:00").getTime()) / 86400000) >= 1)
        warn.push({ sev: "warn", text: `RFI ${r.rfi_number} tanpa respons ≥1 hari (SLA)`, href: "/dashboard/klarifikasi" });
    }
    for (const m of (medR.data ?? []) as { case_number: string; deadline_date: string | null }[]) {
      if (m.deadline_date && m.deadline_date < t) warn.push({ sev: "critical", text: `Mediasi ${m.case_number} lewat SLA 30 hari`, href: "/dashboard/mediasi" });
    }
    for (const p of (insR.data ?? []) as { policy_number: string; expiry_date: string | null; status: string }[]) {
      if (p.expiry_date) {
        const d = Math.floor((new Date(p.expiry_date).getTime() - new Date(t).getTime()) / 86400000);
        if (d < 0) warn.push({ sev: "critical", text: `Polis ${p.policy_number} kedaluwarsa`, href: "/dashboard/insurance" });
        else if (d <= 30) warn.push({ sev: "warn", text: `Polis ${p.policy_number} berakhir ${p.expiry_date}`, href: "/dashboard/insurance" });
      }
    }
    for (const e of (engR.data ?? []) as { engagement_code: string; end_date: string | null }[]) {
      if (e.end_date) {
        const d = Math.floor((new Date(e.end_date).getTime() - new Date(t).getTime()) / 86400000);
        if (d < 0) warn.push({ sev: "warn", text: `Engagement ${e.engagement_code} lewat tanggal selesai`, href: "/dashboard/engagements" });
        else if (d <= 14) warn.push({ sev: "info", text: `Engagement ${e.engagement_code} berakhir ${e.end_date}`, href: "/dashboard/engagements" });
      }
    }
    for (const o of obligations) {
      const eff = effective(o);
      if (eff === "terlambat") warn.push({ sev: "critical", text: `Kewajiban "${o.title}" TERLAMBAT (${o.due_date})`, href: "/dashboard/kepatuhan" });
      else if (eff === "jatuh_tempo") warn.push({ sev: "warn", text: `Kewajiban "${o.title}" jatuh tempo ${o.due_date}`, href: "/dashboard/kepatuhan" });
    }

    warn.sort((a, b) => (a.sev === b.sev ? 0 : a.sev === "critical" ? -1 : b.sev === "critical" ? 1 : a.sev === "warn" ? -1 : 1));
    setWarnings(warn.slice(0, 25));
  }

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from("compliance_obligations").select("*").order("due_date", { ascending: true }).limit(300);
    const list = (data as Obligation[]) ?? [];
    setRows(list);
    setLoading(false);
    await loadWarnings(list);
  };
  useEffect(() => { load(); }, []);

  const stats = {
    total: rows.length,
    due: rows.filter((o) => effective(o) === "jatuh_tempo").length,
    late: rows.filter((o) => effective(o) === "terlambat").length,
    done: rows.filter((o) => o.status === "selesai").length,
  };

  async function nextNumber(): Promise<string> {
    const year = new Date().getFullYear();
    const { data } = await supabase.from("compliance_obligations").select("obligation_number").like("obligation_number", `CMP-${year}-%`);
    let max = 0;
    for (const r of data ?? []) {
      const m = /^CMP-\d{4}-(\d+)$/.exec((r as { obligation_number: string }).obligation_number);
      if (m) max = Math.max(max, parseInt(m[1], 10));
    }
    return `CMP-${year}-${String(max + 1).padStart(3, "0")}`;
  }

  async function openModal() {
    const num = await nextNumber();
    setForm({ ...empty, obligation_number: num });
    setError(""); setOpen(true);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    if (!form.title || !form.due_date) { setError("Nama & tenggat wajib diisi."); return; }
    setSaving(true); setError("");
    const payload = {
      obligation_number: form.obligation_number, title: form.title,
      obligation_type: form.obligation_type, due_date: form.due_date,
      recurrence: form.recurrence, owner: form.owner || null,
      status: "terjadwal", notes: form.notes || null,
    };
    const { data, error: insErr } = await supabase.from("compliance_obligations").insert(payload).select("id");
    if (insErr) { setError(insErr.message); setSaving(false); return; }
    const list = [...rows, { ...(payload as unknown as Obligation), id: (data as { id: string }[])[0].id }].sort((a, b) => a.due_date.localeCompare(b.due_date));
    setRows(list);
    setSaving(false); setOpen(false);
    await loadWarnings(list);
  }

  async function completeRow(o: Obligation) {
    const ev = prompt("Bukti pemenuhan (tautan/deskripsi):");
    if (ev === null) return;
    const { error: uErr } = await supabase.from("compliance_obligations").update({ status: "selesai", evidence: ev || "—", completed_date: today }).eq("id", o.id);
    if (uErr) { alert(uErr.message); return; }
    const list = rows.map((r) => (r.id === o.id ? { ...r, status: "selesai", evidence: ev || "—", completed_date: today } : r));
    setRows(list);
    await loadWarnings(list);
  }

  // Muat kewajiban standar (idempoten — lewati judul yang sudah ada)
  async function loadStandard() {
    if (saving || loadingStd) return;
    if (!confirm(`Muat ${STANDARD.length} kewajiban standar? (yang sudah ada tidak diduplikasi)`)) return;
    setLoadingStd(true);
    const exist = new Set(rows.map((r) => r.title));
    const fresh = STANDARD.filter((s) => !exist.has(s.title));
    if (fresh.length === 0) { alert("Semua kewajiban standar sudah terdaftar."); setLoadingStd(false); return; }
    const year = new Date().getFullYear();
    const { data: existing } = await supabase.from("compliance_obligations").select("obligation_number").like("obligation_number", `CMP-${year}-%`);
    let max = 0;
    for (const r of existing ?? []) {
      const m = /^CMP-\d{4}-(\d+)$/.exec((r as { obligation_number: string }).obligation_number);
      if (m) max = Math.max(max, parseInt(m[1], 10));
    }
    const payload = fresh.map((s) => {
      const d = new Date(); d.setMonth(d.getMonth() + s.monthsAhead);
      max += 1;
      return {
        obligation_number: `CMP-${year}-${String(max).padStart(3, "0")}`,
        title: s.title, obligation_type: s.obligation_type,
        due_date: d.toISOString().slice(0, 10), recurrence: s.recurrence,
        owner: "Compliance", status: "terjadwal",
      };
    });
    const { data, error: insErr } = await supabase.from("compliance_obligations").insert(payload).select("*");
    if (insErr) { alert(insErr.message); setLoadingStd(false); return; }
    const list = [...rows, ...((data as Obligation[]) ?? [])].sort((a, b) => a.due_date.localeCompare(b.due_date));
    setRows(list);
    setLoadingStd(false);
    await loadWarnings(list);
  }

  const chip = (label: string, bg: string, fg: string) => (
    <span style={{ fontSize: 12, fontWeight: 700, padding: "2px 9px", borderRadius: 999, background: bg, color: fg }}>{label}</span>
  );

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 16 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800 }}>⚖️ Kepatuhan &amp; Retensi</h1>
          <div style={{ fontSize: 13, color: "var(--muted)" }}>
            Early Warning Engine lintas modul · Compliance calendar · Jadwal retensi dokumen
          </div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button className="btn btn-secondary" onClick={() => exportCSV(rows.map((o) => ({
            no: o.obligation_number, kewajiban: o.title, jenis: o.obligation_type, tenggat: o.due_date,
            pengulangan: o.recurrence, penanggung: o.owner ?? "", status: o.status,
            bukti: o.evidence ?? "", selesai: o.completed_date ?? "",
          })), "kalender-kepatuhan.csv")}>⬇ Export</button>
          <button className="btn btn-secondary" onClick={loadStandard} disabled={loadingStd}>
            {loadingStd ? "Memuat…" : "⚡ Muat Kewajiban Standar"}
          </button>
          <button className="btn btn-primary" onClick={openModal}>＋ Kewajiban Baru</button>
        </div>
      </div>

      <div className="grid grid-4" style={{ marginBottom: 16 }}>
        <div className="card"><div className="kpi">{stats.total}</div><div className="kpi-label">Kewajiban Terdaftar</div></div>
        <div className="card" style={stats.due ? { border: "2px solid #f59e0b" } : {}}>
          <div className="kpi" style={{ color: "#b45309" }}>{stats.due}</div><div className="kpi-label">Jatuh Tempo ≤7 Hari</div>
        </div>
        <div className="card" style={stats.late ? { border: "2px solid #dc2626" } : {}}>
          <div className="kpi" style={{ color: "#b91c1c" }}>{stats.late}</div><div className="kpi-label">Terlambat</div>
        </div>
        <div className="card"><div className="kpi" style={{ color: "#065f46" }}>{stats.done}</div><div className="kpi-label">Selesai</div></div>
      </div>

      {/* ── EARLY WARNING ENGINE ── */}
      <div className="domain-h">🚨 Peringatan Dini (Early Warning Engine)</div>
      <div className="card" style={{ marginBottom: 16 }}>
        {warnings.length === 0 ? (
          <div style={{ fontSize: 14, color: "#065f46", fontWeight: 600 }}>
            ✅ Tidak ada peringatan aktif — seluruh SLA, COI, polis, dan kewajiban dalam ambang batas.
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {warnings.map((w, i) => (
              <a key={i} href={w.href}
                style={{
                  display: "flex", alignItems: "center", gap: 10, padding: "8px 12px", borderRadius: 10,
                  background: w.sev === "critical" ? "#fef2f2" : w.sev === "warn" ? "#fffbeb" : "#f8fafc",
                  border: `1px solid ${w.sev === "critical" ? "#fecaca" : w.sev === "warn" ? "#fde68a" : "#e2e8f0"}`,
                  color: w.sev === "critical" ? "#991b1b" : w.sev === "warn" ? "#92400e" : "#334155",
                  fontSize: 13, fontWeight: 600, textDecoration: "none",
                }}>
                <span>{w.sev === "critical" ? "🔴" : w.sev === "warn" ? "🟠" : "🔵"}</span>
                <span style={{ flex: 1 }}>{w.text}</span>
                <span style={{ opacity: 0.6 }}>→</span>
              </a>
            ))}
          </div>
        )}
      </div>

      {/* ── KALENDER KEPATUHAN ── */}
      <div className="domain-h">📅 Kalender Kepatuhan</div>
      {loading ? (
        <div className="empty">Memuat…</div>
      ) : rows.length === 0 ? (
        <div className="empty" style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 32 }}>📅</div>
          <p>Belum ada kewajiban terjadwal. Muat 6 kewajiban standar untuk mulai (audit, COI re-check, lisensi, pajak, SMK3, kontrak).</p>
          <button className="btn btn-primary" onClick={loadStandard} disabled={loadingStd}>{loadingStd ? "Memuat…" : "⚡ Muat Kewajiban Standar"}</button>
        </div>
      ) : (
        <div className="card" style={{ marginBottom: 16 }}>
          <div style={{ overflowX: "auto" }}>
            <table>
              <thead>
                <tr><th>Nomor</th><th>Kewajiban</th><th>Jenis</th><th>Tenggat</th><th>Pengulangan</th><th>Penanggung Jawab</th><th>Status</th><th>Bukti</th><th>Aksi</th></tr>
              </thead>
              <tbody>
                {rows.map((o) => {
                  const eff = effective(o);
                  return (
                    <tr key={o.id}>
                      <td style={{ fontWeight: 700 }}>{o.obligation_number}</td>
                      <td style={{ fontSize: 13 }}>{o.title}</td>
                      <td style={{ fontSize: 13 }}>{TYPE_LABEL[o.obligation_type] ?? o.obligation_type}</td>
                      <td style={{ fontSize: 13, fontWeight: eff === "terlambat" ? 700 : 400, color: eff === "terlambat" ? "#b91c1c" : eff === "jatuh_tempo" ? "#b45309" : undefined }}>
                        {formatDate(o.due_date)}
                        {eff === "terlambat" ? <div style={{ fontSize: 11 }}>+{-daysTo(o.due_date)} hari</div> : eff === "jatuh_tempo" ? <div style={{ fontSize: 11 }}>{daysTo(o.due_date)} hari lagi</div> : null}
                      </td>
                      <td style={{ fontSize: 13 }}>{o.recurrence}</td>
                      <td style={{ fontSize: 13 }}>{o.owner ?? "—"}</td>
                      <td>{chip(eff.replace("_", " "), ST_STYLE[eff].bg, ST_STYLE[eff].fg)}</td>
                      <td style={{ fontSize: 12, color: "var(--muted)" }}>{o.evidence ?? "—"}</td>
                      <td>
                        {o.status !== "selesai" && (
                          <button className="btn btn-secondary" style={{ fontSize: 12, padding: "4px 8px" }} onClick={() => completeRow(o)}>Tandai Selesai</button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── RETENSI ── */}
      <div className="domain-h">🗄️ Jadwal Retensi Dokumen (Doc 02 §7)</div>
      <div className="card">
        <div style={{ overflowX: "auto" }}>
          <table>
            <thead><tr><th>Kelas Dokumen</th><th>Masa Retensi</th><th>Dasar</th></tr></thead>
            <tbody>
              {RETENTION.map((r) => (
                <tr key={r.doc}>
                  <td style={{ fontSize: 13, fontWeight: 600 }}>{r.doc}</td>
                  <td style={{ fontSize: 13, fontWeight: 800, color: r.period.startsWith("10") ? "#1d4ed8" : "#b45309", whiteSpace: "nowrap" }}>{r.period}</td>
                  <td style={{ fontSize: 13, color: "var(--muted)" }}>{r.basis}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 10 }}>
          Arsip elektronik memakai klasifikasi kerahasiaan per SOP-002; pemusnahan hanya setelah masa retensi + persetujuan penanggung jawab arsip.
        </div>
      </div>

      <EnterpriseModal
        open={open}
        title="Kewajiban Kepatuhan Baru"
        standard="Compliance Calendar — Doc 06 / SOP-002"
        submitLabel="Simpan Kewajiban"
        error={error}
        onClose={() => setOpen(false)}
        onSubmit={submit}
        sections={[
          {
            title: "Detail Kewajiban",
            hint: "Tenggat ≤7 hari otomatis menjadi peringatan dini.",
            fields: (
              <>
                <F label="Nomor Kewajiban" required>
                  <input required value={form.obligation_number} onChange={(e) => setForm({ ...form, obligation_number: e.target.value })} />
                </F>
                <F label="Tenggat" required>
                  <input type="date" required value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} />
                </F>
                <F label="Nama Kewajiban" required span={2}>
                  <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="mis. Audit Internal Tahunan 2027" />
                </F>
                <F label="Jenis" required>
                  <select value={form.obligation_type} onChange={(e) => setForm({ ...form, obligation_type: e.target.value })}>
                    {Object.entries(TYPE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </F>
                <F label="Pengulangan" required>
                  <select value={form.recurrence} onChange={(e) => setForm({ ...form, recurrence: e.target.value })}>
                    <option value="sekali">Sekali</option><option value="bulanan">Bulanan</option>
                    <option value="kuartalan">Kuartalan</option><option value="tahunan">Tahunan</option>
                  </select>
                </F>
                <F label="Penanggung Jawab">
                  <input value={form.owner} onChange={(e) => setForm({ ...form, owner: e.target.value })} />
                </F>
                <F label="Catatan">
                  <input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
                </F>
              </>
            ),
          },
        ]}
      />
    </div>
  );
}
