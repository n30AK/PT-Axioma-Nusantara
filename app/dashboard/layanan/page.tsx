"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import EnterpriseModal, { F } from "@/components/enterprise/EnterpriseModal";

type Service = {
  id: string; code: string; name: string; pillar: string;
  description: string | null; scope: string; is_active: boolean;
  duration_days: number | null; deliverables: string | null;
  standard_refs: string | null; fee_type: string;
};

const empty = {
  code: "", name: "", pillar: "Klarifikasi", description: "", scope: "core",
  is_active: true, duration_days: "", deliverables: "", standard_refs: "", fee_type: "fixed",
};

const FEE_LABEL: Record<string, string> = {
  fixed: "Fixed Price", t_and_m: "Time & Materials", retainer: "Retainer", success: "Success Fee",
};

export default function DashboardServices() {
  const [rows, setRows] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<any>(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from("services").select("*").order("code");
    setRows(data ?? []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const payload = {
      code: form.code.toUpperCase(), name: form.name, pillar: form.pillar,
      description: form.description || null, scope: form.scope, is_active: form.is_active,
      duration_days: form.duration_days ? Number(form.duration_days) : null,
      deliverables: form.deliverables || null,
      standard_refs: form.standard_refs || null,
      fee_type: form.fee_type,
    };
    const res = editing
      ? await supabase.from("services").update(payload).eq("id", editing)
      : await supabase.from("services").insert(payload);
    if (res.error) setError(res.error.message);
    else { setOpen(false); setEditing(null); setForm(empty); load(); }
  };

  const del = async (id: string) => {
    if (!confirm("Hapus layanan ini?")) return;
    await supabase.from("services").delete().eq("id", id);
    load();
  };

  return (
    <>
      <h1>Layanan S1–S16</h1>
      <p className="desc">
        Katalog layanan advisory AXIOMA (enam pilar) — setiap entri membawa cakupan,
        deliverable, acuan standar, dan skema fee ala SOW (Statement of Work).
      </p>
      <button className="btn" style={{ marginBottom: 18 }} onClick={() => { setForm(empty); setEditing(null); setOpen(true); }}>+ Tambah Layanan</button>
      {loading ? <p className="loading">Memuat...</p> : rows.length === 0 ? (
        <p className="empty">Belum ada layanan.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Kode</th><th>Nama</th><th>Pilar</th><th>Durasi</th><th>Fee</th><th>Status</th><th>Aksi</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td><span className="code-pill">{r.code}</span></td>
                  <td>{r.name}<br /><small style={{ color: "var(--muted)" }}>{r.standard_refs}</small></td>
                  <td>{r.pillar}</td>
                  <td>{r.duration_days ? `${r.duration_days} hari` : "—"}</td>
                  <td><span className="pill pill-blue">{FEE_LABEL[r.fee_type] ?? r.fee_type}</span></td>
                  <td><span className={`pill ${r.is_active ? "pill-green" : "pill-gray"}`}>{r.is_active ? "Aktif" : "Nonaktif"}</span></td>
                  <td>
                    <button className="btn btn-outline btn-sm" onClick={() => { setForm({ ...r, duration_days: r.duration_days ?? "", deliverables: r.deliverables ?? "", standard_refs: r.standard_refs ?? "", description: r.description ?? "" }); setEditing(r.id); setOpen(true); }}>Edit</button>{" "}
                    <button className="btn btn-danger btn-sm" onClick={() => del(r.id)}>Hapus</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <EnterpriseModal
        open={open}
        title={editing ? "Edit Layanan" : "Tambah Layanan"}
        standard="Service catalog · katalog S1–S16 dengan deliverable, acuan standar, dan skema fee (fixed / T&M / retainer / success)."
        onClose={() => { setOpen(false); setEditing(null); }}
        onSubmit={save}
        submitLabel="Simpan Layanan"
        error={error}
        sections={[
          {
            title: "Identitas Layanan",
            hint: "Kode S1–S16 mengikuti dokumen 06 (enam pilar AXIOMA).",
            fields: (
              <>
                <F label="Kode (S1–S16)" required hint="mis. S1, S9, S16.">
                  <input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />
                </F>
                <F label="Nama Layanan" required>
                  <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                </F>
                <F label="Pilar" required span={2}>
                  <select value={form.pillar} onChange={(e) => setForm({ ...form, pillar: e.target.value })}>
                    <option>Klarifikasi</option>
                    <option>Penyelesaian Sengketa</option>
                    <option>Data &amp; Digital</option>
                    <option>Advisory &amp; Assurance</option>
                    <option>Risk, Legal &amp; Financial Protection</option>
                    <option>Sustainability &amp; Capability</option>
                  </select>
                </F>
              </>
            ),
          },
          {
            title: "Cakupan & Deskripsi",
            fields: (
              <>
                <F label="Deskripsi" span={2}>
                  <textarea rows={3} value={form.description ?? ""} onChange={(e) => setForm({ ...form, description: e.target.value })} />
                </F>
                <F label="Scope Katalog">
                  <select value={form.scope} onChange={(e) => setForm({ ...form, scope: e.target.value })}>
                    <option value="core">Inti (S1–S5)</option>
                    <option value="new">Baru (S6–S16)</option>
                  </select>
                </F>
                <F label="Skema Fee" hint="Menentukan model penagihan kontrak.">
                  <select value={form.fee_type} onChange={(e) => setForm({ ...form, fee_type: e.target.value })}>
                    {Object.entries(FEE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </F>
              </>
            ),
          },
          {
            title: "Deliverable & Standar",
            hint: "Ketentuan eksekusi ala SOW — durasi, keluaran, dan acuan standar.",
            fields: (
              <>
                <F label="Durasi Estimasi (hari)" hint="Lama pelaksanaan tipis.">
                  <input type="number" min="1" value={form.duration_days} onChange={(e) => setForm({ ...form, duration_days: e.target.value })} placeholder="mis. 30" />
                </F>
                <F label="Status Katalog">
                  <select value={form.is_active ? "1" : "0"} onChange={(e) => setForm({ ...form, is_active: e.target.value === "1" })}>
                    <option value="1">Aktif — ditawarkan</option>
                    <option value="0">Nonaktif — tidak ditawarkan</option>
                  </select>
                </F>
                <F label="Deliverable" span={2} hint="Output nyata yang diterima klien (laporan, rekomendasi, dsb).">
                  <textarea rows={2} value={form.deliverables} onChange={(e) => setForm({ ...form, deliverables: e.target.value })} placeholder="mis. Laporan gap analysis + rencana aksi 90 hari" />
                </F>
                <F label="Acuan Standar" span={2} hint="Standar/ketentuan yang dipakai (ISO, FIDIC, POJK, dsb).">
                  <input value={form.standard_refs} onChange={(e) => setForm({ ...form, standard_refs: e.target.value })} placeholder="mis. ISO 31000:2018 · POJK 21/2024" />
                </F>
              </>
            ),
          },
        ]}
      />
    </>
  );
}
