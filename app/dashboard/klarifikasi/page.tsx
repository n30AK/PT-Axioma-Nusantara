"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { formatDate } from "@/lib/format";
import EnterpriseModal, { F } from "@/components/enterprise/EnterpriseModal";
import { exportCSV } from "@/lib/export";

type Rfi = {
  id: string; rfi_number: string; project_name: string;
  submitted_by_party: string; submitter_name: string | null;
  subject: string; question: string; contract_ref: string | null;
  attachments_note: string | null; status: string; priority: string;
  assigned_to: string | null; submitted_date: string; received_date: string | null;
  response_date: string | null; due_date: string | null; completed_date: string | null;
  analysis: string | null; naskah: string | null; peer_reviewed: boolean;
  approved_by: string | null; resolution: string | null; ba_number: string | null;
  rejection_reason: string | null; notes: string | null;
};

const STATUS: Record<string, { l: string; p: string }> = {
  diajukan: { l: "Diajukan", p: "pill-gray" },
  diterima: { l: "Diterima", p: "pill-blue" },
  dalam_klarifikasi: { l: "Dalam Klarifikasi", p: "pill-amber" },
  menunggu_persetujuan: { l: "Menunggu Persetujuan", p: "pill-amber" },
  disetujui: { l: "Disetujui ✓", p: "pill-green" },
  ditolak: { l: "Ditolak", p: "pill-red" },
  ditangguhkan: { l: "Ditangguhkan", p: "pill-gray" },
};
const PARTY: Record<string, string> = {
  owner: "Owner", kontraktor: "Kontraktor", konsultan: "Konsultan", pihak_lain: "Pihak Lain",
};
const OPEN_STATES = ["diajukan", "diterima", "dalam_klarifikasi", "menunggu_persetujuan", "ditangguhkan"];
const DONE_STATES = ["disetujui", "ditolak"];

const empty = {
  rfi_number: "", project_name: "", submitted_by_party: "owner", submitter_name: "",
  subject: "", question: "", contract_ref: "", attachments_note: "",
  status: "diajukan", priority: "normal", assigned_to: "",
  submitted_date: new Date().toISOString().slice(0, 10),
  received_date: "", response_date: "", due_date: "", completed_date: "",
  analysis: "", naskah: "", peer_reviewed: false, approved_by: "",
  resolution: "", ba_number: "", rejection_reason: "", notes: "",
};

function daysSince(d: string) {
  return Math.floor((Date.now() - new Date(d + "T00:00:00").getTime()) / 86400000);
}

export default function KlarifikasiPage() {
  const [rows, setRows] = useState<Rfi[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<any>(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("open");

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from("clarification_rfis").select("*").order("submitted_date", { ascending: false });
    setRows(data ?? []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const nextNumber = async () => {
    const year = new Date().getFullYear();
    const { data } = await supabase.from("clarification_rfis")
      .select("rfi_number").like("rfi_number", `RFI-${year}-%`);
    const max = (data ?? []).reduce((m, r) => {
      const n = parseInt(r.rfi_number.split("-")[2] ?? "0", 10);
      return Number.isFinite(n) ? Math.max(m, n) : m;
    }, 0);
    return `RFI-${year}-${String(max + 1).padStart(3, "0")}`;
  };

  const openNew = async () => {
    setForm({ ...empty, rfi_number: await nextNumber() });
    setEditing(null); setError(""); setOpen(true);
  };

  const openEdit = (r: Rfi) => {
    setForm({
      ...r,
      received_date: r.received_date ?? "", response_date: r.response_date ?? "",
      due_date: r.due_date ?? "", completed_date: r.completed_date ?? "",
      assigned_to: r.assigned_to ?? "", submitter_name: r.submitter_name ?? "",
      contract_ref: r.contract_ref ?? "", attachments_note: r.attachments_note ?? "",
      analysis: r.analysis ?? "", naskah: r.naskah ?? "", approved_by: r.approved_by ?? "",
      resolution: r.resolution ?? "", ba_number: r.ba_number ?? "",
      rejection_reason: r.rejection_reason ?? "", notes: r.notes ?? "",
    });
    setEditing(r.id); setError(""); setOpen(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (form.status === "disetujui" && (!form.approved_by.trim() || !form.resolution.trim())) {
      setError("Status Disetujui wajib: penyetuju (Manajer Delivery) + ringkasan hasil.");
      return;
    }
    if (form.status === "ditolak" && !form.rejection_reason.trim()) {
      setError("Status Ditolak wajib diisi alasan penolakan.");
      return;
    }
    if (form.submitted_date && form.due_date && form.due_date < form.submitted_date) {
      setError("Tenggat tidak boleh sebelum tanggal pengajuan.");
      return;
    }
    const payload = {
      rfi_number: form.rfi_number, project_name: form.project_name,
      submitted_by_party: form.submitted_by_party,
      submitter_name: form.submitter_name || null,
      subject: form.subject, question: form.question,
      contract_ref: form.contract_ref || null,
      attachments_note: form.attachments_note || null,
      status: form.status, priority: form.priority,
      assigned_to: form.assigned_to || null,
      submitted_date: form.submitted_date || new Date().toISOString().slice(0, 10),
      received_date: form.received_date || null,
      response_date: form.response_date || null,
      due_date: form.due_date || null,
      completed_date: form.completed_date || null,
      analysis: form.analysis || null, naskah: form.naskah || null,
      peer_reviewed: form.peer_reviewed,
      approved_by: form.approved_by || null,
      resolution: form.resolution || null,
      ba_number: form.ba_number || null,
      rejection_reason: form.rejection_reason || null,
      notes: form.notes || null,
    };
    const res = editing
      ? await supabase.from("clarification_rfis").update(payload).eq("id", editing)
      : await supabase.from("clarification_rfis").insert(payload);
    if (res.error) setError(res.error.message);
    else { setOpen(false); setEditing(null); load(); }
  };

  const quick = async (r: Rfi, patch: any) => {
    await supabase.from("clarification_rfis").update(patch).eq("id", r.id);
    load();
  };

  const del = async (id: string) => {
    if (!confirm("Hapus RFI ini?")) return;
    await supabase.from("clarification_rfis").delete().eq("id", id);
    load();
  };

  const today = new Date().toISOString().slice(0, 10);
  const filtered = rows.filter((r) =>
    filter === "all" ? true : filter === "open" ? OPEN_STATES.includes(r.status) : r.status === filter
  );
  const openCount = rows.filter((r) => OPEN_STATES.includes(r.status)).length;
  const overdue = rows.filter((r) => OPEN_STATES.includes(r.status) && r.due_date && r.due_date < today).length;
  const noSla = rows.filter((r) =>
    ["diajukan", "diterima"].includes(r.status) && !r.response_date && daysSince(r.submitted_date) >= 1
  ).length;

  return (
    <>
      <h1>Klarifikasi Proyek — Register RFI (S1)</h1>
      <p className="desc">
        SOP-003 · state machine <code>DIAJUKAN → DITERIMA → DALAM_KLARIFIKASI → MENUNGGU_PERSETUJUAN → DISETUJUI/DITOLAK</code>.
        SLA: respons ≤1 hari kerja, klarifikasi standar ≤5 hari kerja. Output: <strong>Berita Acara Klarifikasi</strong>.
      </p>

      <div className="grid grid-4" style={{ marginBottom: 18 }}>
        <div className="card"><div className="kpi">{rows.length}</div><div className="kpi-label">Total RFI</div></div>
        <div className="card"><div className="kpi">{openCount}</div><div className="kpi-label">Terbuka</div></div>
        <div className="card" style={overdue ? { border: "2px solid #dc2626" } : {}}>
          <div className="kpi" style={overdue ? { color: "#dc2626" } : {}}>{overdue}</div>
          <div className="kpi-label">Lewat Tenggat</div>
        </div>
        <div className="card" style={noSla ? { border: "2px solid #f59e0b" } : {}}>
          <div className="kpi" style={noSla ? { color: "#b45309" } : {}}>{noSla}</div>
          <div className="kpi-label">SLA Respons Lewat</div>
        </div>
      </div>

      <div className="toolbar">
        <select value={filter} onChange={(e) => setFilter(e.target.value)} style={{ width: "auto" }}>
          <option value="open">Terbuka saja</option>
          <option value="all">Semua</option>
          {Object.entries(STATUS).map(([v, s]) => <option key={v} value={v}>{s.l}</option>)}
        </select>
        <span style={{ flex: 1 }} />
        <button className="btn btn-outline" onClick={() => exportCSV(filtered.map((r) => ({
          no: r.rfi_number, proyek: r.project_name, pihak: r.submitted_by_party, subjek: r.subject,
          status: r.status, prioritas: r.priority, diajukan: r.submitted_date,
          tenggat: r.due_date ?? "", respons: r.response_date ?? "", selesai: r.completed_date ?? "",
          penanggung: r.assigned_to ?? "",
        })), "klarifikasi-rfi.csv")}>⬇ Export</button>
        <button className="btn" onClick={openNew}>+ Ajukan RFI</button>
      </div>

      {loading ? <p className="loading">Memuat...</p> : filtered.length === 0 ? (
        <p className="empty">Tidak ada RFI pada filter ini.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>No. RFI</th><th>Proyek</th><th>Pengaju</th><th>Subjek</th><th>Status</th><th>SLA / Tenggat</th><th>Penanggung</th><th>Aksi</th></tr>
            </thead>
            <tbody>
              {filtered.map((r) => {
                const age = daysSince(r.submitted_date);
                const isDone = DONE_STATES.includes(r.status);
                const isOverdue = !isDone && r.due_date && r.due_date < today;
                const noResp = ["diajukan", "diterima"].includes(r.status) && !r.response_date && age >= 1;
                return (
                  <tr key={r.id}>
                    <td><strong>{r.rfi_number}</strong><div style={{ fontSize: 12, color: "var(--muted)" }}>{formatDate(r.submitted_date)} • {age} hari</div></td>
                    <td>{r.project_name}</td>
                    <td><small>{PARTY[r.submitted_by_party]}{r.submitter_name && ` — ${r.submitter_name}`}</small></td>
                    <td>{r.subject}<div style={{ fontSize: 12, color: "var(--muted)" }}>{r.contract_ref}</div></td>
                    <td>
                      <span className={`pill ${STATUS[r.status].p}`}>{STATUS[r.status].l}</span>
                      {r.priority === "urgent" && <span className="pill pill-red" style={{ marginLeft: 4 }}>URGEN</span>}
                    </td>
                    <td>
                      {isOverdue && <span className="pill pill-red">lewat {formatDate(r.due_date)}</span>}
                      {noResp && <span className="pill pill-amber">respons lewat</span>}
                      {!isOverdue && !noResp && <small>{r.due_date ? formatDate(r.due_date) : "—"}</small>}
                      {r.response_date && <div style={{ fontSize: 12, color: "#047857" }}>respons {formatDate(r.response_date)}</div>}
                    </td>
                    <td><small>{r.assigned_to ?? "—"}</small></td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      {r.status === "diajukan" && (
                        <button className="btn btn-outline btn-sm" onClick={() => quick(r, { status: "diterima", received_date: today })}>Terima</button>
                      )}
                      {["diterima", "dalam_klarifikasi"].includes(r.status) && !r.response_date && (
                        <button className="btn btn-outline btn-sm" onClick={() => quick(r, { response_date: today })}>Catat Respons</button>
                      )}{" "}
                      <button className="btn btn-outline btn-sm" onClick={() => openEdit(r)}>Detail</button>{" "}
                      <button className="btn btn-danger btn-sm" onClick={() => del(r.id)}>Hapus</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <EnterpriseModal
        open={open}
        title={editing ? `Detail RFI — ${form.rfi_number}` : "Ajukan RFI Baru"}
        standard="SOP-003 Klarifikasi Proyek · verifikasi formal ≤1 hari, analisis kontrak/speksi/gambar, peer review, persetujuan Manajer Delivery → Berita Acara Klarifikasi."
        size="xl"
        onClose={() => { setOpen(false); setEditing(null); }}
        onSubmit={save}
        submitLabel="Simpan RFI"
        error={error}
        sections={[
          {
            title: "Identitas Pengajuan",
            hint: "Diajukan oleh Owner/Kontraktor secara setara — konsultan mendistribusikan tanpa memihak.",
            fields: (
              <>
                <F label="Nomor RFI" required hint="Otomatis RFI-TAHUN-URUT.">
                  <input required value={form.rfi_number} onChange={(e) => setForm({ ...form, rfi_number: e.target.value })} />
                </F>
                <F label="Proyek" required>
                  <input required value={form.project_name} onChange={(e) => setForm({ ...form, project_name: e.target.value })} />
                </F>
                <F label="Pihak Pengaju" required>
                  <select value={form.submitted_by_party} onChange={(e) => setForm({ ...form, submitted_by_party: e.target.value })}>
                    {Object.entries(PARTY).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </F>
                <F label="Nama Pengaju">
                  <input value={form.submitter_name} onChange={(e) => setForm({ ...form, submitter_name: e.target.value })} />
                </F>
              </>
            ),
          },
          {
            title: "Substansi Pertanyaan",
            fields: (
              <>
                <F label="Subjek" required span={2}>
                  <input required value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder="mis. Ketidaksesuaian volume BoQ gambar kerja vs RAB" />
                </F>
                <F label="Pertanyaan / Uraian Ambiguitas" required span={2}>
                  <textarea rows={4} required value={form.question} onChange={(e) => setForm({ ...form, question: e.target.value })} />
                </F>
                <F label="Referensi Kontrak" hint="Pasal / syarat umum–khusus terkait.">
                  <input value={form.contract_ref} onChange={(e) => setForm({ ...form, contract_ref: e.target.value })} placeholder="mis. Syarat Khusus Pasal 12.4 jo. Syarat Umum Pasal 8" />
                </F>
                <F label="Lampiran" hint="Daftar dokumen/gambar/speksi menyertainya.">
                  <input value={form.attachments_note} onChange={(e) => setForm({ ...form, attachments_note: e.target.value })} placeholder="mis. GAM-R01, spek struktur, BA termin 3" />
                </F>
              </>
            ),
          },
          {
            title: "Penugasan & SLA",
            hint: "SLA SOP-003: respons pertama ≤1 hari kerja; klarifikasi standar ≤5 hari kerja; kompleks ≤20 (dengan persetujuan).",
            fields: (
              <>
                <F label="Status" required>
                  <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                    {Object.entries(STATUS).map(([v, s]) => <option key={v} value={v}>{s.l.replace(" ✓", "")}</option>)}
                  </select>
                </F>
                <F label="Prioritas">
                  <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                    <option value="low">Rendah</option><option value="normal">Normal</option>
                    <option value="high">Tinggi</option><option value="urgent">Urgen</option>
                  </select>
                </F>
                <F label="Konsultan Penanggung Jawab">
                  <input value={form.assigned_to} onChange={(e) => setForm({ ...form, assigned_to: e.target.value })} />
                </F>
                <F label="Tanggal Pengajuan" required>
                  <input required type="date" value={form.submitted_date} onChange={(e) => setForm({ ...form, submitted_date: e.target.value })} />
                </F>
                <F label="Diterima (verifikasi formal)">
                  <input type="date" value={form.received_date} onChange={(e) => setForm({ ...form, received_date: e.target.value })} />
                </F>
                <F label="Respons Pertama" hint="Patokan SLA ≤1 hari kerja.">
                  <input type="date" value={form.response_date} onChange={(e) => setForm({ ...form, response_date: e.target.value })} />
                </F>
                <F label="Tenggat Penyelesaian">
                  <input type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} />
                </F>
                <F label="Selesai Pada">
                  <input type="date" value={form.completed_date} onChange={(e) => setForm({ ...form, completed_date: e.target.value })} />
                </F>
              </>
            ),
          },
          {
            title: "Analisis & Naskah Klarifikasi",
            hint: "Cocokkan kontrak, spesifikasi, gambar, dan BA sebelumnya; libatkan tenaga ahli SKK bila perlu. Peer review sebelum persetujuan.",
            fields: (
              <>
                <F label="Analisis Klarifikasi" span={2}>
                  <textarea rows={3} value={form.analysis} onChange={(e) => setForm({ ...form, analysis: e.target.value })} placeholder="Hasil pencocokan dokumen + alternatif pemahaman…" />
                </F>
                <F label="Naskah Klarifikasi" span={2}>
                  <textarea rows={3} value={form.naskah} onChange={(e) => setForm({ ...form, naskah: e.target.value })} placeholder="Draf naskah yang didistribusikan ke semua pihak…" />
                </F>
                <F label="Peer Review" hint="2 pengulas independen (SOP-008).">
                  <select value={form.peer_reviewed ? "1" : "0"} onChange={(e) => setForm({ ...form, peer_reviewed: e.target.value === "1" })}>
                    <option value="0">Belum</option><option value="1">Sudah — lolos review</option>
                  </select>
                </F>
                <F label="Disetujui Oleh" hint="Manajer Delivery.">
                  <input value={form.approved_by} onChange={(e) => setForm({ ...form, approved_by: e.target.value })} />
                </F>
              </>
            ),
          },
          {
            title: "Persetujuan & Berita Acara",
            hint: "DISETUJUI wajib: penyetuju + hasil. DITOLAK wajib: alasan.",
            fields: (
              <>
                <F label="Ringkasan Hasil / Berita Acara" span={2}>
                  <textarea rows={2} value={form.resolution} onChange={(e) => setForm({ ...form, resolution: e.target.value })} placeholder="Kesepakatan pemahaman para pihak…" />
                </F>
                <F label="Nomor Berita Acara Klarifikasi" hint="mis. BA-CLF-2026-014.">
                  <input value={form.ba_number} onChange={(e) => setForm({ ...form, ba_number: e.target.value })} />
                </F>
                <F label="Alasan Penolakan" hint="Wajib bila status Ditolak.">
                  <input value={form.rejection_reason} onChange={(e) => setForm({ ...form, rejection_reason: e.target.value })} />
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
