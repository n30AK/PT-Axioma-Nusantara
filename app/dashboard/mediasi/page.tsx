"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { formatDate, formatIDR } from "@/lib/format";
import EnterpriseModal, { F } from "@/components/enterprise/EnterpriseModal";
import { exportCSV } from "@/lib/export";

type Case = {
  id: string; case_number: string; project_name: string;
  claimant_party: string; respondent_party: string; dispute_type: string;
  description: string | null; claim_value: number | null; stage: string;
  mediator: string | null; mediator_coi_checked: boolean;
  agreement_letter_date: string | null; session_date: string | null;
  deadline_date: string | null; confidentiality: boolean;
  outcome: string | null; peace_agreement_ref: string | null;
  escalation: string | null; status: string; closed_date: string | null;
  notes: string | null;
};

const STAGE: Record<string, { l: string; p: string }> = {
  pra_mediasi: { l: "Pra-Mediasi", p: "pill-gray" },
  penyampaian_posisi: { l: "Penyampaian Posisi", p: "pill-blue" },
  sesi_1: { l: "Sesi 1", p: "pill-amber" },
  sesi_2: { l: "Sesi 2", p: "pill-amber" },
  sesi_lanjutan: { l: "Sesi Lanjutan", p: "pill-amber" },
  closing: { l: "Closing", p: "pill-blue" },
};
const DISPUTE: Record<string, string> = {
  termin: "Termin", klaim: "Klaim", keterlambatan: "Keterlambatan",
  lingkup: "Lingkup Kerja", ganti_rugi: "Ganti Rugi", lainnya: "Lainnya",
};
const OUTCOME: Record<string, string> = {
  tercapai: "Tercapai Kesepakatan", belum_tercapai: "Belum Tercapai",
  berlanjut: "Mediasi Berlanjut", dieksekusi: "Perdamaian Dieksekusi",
};
const ESCALATION: Record<string, string> = {
  mediasi_lanjutan: "Mediasi Lanjutan", konsiliasi: "Konsiliasi",
  dispute_board: "Dispute Board / DAAB", arbitrase: "Arbitrase (BANI/ICC)",
  pengadilan: "Pengadilan", none: "Tidak ada — selesai",
};

const empty = {
  case_number: "", project_name: "", claimant_party: "", respondent_party: "",
  dispute_type: "termin", description: "", claim_value: "", stage: "pra_mediasi",
  mediator: "", mediator_coi_checked: false, agreement_letter_date: "",
  session_date: "", deadline_date: "", confidentiality: true, outcome: "",
  peace_agreement_ref: "", escalation: "", status: "open", closed_date: "", notes: "",
};

export default function MediasiPage() {
  const [rows, setRows] = useState<Case[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<any>(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from("mediation_cases").select("*").order("created_at", { ascending: false });
    setRows(data ?? []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const openNew = async () => {
    const year = new Date().getFullYear();
    const { data } = await supabase.from("mediation_cases").select("case_number").like("case_number", `MED-${year}-%`);
    const max = (data ?? []).reduce((m, r) => {
      const n = parseInt(r.case_number.split("-")[2] ?? "0", 10);
      return Number.isFinite(n) ? Math.max(m, n) : m;
    }, 0);
    setForm({ ...empty, case_number: `MED-${year}-${String(max + 1).padStart(3, "0")}` });
    setEditing(null); setError(""); setOpen(true);
  };

  const openEdit = (c: Case) => {
    setForm({
      ...c, claim_value: c.claim_value != null ? String(c.claim_value) : "",
      mediator: c.mediator ?? "", agreement_letter_date: c.agreement_letter_date ?? "",
      session_date: c.session_date ?? "", deadline_date: c.deadline_date ?? "",
      outcome: c.outcome ?? "", peace_agreement_ref: c.peace_agreement_ref ?? "",
      escalation: c.escalation ?? "", closed_date: c.closed_date ?? "",
      description: c.description ?? "", notes: c.notes ?? "",
    });
    setEditing(c.id); setError(""); setOpen(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const inSession = ["penyampaian_posisi", "sesi_1", "sesi_2", "sesi_lanjutan", "closing"].includes(form.stage);
    if (inSession && (!form.mediator.trim() || !form.mediator_coi_checked || !form.agreement_letter_date)) {
      setError("Tahap sesi wajib: mediator + COI mediator dicek + Surat Persetujuan Mediasi ditandatangani (SOP-004).");
      return;
    }
    if (form.outcome === "tercapai" && !form.peace_agreement_ref.trim()) {
      setError("Hasil Tercapai Kesepakatan wajib merujuk Perjanjian Perdamaian/Notulen.");
      return;
    }
    if (form.status === "closed" && (!form.outcome || !form.closed_date)) {
      setError("Menutup kasus wajib: outcome + tanggal penutupan.");
      return;
    }
    const payload = {
      case_number: form.case_number, project_name: form.project_name,
      claimant_party: form.claimant_party, respondent_party: form.respondent_party,
      dispute_type: form.dispute_type, description: form.description || null,
      claim_value: form.claim_value ? Number(form.claim_value) : null,
      stage: form.stage, mediator: form.mediator || null,
      mediator_coi_checked: form.mediator_coi_checked,
      agreement_letter_date: form.agreement_letter_date || null,
      session_date: form.session_date || null, deadline_date: form.deadline_date || null,
      confidentiality: form.confidentiality,
      outcome: form.outcome || null, peace_agreement_ref: form.peace_agreement_ref || null,
      escalation: form.escalation || null, status: form.status,
      closed_date: form.closed_date || null, notes: form.notes || null,
    };
    const res = editing
      ? await supabase.from("mediation_cases").update(payload).eq("id", editing)
      : await supabase.from("mediation_cases").insert(payload);
    if (res.error) setError(res.error.message);
    else { setOpen(false); setEditing(null); load(); }
  };

  const del = async (id: string) => {
    if (!confirm("Hapus kasus mediasi ini?")) return;
    await supabase.from("mediation_cases").delete().eq("id", id);
    load();
  };

  const today = new Date().toISOString().slice(0, 10);
  const openCases = rows.filter((c) => c.status === "open");
  const overdue = openCases.filter((c) => c.deadline_date && c.deadline_date < today).length;
  const noCoi = openCases.filter((c) => ["penyampaian_posisi", "sesi_1", "sesi_2", "sesi_lanjutan", "closing"].includes(c.stage) && !c.mediator_coi_checked).length;
  const achieved = rows.filter((c) => c.outcome === "tercapai").length;

  return (
    <>
      <h1>Mediasi &amp; Dispute Avoidance (S2)</h1>
      <p className="desc">
        SOP-004 · Pasal 88 UU No. 2/2017: musyawarah → mediasi → konsiliasi → arbitrase.
        Kerahasiaan &amp; sifat non-mengikat dijaga; COI mediator wajib sebelum sesi.
        Kasus terbuka <strong>{openCases.length}</strong> • tercapai kesepakatan <strong>{achieved}</strong>.
      </p>

      <div className="grid grid-4" style={{ marginBottom: 18 }}>
        <div className="card"><div className="kpi">{openCases.length}</div><div className="kpi-label">Kasus Berjalan</div></div>
        <div className="card" style={overdue ? { border: "2px solid #dc2626" } : {}}>
          <div className="kpi" style={overdue ? { color: "#dc2626" } : {}}>{overdue}</div>
          <div className="kpi-label">Lewat SLA 30 Hari</div>
        </div>
        <div className="card" style={noCoi ? { border: "2px solid #f59e0b" } : {}}>
          <div className="kpi" style={noCoi ? { color: "#b45309" } : {}}>{noCoi}</div>
          <div className="kpi-label">Sesi Tanpa COI Mediator</div>
        </div>
        <div className="card"><div className="kpi">{achieved}</div><div className="kpi-label">Perdamaian Tercapai</div></div>
      </div>

      <div className="toolbar">
        <span style={{ flex: 1 }} />
        <button className="btn btn-outline" onClick={() => exportCSV(rows.map((c) => ({
          no: c.case_number, proyek: c.project_name, penggugat: c.claimant_party, tergugat: c.respondent_party,
          sengketa: c.dispute_type, tahap: c.stage, mediator: c.mediator ?? "",
          sesi: c.session_date ?? "", tenggat: c.deadline_date ?? "", outcome: c.outcome ?? "", status: c.status,
        })), "mediasi.csv")}>⬇ Export</button>
        <button className="btn" onClick={openNew}>+ Kasus Mediasi</button>
      </div>

      {loading ? <p className="loading">Memuat...</p> : rows.length === 0 ? (
        <p className="empty">Belum ada kasus mediasi.</p>
      ) : (
        <div className="grid" style={{ gap: 14 }}>
          {rows.map((c) => {
            const isOverdue = c.status === "open" && c.deadline_date && c.deadline_date < today;
            const sessionStage = ["penyampaian_posisi", "sesi_1", "sesi_2", "sesi_lanjutan", "closing"].includes(c.stage);
            return (
              <div className="card" key={c.id} style={isOverdue ? { borderLeft: "4px solid #dc2626" } : {}}>
                <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                  <strong>{c.case_number} — {c.project_name}</strong>
                  <span style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    <span className="pill pill-gray">{DISPUTE[c.dispute_type]}</span>
                    <span className={`pill ${STAGE[c.stage].p}`}>{STAGE[c.stage].l}</span>
                    <span className={`pill ${c.status === "open" ? "pill-amber" : "pill-green"}`}>{c.status === "open" ? "Berjalan" : "Ditutup"}</span>
                  </span>
                </div>
                <p style={{ marginTop: 6, fontSize: 14.5 }}>
                  <strong>{c.claimant_party}</strong> <em>vs</em> <strong>{c.respondent_party}</strong>
                  {c.claim_value != null && <> • nilai sengketa <strong>{formatIDR(c.claim_value)}</strong></>}
                </p>
                {c.description && <p style={{ marginTop: 4, color: "var(--muted)", fontSize: 14 }}>{c.description}</p>}
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 10, fontSize: 13.5, alignItems: "center" }}>
                  {c.mediator && <span>🧑‍⚖️ {c.mediator}</span>}
                  <span className={`pill ${c.mediator_coi_checked ? "pill-green" : "pill-red"}`}>
                    {c.mediator_coi_checked ? "✓ COI Mediator" : "✗ COI Belum"}
                  </span>
                  {c.agreement_letter_date && <span className="pill pill-blue">SPM {formatDate(c.agreement_letter_date)}</span>}
                  {c.session_date && <span>📅 sesi {formatDate(c.session_date)}</span>}
                  {c.deadline_date && <span className={`pill ${isOverdue ? "pill-red" : "pill-gray"}`}>SLA {formatDate(c.deadline_date)}</span>}
                  {!c.confidentiality && <span className="pill pill-amber">terbuka</span>}
                </div>
                {c.outcome && (
                  <p style={{ marginTop: 8, fontSize: 14, background: "#f8fafc", border: "1px solid var(--border)", borderRadius: 8, padding: "8px 12px" }}>
                    🕊️ <strong>{OUTCOME[c.outcome]}</strong>
                    {c.peace_agreement_ref && <> — {c.peace_agreement_ref}</>}
                    {c.escalation && c.escalation !== "none" && <> • ➜ {ESCALATION[c.escalation]}</>}
                  </p>
                )}
                {c.notes && <p style={{ fontSize: 13, color: "var(--muted)", marginTop: 6 }}>📝 {c.notes}</p>}
                <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                  <button className="btn btn-outline btn-sm" onClick={() => openEdit(c)}>Detail & Proses</button>
                  <button className="btn btn-danger btn-sm" onClick={() => del(c.id)}>Hapus</button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <EnterpriseModal
        open={open}
        title={editing ? `Kasus — ${form.case_number}` : "Kasus Mediasi Baru"}
        standard="SOP-004 Mediasi · COI mediator wajib + Surat Persetujuan Mediasi sebelum sesi; hasil tercapai → Perjanjian Perdamaian; SLA perkara standar ≤30 hari kerja."
        size="lg"
        onClose={() => { setOpen(false); setEditing(null); }}
        onSubmit={save}
        submitLabel="Simpan Kasus"
        error={error}
        sections={[
          {
            title: "Identitas Perkara",
            fields: (
              <>
                <F label="Nomor Kasus" required hint="Otomatis MED-TAHUN-URUT.">
                  <input required value={form.case_number} onChange={(e) => setForm({ ...form, case_number: e.target.value })} />
                </F>
                <F label="Proyek" required>
                  <input required value={form.project_name} onChange={(e) => setForm({ ...form, project_name: e.target.value })} />
                </F>
                <F label="Pihak Penggugat/Pemohon" required>
                  <input required value={form.claimant_party} onChange={(e) => setForm({ ...form, claimant_party: e.target.value })} placeholder="mis. PT Pembangun Jaya (Kontraktor)" />
                </F>
                <F label="Pihak Tergugah/Tergugat" required>
                  <input required value={form.respondent_party} onChange={(e) => setForm({ ...form, respondent_party: e.target.value })} placeholder="mis. PT Properti Nusantara (Owner)" />
                </F>
              </>
            ),
          },
          {
            title: "Objek Sengketa",
            fields: (
              <>
                <F label="Jenis Sengketa" required>
                  <select value={form.dispute_type} onChange={(e) => setForm({ ...form, dispute_type: e.target.value })}>
                    {Object.entries(DISPUTE).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </F>
                <F label="Nilai Sengketa (Rp)">
                  <input type="number" min="0" value={form.claim_value} onChange={(e) => setForm({ ...form, claim_value: e.target.value })} />
                </F>
                <F label="Kronologi & Tuntutan" span={2}>
                  <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
                </F>
              </>
            ),
          },
          {
            title: "Proses Mediasi",
            hint: "Tahap: pra-mediasi → penyampaian posisi → sesi → closing. Sesi wajib: mediator + COI + Surat Persetujuan Mediasi.",
            fields: (
              <>
                <F label="Tahap" required>
                  <select value={form.stage} onChange={(e) => setForm({ ...form, stage: e.target.value })}>
                    {Object.entries(STAGE).map(([v, s]) => <option key={v} value={v}>{s.l}</option>)}
                  </select>
                </F>
                <F label="Status Kasus" required>
                  <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                    <option value="open">Berjalan</option>
                    <option value="closed">Ditutup</option>
                  </select>
                </F>
                <F label="Mediator">
                  <input value={form.mediator} onChange={(e) => setForm({ ...form, mediator: e.target.value })} placeholder="mis. Dr. H. Surya, S.H., M.Med." />
                </F>
                <F label="COI Mediator" required hint="Wajib sebelum sesi (SOP-004 langkah 1).">
                  <select value={form.mediator_coi_checked ? "1" : "0"} onChange={(e) => setForm({ ...form, mediator_coi_checked: e.target.value === "1" })}>
                    <option value="0">Belum dicek</option>
                    <option value="1">Lolos — tidak ada konflik</option>
                  </select>
                </F>
                <F label="Surat Persetujuan Mediasi" hint="Ditandatangani kedua pihak.">
                  <input type="date" value={form.agreement_letter_date} onChange={(e) => setForm({ ...form, agreement_letter_date: e.target.value })} />
                </F>
                <F label="Sesi Mediasi">
                  <input type="date" value={form.session_date} onChange={(e) => setForm({ ...form, session_date: e.target.value })} />
                </F>
                <F label="Tenggat (SLA ≤30 hari kerja)">
                  <input type="date" value={form.deadline_date} onChange={(e) => setForm({ ...form, deadline_date: e.target.value })} />
                </F>
                <F label="Kerahasiaan" hint="Sesi & dokumen tertutup kecuali izin/kewajiban hukum.">
                  <select value={form.confidentiality ? "1" : "0"} onChange={(e) => setForm({ ...form, confidentiality: e.target.value === "1" })}>
                    <option value="1">Rahasia (default)</option>
                    <option value="0">Terbuka (disepakati pihak)</option>
                  </select>
                </F>
              </>
            ),
          },
          {
            title: "Hasil & Eskalasi",
            hint: "Tercapai → Perjanjian Perdamaian. Belum → opsi konsiliasi / Dispute Board / arbitrase sesuai kontrak.",
            fields: (
              <>
                <F label="Outcome">
                  <select value={form.outcome} onChange={(e) => setForm({ ...form, outcome: e.target.value })}>
                    <option value="">— belum ada —</option>
                    {Object.entries(OUTCOME).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </F>
                <F label="Perjanjian Perdamaian / Notulen" hint="Wajib bila outcome = Tercapai.">
                  <input value={form.peace_agreement_ref} onChange={(e) => setForm({ ...form, peace_agreement_ref: e.target.value })} placeholder="mis. PP/MED/2026/001" />
                </F>
                <F label="Jalur Eskalasi" hint="Bila belum tercapai.">
                  <select value={form.escalation} onChange={(e) => setForm({ ...form, escalation: e.target.value })}>
                    <option value="">— pilih —</option>
                    {Object.entries(ESCALATION).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </F>
                <F label="Tutup Kasus Pada" hint="Wajib bila status Ditutup.">
                  <input type="date" value={form.closed_date} onChange={(e) => setForm({ ...form, closed_date: e.target.value })} />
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
