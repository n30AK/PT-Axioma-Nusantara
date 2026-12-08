"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { formatIDR, formatDate } from "@/lib/format";
import EnterpriseModal, { F } from "@/components/enterprise/EnterpriseModal";

type Session = {
  id: string; code: string; title: string; category: string; instructor: string | null;
  format: string; duration_hours: number; fee_per_participant: number;
  capacity: number; enrolled: number; schedule_date: string | null;
  status: string; certificate_issued: boolean; notes: string | null;
  cpd_points: number; accreditation: string | null;
  prerequisites: string | null; valid_until: string | null;
};

const empty = {
  code: "", title: "", category: "fidic", instructor: "", format: "open",
  duration_hours: "8", fee_per_participant: "", capacity: "20", enrolled: "0",
  schedule_date: "", status: "planning", certificate_issued: false, notes: "",
  cpd_points: "0", accreditation: "", prerequisites: "", valid_until: "",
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
    if (Number(form.enrolled) > Number(form.capacity)) {
      setError("Peserta terdaftar tidak boleh melebihi kapasitas.");
      return;
    }
    const payload = {
      code: form.code, title: form.title, category: form.category,
      instructor: form.instructor || null, format: form.format,
      duration_hours: Number(form.duration_hours) || 0,
      fee_per_participant: Number(form.fee_per_participant) || 0,
      capacity: Number(form.capacity) || 0, enrolled: Number(form.enrolled) || 0,
      schedule_date: form.schedule_date || null, status: form.status,
      certificate_issued: form.certificate_issued, notes: form.notes || null,
      cpd_points: Number(form.cpd_points) || 0,
      accreditation: form.accreditation || null,
      prerequisites: form.prerequisites || null,
      valid_until: form.valid_until || null,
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
        Modul S16 — training &amp; sertifikasi profesional: CPD points, akreditasi penyelenggara,
        prasyarat peserta, dan masa berlaku sertifikat.
        Peserta terdaftar <strong>{totalEnrolled}</strong> • potensi pendapatan{" "}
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
                  {r.cpd_points > 0 && <> • ⏱ {r.cpd_points} CPD</>}
                </p>
                <p style={{ fontSize: 14 }}>👤 {r.instructor ?? "-"}{r.accreditation && <> • 🏛 {r.accreditation}</>}</p>
                <div className="price">{formatIDR(r.fee_per_participant)}<span style={{ fontSize: 13, fontWeight: 400, color: "var(--muted)" }}>/peserta</span></div>
                <div style={{ background: "#e2e8f0", borderRadius: 999, height: 8, overflow: "hidden", margin: "8px 0 4px" }}>
                  <div style={{ width: `${pct}%`, height: "100%", background: pct >= 100 ? "var(--danger)" : "var(--teal)" }} />
                </div>
                <div className="stock">{r.enrolled}/{r.capacity} peserta • {formatDate(r.schedule_date)} {r.certificate_issued && "• 📜 bersertifikat"}{r.valid_until && <> • berlaku s/d {formatDate(r.valid_until)}</>}</div>
                {r.notes && <p style={{ fontSize: 13, color: "var(--muted)" }}>{r.notes}</p>}
                <div style={{ display: "flex", gap: 8, marginTop: "auto", paddingTop: 12 }}>
                  <button className="btn btn-outline btn-sm" onClick={() => {
                    setForm({ ...r, schedule_date: r.schedule_date ?? "", fee_per_participant: String(r.fee_per_participant), duration_hours: String(r.duration_hours), capacity: String(r.capacity), enrolled: String(r.enrolled), instructor: r.instructor ?? "", notes: r.notes ?? "", cpd_points: String(r.cpd_points ?? 0), accreditation: r.accreditation ?? "", prerequisites: r.prerequisites ?? "", valid_until: r.valid_until ?? "" });
                    setEditing(r.id); setOpen(true);
                  }}>Edit</button>
                  <button className="btn btn-danger btn-sm" onClick={() => del(r.id)}>Hapus</button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <EnterpriseModal
        open={open}
        title={editing ? "Edit Sesi" : "Sesi Academy Baru"}
        standard="Professional training · CPD points, akreditasi penyelenggara, prasyarat peserta, dan masa berlaku sertifikat (LSP berizin)."
        onClose={() => { setOpen(false); setEditing(null); }}
        onSubmit={save}
        submitLabel="Simpan Sesi"
        error={error}
        sections={[
          {
            title: "Identitas Sesi",
            fields: (
              <>
                <F label="Kode" required hint="mis. ACD-FIDIC-2708.">
                  <input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="ACD-FIDIC-2708" />
                </F>
                <F label="Judul" required>
                  <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
                </F>
                <F label="Kategori" required>
                  <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                    {Object.entries(CAT).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </F>
                <F label="Format" required>
                  <select value={form.format} onChange={(e) => setForm({ ...form, format: e.target.value })}>
                    <option value="open">Open Enrollment</option>
                    <option value="corporate">Korporat</option>
                    <option value="e-learning">E-learning</option>
                  </select>
                </F>
              </>
            ),
          },
          {
            title: "Instruktur & Akreditasi",
            fields: (
              <>
                <F label="Instruktur">
                  <input value={form.instructor} onChange={(e) => setForm({ ...form, instructor: e.target.value })} />
                </F>
                <F label="Akreditasi Penyelenggara" hint="mis. LSP-P1, BNSP, ASCE, FIDIC.">
                  <input value={form.accreditation} onChange={(e) => setForm({ ...form, accreditation: e.target.value })} placeholder="LSP-P1" />
                </F>
                <F label="Prasyarat Peserta" span={2} hint="Kualifikasi/minimal pengalaman untuk ikut.">
                  <input value={form.prerequisites} onChange={(e) => setForm({ ...form, prerequisites: e.target.value })} placeholder="mis. 2 tahun pengalaman proyek konstruksi" />
                </F>
              </>
            ),
          },
          {
            title: "Jadwal & Kapasitas",
            fields: (
              <>
                <F label="Jadwal"><input type="date" value={form.schedule_date} onChange={(e) => setForm({ ...form, schedule_date: e.target.value })} /></F>
                <F label="Status" required>
                  <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                    {Object.entries(STATUS).map(([v, s]) => <option key={v} value={v}>{s.l}</option>)}
                  </select>
                </F>
                <F label="Durasi (jam)"><input type="number" min="0" step="0.5" value={form.duration_hours} onChange={(e) => setForm({ ...form, duration_hours: e.target.value })} /></F>
                <F label="Kapasitas"><input type="number" min="0" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} /></F>
                <F label="Terdaftar" hint="Validasi: ≤ kapasitas."><input type="number" min="0" value={form.enrolled} onChange={(e) => setForm({ ...form, enrolled: e.target.value })} /></F>
                <F label="Fee/Peserta (Rp)"><input type="number" min="0" value={form.fee_per_participant} onChange={(e) => setForm({ ...form, fee_per_participant: e.target.value })} /></F>
              </>
            ),
          },
          {
            title: "Sertifikasi & CPD",
            hint: "Sertifikat diterbitkan via LSP berizin; CPD points untuk perpanjangan lisensi profesi.",
            fields: (
              <>
                <F label="CPD Points" hint="Kredit pelatihan berkelanjutan.">
                  <input type="number" min="0" value={form.cpd_points} onChange={(e) => setForm({ ...form, cpd_points: e.target.value })} />
                </F>
                <F label="Berlaku S/d" hint="Masa berlaku sertifikat.">
                  <input type="date" value={form.valid_until} onChange={(e) => setForm({ ...form, valid_until: e.target.value })} />
                </F>
                <F label="Sertifikat Diterbitkan">
                  <select value={form.certificate_issued ? "1" : "0"} onChange={(e) => setForm({ ...form, certificate_issued: e.target.value === "1" })}>
                    <option value="0">Belum</option>
                    <option value="1">Sudah (via LSP)</option>
                  </select>
                </F>
                <F label="Catatan">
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
