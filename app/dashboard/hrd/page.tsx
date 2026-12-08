"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { formatIDR, formatDate } from "@/lib/format";
import EnterpriseModal, { F } from "@/components/enterprise/EnterpriseModal";

type Employee = { id: string; full_name: string; position: string; department: string; salary: number };
type Attendance = {
  id: string; employee_id: string; work_date: string; status: string; hours: number; notes: string | null;
  employees?: Employee;
};
type Payroll = {
  id: string; employee_id: string; period: string; basic_salary: number; allowances: number;
  deductions: number; overtime_pay: number; bpjs: number; pph21: number; net_amount: number;
  status: string; paid_date: string | null; notes: string | null; employees?: Employee;
  payment_method: string; bank_account: string | null;
};

const ATT_STATUS = ["present", "absent", "leave", "remote", "sick", "overtime"] as const;
const emptyAtt = { employee_id: "", work_date: "", status: "present", hours: 8, notes: "" };
const emptyPay = {
  id: "", basic_salary: "", allowances: "", overtime_pay: "", deductions: "",
  bpjs: "", pph21: "", payment_method: "transfer", bank_account: "", notes: "",
};

export default function HrdPage() {
  const [tab, setTab] = useState<"att" | "pay">("att");
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [att, setAtt] = useState<Attendance[]>([]);
  const [pay, setPay] = useState<Payroll[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<any>(emptyAtt);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [period, setPeriod] = useState("2026-12");
  const [payForm, setPayForm] = useState<any>(emptyPay);
  const [payOpen, setPayOpen] = useState(false);

  const load = async () => {
    setLoading(true);
    const [empRes, attRes, payRes] = await Promise.all([
      supabase.from("employees").select("id, full_name, position, department, salary").order("full_name"),
      supabase.from("hrm_attendance").select("*, employees(id, full_name, position, department)").order("work_date", { ascending: false }).limit(100),
      supabase.from("hrm_payroll").select("*, employees(id, full_name, position, department, salary)").order("period", { ascending: false }).limit(100),
    ]);
    setEmployees(empRes.data ?? []);
    setAtt(attRes.data ?? []);
    setPay(payRes.data ?? []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const saveAtt = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const res = await supabase.from("hrm_attendance").insert({
      employee_id: form.employee_id, work_date: form.work_date,
      status: form.status, hours: Number(form.hours) || 8, notes: form.notes || null,
    });
    if (res.error) setError(res.error.message);
    else { setOpen(false); setForm(emptyAtt); load(); }
  };

  const delAtt = async (id: string) => {
    if (!confirm("Hapus catatan absensi ini?")) return;
    await supabase.from("hrm_attendance").delete().eq("id", id);
    load();
  };

  const generatePayroll = async () => {
    if (!confirm(`Generate payroll periode ${period} untuk semua karyawan aktif?`)) return;
    setError("");
    const active = employees;
    for (const emp of active) {
      const basic = Number(emp.salary) || 0;
      const allowances = Math.round(basic * 0.15);
      const deductions = 500000;
      const bpjs = Math.round(basic * 0.03);
      const pph21 = Math.round(basic * 0.05);
      const net = basic + allowances - deductions - bpjs - pph21;
      const { error: err } = await supabase.from("hrm_payroll").upsert({
        employee_id: emp.id, period, basic_salary: basic, allowances, deductions,
        overtime_pay: 0, bpjs, pph21, net_amount: net, status: "draft",
        notes: `Auto-generated ${period}`,
      }, { onConflict: "employee_id,period" });
      if (err) { setError(err.message); return; }
    }
    load();
  };

  const openPayEdit = (r: Payroll) => {
    setPayForm({
      id: r.id, basic_salary: String(r.basic_salary), allowances: String(r.allowances),
      overtime_pay: String(r.overtime_pay), deductions: String(r.deductions),
      bpjs: String(r.bpjs), pph21: String(r.pph21),
      payment_method: r.payment_method ?? "transfer", bank_account: r.bank_account ?? "",
      notes: r.notes ?? "",
    });
    setPayOpen(true);
    setError("");
  };

  const savePayEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const basic = Number(payForm.basic_salary) || 0;
    const allowances = Number(payForm.allowances) || 0;
    const overtime = Number(payForm.overtime_pay) || 0;
    const deductions = Number(payForm.deductions) || 0;
    const bpjs = Number(payForm.bpjs) || 0;
    const pph21 = Number(payForm.pph21) || 0;
    const net = basic + allowances + overtime - deductions - bpjs - pph21;
    if (net < 0) { setError("Komponen negatif — net payout tidak boleh < 0."); return; }
    const { error: err } = await supabase.from("hrm_payroll").update({
      basic_salary: basic, allowances, overtime_pay: overtime, deductions, bpjs, pph21,
      net_amount: net, payment_method: payForm.payment_method,
      bank_account: payForm.bank_account || null, notes: payForm.notes || null,
    }).eq("id", payForm.id);
    if (err) setError(err.message);
    else { setPayOpen(false); load(); }
  };

  const markPaid = async (id: string) => {
    await supabase.from("hrm_payroll").update({ status: "paid", paid_date: new Date().toISOString().slice(0, 10) }).eq("id", id);
    load();
  };

  const delPay = async (id: string) => {
    if (!confirm("Hapus baris payroll ini?")) return;
    await supabase.from("hrm_payroll").delete().eq("id", id);
    load();
  };

  const todayStr = new Date().toISOString().slice(0, 10);
  const todayAtt = att.filter((a) => a.work_date === todayStr);
  const presentToday = todayAtt.filter((a) => ["present", "remote", "overtime"].includes(a.status)).length;
  const periodRows = pay.filter((p) => p.period === period);
  const totalNet = periodRows.reduce((s, p) => s + Number(p.net_amount), 0);
  const totalCost = periodRows.reduce((s, p) => s + Number(p.basic_salary) + Number(p.allowances) + Number(p.overtime_pay), 0);

  const pBasic = Number(payForm.basic_salary) || 0;
  const pNet = pBasic + (Number(payForm.allowances) || 0) + (Number(payForm.overtime_pay) || 0)
    - (Number(payForm.deductions) || 0) - (Number(payForm.bpjs) || 0) - (Number(payForm.pph21) || 0);

  return (
    <>
      <h1>HRD &amp; Payroll</h1>
      <p className="desc">
        Kehadiran (ISO 30414 workforce data) &amp; penggajian — komponen basic + allowance − deduction − BPJS − PPh 21.
        Karyawan aktif <strong>{employees.length}</strong> • hadir hari ini <strong>{presentToday}</strong> • payroll {period} total net <strong>{formatIDR(totalNet)}</strong>.
      </p>

      <div style={{ display: "flex", gap: 8, marginBottom: 18, flexWrap: "wrap" }}>
        <button className={`btn ${tab === "att" ? "" : "btn-outline"}`} onClick={() => setTab("att")}>🕐 Absensi</button>
        <button className={`btn ${tab === "pay" ? "" : "btn-outline"}`} onClick={() => setTab("pay")}>💵 Payroll</button>
        <span style={{ flex: 1 }} />
        {tab === "att" ? (
          <button className="btn" onClick={() => { setForm(emptyAtt); setError(""); setOpen(true); }}>+ Catat Absensi</button>
        ) : (
          <>
            <input type="month" value={period} onChange={(e) => setPeriod(e.target.value)} style={{ padding: "8px 10px", border: "1px solid var(--border)", borderRadius: 8 }} />
            <button className="btn" onClick={generatePayroll}>⚡ Generate Payroll</button>
          </>
        )}
      </div>

      {error && !payOpen && !open && <div className="error-msg" style={{ marginBottom: 14 }}>{error}</div>}

      {loading ? <p className="loading">Memuat...</p> : tab === "att" ? (
        att.length === 0 ? <p className="empty">Belum ada catatan absensi.</p> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Tanggal</th><th>Karyawan</th><th>Departemen</th><th>Status</th><th>Jam</th><th>Aksi</th></tr></thead>
              <tbody>
                {att.map((r) => (
                  <tr key={r.id}>
                    <td>{formatDate(r.work_date)}</td>
                    <td><strong>{r.employees?.full_name ?? "-"}</strong><div style={{ fontSize: 12, color: "var(--muted)" }}>{r.employees?.position}</div></td>
                    <td>{r.employees?.department ?? "-"}</td>
                    <td><span className={`pill ${r.status === "present" ? "pill-green" : r.status === "remote" || r.status === "overtime" ? "pill-blue" : r.status === "leave" ? "pill-amber" : "pill-red"}`}>{r.status}</span></td>
                    <td>{r.hours} jam</td>
                    <td><button className="btn btn-danger btn-sm" onClick={() => delAtt(r.id)}>Hapus</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : periodRows.length === 0 ? (
        <p className="empty">Belum ada payroll untuk periode {period}. Klik “Generate Payroll”.</p>
      ) : (
        <>
          <div className="grid grid-4" style={{ marginBottom: 18 }}>
            <div className="card"><div className="kpi">{periodRows.length}</div><div className="kpi-label">Karyawan digaji</div></div>
            <div className="card"><div className="kpi">{formatIDR(totalCost)}</div><div className="kpi-label">Total gross cost</div></div>
            <div className="card"><div className="kpi">{formatIDR(totalNet)}</div><div className="kpi-label">Total net payout</div></div>
            <div className="card"><div className="kpi">{periodRows.filter((p) => p.status === "paid").length}/{periodRows.length}</div><div className="kpi-label">Sudah dibayar</div></div>
          </div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Karyawan</th><th>Basic</th><th>Allowance</th><th>Overtime</th><th>Deduction</th><th>BPJS</th><th>PPh 21</th><th>Net</th><th>Status</th><th>Aksi</th></tr></thead>
              <tbody>
                {periodRows.map((r) => (
                  <tr key={r.id}>
                    <td><strong>{r.employees?.full_name ?? "-"}</strong><div style={{ fontSize: 12, color: "var(--muted)" }}>{r.employees?.department}</div></td>
                    <td>{formatIDR(r.basic_salary)}</td>
                    <td>{formatIDR(r.allowances)}</td>
                    <td>{formatIDR(r.overtime_pay)}</td>
                    <td>-{formatIDR(r.deductions)}</td>
                    <td>-{formatIDR(r.bpjs)}</td>
                    <td>-{formatIDR(r.pph21)}</td>
                    <td><strong>{formatIDR(r.net_amount)}</strong></td>
                    <td><span className={`pill ${r.status === "paid" ? "pill-green" : r.status === "processed" ? "pill-blue" : "pill-gray"}`}>{r.status}</span></td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      <button className="btn btn-outline btn-sm" onClick={() => openPayEdit(r)}>Ubah</button>{" "}
                      {r.status !== "paid" && <button className="btn btn-outline btn-sm" onClick={() => markPaid(r.id)}>Bayar</button>}{" "}
                      <button className="btn btn-danger btn-sm" onClick={() => delPay(r.id)}>Hapus</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* ===== Form Absensi Enterprise ===== */}
      <EnterpriseModal
        open={open}
        title="Catat Absensi"
        standard="Workforce attendance · ISO 30414 — identitas karyawan, status kehadiran, jam kerja, dan catatan pengecualian."
        onClose={() => { setOpen(false); }}
        onSubmit={saveAtt}
        submitLabel="Simpan Absensi"
        error={error}
        sections={[
          {
            title: "Identitas & Jadwal",
            fields: (
              <>
                <F label="Karyawan" required span={2}>
                  <select required value={form.employee_id} onChange={(e) => setForm({ ...form, employee_id: e.target.value })}>
                    <option value="">— pilih —</option>
                    {employees.map((emp) => <option key={emp.id} value={emp.id}>{emp.full_name} ({emp.department})</option>)}
                  </select>
                </F>
                <F label="Tanggal" required>
                  <input required type="date" value={form.work_date} onChange={(e) => setForm({ ...form, work_date: e.target.value })} />
                </F>
                <F label="Jam Kerja" hint="0–24, kelipatan 0,5 jam.">
                  <input type="number" min="0" max="24" step="0.5" value={form.hours} onChange={(e) => setForm({ ...form, hours: e.target.value })} />
                </F>
              </>
            ),
          },
          {
            title: "Status Kehadiran",
            hint: "remote/overtime tetap dihitung hadir; leave/sick/absent berpengaruh ke payroll.",
            fields: (
              <>
                <F label="Status" required>
                  <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                    {ATT_STATUS.map((s) => <option key={s}>{s}</option>)}
                  </select>
                </F>
                <F label="Catatan" hint="mis. izin dokter, penugasan lapangan.">
                  <input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
                </F>
              </>
            ),
          },
        ]}
      />

      {/* ===== Form Payroll Enterprise ===== */}
      <EnterpriseModal
        open={payOpen}
        title="Ubah Komponen Payroll"
        standard="Payroll components · basic + allowance + overtime − deduction − BPJS − PPh 21 = net; metode bayar & rekening wajib cocok dengan master HRIS."
        onClose={() => setPayOpen(false)}
        onSubmit={savePayEdit}
        submitLabel="Simpan Payroll"
        error={error}
        sections={[
          {
            title: "Pendapatan",
            fields: (
              <>
                <F label="Basic Salary" required><input type="number" min="0" value={payForm.basic_salary} onChange={(e) => setPayForm({ ...payForm, basic_salary: e.target.value })} /></F>
                <F label="Allowances"><input type="number" min="0" value={payForm.allowances} onChange={(e) => setPayForm({ ...payForm, allowances: e.target.value })} /></F>
                <F label="Overtime Pay" span={2}><input type="number" min="0" value={payForm.overtime_pay} onChange={(e) => setPayForm({ ...payForm, overtime_pay: e.target.value })} /></F>
              </>
            ),
          },
          {
            title: "Potongan",
            hint: "BPJS (kesehatan + ketenagakerjaan) dan PPh 21 mengikuti komponen wajib.",
            fields: (
              <>
                <F label="Deductions"><input type="number" min="0" value={payForm.deductions} onChange={(e) => setPayForm({ ...payForm, deductions: e.target.value })} /></F>
                <F label="BPJS"><input type="number" min="0" value={payForm.bpjs} onChange={(e) => setPayForm({ ...payForm, bpjs: e.target.value })} /></F>
                <F label="PPh 21" span={2}><input type="number" min="0" value={payForm.pph21} onChange={(e) => setPayForm({ ...payForm, pph21: e.target.value })} /></F>
              </>
            ),
          },
          {
            title: "Pencairan",
            fields: (
              <>
                <F label="Metode Bayar" required>
                  <select value={payForm.payment_method} onChange={(e) => setPayForm({ ...payForm, payment_method: e.target.value })}>
                    <option value="transfer">Transfer Bank</option>
                    <option value="cash">Tunai</option>
                    <option value="e_wallet">E-Wallet</option>
                  </select>
                </F>
                <F label="Rekening Tujuan" hint="Kosongkan bila menempel rekening master HRIS.">
                  <input value={payForm.bank_account} onChange={(e) => setPayForm({ ...payForm, bank_account: e.target.value })} placeholder="mis. BCA 1234567890" />
                </F>
                <F label="Catatan" span={2}>
                  <textarea rows={2} value={payForm.notes} onChange={(e) => setPayForm({ ...payForm, notes: e.target.value })} />
                </F>
                <F label="Net (dihitung)" span={2} hint="Otomatis dari komponen di atas.">
                  <div className="ent-computed" style={{ color: pNet < 0 ? "var(--danger)" : undefined }}>
                    {formatIDR(pNet)}
                  </div>
                </F>
              </>
            ),
          },
        ]}
      />
    </>
  );
}
