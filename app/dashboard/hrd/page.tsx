"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { formatIDR, formatDate } from "@/lib/format";

type Employee = { id: string; full_name: string; position: string; department: string; salary: number };
type Attendance = {
  id: string; employee_id: string; work_date: string; status: string; hours: number; notes: string | null;
  employees?: Employee;
};
type Payroll = {
  id: string; employee_id: string; period: string; basic_salary: number; allowances: number;
  deductions: number; overtime_pay: number; bpjs: number; pph21: number; net_amount: number;
  status: string; paid_date: string | null; notes: string | null; employees?: Employee;
};

const ATT_STATUS = ["present", "absent", "leave", "remote", "sick", "overtime"] as const;
const emptyAtt = { employee_id: "", work_date: "", status: "present", hours: 8, notes: "" };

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

      {error && <div className="error-msg" style={{ marginBottom: 14 }}>{error}</div>}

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
                    <td>
                      {r.status !== "paid" && <button className="btn btn-outline btn-sm" onClick={() => markPaid(r.id)}>Tandai Dibayar</button>}{" "}
                      <button className="btn btn-danger btn-sm" onClick={() => delPay(r.id)}>Hapus</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {open && (
        <div className="modal-overlay" onClick={() => setOpen(false)}>
          <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={saveAtt}>
            <h3>Catat Absensi</h3>
            {error && <div className="error-msg">{error}</div>}
            <div className="field"><label>Karyawan *</label>
              <select required value={form.employee_id} onChange={(e) => setForm({ ...form, employee_id: e.target.value })}>
                <option value="">— pilih —</option>
                {employees.map((emp) => <option key={emp.id} value={emp.id}>{emp.full_name} ({emp.department})</option>)}
              </select>
            </div>
            <div className="field"><label>Tanggal *</label><input required type="date" value={form.work_date} onChange={(e) => setForm({ ...form, work_date: e.target.value })} /></div>
            <div className="field"><label>Status</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                {ATT_STATUS.map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div className="field"><label>Jam Kerja</label><input type="number" min="0" max="24" step="0.5" value={form.hours} onChange={(e) => setForm({ ...form, hours: e.target.value })} /></div>
            <div className="field"><label>Catatan</label><input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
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
