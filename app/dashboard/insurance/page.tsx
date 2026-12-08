"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { formatIDR, formatDate } from "@/lib/format";
import EnterpriseModal, { F } from "@/components/enterprise/EnterpriseModal";

type Row = {
  id: string; policy_number: string; kind: string; type: string; insurer_name: string;
  project_name: string | null; coverage_amount: number; premium: number;
  start_date: string | null; end_date: string | null; contract_required: string | null;
  status: string; notes: string | null;
  broker: string | null; deductible: number; sum_insured: number | null;
};

const empty = {
  policy_number: "", kind: "insurance", type: "", insurer_name: "", project_name: "",
  coverage_amount: "", premium: "", start_date: "", end_date: "", contract_required: "",
  status: "active", notes: "", broker: "", deductible: "0", sum_insured: "",
};

const STATUS_LABEL: Record<string, string> = {
  active: "Aktif", expiring: "Akan Jatuh Tempo", expired: "Kedaluwarsa", claimed: "Dalam Klaim",
};
const STATUS_PILL: Record<string, string> = {
  active: "pill-green", expiring: "pill-amber", expired: "pill-red", claimed: "pill-blue",
};

export default function DashboardInsurance() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<any>(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from("insurance_bonds").select("*").order("end_date", { ascending: true });
    setRows(data ?? []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (form.start_date && form.end_date && form.end_date < form.start_date) {
      setError("Tanggal jatuh tempo harus setelah tanggal mulai.");
      return;
    }
    const payload = {
      policy_number: form.policy_number, kind: form.kind, type: form.type,
      insurer_name: form.insurer_name, project_name: form.project_name || null,
      coverage_amount: Number(form.coverage_amount) || 0, premium: Number(form.premium) || 0,
      start_date: form.start_date || null, end_date: form.end_date || null,
      contract_required: form.contract_required || null, status: form.status,
      notes: form.notes || null,
      broker: form.broker || null,
      deductible: Number(form.deductible) || 0,
      sum_insured: form.sum_insured ? Number(form.sum_insured) : null,
    };
    const res = editing
      ? await supabase.from("insurance_bonds").update(payload).eq("id", editing)
      : await supabase.from("insurance_bonds").insert(payload);
    if (res.error) setError(res.error.message);
    else { setOpen(false); setEditing(null); setForm(empty); load(); }
  };

  const del = async (id: string) => {
    if (!confirm("Hapus entri register ini?")) return;
    await supabase.from("insurance_bonds").delete().eq("id", id);
    load();
  };

  const filtered = rows.filter((r) => filter === "all" || r.kind === filter || r.status === filter);

  const totals = useMemo(() => {
    const insurance = rows.filter((r) => r.kind === "insurance").reduce((s, r) => s + Number(r.coverage_amount), 0);
    const bonds = rows.filter((r) => r.kind === "bond").reduce((s, r) => s + Number(r.coverage_amount), 0);
    const alerts = rows.filter((r) => r.status === "expiring" || r.status === "claimed").length;
    return { insurance, bonds, alerts };
  }, [rows]);

  return (
    <>
      <h1>Insurance &amp; Bond Register</h1>
      <p className="desc">
        Modul S6 — polis, broker, deductible, jaminan, tenggat, dan gap kontrak vs pertanggungan.
        {" "}Total pertanggungan <strong>{formatIDR(totals.insurance)}</strong> • jaminan{" "}
        <strong>{formatIDR(totals.bonds)}</strong> •{" "}
        <strong style={{ color: totals.alerts ? "var(--danger)" : undefined }}>{totals.alerts} perlu atensi</strong>.
      </p>

      <div className="toolbar">
        <select value={filter} onChange={(e) => setFilter(e.target.value)} style={{ width: "auto" }}>
          <option value="all">Semua</option>
          <option value="insurance">Asuransi</option>
          <option value="bond">Jaminan/Bond</option>
          <option value="expiring">Akan Jatuh Tempo</option>
          <option value="claimed">Dalam Klaim</option>
        </select>
        <span style={{ flex: 1 }} />
        <button className="btn" onClick={() => { setForm(empty); setEditing(null); setOpen(true); }}>+ Tambah Entri</button>
      </div>

      {loading ? <p className="loading">Memuat...</p> : filtered.length === 0 ? (
        <p className="empty">Tidak ada entri (RLS: hanya staff/admin).</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>No. Polis</th><th>Jenis</th><th>Penanggung</th><th>Proyek</th>
                <th>Pertanggungan</th><th>Premium</th><th>Jatuh Tempo</th><th>Status</th><th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id}>
                  <td><strong>{r.policy_number}</strong><br /><small style={{ color: "var(--muted)" }}>{r.type}</small></td>
                  <td><span className={`pill ${r.kind === "insurance" ? "pill-blue" : "pill-gray"}`}>{r.kind === "insurance" ? "Asuransi" : "Jaminan"}</span></td>
                  <td>{r.insurer_name}<br /><small style={{ color: "var(--muted)" }}>{r.broker && `via ${r.broker}`}</small></td>
                  <td>{r.project_name ?? "-"}</td>
                  <td>{formatIDR(r.coverage_amount)}</td>
                  <td>{formatIDR(r.premium)}</td>
                  <td>{formatDate(r.end_date)}</td>
                  <td><span className={`pill ${STATUS_PILL[r.status]}`}>{STATUS_LABEL[r.status]}</span></td>
                  <td>
                    <button className="btn btn-outline btn-sm" onClick={() => {
                      setForm({ ...r, coverage_amount: String(r.coverage_amount), premium: String(r.premium), start_date: r.start_date ?? "", end_date: r.end_date ?? "", project_name: r.project_name ?? "", contract_required: r.contract_required ?? "", notes: r.notes ?? "", broker: r.broker ?? "", deductible: String(r.deductible ?? 0), sum_insured: r.sum_insured != null ? String(r.sum_insured) : "" });
                      setEditing(r.id); setOpen(true);
                    }}>Edit</button>{" "}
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
        title={editing ? "Edit Entri" : "Tambah Entri Register"}
        standard="Insurance & bonding register · polis/bond, broker, deductible, masa berlaku, dan gap-check syarat kontrak (mis. FIDIC Cl.18)."
        onClose={() => { setOpen(false); setEditing(null); }}
        onSubmit={save}
        submitLabel="Simpan Register"
        error={error}
        sections={[
          {
            title: "Identitas Polis / Jaminan",
            fields: (
              <>
                <F label="Nomor Polis / Jaminan" required>
                  <input required value={form.policy_number} onChange={(e) => setForm({ ...form, policy_number: e.target.value })} />
                </F>
                <F label="Kategori" required>
                  <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
                    <option value="insurance">Asuransi</option>
                    <option value="bond">Jaminan / Bond</option>
                  </select>
                </F>
                <F label="Jenis" required hint="mis. CAR, EAR, TPL, Bank Garansi, Performance Bond.">
                  <input required value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} />
                </F>
                <F label="Proyek Terkait">
                  <input value={form.project_name} onChange={(e) => setForm({ ...form, project_name: e.target.value })} />
                </F>
              </>
            ),
          },
          {
            title: "Penanggung & Broker",
            fields: (
              <>
                <F label="Penanggung / Penerbit" required>
                  <input required value={form.insurer_name} onChange={(e) => setForm({ ...form, insurer_name: e.target.value })} />
                </F>
                <F label="Broker / Agen" hint="Perantara pemasaran polis.">
                  <input value={form.broker} onChange={(e) => setForm({ ...form, broker: e.target.value })} placeholder="mis. Insurance Broker Indonesia" />
                </F>
              </>
            ),
          },
          {
            title: "Nilai & Premium",
            hint: "Nilai pertanggungan, sum insured, premium, dan deductible (risiko sendiri).",
            fields: (
              <>
                <F label="Nilai Pertanggungan (Rp)" required>
                  <input type="number" min="0" value={form.coverage_amount} onChange={(e) => setForm({ ...form, coverage_amount: e.target.value })} />
                </F>
                <F label="Sum Insured (Rp)" hint="Nilai objek yang diasuransikan.">
                  <input type="number" min="0" value={form.sum_insured} onChange={(e) => setForm({ ...form, sum_insured: e.target.value })} />
                </F>
                <F label="Premium / Biaya (Rp)">
                  <input type="number" min="0" value={form.premium} onChange={(e) => setForm({ ...form, premium: e.target.value })} />
                </F>
                <F label="Deductible (Rp)" hint="Tanggungan sendiri sebelum pertanggungan berlaku.">
                  <input type="number" min="0" value={form.deductible} onChange={(e) => setForm({ ...form, deductible: e.target.value })} />
                </F>
              </>
            ),
          },
          {
            title: "Masa Berlaku & Gap Kontrak",
            fields: (
              <>
                <F label="Mulai"><input type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} /></F>
                <F label="Jatuh Tempo" hint="Validasi: jatuh tempo ≥ mulai."><input type="date" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} /></F>
                <F label="Syarat Kontrak (gap check)" span={2} hint="mis. FIDIC Cl.18.3: CAR + TPL minimum 100% nilai kontrak.">
                  <textarea rows={2} value={form.contract_required} onChange={(e) => setForm({ ...form, contract_required: e.target.value })} />
                </F>
                <F label="Status" required>
                  <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                    {Object.entries(STATUS_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </F>
                <F label="Catatan / Gap">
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
