"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { formatDate } from "@/lib/format";
import EnterpriseModal, { F } from "@/components/enterprise/EnterpriseModal";

type Message = {
  id: string; name: string; email: string; subject: string | null;
  message: string; is_read: boolean; created_at: string;
  category: string; priority: string; assigned_to: string | null;
  response_notes: string | null; responded_at: string | null;
};

const CATEGORY_LABEL: Record<string, string> = {
  general: "Umum", sales: "Penjualan", support: "Dukungan",
  billing: "Penagihan", partnership: "Kemitraan",
};
const PRIORITY_LABEL: Record<string, string> = {
  low: "Rendah", normal: "Normal", high: "Tinggi", urgent: "Mendesak",
};

export default function DashboardMessages() {
  const [rows, setRows] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Message | null>(null);
  const [form, setForm] = useState({
    category: "general", priority: "normal", assigned_to: "",
    response_notes: "", is_read: false,
  });
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from("contact_messages").select("*").order("created_at", { ascending: false });
    setRows(data ?? []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const open = (m: Message) => {
    setEditing(m);
    setForm({
      category: m.category ?? "general", priority: m.priority ?? "normal",
      assigned_to: m.assigned_to ?? "", response_notes: m.response_notes ?? "",
      is_read: m.is_read,
    });
    setError("");
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const now = form.response_notes.trim() && !editing.responded_at ? new Date().toISOString() : editing.responded_at;
    const { error: err } = await supabase.from("contact_messages").update({
      category: form.category, priority: form.priority,
      assigned_to: form.assigned_to.trim() || null,
      response_notes: form.response_notes.trim() || null,
      responded_at: now,
      is_read: form.is_read,
    }).eq("id", editing.id);
    if (err) { setError(err.message); return; }
    setEditing(null);
    load();
  };

  const del = async (id: string) => {
    if (!confirm("Hapus pesan ini?")) return;
    await supabase.from("contact_messages").delete().eq("id", id);
    load();
  };

  const markRead = async (id: string) => {
    await supabase.from("contact_messages").update({ is_read: true }).eq("id", id);
    load();
  };

  return (
    <>
      <h1>Pesan Masuk</h1>
      <p className="desc">
        Helpdesk masuk dari formulir kontak — klasifikasi kategori & prioritas,
        penugasan petugas, dan catatan tanggapan dalam satu tiket.
      </p>
      {loading ? <p className="loading">Memuat...</p> : rows.length === 0 ? (
        <p className="empty">Tidak ada pesan (RLS: hanya staff/admin yang dapat melihat).</p>
      ) : (
        <div className="grid" style={{ gap: 14 }}>
          {rows.map((r) => (
            <div className="card" key={r.id} style={!r.is_read ? { borderLeft: "4px solid var(--teal)" } : {}}>
              <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                <strong>{r.name} <small style={{ color: "var(--muted)" }}>&lt;{r.email}&gt;</small></strong>
                <span style={{ display: "flex", gap: 6, alignItems: "center" }}>
                  <span className={`pill ${r.priority === "urgent" || r.priority === "high" ? "pill-red" : r.priority === "low" ? "pill-gray" : "pill-blue"}`}>
                    {PRIORITY_LABEL[r.priority] ?? r.priority}
                  </span>
                  <span className="pill pill-gray">{CATEGORY_LABEL[r.category] ?? r.category}</span>
                  <small style={{ color: "var(--muted)" }}>{formatDate(r.created_at)} {!r.is_read && <span className="pill pill-amber">baru</span>}</small>
                </span>
              </div>
              {r.subject && <p style={{ marginTop: 6 }}><strong>{r.subject}</strong></p>}
              <p style={{ marginTop: 4 }}>{r.message}</p>
              {r.response_notes && (
                <p style={{ marginTop: 6, fontSize: 14, background: "#f8fafc", border: "1px solid var(--border)", borderRadius: 8, padding: "8px 12px" }}>
                  <strong>📋 Tanggapan {r.responded_at && <small style={{ color: "var(--muted)", fontWeight: 400 }}>({formatDate(r.responded_at)})</small>}:</strong>{" "}
                  {r.response_notes}
                </p>
              )}
              {r.assigned_to && <small style={{ color: "var(--muted)" }}>👤 Ditangani: {r.assigned_to}</small>}
              <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                {!r.is_read && <button className="btn btn-outline btn-sm" onClick={() => markRead(r.id)}>Tandai Dibaca</button>}
                <button className="btn btn-sm" onClick={() => open(r)}>Tanggapi & Klasifikasi</button>
                <button className="btn btn-danger btn-sm" onClick={() => del(r.id)}>Hapus</button>
              </div>
            </div>
          ))}
        </div>
      )}

      <EnterpriseModal
        open={!!editing}
        title="Tiket Pesan — Klasifikasi & Tanggapan"
        standard="Helpdesk ticketing · klasifikasi kategori/prioritas, penugasan, dan jejak tanggapan (audit trail)."
        onClose={() => setEditing(null)}
        onSubmit={save}
        submitLabel="Simpan Tiket"
        error={error}
        sections={[
          {
            title: "Identitas Pesan",
            hint: "Data pengirim dari formulir kontak website.",
            fields: (
              <>
                <F label="Nama Pengirim" required>
                  <input value={editing?.name ?? ""} disabled />
                </F>
                <F label="Email" required>
                  <input value={editing?.email ?? ""} disabled />
                </F>
                <F label="Subjek" span={2}>
                  <input value={editing?.subject ?? "(tanpa subjek)"} disabled />
                </F>
                <F label="Isi Pesan" span={2}>
                  <textarea rows={4} value={editing?.message ?? ""} disabled />
                </F>
              </>
            ),
          },
          {
            title: "Klasifikasi & Penugasan",
            hint: "Tentukan kategori tiket, urgensitas, dan petugas penanggung jawab.",
            fields: (
              <>
                <F label="Kategori" required hint="Mengarahkan tiket ke tim terkait.">
                  <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                    {Object.entries(CATEGORY_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </F>
                <F label="Prioritas" required hint="SLA: urgent =respons ≤ 4 jam kerja.">
                  <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                    {Object.entries(PRIORITY_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </F>
                <F label="Petugas Penanggung Jawab" hint="Nama/initial staff yang menangani.">
                  <input value={form.assigned_to} onChange={(e) => setForm({ ...form, assigned_to: e.target.value })} placeholder="mis. Rina (CS)" />
                </F>
                <F label="Status Dibaca" hint="Centang setelah tiket dibuka petugas.">
                  <select value={form.is_read ? "1" : "0"} onChange={(e) => setForm({ ...form, is_read: e.target.value === "1" })}>
                    <option value="0">Belum dibaca</option>
                    <option value="1">Sudah dibaca</option>
                  </select>
                </F>
              </>
            ),
          },
          {
            title: "Tanggapan & Jejak Audit",
            hint: "Catatan resmi yang dikirim ke pengirim; waktu tanggapan otomatis tercatat.",
            fields: (
              <F label="Catatan Tanggapan" span={2} hint="Diisi saat tanggapan dikirim — timestamp otomatis tercatat.">
                <textarea rows={4} value={form.response_notes} onChange={(e) => setForm({ ...form, response_notes: e.target.value })} placeholder="Tulis ringkasan tanggapan yang telah disampaikan…" />
              </F>
            ),
          },
        ]}
      />
    </>
  );
}
