"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { formatDate, formatIDR } from "@/lib/format";
import EnterpriseModal, { F } from "@/components/enterprise/EnterpriseModal";

type Doc = {
  id: string; doc_number: string; title: string; doc_type: string;
  project_name: string | null; counterparty: string | null; governing_law: string | null;
  hierarchy_rank: number; effective_date: string | null; expiry_date: string | null;
  status: string; notes: string | null;
  contract_value: number | null; jurisdiction: string | null;
  review_cycle: string | null; last_review_date: string | null;
};

const empty = {
  doc_number: "", title: "", doc_type: "contract", project_name: "", counterparty: "",
  governing_law: "", hierarchy_rank: "1", effective_date: "", expiry_date: "",
  status: "draft", notes: "", contract_value: "", jurisdiction: "",
  review_cycle: "", last_review_date: "",
};

const TYPE_LABEL: Record<string, string> = {
  contract: "Kontrak", addendum: "Addendum", loi: "LoI", mou: "MoU",
  nda: "NDA", opinion: "Legal Opinion", other: "Lainnya",
};
const STATUS_LABEL: Record<string, string> = {
  draft: "Draf", review: "Review", executed: "Berjalan", superseded: "Digantikan", expired: "Berakhir",
};
const STATUS_PILL: Record<string, string> = {
  draft: "pill-gray", review: "pill-amber", executed: "pill-green",
  superseded: "pill-blue", expired: "pill-red",
};
const REVIEW_LABEL: Record<string, string> = {
  monthly: "Bulanan", quarterly: "Kuartalan", semi_annual: "Semesteran",
  annual: "Tahunan", on_event: "Saat Peristiwa",
};

export default function DashboardLegal() {
  const [rows, setRows] = useState<Doc[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<any>(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");

  const load = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("legal_documents")
      .select("*")
      .order("hierarchy_rank", { ascending: true })
      .order("doc_number");
    setRows(data ?? []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (form.effective_date && form.expiry_date && form.expiry_date < form.effective_date) {
      setError("Tanggal berakhir harus setelah tanggal efektif.");
      return;
    }
    const payload = {
      doc_number: form.doc_number, title: form.title, doc_type: form.doc_type,
      project_name: form.project_name || null, counterparty: form.counterparty || null,
      governing_law: form.governing_law || null,
      hierarchy_rank: Number(form.hierarchy_rank) || 1,
      effective_date: form.effective_date || null, expiry_date: form.expiry_date || null,
      status: form.status, notes: form.notes || null,
      contract_value: form.contract_value ? Number(form.contract_value) : null,
      jurisdiction: form.jurisdiction || null,
      review_cycle: form.review_cycle || null,
      last_review_date: form.last_review_date || null,
    };
    const res = editing
      ? await supabase.from("legal_documents").update(payload).eq("id", editing)
      : await supabase.from("legal_documents").insert(payload);
    if (res.error) setError(res.error.message);
    else { setOpen(false); setEditing(null); setForm(empty); load(); }
  };

  const del = async (id: string) => {
    if (!confirm("Hapus dokumen ini dari registry?")) return;
    await supabase.from("legal_documents").delete().eq("id", id);
    load();
  };

  const filtered = rows.filter((d) => filter === "all" || d.doc_type === filter || d.status === filter);
  const executed = rows.filter((d) => d.status === "executed").length;
  const inReview = rows.filter((d) => d.status === "review" || d.status === "draft").length;

  return (
    <>
      <h1>Legal Document Registry</h1>
      <p className="desc">
        Modul S7 — opini, kontrak, addendum, hierarki dokumen, nilai kontrak, yurisdiksi,
        dan siklus review berkala.
        {" "}<strong>{executed}</strong> berjalan • <strong>{inReview}</strong> dalam
        draf/review • hierarki 1 = prioritas tertinggi.
      </p>

      <div className="toolbar">
        <select value={filter} onChange={(e) => setFilter(e.target.value)} style={{ width: "auto" }}>
          <option value="all">Semua</option>
          {Object.entries(TYPE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          <option value="executed">Status: Berjalan</option>
          <option value="review">Status: Review</option>
        </select>
        <span style={{ flex: 1 }} />
        <button className="btn" onClick={() => { setForm(empty); setEditing(null); setOpen(true); }}>+ Tambah Dokumen</button>
      </div>

      {loading ? <p className="loading">Memuat...</p> : filtered.length === 0 ? (
        <p className="empty">Tidak ada dokumen (RLS: hanya staff/admin).</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Rank</th><th>No. & Judul</th><th>Jenis</th><th>Proyek / Pihak</th>
                <th>Nilai</th><th>Hukum yang Berlaku</th><th>Efektif</th><th>Review</th><th>Status</th><th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((d) => (
                <tr key={d.id}>
                  <td><span className="code-pill">{d.hierarchy_rank}</span></td>
                  <td>
                    <strong>{d.doc_number}</strong><br />
                    <span style={{ fontSize: 14 }}>{d.title}</span>
                  </td>
                  <td><span className="pill pill-gray">{TYPE_LABEL[d.doc_type]}</span></td>
                  <td>{d.project_name ?? "-"}<br /><small style={{ color: "var(--muted)" }}>{d.counterparty ?? ""}</small></td>
                  <td>{d.contract_value != null ? formatIDR(d.contract_value) : "-"}</td>
                  <td style={{ fontSize: 13 }}>{d.governing_law ?? "-"}{d.jurisdiction && <><br /><small style={{ color: "var(--muted)" }}>{d.jurisdiction}</small></>}</td>
                  <td>{formatDate(d.effective_date)}</td>
                  <td><small>{d.review_cycle ? REVIEW_LABEL[d.review_cycle] ?? d.review_cycle : "—"}{d.last_review_date && <><br />{formatDate(d.last_review_date)}</>}</small></td>
                  <td><span className={`pill ${STATUS_PILL[d.status]}`}>{STATUS_LABEL[d.status]}</span></td>
                  <td>
                    <button className="btn btn-outline btn-sm" onClick={() => {
                      setForm({ ...d, project_name: d.project_name ?? "", counterparty: d.counterparty ?? "", governing_law: d.governing_law ?? "", hierarchy_rank: String(d.hierarchy_rank), effective_date: d.effective_date ?? "", expiry_date: d.expiry_date ?? "", notes: d.notes ?? "", contract_value: d.contract_value != null ? String(d.contract_value) : "", jurisdiction: d.jurisdiction ?? "", review_cycle: d.review_cycle ?? "", last_review_date: d.last_review_date ?? "" });
                      setEditing(d.id); setOpen(true);
                    }}>Edit</button>{" "}
                    <button className="btn btn-danger btn-sm" onClick={() => del(d.id)}>Hapus</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <EnterpriseModal
        open={open}
        title={editing ? "Edit Dokumen" : "Tambah Dokumen"}
        standard="Contract registry · hierarki dokumen, governing law & yurisdiksi, nilai kontrak, dan siklus review (legal obligation tracking)."
        onClose={() => { setOpen(false); setEditing(null); }}
        onSubmit={save}
        submitLabel="Simpan Dokumen"
        error={error}
        sections={[
          {
            title: "Identitas Dokumen",
            fields: (
              <>
                <F label="Nomor Dokumen" required hint="mis. LD-2026-006.">
                  <input required value={form.doc_number} onChange={(e) => setForm({ ...form, doc_number: e.target.value })} placeholder="LD-2026-006" />
                </F>
                <F label="Judul" required>
                  <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
                </F>
                <F label="Jenis" required>
                  <select value={form.doc_type} onChange={(e) => setForm({ ...form, doc_type: e.target.value })}>
                    {Object.entries(TYPE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </F>
                <F label="Status" required>
                  <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                    {Object.entries(STATUS_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </F>
                <F label="Hierarki (1 = tertinggi)" hint="1–10; menentukan prioritas antar dokumen.">
                  <input type="number" min="1" max="10" value={form.hierarchy_rank} onChange={(e) => setForm({ ...form, hierarchy_rank: e.target.value })} />
                </F>
                <F label="Proyek Terkait">
                  <input value={form.project_name} onChange={(e) => setForm({ ...form, project_name: e.target.value })} />
                </F>
              </>
            ),
          },
          {
            title: "Para Pihak & Komersial",
            fields: (
              <>
                <F label="Pihak Lawan / Mitra">
                  <input value={form.counterparty} onChange={(e) => setForm({ ...form, counterparty: e.target.value })} />
                </F>
                <F label="Nilai Kontrak (Rp)" hint="Nilai ekonomis untuk materialitas.">
                  <input type="number" min="0" value={form.contract_value} onChange={(e) => setForm({ ...form, contract_value: e.target.value })} />
                </F>
              </>
            ),
          },
          {
            title: " Kerangka Hukum",
            hint: "Governing law, yurisdiksi penyelesaian sengketa, dan acuan peraturan.",
            fields: (
              <>
                <F label="Hukum yang Berlaku" hint="mis. UU No. 2/2017 jo. FIDIC 2017.">
                  <input value={form.governing_law} onChange={(e) => setForm({ ...form, governing_law: e.target.value })} />
                </F>
                <F label="Yurisdiksi" hint="mis. PN Jakarta Pusat / Arbitrase BANI.">
                  <input value={form.jurisdiction} onChange={(e) => setForm({ ...form, jurisdiction: e.target.value })} placeholder="PN Jakarta Pusat" />
                </F>
              </>
            ),
          },
          {
            title: "Masa Berlaku & Review",
            fields: (
              <>
                <F label="Efektif"><input type="date" value={form.effective_date} onChange={(e) => setForm({ ...form, effective_date: e.target.value })} /></F>
                <F label="Berakhir" hint="Validasi: berakhir ≥ efektif."><input type="date" value={form.expiry_date} onChange={(e) => setForm({ ...form, expiry_date: e.target.value })} /></F>
                <F label="Siklus Review" hint="Pengingat review berkala dokumen.">
                  <select value={form.review_cycle} onChange={(e) => setForm({ ...form, review_cycle: e.target.value })}>
                    <option value="">— tidak ada —</option>
                    {Object.entries(REVIEW_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </F>
                <F label="Review Terakhir">
                  <input type="date" value={form.last_review_date} onChange={(e) => setForm({ ...form, last_review_date: e.target.value })} />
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
