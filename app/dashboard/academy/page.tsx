"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { formatIDR, formatDate } from "@/lib/format";

type Session = {
  id: string; code: string; title: string; category: string; instructor: string | null;
  format: string; duration_hours: number; fee_per_participant: number;
  capacity: number; enrolled: number; schedule_date: string | null;
  status: string; certificate_issued: boolean; notes: string | null;
};

const empty = {
  code: "", title: "", category: "fidic", instructor: "", format: "open",
  duration_hours: "8", fee_per_participant: "", capacity: "20", enrolled: "0",
  schedule_date: "", status: "planning", certificate_issued: false, notes: "",
};

const CAT: Record<string, string> = {
  fidic: "FIDIC", mediation: "Mediasi", pm: "Manajemen Proyek", qs: "QS/Cost",
  hse: "HSE/SMK3", compliance: "Kepatuhan", digital: "Digital/SIGAP",
};
const STATUS: Record<string, { l: string; p: string }> = {
  planning: { l: "Perencanaan", p: "pill-gray" }, open: { l: "Pendaftaran", p: "pill-blue" },
  ongoing: { l: "Berjalan", p: "pill-amber" }, completed: { l: "Selesai", p: "pill-green" },
  cancelled: { l: "Dibatalkan", p: "pill-red" },
};

export default function DashboardAcademy() {
  const [rows, setRows] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<any>(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from("academy_sessions").select("*").order("schedule_date", { ascending: true });
    setRows(data ?? []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const payload = {
      code: form.code, title: form.title, category: form.category,
      instructor: form.instructor || null, format: form.format,
      duration_hours: Number(form.duration_hours) || 0,
      fee_per_participant: Number(form.fee_per_participant) || 0,
      capacity: Number(form.capacity) || 0, enrolled: Number(form.enrolled) || 0,
      schedule_date: form.schedule_date || null, status: form.status,
      certificate_issued: form.certificate_issued, notes: form.notes || null,
    };
    const res = editing
      ? await supabase.from("academy_sessions").update(payload).eq("id", editing)
      : await supabase.from("academy_sessions").insert(payload);
    if (res.error) setError(res.error.message);
    else { setOpen(false); setEditing(null); setForm(empty); load(); }
  };

  const del = async (id: string) => {
    if (!confirm("Hapus sesi academy ini?")) return;
    await supabase.from("academy_sessions").delete().eq("id", id);
    load();
  };

  const revenue = rows.filter((r) => r.status !== "cancelled").reduce((s, r) => s + r.fee_per_participant * r.enrolled, 0);
  const totalEnrolled = rows.reduce((s, r) => s + r.enrolled, 0);

  return (
    <>
      <h1>AXIOMA Academy</h1>
      <p className="desc">
        Modul S16 — training &amp; sertifikasi. Peserta terdaftar{" "}
        <strong>{totalEnrolled}</strong> • potensi pendapatan{" "}
        <strong>{formatIDR(revenue)}</strong> • sertifikat resmi via LSP berizin.
      </p>
      <button className="btn" style={{ marginBottom: 18 }} onClick={() => { setForm(empty); setEditing(null); setOpen(true); }}>+ Sesi Baru</button>

      {loading ? <p className="loading">Memuat...</p> : rows.length === 0 ? (
        <p className="empty">Belum ada sesi academy.</p>
      ) : (
        <div className="grid grid-3">
          {rows.map((r) => {
            const pct = r.capacity ? Math.round((r.enrolled / r.capacity) * 100) : 0;
            return (
              <div className="card product-card" key={r.id}>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span className="code-pill">{r.code}</span>
                  <span className={`pill ${STATUS[r.status].p}`}>{STATUS[r.status].l}</span>
                </div>
                <h3 style={{ marginTop: 10 }}>{r.title}</h3>
                <p style={{ fontSize: 13, color: "var(--teal-dark)", fontWeight: 600 }}>
                  {CAT[r.category]} • {r.format === "open" ? "Open Enrollment" : r.format === "corporate" ? "Korporat" : "E-learning"} • {r.duration_hours} jam
                </p>
                <p style={{ fontSize: 14 }}>👤 {r.instructor ?? "-"}</p>
                <div className="price">{formatIDR(r.fee_per_participant)}<span style={{ fontSize: 13, fontWeight: 400, color: "var(--muted)" }}>/peserta</span></div>
                <div style={{ background: "#e2e8f0", borderRadius: 999, height: 8, overflow: "hidden", margin: "8px 0 4px" }}>
                  <div style={{ width: `${pct}%`, height: "100%", background: pct >= 100 ? "var(--danger)" : "var(--teal)" }} />
                </div>
                <div className="stock">{r.enrolled}/{r.capacity} peserta • {formatDate(r.schedule_date)} {r.certificate_issued && "• 📜 bersertifikat"}</div>
                {r.notes && <p style={{ fontSize: 13, color: "var(--muted)" }}>{r.notes}</p>}
                <div style={{ display: "flex", gap: 8, marginTop: "auto", paddingTop: 12 }}>
                  <button className="btn btn-outline btn-sm" onClick={() => {
                    setForm({ ...r, schedule_date: r.schedule_date ?? "", fee_per_participant: String(r.fee_per_participant), duration_hours: String(r.duration_hours), capacity: String(r.capacity), enrolled: String(r.enrolled), instructor: r.instructor ?? "", notes: r.notes ?? "" });
                    setEditing(r.id); setOpen(true);
                  }}>Edit</button>
                  <button className="btn btn-danger btn-sm" onClick={() => del(r.id)}>Hapus</button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {open && (
        <div className="modal-overlay" onClick={() => setOpen(false)}>
          <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={save}>
            <h3>{editing ? "Edit Sesi" : "Sesi Academy Baru"}</h3>
            {error && <div className="error-msg">{error}</div>}
            <div className="field"><label>Kode</label><input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="ACD-FIDIC-2708" /></div>
            <div className="field"><label>Judul</label><input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
            <div className="field" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div><label>Kategori</label>
                <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                  {Object.entries(CAT).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
              <div><label>Format</label>
                <select value={form.format} onChange={(e) => setForm({ ...form, format: e.target.value })}>
                  <option value="open">Open Enrollment</option>
                  <option value="corporate">Korporat</option>
                  <option value="e-learning">E-learning</option>
                </select>
              </div>
            </div>
            <div className="field"><label>Instruktur</label><input value={form.instructor} onChange={(e) => setForm({ ...form, instructor: e.target.value })} /></div>
            <div className="field" style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
              <div><label>Jam</label><input type="number" min="0" step="0.5" value={form.duration_hours} onChange={(e) => setForm({ ...form, duration_hours: e.target.value })} /></div>
              <div><label>Fee/Peserta</label><input type="number" min="0" value={form.fee_per_participant} onChange={(e) => setForm({ ...form, fee_per_participant: e.target.value })} /></div>
              <div><label>Kapasitas</label><input type="number" min="0" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} /></div>
            </div>
            <div className="field" style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
              <div><label>Terdaftar</label><input type="number" min="0" value={form.enrolled} onChange={(e) => setForm({ ...form, enrolled: e.target.value })} /></div>
              <div><label>Jadwal</label><input type="date" value={form.schedule_date} onChange={(e) => setForm({ ...form, schedule_date: e.target.value })} /></div>
              <div><label>Status</label>
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  {Object.entries(STATUS).map(([v, s]) => <option key={v} value={v}>{s.l}</option>)}
                </select>
              </div>
            </div>
            <label style={{ display: "flex", gap: 8, alignItems: "center" }}><input type="checkbox" style={{ width: "auto" }} checked={form.certificate_issued} onChange={(e) => setForm({ ...form, certificate_issued: e.target.checked })} /> Sertifikat diterbitkan (via LSP)</label>
            <div className="field" style={{ marginTop: 12 }}><label>Catatan</label><textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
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
