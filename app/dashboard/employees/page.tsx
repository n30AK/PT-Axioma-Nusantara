"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { formatIDR, formatDate } from "@/lib/format";
import EnterpriseModal, { F } from "@/components/enterprise/EnterpriseModal";

type Employee = {
  id: string; full_name: string; email: string | null; position: string;
  department: string; salary: number; hire_date: string | null; status: string;
  npwp: string | null; bpjs_health: string | null; bpjs_employee: string | null;
  contract_type: string; bank_name: string | null; bank_account: string | null;
  emergency_contact: string | null;
};

const empty = {
  full_name: "", email: "", position: "", department: "", salary: "",
  hire_date: "", status: "active", npwp: "", bpjs_health: "", bpjs_employee: "",
  contract_type: "pkwt", bank_name: "", bank_account: "", emergency_contact: "",
};

const CONTRACT_LABEL: Record<string, string> = {
  pkwt: "PKWT (Kontrak)", pkwtt: "PKWTT (Tidak Tetap)", outsourcing: "Outsourcing", intern: "Intern",
};

export default function DashboardEmployees() {
  const [rows, setRows] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<any>(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from("employees").select("*").order("full_name");
    setRows(data ?? []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const payload = {
      full_name: form.full_name, email: form.email || null, position: form.position,
      department: form.department, salary: Number(form.salary) || 0,
      hire_date: form.hire_date || null, status: form.status,
      npwp: form.npwp || null, bpjs_health: form.bpjs_health || null,
      bpjs_employee: form.bpjs_employee || null, contract_type: form.contract_type,
      bank_name: form.bank_name || null, bank_account: form.bank_account || null,
      emergency_contact: form.emergency_contact || null,
    };
    const res = editing
      ? await supabase.from("employees").update(payload).eq("id", editing)
      : await supabase.from("employees").insert(payload);
    if (res.error) setError(res.error.message);
    else { setOpen(false); setEditing(null); setForm(empty); load(); }
  };

  const del = async (id: string) => {
    if (!confirm("Hapus karyawan ini?")) return;
    await supabase.from("employees").delete().eq("id", id);
    load();
  };

  return (
    <>
      <h1>Tim Ahli</h1>
      <p className="desc">
        Master data kepegawaian kelas HRIS enterprise — identitas perpajakan (NPWP),
        kepesertaan BPJS, jenis kontrak, kompensasi, dan data rekening penggajian.
      </p>
      <button className="btn" style={{ marginBottom: 18 }} onClick={() => { setForm(empty); setEditing(null); setOpen(true); }}>+ Tambah Anggota Tim</button>
      {loading ? <p className="loading">Memuat...</p> : rows.length === 0 ? (
        <p className="empty">Tidak ada data karyawan (RLS: hanya staff/admin yang dapat melihat).</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Nama</th><th>Jabatan</th><th>Departemen</th><th>Kontrak</th><th>Gaji</th><th>Masuk</th><th>Status</th><th>Aksi</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{r.full_name}<br /><small style={{ color: "var(--muted)" }}>{r.email}</small></td>
                  <td>{r.position}</td><td>{r.department}</td>
                  <td><span className="pill pill-blue">{CONTRACT_LABEL[r.contract_type] ?? r.contract_type}</span></td>
                  <td>{formatIDR(r.salary)}</td>
                  <td>{formatDate(r.hire_date)}</td>
                  <td><span className={`pill ${r.status === "active" ? "pill-green" : r.status === "on_leave" ? "pill-amber" : "pill-red"}`}>{r.status}</span></td>
                  <td>
                    <button className="btn btn-outline btn-sm" onClick={() => { setForm({ ...r, salary: String(r.salary), hire_date: r.hire_date ?? "", npwp: r.npwp ?? "", bpjs_health: r.bpjs_health ?? "", bpjs_employee: r.bpjs_employee ?? "", bank_name: r.bank_name ?? "", bank_account: r.bank_account ?? "", emergency_contact: r.emergency_contact ?? "", email: r.email ?? "" }); setEditing(r.id); setOpen(true); }}>Edit</button>{" "}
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
        title={editing ? "Edit Anggota Tim" : "Tambah Anggota Tim"}
        standard="HRIS master data · identitas karyawan, jenis kontrak (PKWT/PKWTT), kompensasi, NPWP, kepesertaan BPJS, dan rekening penggajian."
        onClose={() => { setOpen(false); setEditing(null); }}
        onSubmit={save}
        submitLabel="Simpan Karyawan"
        error={error}
        sections={[
          {
            title: "Identitas Karyawan",
            fields: (
              <>
                <F label="Nama Lengkap" required>
                  <input required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
                </F>
                <F label="Email" hint="Email kerja untuk komunikasi internal.">
                  <input type="email" value={form.email ?? ""} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                </F>
                <F label="NPWP" hint="15 digit — wajib untuk PPh 21.">
                  <input value={form.npwp} onChange={(e) => setForm({ ...form, npwp: e.target.value })} placeholder="mis. 0123456789012345" />
                </F>
                <F label="Kontak Darurat" hint="Nama & telepon hubungan keluarga.">
                  <input value={form.emergency_contact} onChange={(e) => setForm({ ...form, emergency_contact: e.target.value })} placeholder="mis. Sari (istri) 0812…" />
                </F>
              </>
            ),
          },
          {
            title: "Kepegawaian",
            fields: (
              <>
                <F label="Jabatan" required>
                  <input required value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })} />
                </F>
                <F label="Departemen" required>
                  <input required value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} />
                </F>
                <F label="Jenis Kontrak" required hint="Menentukan UU Ketenagakerjaan yang berlaku.">
                  <select value={form.contract_type} onChange={(e) => setForm({ ...form, contract_type: e.target.value })}>
                    {Object.entries(CONTRACT_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </F>
                <F label="Status" required>
                  <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                    <option value="active">active</option><option value="on_leave">on_leave</option><option value="terminated">terminated</option>
                  </select>
                </F>
                <F label="Tanggal Masuk">
                  <input type="date" value={form.hire_date ?? ""} onChange={(e) => setForm({ ...form, hire_date: e.target.value })} />
                </F>
                <F label="Gaji Pokok (Rp/bln)" hint="Dasar perhitungan BPJS & PPh 21.">
                  <input type="number" min="0" value={form.salary} onChange={(e) => setForm({ ...form, salary: e.target.value })} />
                </F>
              </>
            ),
          },
          {
            title: "BPJS & Penggajian",
            hint: "Data kepesertaan dan rekening untuk payroll (HRM module).",
            fields: (
              <>
                <F label="BPJS Kesehatan" hint="Nomor kepesertaan.">
                  <input value={form.bpjs_health} onChange={(e) => setForm({ ...form, bpjs_health: e.target.value })} placeholder="mis. 0001-2345-6789" />
                </F>
                <F label="BPJS Ketenagakerjaan">
                  <input value={form.bpjs_employee} onChange={(e) => setForm({ ...form, bpjs_employee: e.target.value })} placeholder="mis. 0009-8765-4321" />
                </F>
                <F label="Nama Bank">
                  <input value={form.bank_name} onChange={(e) => setForm({ ...form, bank_name: e.target.value })} placeholder="mis. BCA" />
                </F>
                <F label="Nomor Rekening">
                  <input value={form.bank_account} onChange={(e) => setForm({ ...form, bank_account: e.target.value })} placeholder="mis. 1234567890" />
                </F>
              </>
            ),
          },
        ]}
      />
    </>
  );
}
