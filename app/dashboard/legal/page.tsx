"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { formatDate } from "@/lib/format";

type Doc = {
  id: string; doc_number: string; title: string; doc_type: string;
  project_name: string | null; counterparty: string | null; governing_law: string | null;
  hierarchy_rank: number; effective_date: string | null; expiry_date: string | null;
  status: string; notes: string | null;
};

const empty = {
  doc_number: "", title: "", doc_type: "contract", project_name: "", counterparty: "",
  governing_law: "", hierarchy_rank: "1", effective_date: "", expiry_date: "",
  status: "draft", notes: "",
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
    const payload = {
      doc_number: form.doc_number, title: form.title, doc_type: form.doc_type,
      project_name: form.project_name || null, counterparty: form.counterparty || null,
      governing_law: form.governing_law || null,
      hierarchy_rank: Number(form.hierarchy_rank) || 1,
      effective_date: form.effective_date || null, expiry_date: form.expiry_date || null,
      status: form.status, notes: form.notes || null,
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
        Modul S7 — opini, kontrak, addendum, dan hierarki dokumen.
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
                <th>Hukum yang Berlaku</th><th>Efektif</th><th>Status</th><th>Aksi</th>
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
                  <td style={{ fontSize: 13 }}>{d.governing_law ?? "-"}</td>
                  <td>{formatDate(d.effective_date)}</td>
                  <td><span className={`pill ${STATUS_PILL[d.status]}`}>{STATUS_LABEL[d.status]}</span></td>
                  <td>
                    <button className="btn btn-outline btn-sm" onClick={() => {
                      setForm({ ...d, project_name: d.project_name ?? "", counterparty: d.counterparty ?? "", governing_law: d.governing_law ?? "", hierarchy_rank: String(d.hierarchy_rank), effective_date: d.effective_date ?? "", expiry_date: d.expiry_date ?? "", notes: d.notes ?? "" });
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

      {open && (
        <div className="modal-overlay" onClick={() => setOpen(false)}>
          <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={save}>
            <h3>{editing ? "Edit Dokumen" : "Tambah Dokumen"}</h3>
            {error && <div className="error-msg">{error}</div>}
            <div className="field"><label>Nomor Dokumen</label><input required value={form.doc_number} onChange={(e) => setForm({ ...form, doc_number: e.target.value })} placeholder="LD-2026-006" /></div>
            <div className="field"><label>Judul</label><input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
            <div className="field" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div><label>Jenis</label>
                <select value={form.doc_type} onChange={(e) => setForm({ ...form, doc_type: e.target.value })}>
                  {Object.entries(TYPE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
              <div><label>Status</label>
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  {Object.entries(STATUS_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
            </div>
            <div className="field"><label>Proyek</label><input value={form.project_name} onChange={(e) => setForm({ ...form, project_name: e.target.value })} /></div>
            <div className="field"><label>Pihak Lawan / Mitra</label><input value={form.counterparty} onChange={(e) => setForm({ ...form, counterparty: e.target.value })} /></div>
            <div className="field"><label>Hukum yang Berlaku</label><input value={form.governing_law} onChange={(e) => setForm({ ...form, governing_law: e.target.value })} placeholder="mis. UU No. 2/2017 jo. FIDIC 2017" /></div>
            <div className="field" style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
              <div><label>Hierarki (1=tinggi)</label><input type="number" min="1" max="10" value={form.hierarchy_rank} onChange={(e) => setForm({ ...form, hierarchy_rank: e.target.value })} /></div>
              <div><label>Efektif</label><input type="date" value={form.effective_date} onChange={(e) => setForm({ ...form, effective_date: e.target.value })} /></div>
              <div><label>Berakhir</label><input type="date" value={form.expiry_date} onChange={(e) => setForm({ ...form, expiry_date: e.target.value })} /></div>
            </div>
            <div className="field"><label>Catatan</label><textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
            <div className="modal-actions">
              <button type="button" className="btn btn-outline" onClick={() => setOpen(false)}>Batal</button>
              <button className="btn">Simpan</button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
