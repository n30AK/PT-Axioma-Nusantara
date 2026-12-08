"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { formatIDR, formatDate } from "@/lib/format";

type Account = { id: string; code: string; name: string; type: string; normal_balance: string; is_active: boolean };
type Entry = {
  id: string; entry_number: string; entry_date: string; memo: string | null;
  source: string; status: string;
  acct_journal_lines?: Line[];
};
type Line = {
  id: string; account_id: string; debit: number; credit: number; description: string | null;
  acct_accounts?: Account;
};

const TYPE_LABEL: Record<string, string> = {
  asset: "Aset", liability: "Kewajiban", equity: "Ekuitas", revenue: "Pendapatan", expense: "Beban",
};

const emptyAcc = { code: "", name: "", type: "asset", normal_balance: "debit" };
const emptyJE = { entry_number: "", entry_date: "", memo: "", source: "manual", status: "draft" };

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
  const [lines, setLines] = useState([{ account_id: "", debit: "", credit: "", description: "" }, { account_id: "", debit: "", credit: "", description: "" }]);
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
    }).select().single();
    if (jeErr) { setError(jeErr.message); return; }

    const { error: lineErr } = await supabase.from("acct_journal_lines").insert(
      valid.map((l) => ({
        entry_id: je.id, account_id: l.account_id,
        debit: Number(l.debit) || 0, credit: Number(l.credit) || 0,
        description: l.description || null,
      }))
    );
    if (lineErr) { setError(lineErr.message); return; }
    setJeOpen(false); setJeForm(emptyJE);
    setLines([{ account_id: "", debit: "", credit: "", description: "" }, { account_id: "", debit: "", credit: "", description: "" }]);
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

  return (
    <>
      <h1>Accounting — General Ledger</h1>
      <p className="desc">
        Pembukuan double-entry (debit = kredit), Chart of Accounts skema 1xxx–5xxx (IFRS-conceptual).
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

      {error && <div className="error-msg" style={{ marginBottom: 14 }}>{error}</div>}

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
              <thead><tr><th>No. Jurnal</th><th>Tanggal</th><th>Memo</th><th>Sumber</th><th>Debit</th><th>Kredit</th><th>Status</th><th>Aksi</th></tr></thead>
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
                            </div>
                          ))}
                        </div>
                      </td>
                      <td>{formatDate(e.entry_date)}</td>
                      <td>{e.memo ?? "-"}</td>
                      <td>{e.source}</td>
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

      {/* Modal COA */}
      {open && (
        <div className="modal-overlay" onClick={() => setOpen(false)}>
          <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={saveAcc}>
            <h3>{editing ? "Edit Akun" : "Tambah Akun"}</h3>
            {error && <div className="error-msg">{error}</div>}
            <div className="field"><label>Kode *</label><input required placeholder="mis. 1010" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} /></div>
            <div className="field"><label>Nama Akun *</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div className="field"><label>Tipe</label>
              <select value={form.type} onChange={(e) => {
                const t = e.target.value;
                setForm({ ...form, type: t, normal_balance: ["asset", "expense"].includes(t) ? "debit" : "credit" });
              }}>
                {Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div className="field"><label>Normal Balance</label>
              <select value={form.normal_balance} onChange={(e) => setForm({ ...form, normal_balance: e.target.value })}>
                <option value="debit">Debit</option><option value="credit">Kredit</option>
              </select>
            </div>
            <div className="modal-actions">
              <button type="button" className="btn btn-outline" onClick={() => setOpen(false)}>Batal</button>
              <button className="btn">Simpan</button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Jurnal */}
      {jeOpen && (
        <div className="modal-overlay" onClick={() => setJeOpen(false)}>
          <form className="modal" style={{ maxWidth: 640 }} onClick={(e) => e.stopPropagation()} onSubmit={saveJE}>
            <h3>Jurnal Baru (double-entry)</h3>
            {error && <div className="error-msg">{error}</div>}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div className="field"><label>Tanggal *</label><input required type="date" value={jeForm.entry_date} onChange={(e) => setJeForm({ ...jeForm, entry_date: e.target.value })} /></div>
              <div className="field"><label>Sumber</label>
                <select value={jeForm.source} onChange={(e) => setJeForm({ ...jeForm, source: e.target.value })}>
                  {["manual", "sales", "purchase", "payroll", "cash", "adjustment"].map((s) => <option key={s}>{s}</option>)}
                </select>
              </div>
            </div>
            <div className="field"><label>Memo *</label><input required value={jeForm.memo} onChange={(e) => setJeForm({ ...jeForm, memo: e.target.value })} /></div>

            <label style={{ fontWeight: 700, fontSize: 14 }}>Baris Jurnal</label>
            {lines.map((l, i) => (
              <div key={i} style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr", gap: 8, marginBottom: 8, alignItems: "end" }}>
                <div className="field" style={{ marginBottom: 0 }}>
                  <label style={{ fontSize: 12 }}>Akun</label>
                  <select required value={l.account_id} onChange={(e) => updateLine(i, { account_id: e.target.value })}>
                    <option value="">— pilih —</option>
                    {accounts.map((a) => <option key={a.id} value={a.id}>{a.code} · {a.name}</option>)}
                  </select>
                </div>
                <div className="field" style={{ marginBottom: 0 }}>
                  <label style={{ fontSize: 12 }}>Debit</label>
                  <input type="number" min="0" value={l.debit} onChange={(e) => updateLine(i, { debit: e.target.value, credit: e.target.value ? "" : l.credit })} />
                </div>
                <div className="field" style={{ marginBottom: 0 }}>
                  <label style={{ fontSize: 12 }}>Kredit</label>
                  <input type="number" min="0" value={l.credit} onChange={(e) => updateLine(i, { credit: e.target.value, debit: e.target.value ? "" : l.debit })} />
                </div>
              </div>
            ))}
            <button type="button" className="btn btn-outline btn-sm" style={{ marginBottom: 14 }}
              onClick={() => setLines((ls) => [...ls, { account_id: "", debit: "", credit: "", description: "" }])}>+ Baris</button>

            <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, marginBottom: 14, fontSize: 14 }}>
              <span>DR: {formatIDR(lines.reduce((s, l) => s + (Number(l.debit) || 0), 0))}</span>
              <span>CR: {formatIDR(lines.reduce((s, l) => s + (Number(l.credit) || 0), 0))}</span>
              <span className={`pill ${Math.abs(lines.reduce((s, l) => s + (Number(l.debit) || 0), 0) - lines.reduce((s, l) => s + (Number(l.credit) || 0), 0)) < 0.5 ? "pill-green" : "pill-red"}`}>
                {Math.abs(lines.reduce((s, l) => s + (Number(l.debit) || 0), 0) - lines.reduce((s, l) => s + (Number(l.credit) || 0), 0)) < 0.5 ? "balance ✓" : "selisih"}
              </span>
            </div>

            <div className="field"><label>Status</label>
              <select value={jeForm.status} onChange={(e) => setJeForm({ ...jeForm, status: e.target.value })}>
                <option value="draft">draft</option><option value="posted">posted</option>
              </select>
            </div>
            <div className="modal-actions">
              <button type="button" className="btn btn-outline" onClick={() => setJeOpen(false)}>Batal</button>
              <button className="btn">Simpan Jurnal</button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
