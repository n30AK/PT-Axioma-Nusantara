"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { formatDate } from "@/lib/format";

type Request = {
  id: string; name: string; email: string; company: string | null;
  phone: string | null; service_codes: string[]; message: string;
  status: string; created_at: string;
};

const STATUS_LABEL: Record<string, string> = {
  new: "Baru", contacted: "Sudah Dihubungi", won: "Deal", lost: "Batal",
};

export default function DashboardConsultations() {
  const [rows, setRows] = useState<Request[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from("consultation_requests").select("*").order("created_at", { ascending: false });
    setRows(data ?? []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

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
      <p className="desc">Masuk dari formulir /konsultasi. Tangani dengan cek COI terlebih dahulu.</p>
      {loading ? <p className="loading">Memuat...</p> : rows.length === 0 ? (
        <p className="empty">Belum ada permintaan konsultasi.</p>
      ) : (
        <div className="grid" style={{ gap: 14 }}>
          {rows.map((r) => (
            <div className="card" key={r.id} style={r.status === "new" ? { borderLeft: "4px solid var(--teal)" } : {}}>
              <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                <strong>{r.name} {r.company && <small style={{ color: "var(--muted)" }}>— {r.company}</small>}</strong>
                <small style={{ color: "var(--muted)" }}>{formatDate(r.created_at)}</small>
              </div>
              <p style={{ fontSize: 14, color: "var(--muted)", marginTop: 4 }}>
                {r.email} {r.phone && `• ${r.phone}`}
              </p>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", margin: "8px 0" }}>
                {r.service_codes.map((c) => <span key={c} className="code-pill">{c}</span>)}
              </div>
              <p>{r.message}</p>
              <div style={{ display: "flex", gap: 8, marginTop: 12, alignItems: "center" }}>
                <select value={r.status} onChange={(e) => setStatus(r.id, e.target.value)} style={{ width: "auto", padding: "6px 10px" }}>
                  {Object.entries(STATUS_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
                <button className="btn btn-danger btn-sm" onClick={() => del(r.id)}>Hapus</button>
                <span className={`pill ${r.status === "new" ? "pill-amber" : r.status === "won" ? "pill-green" : r.status === "lost" ? "pill-red" : "pill-blue"}`}>
                  {STATUS_LABEL[r.status]}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
