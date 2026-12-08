"use client";

// ═══════════════════════════════════════════════════════════════════════════
// 🌐 CLIENT PORTAL — akses baca terbatas untuk klien (tanpa login)
// Kode akses ditukar via RPC portal_session() (SHA-256, SECURITY DEFINER).
// Klien hanya melihat: ringkasan proyek + dokumen FOR INFORMATION/CONSTRUCTION.
// ═══════════════════════════════════════════════════════════════════════════
import { useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";
import { formatDate, formatIDR } from "@/lib/format";

interface PortalData {
  ok: boolean;
  error?: string;
  client_name?: string;
  project_code?: string;
  project?: {
    name?: string; description?: string | null; client_name?: string | null;
    status?: string | null; start_date?: string | null; end_date?: string | null;
    budget?: number | null; manager?: string | null; progress_pct?: number | null;
    methodology?: string | null;
  } | null;
  documents?: {
    doc_number: string; title: string; doc_type: string; revision: number;
    status: string; classification: string; updated_at: string;
  }[];
}

const DOC_ST: Record<string, { label: string; bg: string; fg: string }> = {
  for_information: { label: "FOR INFORMATION", bg: "#eff6ff", fg: "#1d4ed8" },
  for_construction: { label: "FOR CONSTRUCTION", bg: "#ecfdf5", fg: "#065f46" },
};

export default function ClientPortalPage() {
  const [code, setCode] = useState("");
  const [data, setData] = useState<PortalData | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  async function enter(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim()) return;
    setLoading(true); setErr(""); setData(null);
    const { data: res, error } = await supabase.rpc("portal_session", { p_code: code.trim() });
    setLoading(false);
    if (error) { setErr(error.message); return; }
    const d = res as unknown as PortalData;
    if (!d?.ok) { setErr(d?.error ?? "Kode akses tidak valid."); return; }
    setData(d);
  }

  const p = data?.project;

  return (
    <div style={{ minHeight: "100vh", background: "linear-gradient(160deg,#f8fafc 0%,#ecfeff 100%)", padding: "48px 20px" }}>
      <div style={{ maxWidth: 880, margin: "0 auto" }}>
        {/* Header */}
        <div style={{ textAlign: "center", marginBottom: 28 }}>
          <div style={{ fontSize: 13, letterSpacing: 3, fontWeight: 800, color: "#0f766e" }}>PT AXIOMA KONSULTAN PROYEK NUSANTARA</div>
          <h1 style={{ margin: "6px 0 4px", fontSize: 30, fontWeight: 900 }}>🌐 Client Portal</h1>
          <div style={{ color: "#64748b", fontSize: 14 }}>
            Pantau proyek Anda — <i>Clarify. Resolve. Assure.</i>
          </div>
        </div>

        {!data && (
          <form onSubmit={enter} className="card" style={{ maxWidth: 480, margin: "0 auto 24px", padding: 24 }}>
            <label style={{ fontSize: 13, fontWeight: 700, display: "block", marginBottom: 8 }}>
              Kode Akses Klien <span style={{ color: "#dc2626" }}>*</span>
            </label>
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="AXM-XXXX-XXXX-XXXX"
              autoComplete="off"
              style={{ width: "100%", padding: "12px 14px", borderRadius: 10, border: "1px solid #cbd5e1", fontSize: 16, letterSpacing: 1, fontWeight: 700 }}
            />
            {err && <div className="error-msg" style={{ marginTop: 10 }}>{err}</div>}
            <button className="btn btn-primary" type="submit" disabled={loading} style={{ width: "100%", marginTop: 14, padding: "12px 0" }}>
              {loading ? "Memeriksa…" : "Masuk Portal →"}
            </button>
            <div style={{ fontSize: 12, color: "#94a3b8", marginTop: 12, textAlign: "center" }}>
              Kode diberikan oleh AXIOMA saat serah terima akses. Kode bersifat rahasia &amp; dapat dicabut kapan saja.
            </div>
          </form>
        )}

        {data && p && (
          <div>
            {/* Ringkasan proyek */}
            <div className="card" style={{ marginBottom: 16 }}>
              <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10, alignItems: "flex-start" }}>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 800, color: "#0f766e", letterSpacing: 1 }}>{data.project_code}</div>
                  <h2 style={{ margin: "4px 0 2px", fontSize: 22, fontWeight: 800 }}>{p.name ?? data.project_code}</h2>
                  <div style={{ fontSize: 13, color: "#64748b" }}>
                    Klien: <b>{p.client_name ?? data.client_name}</b>
                    {p.manager ? <> • PM: {p.manager}</> : null}
                  </div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <span className="pill pill-blue" style={{ fontSize: 13 }}>{(p.status ?? "—").replace("_", " ")}</span>
                  {p.progress_pct != null && (
                    <div style={{ marginTop: 8 }}>
                      <div style={{ fontSize: 26, fontWeight: 900, color: "#0f766e" }}>{p.progress_pct}%</div>
                      <div style={{ fontSize: 11, color: "#94a3b8" }}>PROGRES</div>
                    </div>
                  )}
                </div>
              </div>
              {/* Progress bar */}
              {p.progress_pct != null && (
                <div style={{ marginTop: 14, height: 10, background: "#e2e8f0", borderRadius: 999, overflow: "hidden" }}>
                  <div style={{ width: `${Math.min(100, p.progress_pct)}%`, height: "100%", background: "linear-gradient(90deg,#0f766e,#14b8a6)", borderRadius: 999 }} />
                </div>
              )}
              <div className="grid grid-3" style={{ marginTop: 16, gap: 10 }}>
                <div style={{ background: "#f8fafc", borderRadius: 10, padding: "10px 12px" }}>
                  <div style={{ fontSize: 11, color: "#94a3b8", fontWeight: 700 }}>MULAI</div>
                  <div style={{ fontSize: 14, fontWeight: 700 }}>{p.start_date ? formatDate(p.start_date) : "—"}</div>
                </div>
                <div style={{ background: "#f8fafc", borderRadius: 10, padding: "10px 12px" }}>
                  <div style={{ fontSize: 11, color: "#94a3b8", fontWeight: 700 }}>SELESAI (rencana)</div>
                  <div style={{ fontSize: 14, fontWeight: 700 }}>{p.end_date ? formatDate(p.end_date) : "—"}</div>
                </div>
                <div style={{ background: "#f8fafc", borderRadius: 10, padding: "10px 12px" }}>
                  <div style={{ fontSize: 11, color: "#94a3b8", fontWeight: 700 }}>NILAI KONTRAK</div>
                  <div style={{ fontSize: 14, fontWeight: 700 }}>{p.budget ? formatIDR(Number(p.budget)) : "—"}</div>
                </div>
              </div>
              {p.description && <p style={{ fontSize: 13, color: "#475569", marginTop: 12 }}>{p.description}</p>}
            </div>

            {/* Dokumen */}
            <div className="card" style={{ marginBottom: 16 }}>
              <div style={{ fontSize: 15, fontWeight: 800, marginBottom: 10 }}>🗂️ Dokumen Terbaru (For Information / For Construction)</div>
              {!data.documents || data.documents.length === 0 ? (
                <div style={{ fontSize: 13, color: "#94a3b8", padding: "14px 0" }}>
                  Belum ada dokumen yang dipublikasikan untuk klien.
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {data.documents.map((d) => {
                    const st = DOC_ST[d.status] ?? { label: d.status, bg: "#f5f5f4", fg: "#57534e" };
                    return (
                      <div key={d.doc_number} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 12px", border: "1px solid #e2e8f0", borderRadius: 10 }}>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontSize: 13, fontWeight: 800 }}>{d.doc_number} — {d.title}</div>
                          <div style={{ fontSize: 12, color: "#94a3b8" }}>
                            Revisi R{d.revision} • {d.classification} • diperbarui {formatDate(d.updated_at.slice(0, 10))}
                          </div>
                        </div>
                        <span style={{ fontSize: 11, fontWeight: 800, padding: "4px 10px", borderRadius: 999, background: st.bg, color: st.fg }}>
                          {st.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
              <button className="btn btn-outline" onClick={() => { setData(null); setCode(""); setErr(""); }}>
                ← Ganti Kode Akses
              </button>
              <Link href="/login" style={{ color: "#0f766e", fontWeight: 700, alignSelf: "center" }}>
                Masuk konsol internal →
              </Link>
            </div>
          </div>
        )}

        <div style={{ textAlign: "center", marginTop: 32, fontSize: 12, color: "#94a3b8" }}>
          © {new Date().getFullYear()} PT Axioma Konsultan Proyek Nusantara — dokumen bersifat rahasia untuk klien terdaftar.
        </div>
      </div>
    </div>
  );
}
