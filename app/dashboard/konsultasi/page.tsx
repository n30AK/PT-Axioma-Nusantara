"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { formatDate, formatIDR } from "@/lib/format";
import EnterpriseModal, { F } from "@/components/enterprise/EnterpriseModal";

type Request = {
  id: string; name: string; email: string; company: string | null;
  phone: string | null; service_codes: string[]; message: string;
  status: string; created_at: string;
  assigned_to: string | null; priority: string; coi_checked: boolean;
  coi_notes: string | null; follow_up_date: string | null;
  internal_notes: string | null; estimated_value: number | null;
};

const STATUS_LABEL: Record<string, string> = {
  new: "Baru", contacted: "Sudah Dihubungi", won: "Deal", lost: "Batal",
};
const PRIORITY_LABEL: Record<string, string> = {
  low: "Rendah", normal: "Normal", high: "Tinggi", urgent: "Mendesak",
};

export default function DashboardConsultations() {
  const [rows, setRows] = useState<Request[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Request | null>(null);
  const [form, setForm] = useState({
    status: "new", assigned_to: "", priority: "normal",
    coi_checked: false, coi_notes: "", follow_up_date: "",
    internal_notes: "", estimated_value: "",
  });
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from("consultation_requests").select("*").order("created_at", { ascending: false });
    setRows(data ?? []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const open = (r: Request) => {
    setEditing(r);
    setForm({
      status: r.status ?? "new", assigned_to: r.assigned_to ?? "",
      priority: r.priority ?? "normal", coi_checked: r.coi_checked ?? false,
      coi_notes: r.coi_notes ?? "", follow_up_date: r.follow_up_date ?? "",
      internal_notes: r.internal_notes ?? "",
      estimated_value: r.estimated_value != null ? String(r.estimated_value) : "",
    });
    setError("");
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (form.coi_checked && !form.coi_notes.trim()) {
      setError("COI dinyatakan lolos — isi catatan COI (wajib audit independence).");
      return;
    }
    const { error: err } = await supabase.from("consultation_requests").update({
      status: form.status,
      assigned_to: form.assigned_to.trim() || null,
      priority: form.priority,
      coi_checked: form.coi_checked,
      coi_notes: form.coi_checked ? form.coi_notes.trim() || null : form.coi_notes.trim() || null,
      follow_up_date: form.follow_up_date || null,
      internal_notes: form.internal_notes.trim() || null,
      estimated_value: form.estimated_value ? Number(form.estimated_value) : null,
    }).eq("id", editing.id);
    if (err) { setError(err.message); return; }
    setEditing(null);
    load();
  };

  const setStatus = async (id: string, status: string) => {
    await supabase.from("consultation_requests").update({ status }).eq("id", id);
    load();
  };

  const del = async (id: string) => {
    if (!confirm("Hapus permintaan ini?")) return;
    await supabase.from("consultation_requests").delete().eq("id", id);
    load();
  };

  return (
    <>
      <h1>Permintaan Konsultasi</h1>
      <p className="desc">
        Pipeline lead-to-contract: intake lengkap, <strong>cek Conflict of Interest (COI)</strong>
        wajib sebelum engagement, penugasan konsultan, dan estimasi nilai potensial.
      </p>
      {loading ? <p className="loading">Memuat...</p> : rows.length === 0 ? (
        <p className="empty">Belum ada permintaan konsultasi.</p>
      ) : (
        <div className="grid" style={{ gap: 14 }}>
          {rows.map((r) => (
            <div className="card" key={r.id} style={r.status === "new" ? { borderLeft: "4px solid var(--teal)" } : {}}>
              <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                <strong>{r.name} {r.company && <small style={{ color: "var(--muted)" }}>— {r.company}</small>}</strong>
                <span style={{ display: "flex", gap: 6, alignItems: "center" }}>
                  <span className={`pill ${r.priority === "urgent" || r.priority === "high" ? "pill-red" : "pill-blue"}`}>
                    {PRIORITY_LABEL[r.priority] ?? r.priority ?? "Normal"}
                  </span>
                  {r.coi_checked && <span className="pill pill-green" title="Conflict of Interest dicek">COI ✓</span>}
                  <small style={{ color: "var(--muted)" }}>{formatDate(r.created_at)}</small>
                </span>
              </div>
              <p style={{ fontSize: 14, color: "var(--muted)", marginTop: 4 }}>
                {r.email} {r.phone && `• ${r.phone}`}
              </p>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", margin: "8px 0" }}>
                {r.service_codes.map((c) => <span key={c} className="code-pill">{c}</span>)}
              </div>
              <p>{r.message}</p>
              {(r.estimated_value != null || r.assigned_to || r.follow_up_date) && (
                <p style={{ fontSize: 14, color: "var(--muted)", marginTop: 6 }}>
                  {r.estimated_value != null && <>💰 Estimasi: <strong>{formatIDR(Number(r.estimated_value))}</strong> · </>}
                  {r.assigned_to && <>👤 {r.assigned_to} · </>}
                  {r.follow_up_date && <>📅 Follow-up {r.follow_up_date}</>}
                </p>
              )}
              <div style={{ display: "flex", gap: 8, marginTop: 12, alignItems: "center", flexWrap: "wrap" }}>
                <select value={r.status} onChange={(e) => setStatus(r.id, e.target.value)} style={{ width: "auto", padding: "6px 10px" }}>
                  {Object.entries(STATUS_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
                <button className="btn btn-sm" onClick={() => open(r)}>Form Intake Enterprise</button>
                <button className="btn btn-danger btn-sm" onClick={() => del(r.id)}>Hapus</button>
                <span className={`pill ${r.status === "new" ? "pill-amber" : r.status === "won" ? "pill-green" : r.status === "lost" ? "pill-red" : "pill-blue"}`}>
                  {STATUS_LABEL[r.status]}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      <EnterpriseModal
        open={!!editing}
        title="Intake Konsultasi — Lead to Contract"
        standard="Professional-services intake · COI check wajib (kemandirian jasa), penugasan konsultan, estimasi nilai, dan SLA follow-up."
        onClose={() => setEditing(null)}
        onSubmit={save}
        submitLabel="Simpan Intake"
        error={error}
        sections={[
          {
            title: "Profil Permohonan",
            hint: "Data masuk dari formulir /konsultasi.",
            fields: (
              <>
                <F label="Nama" required><input value={editing?.name ?? ""} disabled /></F>
                <F label="Perusahaan"><input value={editing?.company ?? "—"} disabled /></F>
                <F label="Email"><input value={editing?.email ?? ""} disabled /></F>
                <F label="Telepon"><input value={editing?.phone ?? "—"} disabled /></F>
                <F label="Layanan Diminta" span={2}>
                  <input value={(editing?.service_codes ?? []).join(", ") || "—"} disabled />
                </F>
                <F label="Uraian Kebutuhan" span={2}>
                  <textarea rows={3} value={editing?.message ?? ""} disabled />
                </F>
              </>
            ),
          },
          {
            title: "Conflict of Interest (COI)",
            hint: "Wajib sebelum jasa dikonfirmasi — doktrin independence (ISO/IEC 17020 & kode etik konsultan).",
            fields: (
              <>
                <F label="Status COI" required>
                  <select value={form.coi_checked ? "1" : "0"} onChange={(e) => setForm({ ...form, coi_checked: e.target.value === "1" })}>
                    <option value="0">Belum dicek</option>
                    <option value="1">Lolos — tidak ada konflik</option>
                  </select>
                </F>
                <F label="Nilai Potensial (IDR)" hint="Estimasi nilai engagement bila deal.">
                  <input type="number" min="0" value={form.estimated_value} onChange={(e) => setForm({ ...form, estimated_value: e.target.value })} placeholder="mis. 250000000" />
                </F>
                <F label="Catatan COI" span={2} hint="Sebutkan pihak terkait yang telah dicek (klien lain, pemasok, afiliasi).">
                  <textarea rows={2} value={form.coi_notes} onChange={(e) => setForm({ ...form, coi_notes: e.target.value })} placeholder="mis. Tidak ada hubungan afiliasi dengan klien X pada 12 bulan terakhir…" />
                </F>
              </>
            ),
          },
          {
            title: "Penugasan & SLA",
            hint: "Alokasikan konsultan penanggung jawab dan jadwal tindak lanjut.",
            fields: (
              <>
                <F label="Status Pipeline" required>
                  <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                    {Object.entries(STATUS_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </F>
                <F label="Prioritas" required>
                  <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                    {Object.entries(PRIORITY_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </F>
                <F label="Konsultan Penanggung Jawab">
                  <input value={form.assigned_to} onChange={(e) => setForm({ ...form, assigned_to: e.target.value })} placeholder="mis. Budi, MM." />
                </F>
                <F label="Tanggal Follow-up" hint="SLA internal: intake baru → hubungi ≤ 2 hari kerja.">
                  <input type="date" value={form.follow_up_date} onChange={(e) => setForm({ ...form, follow_up_date: e.target.value })} />
                </F>
                <F label="Catatan Internal" span={2} hint="Terlihat hanya staff — tidak dikirim ke pemohon.">
                  <textarea rows={3} value={form.internal_notes} onChange={(e) => setForm({ ...form, internal_notes: e.target.value })} placeholder="Hasil diskusi awal, kebutuhan penjelasan, risiko kredit…" />
                </F>
              </>
            ),
          },
        ]}
      />
    </>
  );
}
