"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { formatIDR, formatDate } from "@/lib/format";
import EnterpriseModal, { F } from "@/components/enterprise/EnterpriseModal";

type Opp = {
  id: string; company: string; contact_name: string | null; email: string | null;
  phone: string | null; source: string; stage: string; value: number;
  probability: number; expected_close: string | null; owner: string | null; notes: string | null;
  industry: string | null; next_action: string | null; next_action_date: string | null;
  contract_type: string | null; probability_note: string | null;
};

const STAGES = [
  { key: "lead", label: "Lead", color: "pill-gray" },
  { key: "qualified", label: "Qualified", color: "pill-blue" },
  { key: "proposal", label: "Proposal", color: "pill-amber" },
  { key: "negotiation", label: "Negotiation", color: "pill-amber" },
  { key: "won", label: "Won", color: "pill-green" },
  { key: "lost", label: "Lost", color: "pill-red" },
] as const;

const empty = {
  company: "", contact_name: "", email: "", phone: "", source: "inbound",
  stage: "lead", value: "", probability: 10, expected_close: "", owner: "", notes: "",
  industry: "", next_action: "", next_action_date: "", contract_type: "", probability_note: "",
};

const INDUSTRIES = [
  "Konstruksi & Infrastruktur", "Energi & Pertambangan", "Manufaktur",
  "Perbankan & Finansial", "Pemerintahan/BUMN", "Teknologi & Digital",
  "Logistik & Transportasi", "Pertanian & Perikanan", "Lainnya",
];
const CONTRACT_LABEL: Record<string, string> = {
  retainer: "Retainer", project: "Project-based", t_and_m: "Time & Materials", subscription: "Subscription",
};

export default function CrmPage() {
  const [rows, setRows] = useState<Opp[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<any>(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from("crm_opportunities").select("*").order("expected_close", { ascending: true, nullsFirst: false });
    setRows(data ?? []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const payload = {
      company: form.company, contact_name: form.contact_name || null, email: form.email || null,
      phone: form.phone || null, source: form.source, stage: form.stage,
      value: Number(form.value) || 0, probability: Number(form.probability) || 0,
      expected_close: form.expected_close || null, owner: form.owner || null, notes: form.notes || null,
      industry: form.industry || null,
      next_action: form.next_action || null,
      next_action_date: form.next_action_date || null,
      contract_type: form.contract_type || null,
      probability_note: form.probability_note || null,
    };
    const res = editing
      ? await supabase.from("crm_opportunities").update(payload).eq("id", editing)
      : await supabase.from("crm_opportunities").insert(payload);
    if (res.error) setError(res.error.message);
    else { setOpen(false); setEditing(null); setForm(empty); load(); }
  };

  const del = async (id: string) => {
    if (!confirm("Hapus peluang ini?")) return;
    await supabase.from("crm_opportunities").delete().eq("id", id);
    load();
  };

  const openPipeline = rows.filter((r) => !["won", "lost"].includes(r.stage));
  const pipelineValue = openPipeline.reduce((s, r) => s + Number(r.value), 0);
  const weighted = openPipeline.reduce((s, r) => s + Number(r.value) * (r.probability / 100), 0);
  const wonValue = rows.filter((r) => r.stage === "won").reduce((s, r) => s + Number(r.value), 0);

  const fValue = Number(form.value) || 0;
  const fProb = Number(form.probability) || 0;

  return (
    <>
      <h1>CRM — Pipeline Peluang</h1>
      <p className="desc">
        Siklus penjualan B2B (lead → qualified → proposal → negotiation → won/lost)
        dengan next action berjadwal, industri klien, dan tipe kontrak.
        Pipeline terbuka <strong>{formatIDR(pipelineValue)}</strong> • weighted forecast <strong>{formatIDR(weighted)}</strong> • won <strong>{formatIDR(wonValue)}</strong>.
      </p>

      <div className="grid grid-4" style={{ marginBottom: 20 }}>
        {STAGES.map((s) => {
          const items = rows.filter((r) => r.stage === s.key);
          const val = items.reduce((sum, r) => sum + Number(r.value), 0);
          return (
            <div className="card" key={s.key}>
              <span className={`pill ${s.color}`}>{s.label}</span>
              <div className="kpi" style={{ fontSize: 22, marginTop: 8 }}>{items.length}</div>
              <div className="kpi-label">{formatIDR(val)}</div>
            </div>
          );
        })}
      </div>

      <button className="btn" style={{ marginBottom: 18 }} onClick={() => { setForm(empty); setEditing(null); setOpen(true); }}>+ Tambah Peluang</button>

      {loading ? <p className="loading">Memuat...</p> : rows.length === 0 ? (
        <p className="empty">Belum ada peluang.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Perusahaan</th><th>Kontak</th><th>Sumber</th><th>Stage</th><th>Nilai</th><th>Prob.</th><th>Next Action</th><th>Close</th><th>Owner</th><th>Aksi</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td><strong>{r.company}</strong><div style={{ fontSize: 12, color: "var(--muted)" }}>{r.industry ?? ""}</div></td>
                  <td>{r.contact_name ?? "-"}<div style={{ fontSize: 12, color: "var(--muted)" }}>{r.email ?? ""}</div></td>
                  <td>{r.source}</td>
                  <td><span className={`pill ${STAGES.find((s) => s.key === r.stage)?.color ?? "pill-gray"}`}>{r.stage}</span></td>
                  <td>{formatIDR(r.value)}</td>
                  <td>{r.probability}%</td>
                  <td><small>{r.next_action ?? "—"}{r.next_action_date && <><br />{formatDate(r.next_action_date)}</>}</small></td>
                  <td>{formatDate(r.expected_close)}</td>
                  <td>{r.owner ?? "-"}</td>
                  <td>
                    <button className="btn btn-outline btn-sm" onClick={() => { setForm({ ...r, value: String(r.value), expected_close: r.expected_close ?? "", owner: r.owner ?? "", notes: r.notes ?? "", contact_name: r.contact_name ?? "", email: r.email ?? "", phone: r.phone ?? "", industry: r.industry ?? "", next_action: r.next_action ?? "", next_action_date: r.next_action_date ?? "", contract_type: r.contract_type ?? "", probability_note: r.probability_note ?? "" }); setEditing(r.id); setOpen(true); }}>Edit</button>{" "}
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
        title={editing ? "Edit Peluang" : "Tambah Peluang"}
        standard="B2B sales cycle · account profile, pipeline stage & probability, weighted forecast, dan next-action scheduling."
        onClose={() => { setOpen(false); setEditing(null); }}
        onSubmit={save}
        submitLabel="Simpan Peluang"
        error={error}
        sections={[
          {
            title: "Profil Perusahaan",
            fields: (
              <>
                <F label="Perusahaan" required>
                  <input required value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} />
                </F>
                <F label="Industri" hint="Untuk segmentasi & benchmark win-rate.">
                  <select value={form.industry} onChange={(e) => setForm({ ...form, industry: e.target.value })}>
                    <option value="">— pilih —</option>
                    {INDUSTRIES.map((i) => <option key={i}>{i}</option>)}
                  </select>
                </F>
                <F label="Sumber Lead" hint="Kanal akuisisi.">
                  <select value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })}>
                    {["inbound", "referral", "tender", "outbound", "partner", "website"].map((s) => <option key={s}>{s}</option>)}
                  </select>
                </F>
                <F label="Tipe Kontrak Diharapkan" hint="Model komersial bila deal.">
                  <select value={form.contract_type} onChange={(e) => setForm({ ...form, contract_type: e.target.value })}>
                    <option value="">— belum pasti —</option>
                    {Object.entries(CONTRACT_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </F>
              </>
            ),
          },
          {
            title: "Kontak Utama",
            fields: (
              <>
                <F label="Nama Kontak"><input value={form.contact_name} onChange={(e) => setForm({ ...form, contact_name: e.target.value })} /></F>
                <F label="Email" hint="Kanal resmi komunikasi."><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></F>
                <F label="Telepon"><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></F>
                <F label="Owner (Account Manager)">
                  <input value={form.owner} onChange={(e) => setForm({ ...form, owner: e.target.value })} />
                </F>
              </>
            ),
          },
          {
            title: "Pipeline & Forecast",
            hint: "Stage machine + probability → weighted forecast otomatis.",
            fields: (
              <>
                <F label="Stage" required>
                  <select value={form.stage} onChange={(e) => setForm({ ...form, stage: e.target.value })}>
                    {STAGES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                  </select>
                </F>
                <F label="Perkiraan Close">
                  <input type="date" value={form.expected_close} onChange={(e) => setForm({ ...form, expected_close: e.target.value })} />
                </F>
                <F label="Nilai (Rp)" required>
                  <input required type="number" min="0" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} />
                </F>
                <F label="Probabilitas (%)" hint="0–100 sesuai stage & penilaian.">
                  <input type="number" min="0" max="100" value={form.probability} onChange={(e) => setForm({ ...form, probability: e.target.value })} />
                </F>
                <F label="Catatan Probabilitas" span={2} hint="Dasar penilaian probabilitas (mis. RFQ diterima, kompetitor 2).">
                  <input value={form.probability_note} onChange={(e) => setForm({ ...form, probability_note: e.target.value })} placeholder="mis. RFQ sudah diterima, 2 kompetitor" />
                </F>
                <F label="Weighted Value" span={2} hint="nilai × probabilitas (otomatis).">
                  <div className="ent-computed">{formatIDR(fValue * fProb / 100)}</div>
                </F>
              </>
            ),
          },
          {
            title: "Next Action",
            hint: "Kegiatan tindak lanjut berjadwal — pipeline yang mati biasanya tanpa next action.",
            fields: (
              <>
                <F label="Tindakan Berikutnya" hint="mis. Kirim proposal draft, demo, follow-up telepon.">
                  <input value={form.next_action} onChange={(e) => setForm({ ...form, next_action: e.target.value })} placeholder="Kirim proposal draft" />
                </F>
                <F label="Tanggal Next Action">
                  <input type="date" value={form.next_action_date} onChange={(e) => setForm({ ...form, next_action_date: e.target.value })} />
                </F>
                <F label="Catatan" span={2}>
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
