"use client";

// ═══════════════════════════════════════════════════════════════════════════
// 💰 COST ENGINEERING / QS
// BOQ (qty × harga satuan = amount), cost-to-complete (committed/actual/EAC),
// S-curve planned vs actual (SVG), cash flow forecast bulanan.
// ═══════════════════════════════════════════════════════════════════════════
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { formatDate, formatIDR } from "@/lib/format";
import EnterpriseModal, { F } from "@/components/enterprise/EnterpriseModal";
import { exportCSV } from "@/lib/export";

interface CostItem {
  id: string; project_code: string; item_number: string; category: string;
  description: string; unit: string | null; quantity: number; unit_price: number;
  amount: number; committed_cost: number; actual_cost: number; eac: number | null;
  status: string; notes: string | null;
}
interface Monthly {
  id: string; project_code: string; month: string;
  planned_value: number; actual_value: number;
}

const emptyItem = {
  project_code: "", item_number: "", category: "Pekerjaan Utama", description: "",
  unit: "", quantity: "", unit_price: "", committed_cost: "", actual_cost: "", eac: "", notes: "",
};
const emptyMonth = { project_code: "", month: "", planned_value: "", actual_value: "" };

const idr = (n: number) => formatIDR(n);

export default function CostEngineeringPage() {
  const [items, setItems] = useState<CostItem[]>([]);
  const [monthly, setMonthly] = useState<Monthly[]>([]);
  const [projects, setProjects] = useState<string[]>([]);
  const [proj, setProj] = useState("");
  const [loading, setLoading] = useState(true);
  const [modalItem, setModalItem] = useState(false);
  const [modalMonth, setModalMonth] = useState(false);
  const [form, setForm] = useState<Record<string, string>>(emptyItem);
  const [mform, setMform] = useState<Record<string, string>>(emptyMonth);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    const [it, mo, pj] = await Promise.all([
      supabase.from("cost_items").select("*").order("item_number", { ascending: true }).limit(500),
      supabase.from("cost_monthly").select("*").order("month", { ascending: true }).limit(240),
      supabase.from("projects").select("project_code"),
    ]);
    const list = (it.data as CostItem[]) ?? [];
    setItems(list);
    setMonthly((mo.data as Monthly[]) ?? []);
    const codes = new Set<string>();
    for (const p of (pj.data as { project_code: string | null }[]) ?? []) if (p.project_code) codes.add(p.project_code);
    for (const c of list) codes.add(c.project_code);
    const arr = [...codes].sort();
    setProjects(arr);
    setProj((prev) => prev || arr[0] || "");
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const fItems = proj ? items.filter((i) => i.project_code === proj) : items;
  const fMonthly = proj ? monthly.filter((m) => m.project_code === proj) : monthly;

  const sum = (arr: CostItem[], k: keyof CostItem) => arr.reduce((s, r) => s + Number(r[k] ?? 0), 0);
  const rab = sum(fItems, "amount");
  const committed = sum(fItems, "committed_cost");
  const actual = sum(fItems, "actual_cost");
  const eacTotal = fItems.reduce((s, r) => s + Number(r.eac ?? r.amount), 0);
  const variance = actual - committed; // positif = over-commitment terhadap komitmen
  const pctReal = rab > 0 ? Math.round((actual / rab) * 100) : 0;

  // ── S-curve kumulatif ──
  const cum = fMonthly.map((m, idx, arr) => ({
    ...m,
    cumPlanned: arr.slice(0, idx + 1).reduce((s, x) => s + Number(x.planned_value), 0),
    cumActual: arr.slice(0, idx + 1).reduce((s, x) => s + Number(x.actual_value), 0),
  }));
  const maxCum = Math.max(1, ...cum.map((c) => Math.max(c.cumPlanned, c.cumActual)));
  const W = 640, H = 200, PAD = 8;
  const pt = (idx: number, v: number) => {
    const n = Math.max(1, cum.length - 1);
    const x = PAD + (idx / n) * (W - PAD * 2);
    const y = H - PAD - (v / maxCum) * (H - PAD * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  };
  const plannedLine = cum.map((c, i) => pt(i, c.cumPlanned)).join(" ");
  const actualLine = cum.map((c, i) => pt(i, c.cumActual)).join(" ");

  async function nextItemNumber(): Promise<string> {
    const nums = fItems
      .map((i) => parseInt(i.item_number.split(".").pop() || "0", 10))
      .filter((n) => !isNaN(n));
    return String((nums.length ? Math.max(...nums) : 0) + 1);
  }

  async function openItem() {
    setForm({ ...emptyItem, project_code: proj, item_number: await nextItemNumber() });
    setError(""); setModalItem(true);
  }
  async function openMonth() {
    const d = new Date();
    setMform({ ...emptyMonth, project_code: proj, month: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01` });
    setError(""); setModalMonth(true);
  }

  async function submitItem(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    if (!form.project_code || !form.description || !form.quantity || !form.unit_price) {
      setError("Proyek, uraian, qty & harga satuan wajib diisi."); return;
    }
    setSaving(true); setError("");
    const payload = {
      project_code: form.project_code, item_number: form.item_number || "1",
      category: form.category, description: form.description,
      unit: form.unit || null, quantity: Number(form.quantity), unit_price: Number(form.unit_price),
      committed_cost: Number(form.committed_cost || 0), actual_cost: Number(form.actual_cost || 0),
      eac: form.eac ? Number(form.eac) : null, status: "aktif", notes: form.notes || null,
    };
    const { data, error: insErr } = await supabase.from("cost_items").insert(payload).select("id");
    if (insErr) { setError(insErr.message); setSaving(false); return; }
    setItems((p) => [...p, { ...(payload as unknown as CostItem), id: (data as { id: string }[])[0].id, amount: Number(form.quantity) * Number(form.unit_price) }]);
    setSaving(false); setModalItem(false);
  }

  async function submitMonth(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    if (!mform.project_code || !mform.month) { setError("Proyek & bulan wajib diisi."); return; }
    setSaving(true); setError("");
    const payload = {
      project_code: mform.project_code, month: mform.month,
      planned_value: Number(mform.planned_value || 0), actual_value: Number(mform.actual_value || 0),
    };
    const { data, error: insErr } = await supabase.from("cost_monthly").upsert(payload, { onConflict: "project_code,month" }).select("id");
    if (insErr) { setError(insErr.message); setSaving(false); return; }
    setMonthly((p) => {
      const rest = p.filter((m) => !(m.project_code === payload.project_code && m.month === payload.month));
      return [...rest, { ...payload, id: (data as { id: string }[])[0].id } as Monthly].sort((a, b) => a.month.localeCompare(b.month));
    });
    setSaving(false); setModalMonth(false);
  }

  async function patchItem(id: string, changes: Record<string, unknown>) {
    const { error: uErr } = await supabase.from("cost_items").update(changes).eq("id", id);
    if (uErr) { alert(uErr.message); return; }
    setItems((p) => p.map((r) => (r.id === id ? { ...r, ...changes } as CostItem : r)));
  }

  const chip = (label: string, bg: string, fg: string) => (
    <span style={{ fontSize: 12, fontWeight: 700, padding: "2px 9px", borderRadius: 999, background: bg, color: fg }}>{label}</span>
  );

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 16 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800 }}>💰 Cost Engineering &amp; QS</h1>
          <div style={{ fontSize: 13, color: "var(--muted)" }}>
            BOQ · cost-to-complete · S-curve planned vs actual · cash flow forecast
          </div>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <select value={proj} onChange={(e) => setProj(e.target.value)} style={{ padding: "8px 10px", borderRadius: 10, border: "1px solid var(--border, #e2e8f0)", fontWeight: 600 }}>
            {projects.length === 0 && <option value="">(belum ada proyek)</option>}
            {projects.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <button className="btn btn-secondary" onClick={() => exportCSV(fItems.map((i) => ({
            proyek: i.project_code, no: i.item_number, kategori: i.category, uraian: i.description,
            satuan: i.unit ?? "", qty: i.quantity, harga_satuan: i.unit_price, jumlah: i.amount,
            komitmen: i.committed_cost, aktual: i.actual_cost, eac: i.eac ?? "", status: i.status,
          })), `boq-${proj || "semua"}.csv`)}>⬇ Export BOQ</button>
          <button className="btn btn-secondary" onClick={openMonth}>＋ Bulanan</button>
          <button className="btn btn-primary" onClick={openItem}>＋ Item BOQ</button>
        </div>
      </div>

      {/* Ringkasan */}
      <div className="grid grid-4" style={{ marginBottom: 16 }}>
        <div className="card"><div className="kpi" style={{ fontSize: 20 }}>{idr(rab)}</div><div className="kpi-label">RAB (Σ amount)</div></div>
        <div className="card"><div className="kpi" style={{ fontSize: 20 }}>{idr(actual)}</div>
          <div className="kpi-label">Realisasi · {pctReal}% dari RAB</div></div>
        <div className="card" style={variance > 0 ? { border: "2px solid #dc2626" } : {}}>
          <div className="kpi" style={{ fontSize: 20, color: variance > 0 ? "#b91c1c" : "#065f46" }}>{idr(variance)}</div>
          <div className="kpi-label">Variance (aktual − komitmen)</div>
        </div>
        <div className="card"><div className="kpi" style={{ fontSize: 20 }}>{idr(eacTotal)}</div>
          <div className="kpi-label">EAC Forecast · komitmen {idr(committed)}</div></div>
      </div>

      <div className="grid grid-2" style={{ marginBottom: 16 }}>
        {/* ── S-CURVE ── */}
        <div className="card">
          <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 8 }}>📈 S-Curve Kumulatif</div>
          {cum.length < 2 ? (
            <div style={{ fontSize: 13, color: "var(--muted)", padding: "24px 0", textAlign: "center" }}>
              Butuh ≥2 baris data bulanan. Klik <b>＋ Bulanan</b> untuk mengisi planned/actual per bulan.
            </div>
          ) : (
            <>
              <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto", background: "#f8fafc", borderRadius: 10 }}>
                <polyline points={plannedLine} fill="none" stroke="#2563eb" strokeWidth="2.5" strokeDasharray="6 4" />
                <polyline points={actualLine} fill="none" stroke="#0f766e" strokeWidth="3" />
                {cum.map((c, i) => {
                  const [x, y] = pt(i, c.cumActual).split(",");
                  return <circle key={i} cx={x} cy={y} r="3.5" fill="#0f766e" />;
                })}
              </svg>
              <div style={{ display: "flex", gap: 16, fontSize: 12, color: "var(--muted)", marginTop: 6 }}>
                <span>┄ Planned (kumulatif)</span>
                <span style={{ color: "#0f766e", fontWeight: 700 }}>── Actual (kumulatif)</span>
                <span style={{ marginLeft: "auto" }}>puncak {idr(maxCum)}</span>
              </div>
            </>
          )}
        </div>

        {/* ── CASH FLOW ── */}
        <div className="card">
          <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 8 }}>🏦 Cash Flow Bulanan</div>
          {fMonthly.length === 0 ? (
            <div style={{ fontSize: 13, color: "var(--muted)", padding: "24px 0", textAlign: "center" }}>
              Belum ada data bulanan untuk proyek ini.
            </div>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table>
                <thead><tr><th>Bulan</th><th>Planned</th><th>Actual</th><th>Kumulatif P</th><th>Kumulatif A</th></tr></thead>
                <tbody>
                  {cum.map((c) => (
                    <tr key={c.id}>
                      <td style={{ fontSize: 13, fontWeight: 600 }}>{formatDate(c.month)}</td>
                      <td style={{ fontSize: 13 }}>{idr(Number(c.planned_value))}</td>
                      <td style={{ fontSize: 13, color: Number(c.actual_value) > Number(c.planned_value) ? "#b91c1c" : undefined }}>
                        {idr(Number(c.actual_value))}
                      </td>
                      <td style={{ fontSize: 13, color: "#2563eb" }}>{idr(c.cumPlanned)}</td>
                      <td style={{ fontSize: 13, color: "#0f766e", fontWeight: 700 }}>{idr(c.cumActual)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* ── BOQ ── */}
      <div className="domain-h">📋 Bill of Quantities {proj ? `— ${proj}` : ""}</div>
      {loading ? (
        <div className="empty">Memuat…</div>
      ) : fItems.length === 0 ? (
        <div className="empty">
          <div style={{ fontSize: 32 }}>💰</div>
          <p>Belum ada item BOQ. Tambahkan item pekerjaan dengan qty × harga satuan — amount dihitung otomatis.</p>
          <button className="btn btn-primary" onClick={openItem}>＋ Item BOQ Pertama</button>
        </div>
      ) : (
        <div className="card">
          <div style={{ overflowX: "auto" }}>
            <table>
              <thead>
                <tr>
                  <th>No.</th><th>Kategori</th><th>Uraian</th><th>Qty × Harga</th><th>Jumlah</th>
                  <th>Komitmen</th><th>Aktual</th><th>EAC</th><th>Status</th><th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {fItems.map((i) => {
                  const varItem = Number(i.actual_cost) - Number(i.committed_cost);
                  return (
                    <tr key={i.id}>
                      <td style={{ fontWeight: 700 }}>{i.item_number}</td>
                      <td style={{ fontSize: 13 }}>{i.category}</td>
                      <td style={{ fontSize: 13, maxWidth: 260 }}>
                        <b>{i.description}</b>
                        {i.notes ? <div style={{ fontSize: 12, color: "var(--muted)" }}>{i.notes}</div> : null}
                      </td>
                      <td style={{ fontSize: 13, whiteSpace: "nowrap" }}>
                        {Number(i.quantity)} {i.unit ?? ""} × {idr(Number(i.unit_price))}
                      </td>
                      <td style={{ fontSize: 13, fontWeight: 800 }}>{idr(Number(i.amount))}</td>
                      <td style={{ fontSize: 13 }}>{idr(Number(i.committed_cost))}</td>
                      <td style={{ fontSize: 13, color: varItem > 0 ? "#b91c1c" : undefined, fontWeight: varItem > 0 ? 700 : 400 }}>
                        {idr(Number(i.actual_cost))}
                      </td>
                      <td style={{ fontSize: 13, color: "#6d28d9" }}>{i.eac ? idr(Number(i.eac)) : "—"}</td>
                      <td>{chip(i.status, i.status === "selesai" ? "#ecfdf5" : i.status === "aktif" ? "#eff6ff" : "#f5f5f4",
                        i.status === "selesai" ? "#065f46" : i.status === "aktif" ? "#1d4ed8" : "#57534e")}</td>
                      <td>
                        <div style={{ display: "flex", gap: 6 }}>
                          <button className="btn btn-secondary" style={{ fontSize: 12, padding: "4px 8px" }}
                            onClick={() => {
                              const a = prompt("Actual cost (realisasi):", String(i.actual_cost));
                              if (a === null || a === "") return;
                              const e = prompt("EAC (forecast akhir):", i.eac ? String(i.eac) : "");
                              if (e === null) return;
                              patchItem(i.id, { actual_cost: Number(a) || 0, eac: e ? Number(e) : null });
                            }}>Update Biaya</button>
                          {i.status !== "selesai" && (
                            <button className="btn btn-secondary" style={{ fontSize: 12, padding: "4px 8px", color: "#065f46" }}
                              onClick={() => patchItem(i.id, { status: "selesai" })}>Selesai</button>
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
        open={modalItem}
        title="Item BOQ Baru"
        standard="Cost Engineering — Bill of Quantities"
        submitLabel="Simpan Item"
        error={error}
        onClose={() => setModalItem(false)}
        onSubmit={submitItem}
        sections={[
          {
            title: "Identitas Item",
            hint: "Amount = qty × harga satuan (dihitung otomatis).",
            fields: (
              <>
                <F label="Proyek" required>
                  <input required value={form.project_code} onChange={(e) => setForm({ ...form, project_code: e.target.value })} placeholder="CGK-CLF" />
                </F>
                <F label="No. Item" required>
                  <input required value={form.item_number} onChange={(e) => setForm({ ...form, item_number: e.target.value })} />
                </F>
                <F label="Kategori" required>
                  <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                    <option>Pekerjaan Utama</option><option>Pekerjaan Pendukung</option>
                    <option>Peralatan &amp; Material</option><option>Overhead</option>
                    <option>Kontingensi</option><option>Lainnya</option>
                  </select>
                </F>
                <F label="Satuan">
                  <input value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} placeholder="m³ / ls / unit" />
                </F>
                <F label="Uraian" required span={2}>
                  <input required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="mis. Pekerjaan galian tanah Pondasi" />
                </F>
              </>
            ),
          },
          {
            title: "Biaya",
            hint: "EAC = Estimate at Completion (forecast akhir item).",
            fields: (
              <>
                <F label="Quantity" required>
                  <input type="number" step="any" min="0" required value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
                </F>
                <F label="Harga Satuan (Rp)" required>
                  <input type="number" step="any" min="0" required value={form.unit_price} onChange={(e) => setForm({ ...form, unit_price: e.target.value })} />
                </F>
                <F label="Komitmen (Rp)">
                  <input type="number" step="any" min="0" value={form.committed_cost} onChange={(e) => setForm({ ...form, committed_cost: e.target.value })} />
                </F>
                <F label="Aktual (Rp)">
                  <input type="number" step="any" min="0" value={form.actual_cost} onChange={(e) => setForm({ ...form, actual_cost: e.target.value })} />
                </F>
                <F label="EAC (Rp)" hint="Kosongkan bila forecast = amount.">
                  <input type="number" step="any" min="0" value={form.eac} onChange={(e) => setForm({ ...form, eac: e.target.value })} />
                </F>
                <F label="Catatan">
                  <input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
                </F>
              </>
            ),
          },
        ]}
      />

      <EnterpriseModal
        open={modalMonth}
        title="Data Bulanan (S-Curve / Cash Flow)"
        standard="Cost Engineering — Monthly Planned vs Actual"
        submitLabel="Simpan Bulan"
        error={error}
        onClose={() => setModalMonth(false)}
        onSubmit={submitMonth}
        sections={[
          {
            title: "Bulan Terkait",
            hint: "Sama bulan = update (upsert).",
            fields: (
              <>
                <F label="Proyek" required>
                  <input required value={mform.project_code} onChange={(e) => setMform({ ...mform, project_code: e.target.value })} />
                </F>
                <F label="Bulan" required>
                  <input type="month" required value={mform.month.slice(0, 7)} onChange={(e) => setMform({ ...mform, month: e.target.value ? `${e.target.value}-01` : "" })} />
                </F>
                <F label="Planned Value (Rp)">
                  <input type="number" step="any" min="0" value={mform.planned_value} onChange={(e) => setMform({ ...mform, planned_value: e.target.value })} />
                </F>
                <F label="Actual Value (Rp)">
                  <input type="number" step="any" min="0" value={mform.actual_value} onChange={(e) => setMform({ ...mform, actual_value: e.target.value })} />
                </F>
              </>
            ),
          },
        ]}
      />
    </div>
  );
}
