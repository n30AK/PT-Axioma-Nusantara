"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { formatIDR, formatDate } from "@/lib/format";
import EnterpriseModal, { F } from "@/components/enterprise/EnterpriseModal";

type Engagement = {
  id: string; client_name: string; client_email: string | null;
  project_name: string | null; status: string; contract_value: number;
  created_at: string;
  start_date: string | null; end_date: string | null;
  payment_terms: string | null; sow_reference: string | null;
  penalty_clause: string | null; manager: string | null;
};

const empty = {
  client_name: "", client_email: "", project_name: "", status: "proposal",
  contract_value: "", start_date: "", end_date: "",
  payment_terms: "Termin 30-40-30", sow_reference: "", penalty_clause: "", manager: "",
};

const STATUS_LABEL: Record<string, string> = {
  proposal: "Proposal", active: "Aktif", completed: "Selesai", cancelled: "Dibatalkan",
};

export default function DashboardEngagements() {
  const [rows, setRows] = useState<Engagement[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<any>(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from("engagements").select("*").order("created_at", { ascending: false });
    setRows(data ?? []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (form.start_date && form.end_date && form.end_date < form.start_date) {
      setError("Tanggal selesai harus setelah tanggal mulai.");
      return;
    }
    const payload = {
      client_name: form.client_name, client_email: form.client_email || null,
      project_name: form.project_name || null, status: form.status,
      contract_value: Number(form.contract_value) || 0,
      start_date: form.start_date || null, end_date: form.end_date || null,
      payment_terms: form.payment_terms || null,
      sow_reference: form.sow_reference || null,
      penalty_clause: form.penalty_clause || null,
      manager: form.manager || null,
    };
    const res = editing
      ? await supabase.from("engagements").update(payload).eq("id", editing)
      : await supabase.from("engagements").insert(payload);
    if (res.error) setError(res.error.message);
    else { setOpen(false); setEditing(null); setForm(empty); load(); }
  };

  const del = async (id: string) => {
    if (!confirm("Hapus engagement ini?")) return;
    await supabase.from("engagements").delete().eq("id", id);
    load();
  };

  const total = rows.reduce((s, r) => s + Number(r.contract_value ?? 0), 0);

  return (
    <>
      <h1>Engagement Klien</h1>
      <p className="desc">
        Contract lifecycle penugasan advisory — total nilai <strong>{formatIDR(total)}</strong>.
        Setiap kontrak membawa SOW, masa berlaku, skema termin, manajer engagement, dan klausul penalty.
      </p>
      <button className="btn" style={{ marginBottom: 18 }} onClick={() => { setForm(empty); setEditing(null); setOpen(true); }}>+ Tambah Engagement</button>
      {loading ? <p className="loading">Memuat...</p> : rows.length === 0 ? (
        <p className="empty">Belum ada engagement.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Tanggal</th><th>Klien</th><th>Proyek</th><th>Masa Berlaku</th><th>Nilai</th><th>Status</th><th>Aksi</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{formatDate(r.created_at)}</td>
                  <td>{r.client_name}<br /><small style={{ color: "var(--muted)" }}>{r.client_email}</small></td>
                  <td>{r.project_name ?? "-"}<br /><small style={{ color: "var(--muted)" }}>{r.manager && `PM: ${r.manager}`}</small></td>
                  <td><small>{r.start_date ? formatDate(r.start_date) : "—"} → {r.end_date ? formatDate(r.end_date) : "—"}</small></td>
                  <td>{formatIDR(r.contract_value)}</td>
                  <td><span className={`pill ${r.status === "active" ? "pill-green" : r.status === "completed" ? "pill-blue" : r.status === "cancelled" ? "pill-red" : "pill-amber"}`}>{STATUS_LABEL[r.status] ?? r.status}</span></td>
                  <td>
                    <button className="btn btn-outline btn-sm" onClick={() => { setForm({ ...r, contract_value: String(r.contract_value), start_date: r.start_date ?? "", end_date: r.end_date ?? "", payment_terms: r.payment_terms ?? "Termin 30-40-30", sow_reference: r.sow_reference ?? "", penalty_clause: r.penalty_clause ?? "", manager: r.manager ?? "", client_email: r.client_email ?? "", project_name: r.project_name ?? "" }); setEditing(r.id); setOpen(true); }}>Edit</button>{" "}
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
        title={editing ? "Edit Engagement" : "Tambah Engagement"}
        standard="Contract lifecycle management · identitas klien, nilai kontrak, masa berlaku, skema termin, SOW reference, dan klausul penalty."
        onClose={() => { setOpen(false); setEditing(null); }}
        onSubmit={save}
        submitLabel="Simpan Engagement"
        error={error}
        sections={[
          {
            title: "Identitas Klien",
            fields: (
              <>
                <F label="Klien" required>
                  <input required value={form.client_name} onChange={(e) => setForm({ ...form, client_name: e.target.value })} />
                </F>
                <F label="Email Klien" hint="Kanal resmi korespondensi kontrak.">
                  <input type="email" value={form.client_email ?? ""} onChange={(e) => setForm({ ...form, client_email: e.target.value })} />
                </F>
              </>
            ),
          },
          {
            title: "Objek Penugasan",
            fields: (
              <>
                <F label="Nama Proyek / Engagement" span={2}>
                  <input value={form.project_name ?? ""} onChange={(e) => setForm({ ...form, project_name: e.target.value })} />
                </F>
                <F label="Status Lifecycle" required hint="proposal → active → completed/cancelled.">
                  <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                    {Object.entries(STATUS_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </F>
                <F label="Manajer Engagement" hint="Penanggung jawab internal.">
                  <input value={form.manager} onChange={(e) => setForm({ ...form, manager: e.target.value })} placeholder="mis. Arif W., MM." />
                </F>
              </>
            ),
          },
          {
            title: "Nilai & Termin",
            hint: "Komersial kontrak — nilai, mata uang IDR, dan skema termin pembayaran.",
            fields: (
              <>
                <F label="Nilai Kontrak (Rp)" required>
                  <input type="number" min="0" value={form.contract_value} onChange={(e) => setForm({ ...form, contract_value: e.target.value })} />
                </F>
                <F label="Skema Termin" hint="Pola penagihan berdasarkan milestone.">
                  <select value={form.payment_terms} onChange={(e) => setForm({ ...form, payment_terms: e.target.value })}>
                    <option>Termin 30-40-30</option>
                    <option>Termin 50-50</option>
                    <option>Bulanan (retainer)</option>
                    <option>Di muka penuh</option>
                    <option>Termin milestone</option>
                  </select>
                </F>
              </>
            ),
          },
          {
            title: "Masa Berlaku & Klausul",
            fields: (
              <>
                <F label="Mulai" hint="Validasi: selesai ≥ mulai.">
                  <input type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} />
                </F>
                <F label="Selesai">
                  <input type="date" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} />
                </F>
                <F label="SOW Reference" hint="Nomor/tautan Statement of Work.">
                  <input value={form.sow_reference} onChange={(e) => setForm({ ...form, sow_reference: e.target.value })} placeholder="mis. SOW/AXI/2026/014" />
                </F>
                <F label="Klausul Penalty" hint="Konsekuensi keterlambatan deliverable.">
                  <input value={form.penalty_clause} onChange={(e) => setForm({ ...form, penalty_clause: e.target.value })} placeholder="mis. 0,1% nilai kontrak/hari maks 10%" />
                </F>
              </>
            ),
          },
        ]}
      />
    </>
  );
}
