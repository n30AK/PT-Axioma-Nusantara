"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { formatIDR, formatDate } from "@/lib/format";
import EnterpriseModal, { F } from "@/components/enterprise/EnterpriseModal";

type Account = { id: string; code: string; name: string; type: string; normal_balance: string; is_active: boolean };
type Entry = {
  id: string; entry_number: string; entry_date: string; memo: string | null;
  source: string; status: string;
  reference: string | null; currency: string; created_by: string | null;
  acct_journal_lines?: Line[];
};
type Line = {
  id: string; account_id: string; debit: number; credit: number; description: string | null;
  cost_center: string | null; tax_code: string | null;
  acct_accounts?: Account;
};

const TYPE_LABEL: Record<string, string> = {
  asset: "Aset", liability: "Kewajiban", equity: "Ekuitas", revenue: "Pendapatan", expense: "Beban",
};

const emptyAcc = { code: "", name: "", type: "asset", normal_balance: "debit" };
const emptyJE = { entry_number: "", entry_date: "", memo: "", source: "manual", status: "draft", reference: "", currency: "IDR", created_by: "" };
const emptyLine = { account_id: "", debit: "", credit: "", description: "", cost_center: "", tax_code: "" };
const TAX_CODES = ["", "NONE", "NPPN", "PPN11", "PPN12", "EXEMPT"];

export default function AccountingPage() {
  const [tab, setTab] = useState<"coa" | "journal" | "tb">("journal");
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<any>(emptyAcc);
  const [editing, setEditing] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  // journal line editor
  const [jeForm, setJeForm] = useState<any>(emptyJE);
  const [lines, setLines] = useState([{ ...emptyLine }, { ...emptyLine }]);
  const [jeOpen, setJeOpen] = useState(false);

  const load = async () => {
    setLoading(true);
    const [accRes, jeRes] = await Promise.all([
      supabase.from("acct_accounts").select("*").order("code"),
      supabase.from("acct_journal_entries").select("*, acct_journal_lines(*, acct_accounts(id, code, name, type))").order("entry_date", { ascending: false }),
    ]);
    setAccounts(accRes.data ?? []);
    setEntries(jeRes.data ?? []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const saveAcc = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const payload = { code: form.code, name: form.name, type: form.type, normal_balance: form.normal_balance };
    const res = editing
      ? await supabase.from("acct_accounts").update(payload).eq("id", editing)
      : await supabase.from("acct_accounts").insert(payload);
    if (res.error) setError(res.error.message);
    else { setOpen(false); setEditing(null); setForm(emptyAcc); load(); }
  };

  const delAcc = async (id: string) => {
    if (!confirm("Hapus akun ini?")) return;
    const { error: err } = await supabase.from("acct_accounts").delete().eq("id", id);
    if (err) alert(err.message);
    load();
  };

  const saveJE = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const dr = lines.reduce((s, l) => s + (Number(l.debit) || 0), 0);
    const cr = lines.reduce((s, l) => s + (Number(l.credit) || 0), 0);
    if (Math.abs(dr - cr) > 0.5) { setError(`Jurnal tidak balance: Debit ${formatIDR(dr)} ≠ Kredit ${formatIDR(cr)}`); return; }
    if (dr === 0) { setError("Total debit/kredit harus lebih dari 0."); return; }
    const valid = lines.filter((l) => l.account_id && (Number(l.debit) > 0 || Number(l.credit) > 0));
    if (valid.length < 2) { setError("Minimal 2 baris jurnal yang terisi."); return; }

    const num = jeForm.entry_number || `JE-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${String(entries.length + 1).padStart(3, "0")}`;
    const { data: je, error: jeErr } = await supabase.from("acct_journal_entries").insert({
      entry_number: num,
      entry_date: jeForm.entry_date || new Date().toISOString().slice(0, 10),
      memo: jeForm.memo || null, source: jeForm.source, status: jeForm.status,
      reference: jeForm.reference || null,
      currency: jeForm.currency || "IDR",
      created_by: jeForm.created_by || null,
    }).select().single();
    if (jeErr) { setError(jeErr.message); return; }

    const { error: lineErr } = await supabase.from("acct_journal_lines").insert(
      valid.map((l) => ({
        entry_id: je.id, account_id: l.account_id,
        debit: Number(l.debit) || 0, credit: Number(l.credit) || 0,
        description: l.description || null,
        cost_center: l.cost_center || null,
        tax_code: l.tax_code || null,
      }))
    );
    if (lineErr) { setError(lineErr.message); return; }
    setJeOpen(false); setJeForm(emptyJE);
    setLines([{ ...emptyLine }, { ...emptyLine }]);
    setTab("journal"); load();
  };

  const postJE = async (id: string) => {
    await supabase.from("acct_journal_entries").update({ status: "posted" }).eq("id", id);
    load();
  };

  const delJE = async (id: string) => {
    if (!confirm("Hapus jurnal beserta barisnya?")) return;
    await supabase.from("acct_journal_entries").delete().eq("id", id);
    load();
  };

  const updateLine = (i: number, patch: any) => {
    setLines((ls) => ls.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));
  };

  // Trial balance dari jurnal posted
  const tb = accounts.map((a) => {
    let dr = 0, cr = 0;
    entries.filter((e) => e.status === "posted").forEach((e) => {
      (e.acct_journal_lines ?? []).forEach((l) => {
        if (l.account_id === a.id) { dr += Number(l.debit); cr += Number(l.credit); }
      });
    });
    const bal = a.normal_balance === "debit" ? dr - cr : cr - dr;
    return { ...a, dr, cr, bal };
  }).filter((r) => r.dr !== 0 || r.cr !== 0);
  const tbDR = tb.reduce((s, r) => s + r.dr, 0);
  const tbCR = tb.reduce((s, r) => s + r.cr, 0);
  const balanced = Math.abs(tbDR - tbCR) < 0.5;

  const posted = entries.filter((e) => e.status === "posted");
  const revPosted = tb.filter((r) => r.type === "revenue").reduce((s, r) => s + r.bal, 0);
  const expPosted = tb.filter((r) => r.type === "expense").reduce((s, r) => s + r.bal, 0);

  const totalDR = lines.reduce((s, l) => s + (Number(l.debit) || 0), 0);
  const totalCR = lines.reduce((s, l) => s + (Number(l.credit) || 0), 0);

  return (
    <>
      <h1>Accounting — General Ledger</h1>
      <p className="desc">
        Pembukuan double-entry (debit = kredit), Chart of Accounts skema 1xxx–5xxx (IFRS-conceptual),
        cost center & tax code per baris, referensi dokumen, dan audit trail pembuat.
        Jurnal posted <strong>{posted.length}</strong> • laba periode berjalan <strong>{formatIDR(revPosted - expPosted)}</strong> •{" "}
        {balanced ? <strong style={{ color: "#166534" }}>Trial balance seimbang ✓</strong> : <strong style={{ color: "#b91c1c" }}>Trial balance TIDAK seimbang ✗</strong>}
      </p>

      <div style={{ display: "flex", gap: 8, marginBottom: 18, flexWrap: "wrap" }}>
        <button className={`btn ${tab === "journal" ? "" : "btn-outline"}`} onClick={() => setTab("journal")}>📒 Jurnal</button>
        <button className={`btn ${tab === "coa" ? "" : "btn-outline"}`} onClick={() => setTab("coa")}>📚 Chart of Accounts</button>
        <button className={`btn ${tab === "tb" ? "" : "btn-outline"}`} onClick={() => setTab("tb")}>⚖️ Trial Balance</button>
        <span style={{ flex: 1 }} />
        {tab === "journal" && <button className="btn" onClick={() => { setJeForm(emptyJE); setError(""); setJeOpen(true); }}>+ Jurnal Baru</button>}
        {tab === "coa" && <button className="btn" onClick={() => { setForm(emptyAcc); setEditing(null); setError(""); setOpen(true); }}>+ Tambah Akun</button>}
      </div>

      {error && !open && !jeOpen && <div className="error-msg" style={{ marginBottom: 14 }}>{error}</div>}

      {loading ? <p className="loading">Memuat...</p> : tab === "coa" ? (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Kode</th><th>Nama Akun</th><th>Tipe</th><th>Normal Balance</th><th>Aktif</th><th>Aksi</th></tr></thead>
            <tbody>
              {accounts.map((a) => (
                <tr key={a.id}>
                  <td><strong>{a.code}</strong></td>
                  <td>{a.name}</td>
                  <td><span className={`pill ${a.type === "asset" ? "pill-blue" : a.type === "liability" ? "pill-amber" : a.type === "equity" ? "pill-gray" : a.type === "revenue" ? "pill-green" : "pill-red"}`}>{TYPE_LABEL[a.type]}</span></td>
                  <td>{a.normal_balance}</td>
                  <td>{a.is_active ? "✓" : "—"}</td>
                  <td>
                    <button className="btn btn-outline btn-sm" onClick={() => { setForm({ ...a }); setEditing(a.id); setOpen(true); }}>Edit</button>{" "}
                    <button className="btn btn-danger btn-sm" onClick={() => delAcc(a.id)}>Hapus</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : tab === "journal" ? (
        entries.length === 0 ? <p className="empty">Belum ada jurnal.</p> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>No. Jurnal</th><th>Tanggal</th><th>Memo</th><th>Ref</th><th>Sumber</th><th>Debit</th><th>Kredit</th><th>Status</th><th>Aksi</th></tr></thead>
              <tbody>
                {entries.map((e) => {
                  const dr = (e.acct_journal_lines ?? []).reduce((s, l) => s + Number(l.debit), 0);
                  const cr = (e.acct_journal_lines ?? []).reduce((s, l) => s + Number(l.credit), 0);
                  return (
                    <tr key={e.id}>
                      <td><strong>{e.entry_number}</strong>
                        <div style={{ fontSize: 12, color: "var(--muted)" }}>
                          {(e.acct_journal_lines ?? []).map((l) => (
                            <div key={l.id}>
                              {l.acct_accounts?.code} {l.acct_accounts?.name} — {Number(l.debit) > 0 ? `DR ${formatIDR(l.debit)}` : `CR ${formatIDR(l.credit)}`}
                              {l.cost_center && ` · ${l.cost_center}`}
                            </div>
                          ))}
                        </div>
                      </td>
                      <td>{formatDate(e.entry_date)}</td>
                      <td>{e.memo ?? "-"}{e.created_by && <div style={{ fontSize: 12, color: "var(--muted)" }}>oleh {e.created_by}</div>}</td>
                      <td><small>{e.reference ?? "—"}</small></td>
                      <td>{e.source}<div style={{ fontSize: 12, color: "var(--muted)" }}>{e.currency}</div></td>
                      <td>{formatIDR(dr)}</td>
                      <td>{formatIDR(cr)}</td>
                      <td><span className={`pill ${e.status === "posted" ? "pill-green" : "pill-gray"}`}>{e.status}</span></td>
                      <td>
                        {e.status === "draft" && <button className="btn btn-outline btn-sm" onClick={() => postJE(e.id)}>Post</button>}{" "}
                        <button className="btn btn-danger btn-sm" onClick={() => delJE(e.id)}>Hapus</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )
      ) : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Kode</th><th>Akun</th><th>Tipe</th><th>Debit</th><th>Kredit</th><th>Saldo (normal)</th></tr></thead>
            <tbody>
              {tb.map((r) => (
                <tr key={r.id}>
                  <td><strong>{r.code}</strong></td>
                  <td>{r.name}</td>
                  <td>{TYPE_LABEL[r.type]}</td>
                  <td>{r.dr ? formatIDR(r.dr) : "-"}</td>
                  <td>{r.cr ? formatIDR(r.cr) : "-"}</td>
                  <td><strong>{formatIDR(r.bal)}</strong></td>
                </tr>
              ))}
              <tr style={{ fontWeight: 800, background: "var(--bg, #f8fafc)" }}>
                <td colSpan={3}>TOTAL {balanced ? "✓ SEIMBANG" : "✗ TIDAK SEIMBANG"}</td>
                <td>{formatIDR(tbDR)}</td>
                <td>{formatIDR(tbCR)}</td>
                <td>{formatIDR(tbDR - tbCR)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {/* ===== Modal COA Enterprise ===== */}
      <EnterpriseModal
        open={open}
        title={editing ? "Edit Akun" : "Tambah Akun"}
        standard="Chart of Accounts · skema 1xxx–5xxx (IFRS-conceptual): aset, kewajiban, ekuitas, pendapatan, beban."
        onClose={() => { setOpen(false); setEditing(null); }}
        onSubmit={saveAcc}
        submitLabel="Simpan Akun"
        error={error}
        sections={[
          {
            title: "Identitas Akun",
            fields: (
              <>
                <F label="Kode" required hint="mis. 1010 (aset lancar), 4100 (pendapatan).">
                  <input required placeholder="mis. 1010" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />
                </F>
                <F label="Nama Akun" required>
                  <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                </F>
              </>
            ),
          },
          {
            title: "Klasifikasi",
            hint: "Tipe menentukan normal balance otomatis (aset/beban = debit; lainnya = kredit).",
            fields: (
              <>
                <F label="Tipe" required>
                  <select value={form.type} onChange={(e) => {
                    const t = e.target.value;
                    setForm({ ...form, type: t, normal_balance: ["asset", "expense"].includes(t) ? "debit" : "credit" });
                  }}>
                    {Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </F>
                <F label="Normal Balance">
                  <select value={form.normal_balance} onChange={(e) => setForm({ ...form, normal_balance: e.target.value })}>
                    <option value="debit">Debit</option><option value="credit">Kredit</option>
                  </select>
                </F>
              </>
            ),
          },
        ]}
      />

      {/* ===== Modal Jurnal Enterprise ===== */}
      <EnterpriseModal
        open={jeOpen}
        title="Jurnal Baru (double-entry)"
        standard="Double-entry bookkeeping · DR = CR wajib; referensi dokumen, cost center, dan tax code per baris (IFRS-conceptual)."
        size="lg"
        onClose={() => setJeOpen(false)}
        onSubmit={saveJE}
        submitLabel="Simpan Jurnal"
        error={error}
        sections={[
          {
            title: "Header Jurnal",
            fields: (
              <>
                <F label="Tanggal" required>
                  <input required type="date" value={jeForm.entry_date} onChange={(e) => setJeForm({ ...jeForm, entry_date: e.target.value })} />
                </F>
                <F label="No. Jurnal" hint="Kosongkan untuk auto-number JE-YYYYMMDD-XXX.">
                  <input value={jeForm.entry_number} onChange={(e) => setJeForm({ ...jeForm, entry_number: e.target.value })} placeholder="JE-20261208-001" />
                </F>
                <F label="Sumber" required>
                  <select value={jeForm.source} onChange={(e) => setJeForm({ ...jeForm, source: e.target.value })}>
                    {["manual", "sales", "purchase", "payroll", "cash", "adjustment"].map((s) => <option key={s}>{s}</option>)}
                  </select>
                </F>
                <F label="Mata Uang">
                  <select value={jeForm.currency} onChange={(e) => setJeForm({ ...jeForm, currency: e.target.value })}>
                    {["IDR", "USD", "SGD", "EUR"].map((c) => <option key={c}>{c}</option>)}
                  </select>
                </F>
                <F label="Memo" required span={2}>
                  <input required value={jeForm.memo} onChange={(e) => setJeForm({ ...jeForm, memo: e.target.value })} placeholder="mis. Pendapatan jasa advisory Desember" />
                </F>
                <F label="Referensi Dokumen" hint="mis. INV/2026/014, PO/2026/008.">
                  <input value={jeForm.reference} onChange={(e) => setJeForm({ ...jeForm, reference: e.target.value })} />
                </F>
                <F label="Dibuat Oleh" hint="Audit trail — siapa yang menyiapkan jurnal.">
                  <input value={jeForm.created_by} onChange={(e) => setJeForm({ ...jeForm, created_by: e.target.value })} placeholder="mis. Akuntan A" />
                </F>
              </>
            ),
          },
          {
            title: "Baris Jurnal",
            hint: "Minimal 2 baris; setiap baris hanya debit ATAU kredit. Cost center & tax code opsional per baris.",
            fields: (
              <div className="span2">
                <div className="table-wrap ent-lines-table" style={{ marginBottom: 10 }}>
                  <table>
                    <thead>
                      <tr><th style={{ width: "32%" }}>Akun</th><th>Debit</th><th>Kredit</th><th>Cost Center</th><th>Tax Code</th></tr>
                    </thead>
                    <tbody>
                      {lines.map((l, i) => (
                        <tr key={i}>
                          <td>
                            <select required value={l.account_id} onChange={(e) => updateLine(i, { account_id: e.target.value })}>
                              <option value="">— pilih —</option>
                              {accounts.map((a) => <option key={a.id} value={a.id}>{a.code} · {a.name}</option>)}
                            </select>
                          </td>
                          <td><input type="number" min="0" value={l.debit} onChange={(e) => updateLine(i, { debit: e.target.value, credit: e.target.value ? "" : l.credit })} /></td>
                          <td><input type="number" min="0" value={l.credit} onChange={(e) => updateLine(i, { credit: e.target.value, debit: e.target.value ? "" : l.debit })} /></td>
                          <td><input value={l.cost_center} onChange={(e) => updateLine(i, { cost_center: e.target.value })} placeholder="CC-01" /></td>
                          <td>
                            <select value={l.tax_code} onChange={(e) => updateLine(i, { tax_code: e.target.value })}>
                              {TAX_CODES.map((t) => <option key={t} value={t}>{t || "—"}</option>)}
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <button type="button" className="btn btn-outline btn-sm" style={{ marginBottom: 12 }}
                  onClick={() => setLines((ls) => [...ls, { ...emptyLine }])}>+ Baris</button>
                <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", marginBottom: 6 }}>
                  <span style={{ fontWeight: 700, fontSize: 14 }}>DR: {formatIDR(totalDR)}</span>
                  <span style={{ fontWeight: 700, fontSize: 14 }}>CR: {formatIDR(totalCR)}</span>
                  <span className={`pill ${Math.abs(totalDR - totalCR) < 0.5 ? "pill-green" : "pill-red"}`}>
                    {Math.abs(totalDR - totalCR) < 0.5 ? "balance ✓" : `selisih ${formatIDR(Math.abs(totalDR - totalCR))}`}
                  </span>
                  <span style={{ flex: 1 }} />
                  <F label="Status">
                    <select value={jeForm.status} onChange={(e) => setJeForm({ ...jeForm, status: e.target.value })} style={{ width: 140 }}>
                      <option value="draft">draft</option><option value="posted">posted</option>
                    </select>
                  </F>
                </div>
              </div>
            ),
          },
        ]}
      />
    </>
  );
}
