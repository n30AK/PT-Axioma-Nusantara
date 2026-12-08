"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { formatDate } from "@/lib/format";
import EnterpriseModal, { F } from "@/components/enterprise/EnterpriseModal";

type Doc = {
  id: string; project_code: string; doc_type: string; doc_seq: number;
  revision: number; doc_number: string; title: string; status: string;
  classification: string; prepared_by: string | null; reviewed_by: string | null;
  file_url: string | null; supersedes_id: string | null; notes: string | null;
  created_at: string; updated_at: string;
};

const STATUS: Record<string, { l: string; p: string }> = {
  wip: { l: "Work In Progress", p: "pill-gray" },
  for_review: { l: "For Review", p: "pill-amber" },
  for_information: { l: "For Information", p: "pill-blue" },
  for_construction: { l: "For Construction", p: "pill-green" },
  superseded: { l: "Superseded", p: "pill-red" },
};
const CLASS: Record<string, { l: string; p: string }> = {
  public: { l: "Publik", p: "pill-green" },
  internal: { l: "Internal", p: "pill-gray" },
  confidential: { l: "Rahasia", p: "pill-amber" },
  restricted: { l: "Terbatas", p: "pill-red" },
};
const DOC_TYPES = ["CLF", "SPK", "RAB", "GAM", "LSP", "BA", "RFI", "LAP", "SOP", "LAIN"];
const TYPE_LABEL: Record<string, string> = {
  CLF: "Klarifikasi", SPK: "Surat Perintah Kerja", RAB: "Rencana Anggaran",
  GAM: "Gambar", LSP: "Laporan", BA: "Berita Acara", RFI: "RFI",
  LAP: "Laporan Periodik", SOP: "SOP", LAIN: "Lainnya",
};

const empty = {
  project_code: "", doc_type: "CLF", doc_seq: "", title: "",
  status: "wip", classification: "internal", prepared_by: "", reviewed_by: "",
  file_url: "", notes: "",
};

export default function DokumenPage() {
  const [rows, setRows] = useState<Doc[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<any>(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [projFilter, setProjFilter] = useState("");

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from("cde_documents")
      .select("*")
      .order("project_code").order("doc_type").order("doc_seq", { ascending: false }).order("revision", { ascending: false });
    setRows(data ?? []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const openNew = () => {
    setForm(empty); setEditing(null); setError(""); setOpen(true);
  };

  const openEdit = (d: Doc) => {
    setForm({
      ...d, doc_seq: String(d.doc_seq), prepared_by: d.prepared_by ?? "",
      reviewed_by: d.reviewed_by ?? "", file_url: d.file_url ?? "", notes: d.notes ?? "",
    });
    setEditing(d.id); setError(""); setOpen(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const pc = form.project_code.trim().toUpperCase();
    const dt = form.doc_type;
    if (!/^[A-Z0-9-]+$/.test(pc)) { setError("Kode proyek: huruf angka & strip saja (mis. CGK-CLF)."); return; }

    if (editing) {
      const { error: err } = await supabase.from("cde_documents").update({
        project_code: pc, doc_type: dt, title: form.title,
        status: form.status, classification: form.classification,
        prepared_by: form.prepared_by || null, reviewed_by: form.reviewed_by || null,
        file_url: form.file_url || null, notes: form.notes || null,
      }).eq("id", editing);
      if (err) setError(err.message);
      else { setOpen(false); setEditing(null); load(); }
      return;
    }

    // Dokumen baru: nomor [KODE]-[TIPE]-[NNN]-R0 (SOP-002)
    const { data: last } = await supabase.from("cde_documents")
      .select("doc_seq").eq("project_code", pc).eq("doc_type", dt)
      .order("doc_seq", { ascending: false }).limit(1);
    const seq = form.doc_seq ? Number(form.doc_seq) : (last?.[0]?.doc_seq ?? 0) + 1;
    if (!Number.isInteger(seq) || seq < 1) { setError("Nomor urut tidak valid."); return; }
    const doc_number = `${pc}-${dt}-${String(seq).padStart(3, "0")}-R0`;
    const { error: err } = await supabase.from("cde_documents").insert({
      project_code: pc, doc_type: dt, doc_seq: seq, revision: 0, doc_number,
      title: form.title, status: form.status, classification: form.classification,
      prepared_by: form.prepared_by || null, reviewed_by: form.reviewed_by || null,
      file_url: form.file_url || null, notes: form.notes || null,
    });
    if (err) setError(err.message);
    else { setOpen(false); load(); }
  };

  // Revisi baru: versi lama TIDAK dihapus → superseded + tautan supersedes_id (ISO 19650)
  const revise = async (d: Doc) => {
    if (!confirm(`Buat revisi R${d.revision + 1} untuk ${d.doc_number}? Versi lama otomatis ditandai SUPERSEDED.`)) return;
    const rev = d.revision + 1;
    const doc_number = `${d.project_code}-${d.doc_type}-${String(d.doc_seq).padStart(3, "0")}-R${rev}`;
    const { data: created, error: err } = await supabase.from("cde_documents").insert({
      project_code: d.project_code, doc_type: d.doc_type, doc_seq: d.doc_seq,
      revision: rev, doc_number, title: d.title, status: "wip",
      classification: d.classification, prepared_by: d.prepared_by,
      supersedes_id: d.id, notes: `Revisi dari ${d.doc_number}`,
    }).select().single();
    if (err) { alert(err.message); return; }
    await supabase.from("cde_documents").update({ status: "superseded" }).eq("id", d.id);
    load();
    // langsung buka form revisi baru untuk diisi
    setForm({
      ...empty, project_code: created.project_code, doc_type: created.doc_type,
      doc_seq: String(created.doc_seq), title: created.title,
      status: "wip", classification: created.classification,
      prepared_by: created.prepared_by ?? "", notes: created.notes ?? "",
    });
    setEditing(created.id); setError(""); setOpen(true);
  };

  const setStatus = async (d: Doc, status: string) => {
    await supabase.from("cde_documents").update({ status }).eq("id", d.id);
    load();
  };

  const del = async (d: Doc) => {
    if (d.status !== "superseded" && !confirm("Hapus dokumen ini? (Dokumen aktif sebaiknya direvisi, bukan dihapus.)")) return;
    if (d.status === "superseded" && !confirm("Hapus versi superseded? Audit trail akan berkurang.")) return;
    await supabase.from("cde_documents").delete().eq("id", d.id);
    load();
  };

  const projects = [...new Set(rows.map((r) => r.project_code))];
  const filtered = rows.filter((d) =>
    (filter === "all" || d.status === filter) &&
    (!projFilter || d.project_code === projFilter)
  );
  const active = rows.filter((r) => r.status !== "superseded").length;

  return (
    <>
      <h1>CDE — Common Data Environment (S3)</h1>
      <p className="desc">
        SOP-002 · ISO 19650: satu sumber kebenaran proyek. Penomoran <code>[KODE]-[TIPE]-[NNN]-R[rev]</code>,
        revisi baru = baris baru (versi lama <strong>SUPERSEDED, tidak dihapus</strong>), klasifikasi kerahasiaan, audit trail.
        Aktif <strong>{active}</strong> • total versi <strong>{rows.length}</strong>.
      </p>

      <div className="toolbar">
        <select value={projFilter} onChange={(e) => setProjFilter(e.target.value)} style={{ width: "auto" }}>
          <option value="">Semua proyek</option>
          {projects.map((p) => <option key={p}>{p}</option>)}
        </select>
        <select value={filter} onChange={(e) => setFilter(e.target.value)} style={{ width: "auto" }}>
          <option value="all">Semua status</option>
          {Object.entries(STATUS).map(([v, s]) => <option key={v} value={v}>{s.l}</option>)}
        </select>
        <span style={{ flex: 1 }} />
        <button className="btn" onClick={openNew}>+ Dokumen Baru</button>
      </div>

      {loading ? <p className="loading">Memuat...</p> : filtered.length === 0 ? (
        <p className="empty">Belum ada dokumen di CDE.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Nomor Dokumen</th><th>Judul</th><th>Jenis</th><th>Rev</th><th>Status</th><th>Klasifikasi</th><th>Penyusun</th><th>Revisi</th><th>Aksi</th></tr>
            </thead>
            <tbody>
              {filtered.map((d) => (
                <tr key={d.id} style={d.status === "superseded" ? { opacity: 0.6 } : {}}>
                  <td><strong>{d.doc_number}</strong></td>
                  <td>{d.title}</td>
                  <td><span className="pill pill-gray">{TYPE_LABEL[d.doc_type] ?? d.doc_type}</span></td>
                  <td><span className="code-pill">R{d.revision}</span></td>
                  <td>
                    <span className={`pill ${STATUS[d.status].p}`}>{STATUS[d.status].l}</span>
                    {d.supersedes_id && <div style={{ fontSize: 11, color: "var(--muted)" }}>↻ revisi</div>}
                  </td>
                  <td><span className={`pill ${CLASS[d.classification].p}`}>{CLASS[d.classification].l}</span></td>
                  <td><small>{d.prepared_by ?? "—"}{d.reviewed_by && <> · ✓ {d.reviewed_by}</>}</small></td>
                  <td><small>{formatDate(d.created_at)}</small></td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    {d.status !== "superseded" && (
                      <>
                        <button className="btn btn-outline btn-sm" onClick={() => revise(d)}>↻ Revisi</button>{" "}
                      </>
                    )}
                    <button className="btn btn-outline btn-sm" onClick={() => openEdit(d)}>Edit</button>{" "}
                    <button className="btn btn-danger btn-sm" onClick={() => del(d)}>Hapus</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <EnterpriseModal
        open={open}
        title={editing ? `Dokumen — ${form.project_code ? `${form.project_code}-${form.doc_type}` : ""}` : "Dokumen Baru di CDE"}
        standard="SOP-002 CDE (ISO 19650) · metadata wajib: nomor, revisi, status keluaran, klasifikasi kerahasiaan. Alur revisi: unggah → review → status berubah → versi lama tersimpan."
        onClose={() => { setOpen(false); setEditing(null); }}
        onSubmit={save}
        submitLabel="Simpan Dokumen"
        error={error}
        sections={[
          {
            title: "Identitas Dokumen",
            hint: "Penomoran otomatis [KODE-PROYEK]-[TIPE]-[NNN]-R0. Contoh: CGK-CLF-003-R0.",
            fields: (
              <>
                <F label="Kode Proyek" required hint="mis. CGK-CLF, SBY-TPJ.">
                  <input required value={form.project_code} onChange={(e) => setForm({ ...form, project_code: e.target.value.toUpperCase() })} placeholder="CGK-CLF" />
                </F>
                <F label="Tipe Dokumen" required>
                  <select value={form.doc_type} onChange={(e) => setForm({ ...form, doc_type: e.target.value })}>
                    {DOC_TYPES.map((t) => <option key={t} value={t}>{t} — {TYPE_LABEL[t]}</option>)}
                  </select>
                </F>
                <F label="Nomor Urut (NNN)" hint="Kosongkan untuk otomatis (lanjutan).">
                  <input type="number" min="1" value={form.doc_seq} onChange={(e) => setForm({ ...form, doc_seq: e.target.value })} placeholder="auto" />
                </F>
                <F label="Judul Dokumen" required>
                  <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
                </F>
              </>
            ),
          },
          {
            title: "Kontrol Status (ISO 19650)",
            hint: "WIP → For Review → For Information / For Construction; SUPERSEDED hanya lewat alur revisi.",
            fields: (
              <>
                <F label="Status Keluaran" required>
                  <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                    {Object.entries(STATUS).map(([v, s]) => <option key={v} value={v} disabled={v === "superseded"}>{s.l}</option>)}
                  </select>
                </F>
                <F label="Klasifikasi Kerahasiaan" required>
                  <select value={form.classification} onChange={(e) => setForm({ ...form, classification: e.target.value })}>
                    {Object.entries(CLASS).map(([v, c]) => <option key={v} value={v}>{c.l}</option>)}
                  </select>
                </F>
                <F label="Disusun Oleh">
                  <input value={form.prepared_by} onChange={(e) => setForm({ ...form, prepared_by: e.target.value })} />
                </F>
                <F label="Direview Oleh" hint="Peer review (SOP-008).">
                  <input value={form.reviewed_by} onChange={(e) => setForm({ ...form, reviewed_by: e.target.value })} />
                </F>
              </>
            ),
          },
          {
            title: "Referensi Berkas & Catatan",
            fields: (
              <>
                <F label="Tautan Berkas" span={2} hint="URL penyimpanan (SharePoint/Drive/dll) — CDE tetap menjadi register resmi.">
                  <input value={form.file_url} onChange={(e) => setForm({ ...form, file_url: e.target.value })} placeholder="https://…" />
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
