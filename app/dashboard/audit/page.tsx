"use client";

// ═══════════════════════════════════════════════════════════════════════════
// 🧾 AUDIT TRAIL — log immutable siapa ubah apa (trigger DB fn_audit_log)
// Filter tabel/aksi/pencarian + lihat snapshot baris.
// ═══════════════════════════════════════════════════════════════════════════
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { exportCSV } from "@/lib/export";

interface AuditRow {
  id: string; actor: string | null; action: string; table_name: string;
  record_id: string | null; snapshot: Record<string, unknown> | null; created_at: string;
}

const ACTION_ST: Record<string, { bg: string; fg: string }> = {
  INSERT: { bg: "#ecfdf5", fg: "#065f46" },
  UPDATE: { bg: "#fffbeb", fg: "#b45309" },
  DELETE: { bg: "#fef2f2", fg: "#b91c1c" },
};

const TABLE_LABEL: Record<string, string> = {
  clarification_rfis: "Klarifikasi RFI", mediation_cases: "Mediasi", cde_documents: "CDE Dokumen",
  coi_declarations: "Register COI", whistleblower_reports: "Pengaduan",
  compliance_obligations: "Kewajiban Kepatuhan", risk_register: "Risk Register",
  cost_items: "Cost / BOQ", employees: "Karyawan", legal_documents: "Dokumen Legal",
  invoices: "Faktur", hrm_payroll: "Payroll",
};

export default function AuditTrailPage() {
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [fTable, setFTable] = useState("");
  const [fAction, setFAction] = useState("");
  const [q, setQ] = useState("");
  const [detail, setDetail] = useState<AuditRow | null>(null);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("audit_log")
        .select("*").order("created_at", { ascending: false }).limit(500);
      setRows((data as AuditRow[]) ?? []);
      setLoading(false);
    })();
  }, []);

  const tables = [...new Set(rows.map((r) => r.table_name))].sort();
  const filtered = rows.filter((r) =>
    (!fTable || r.table_name === fTable) &&
    (!fAction || r.action === fAction) &&
    (!q || (r.actor ?? "").toLowerCase().includes(q.toLowerCase()) ||
      (r.record_id ?? "").toLowerCase().includes(q.toLowerCase()))
  );

  const fmtTs = (s: string) => new Date(s).toLocaleString("id-ID", {
    year: "numeric", month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit",
  });

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 16 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800 }}>🧾 Audit Trail</h1>
          <div style={{ fontSize: 13, color: "var(--muted)" }}>
            Log immutable perubahan data — aktor (email), aksi, tabel, snapshot. 500 entri terbaru.
          </div>
        </div>
        <button className="btn btn-secondary" onClick={() => exportCSV(filtered.map((r) => ({
          waktu: r.created_at, aktor: r.actor ?? "", aksi: r.action,
          tabel: r.table_name, record: r.record_id ?? "",
        })), "audit-trail.csv")}>⬇ Export</button>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔍 Cari aktor / record id…"
            style={{ flex: "1 1 220px", padding: "9px 12px", borderRadius: 10, border: "1px solid var(--border, #e2e8f0)" }} />
          <select value={fTable} onChange={(e) => setFTable(e.target.value)}
            style={{ padding: "9px 10px", borderRadius: 10, border: "1px solid var(--border, #e2e8f0)" }}>
            <option value="">Semua tabel</option>
            {tables.map((t) => <option key={t} value={t}>{TABLE_LABEL[t] ?? t}</option>)}
          </select>
          <select value={fAction} onChange={(e) => setFAction(e.target.value)}
            style={{ padding: "9px 10px", borderRadius: 10, border: "1px solid var(--border, #e2e8f0)" }}>
            <option value="">Semua aksi</option>
            <option value="INSERT">INSERT</option><option value="UPDATE">UPDATE</option><option value="DELETE">DELETE</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="empty">Memuat log…</div>
      ) : filtered.length === 0 ? (
        <div className="empty">
          <div style={{ fontSize: 32 }}>🧾</div>
          <p>Belum ada aktivitas tercatat. Setiap insert/update/delete pada modul inti otomatis ter-log.</p>
        </div>
      ) : (
        <div className="card">
          <div style={{ overflowX: "auto" }}>
            <table>
              <thead>
                <tr><th>Waktu</th><th>Aktor</th><th>Aksi</th><th>Tabel</th><th>Record</th><th></th></tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r.id}>
                    <td style={{ fontSize: 13, whiteSpace: "nowrap" }}>{fmtTs(r.created_at)}</td>
                    <td style={{ fontSize: 13, fontWeight: 600 }}>{r.actor ?? "—"}</td>
                    <td>
                      <span style={{ fontSize: 11, fontWeight: 800, padding: "3px 9px", borderRadius: 999,
                        background: ACTION_ST[r.action].bg, color: ACTION_ST[r.action].fg }}>
                        {r.action}
                      </span>
                    </td>
                    <td style={{ fontSize: 13 }}>{TABLE_LABEL[r.table_name] ?? r.table_name}</td>
                    <td style={{ fontSize: 12, color: "var(--muted)", fontFamily: "monospace" }}>
                      {(r.record_id ?? "").slice(0, 8)}…
                    </td>
                    <td>
                      <button className="btn btn-secondary" style={{ fontSize: 12, padding: "4px 8px" }}
                        onClick={() => setDetail(r)}>Lihat</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {detail && (
        <div className="modal-overlay" onClick={() => setDetail(null)}>
          <div className="modal modal-lg" onClick={(e) => e.stopPropagation()}>
            <h3>Detail Entri Audit</h3>
            <p className="ent-standard">
              {fmtTs(detail.created_at)} • {detail.action} • {TABLE_LABEL[detail.table_name] ?? detail.table_name} • oleh {detail.actor ?? "system"}
            </p>
            <div className="ent-section">
              <div className="ent-section-title">Snapshot Baris</div>
              <pre style={{ fontSize: 12, background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 8, padding: 12, maxHeight: 360, overflow: "auto" }}>
                {JSON.stringify(detail.snapshot, null, 2)}
              </pre>
            </div>
            <div className="modal-actions">
              <button className="btn btn-outline" onClick={() => setDetail(null)}>Tutup</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
