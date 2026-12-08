"use client";

// ═══════════════════════════════════════════════════════════════════════════
// 🛡️ REGISTER COI TERPUSAT (SOP-002 §2 — Conflict of Interest)
// Aturan: COI wajib dideklarasikan SEBELUM tiap engagement/konsultasi;
// deklarasi punya masa berlaku + jadwal re-check; mitigasi dicatat formal.
// ═══════════════════════════════════════════════════════════════════════════
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { formatDate } from "@/lib/format";
import EnterpriseModal, { F } from "@/components/enterprise/EnterpriseModal";
import { exportCSV } from "@/lib/export";

interface CoiRow {
  id: string; coi_number: string; person_name: string; person_role: string | null;
  engagement_ref: string | null; coi_type: string; description: string;
  declared_at: string; valid_until: string | null; status: string;
  mitigation: string | null; checked_by: string | null; recheck_due: string | null; notes: string | null;
}

const TYPE_LABEL: Record<string, string> = {
  kepentingan_pribadi: "Kepentingan Pribadi",
  hubungan_keluarga: "Hubungan Keluarga",
  hadiah_gratifikasi: "Hadiah / Gratifikasi",
  jabatan_eksternal: "Jabatan Eksternal",
  lainnya: "Lainnya",
};
const STATUS_STYLE: Record<string, { bg: string; fg: string }> = {
  aktif: { bg: "#ecfdf5", fg: "#065f46" },
  termitigasi: { bg: "#eff6ff", fg: "#1d4ed8" },
  kedaluwarsa: { bg: "#fef2f2", fg: "#b91c1c" },
  dicabut: { bg: "#f5f5f4", fg: "#57534e" },
};

const empty = {
  coi_number: "", person_name: "", person_role: "", engagement_ref: "",
  coi_type: "kepentingan_pribadi", description: "",
  declared_at: new Date().toISOString().slice(0, 10),
  valid_until: "", mitigation: "", checked_by: "", recheck_due: "", notes: "",
};

export default function CoiRegisterPage() {
  const [rows, setRows] = useState<CoiRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<Record<string, string>>(empty);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from("coi_declarations").select("*").order("declared_at", { ascending: false }).limit(200);
    setRows((data as CoiRow[]) ?? []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const today = new Date().toISOString().slice(0, 10);
  const isExpired = (r: CoiRow) => r.status !== "dicabut" && r.valid_until !== null && r.valid_until < today;
  const isNearExpiry = (r: CoiRow) =>
    r.status !== "dicabut" && r.valid_until !== null && r.valid_until >= today &&
    (new Date(r.valid_until).getTime() - new Date(today).getTime()) / 86400000 <= 30;
  const recheckDue = (r: CoiRow) => r.recheck_due !== null && r.recheck_due <= today && r.status !== "dicabut";

  const stats = {
    total: rows.length,
    aktif: rows.filter((r) => r.status === "aktif" && !isExpired(r)).length,
    near: rows.filter(isNearExpiry).length,
    expired: rows.filter(isExpired).length,
    recheck: rows.filter(recheckDue).length,
  };

  async function nextNumber(): Promise<string> {
    const year = new Date().getFullYear();
    const { data } = await supabase.from("coi_declarations").select("coi_number").like("coi_number", `COI-${year}-%`);
    let max = 0;
    for (const r of data ?? []) {
      const m = /^COI-\d{4}-(\d+)$/.exec((r as { coi_number: string }).coi_number);
      if (m) max = Math.max(max, parseInt(m[1], 10));
    }
    return `COI-${year}-${String(max + 1).padStart(3, "0")}`;
  }

  async function openModal() {
    const num = await nextNumber();
    setForm({ ...empty, coi_number: num });
    setError("");
    setOpen(true);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    if (!form.person_name || !form.description) { setError("Nama pihak & uraian wajib diisi."); return; }
    setSaving(true); setError("");
    const payload = {
      coi_number: form.coi_number, person_name: form.person_name,
      person_role: form.person_role || null, engagement_ref: form.engagement_ref || null,
      coi_type: form.coi_type, description: form.description,
      declared_at: form.declared_at, valid_until: form.valid_until || null,
      status: "aktif", mitigation: form.mitigation || null,
      checked_by: form.checked_by || null, recheck_due: form.recheck_due || null,
      notes: form.notes || null,
    };
    const { data, error: insErr } = await supabase.from("coi_declarations").insert(payload).select("id");
    if (insErr) { setError(insErr.message); setSaving(false); return; }
    setRows((p) => [{ ...(payload as unknown as CoiRow), id: (data as { id: string }[])[0].id }, ...p]);
    setSaving(false); setOpen(false);
    load();
  }

  async function patch(id: string, changes: Record<string, unknown>) {
    const { error: uErr } = await supabase.from("coi_declarations").update(changes).eq("id", id);
    if (uErr) { alert(uErr.message); return; }
    setRows((p) => p.map((r) => (r.id === id ? { ...r, ...changes } as CoiRow : r)));
  }

  const chip = (label: string, bg: string, fg: string) => (
    <span style={{ fontSize: 12, fontWeight: 700, padding: "2px 9px", borderRadius: 999, background: bg, color: fg }}>{label}</span>
  );

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 16 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800 }}>🛡️ Register COI Terpusat</h1>
          <div style={{ fontSize: 13, color: "var(--muted)" }}>
            SOP-002 — COI wajib dideklarasikan sebelum engagement; masa berlaku + re-check terjadwal
          </div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button className="btn btn-secondary" onClick={() => exportCSV(rows.map((r) => ({
            no: r.coi_number, pihak: r.person_name, peran: r.person_role ?? "", jenis: r.coi_type,
            uraian: r.description, deklarasi: r.declared_at, berlaku: r.valid_until ?? "",
            status: r.status, mitigasi: r.mitigation ?? "", pemeriksa: r.checked_by ?? "", recheck: r.recheck_due ?? "",
          })), "register-coi.csv")}>⬇ Export</button>
          <button className="btn btn-primary" onClick={openModal}>＋ Deklarasi COI Baru</button>
        </div>
      </div>

      <div className="grid grid-4" style={{ marginBottom: 16 }}>
        <div className="card"><div className="kpi">{stats.total}</div><div className="kpi-label">Total Deklarasi</div></div>
        <div className="card"><div className="kpi" style={{ color: "#065f46" }}>{stats.aktif}</div><div className="kpi-label">Aktif</div></div>
        <div className="card" style={stats.near ? { border: "2px solid #f59e0b" } : {}}>
          <div className="kpi" style={{ color: "#b45309" }}>{stats.near}</div>
          <div className="kpi-label">Mendekati Kedaluwarsa (≤30 hari)</div>
        </div>
        <div className="card" style={stats.expired || stats.recheck ? { border: "2px solid #dc2626" } : {}}>
          <div className="kpi" style={{ color: "#b91c1c" }}>{stats.expired}</div>
          <div className="kpi-label">Kedaluwarsa {stats.recheck > 0 ? `• ${stats.recheck} re-check jatuh tempo` : ""}</div>
        </div>
      </div>

      {loading ? (
        <div className="empty">Memuat register…</div>
      ) : rows.length === 0 ? (
        <div className="empty">
          <div style={{ fontSize: 32 }}>🛡️</div>
          <p>Belum ada deklarasi COI. Setiap engagement baru wajib punya deklarasi (SOP-002).</p>
          <button className="btn btn-primary" onClick={openModal}>＋ Deklarasi COI Pertama</button>
        </div>
      ) : (
        <div className="card">
          <div style={{ overflowX: "auto" }}>
            <table>
              <thead>
                <tr>
                  <th>Nomor</th><th>Pihak</th><th>Jenis</th><th>Uraian</th>
                  <th>Berlaku</th><th>Re-check</th><th>Status</th><th>Mitigasi / Pemeriksa</th><th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const expired = isExpired(r);
                  const near = isNearExpiry(r);
                  const shown = expired ? "kedaluwarsa" : r.status;
                  return (
                    <tr key={r.id}>
                      <td style={{ fontWeight: 700 }}>{r.coi_number}</td>
                      <td>
                        {r.person_name}
                        <div style={{ fontSize: 12, color: "var(--muted)" }}>{r.person_role}{r.engagement_ref ? ` • ${r.engagement_ref}` : ""}</div>
                      </td>
                      <td style={{ fontSize: 13 }}>{TYPE_LABEL[r.coi_type] ?? r.coi_type}</td>
                      <td style={{ fontSize: 13, maxWidth: 260 }}>{r.description}</td>
                      <td style={{ fontSize: 13, color: expired ? "#b91c1c" : near ? "#b45309" : undefined, fontWeight: expired || near ? 700 : 400 }}>
                        {r.valid_until ? formatDate(r.valid_until) : "∞"}
                        {near && !expired ? <div style={{ fontSize: 11 }}>≤30 hari</div> : null}
                      </td>
                      <td style={{ fontSize: 13, color: recheckDue(r) ? "#b91c1c" : undefined }}>
                        {r.recheck_due ? formatDate(r.recheck_due) : "—"}
                      </td>
                      <td>{chip(shown, STATUS_STYLE[shown].bg, STATUS_STYLE[shown].fg)}</td>
                      <td style={{ fontSize: 13 }}>
                        {r.mitigation ? <div>{r.mitigation}</div> : null}
                        {r.checked_by ? <div style={{ color: "var(--muted)" }}>✓ {r.checked_by}</div> : null}
                      </td>
                      <td>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          {r.status === "aktif" && !expired && (
                            <button className="btn btn-secondary" style={{ fontSize: 12, padding: "4px 8px" }}
                              onClick={() => {
                                const mit = prompt("Mitigasi COI:", r.mitigation ?? "");
                                if (mit === null) return;
                                const cb = prompt("Diperiksa oleh:", r.checked_by ?? "");
                                if (cb === null) return;
                                patch(r.id, { status: "termitigasi", mitigation: mit || "—", checked_by: cb || null });
                              }}>Termitigasi</button>
                          )}
                          {(expired || near || recheckDue(r)) && (
                            <button className="btn btn-secondary" style={{ fontSize: 12, padding: "4px 8px" }}
                              onClick={() => {
                                const until = prompt("Berlaku sampai (YYYY-MM-DD):", r.valid_until ?? "");
                                if (until === null || !until) return;
                                const re = prompt("Re-check berikutnya (YYYY-MM-DD):", "");
                                patch(r.id, { valid_until: until, recheck_due: re || null, status: "aktif" });
                              }}>Perpanjang</button>
                          )}
                          {r.status !== "dicabut" && (
                            <button className="btn btn-secondary" style={{ fontSize: 12, padding: "4px 8px", color: "#b91c1c" }}
                              onClick={() => { if (confirm(`Cabut deklarasi ${r.coi_number}?`)) patch(r.id, { status: "dicabut" }); }}>Cabut</button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <EnterpriseModal
        open={open}
        title="Deklarasi COI Baru"
        standard="SOP-002 §2 — Conflict of Interest"
        submitLabel="Simpan Deklarasi"
        error={error}
        onClose={() => setOpen(false)}
        onSubmit={submit}
        sections={[
          {
            title: "Identitas & Waktu",
            hint: "Penomoran otomatis COI-TAHUN-URUT.",
            fields: (
              <>
            <F label="Nomor COI" required>
              <input required value={form.coi_number} onChange={(e) => setForm({ ...form, coi_number: e.target.value })} />
            </F>
            <F label="Tanggal Deklarasi" required>
              <input type="date" required value={form.declared_at} onChange={(e) => setForm({ ...form, declared_at: e.target.value })} />
            </F>
            <F label="Nama Pihak" required>
              <input required value={form.person_name} onChange={(e) => setForm({ ...form, person_name: e.target.value })} placeholder="Nama konsultan / staf / pihak terkait" />
            </F>
            <F label="Jabatan / Peran">
              <input value={form.person_role} onChange={(e) => setForm({ ...form, person_role: e.target.value })} />
            </F>
            <F label="Rujukan Engagement / Klien">
              <input value={form.engagement_ref} onChange={(e) => setForm({ ...form, engagement_ref: e.target.value })} placeholder="ENG-… / nama klien" />
            </F>
            <F label="Jenis COI" required>
              <select value={form.coi_type} onChange={(e) => setForm({ ...form, coi_type: e.target.value })}>
                {Object.entries(TYPE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </F>
              </>
            ),
          },
          {
            title: "Substansi Kepentingan",
            hint: "Uraikan potensi konflik + mitigasinya.",
            fields: (
              <>
            <F label="Berlaku Sampai" hint="Kosongkan bila berlaku terus sampai dicabut.">
              <input type="date" value={form.valid_until} onChange={(e) => setForm({ ...form, valid_until: e.target.value })} />
            </F>
            <F label="Jadwal Re-check" hint="SOP-002: re-check di awal engagement baru.">
              <input type="date" value={form.recheck_due} onChange={(e) => setForm({ ...form, recheck_due: e.target.value })} />
            </F>
            <F label="Uraian Kepentingan" required span={2}>
              <textarea rows={3} required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Jelaskan potensi konflik kepentingan yang dideklarasikan" />
            </F>
            <F label="Rencana Mitigasi" span={2} hint="Mis. pengunduran diri dari penilaian, pengawasan silang.">
              <textarea rows={2} value={form.mitigation} onChange={(e) => setForm({ ...form, mitigation: e.target.value })} />
            </F>
            <F label="Diperiksa Oleh" hint="Compliance Officer.">
              <input value={form.checked_by} onChange={(e) => setForm({ ...form, checked_by: e.target.value })} />
            </F>
            <F label="Catatan">
              <input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </F>
              </>
            ),
          },
        ]}
      />
    </div>
  );
}
