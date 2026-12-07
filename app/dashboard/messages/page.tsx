"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { formatDate } from "@/lib/format";

type Message = {
  id: string; name: string; email: string; subject: string | null;
  message: string; is_read: boolean; created_at: string;
};

export default function DashboardMessages() {
  const [rows, setRows] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from("contact_messages").select("*").order("created_at", { ascending: false });
    setRows(data ?? []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const markRead = async (id: string) => {
    await supabase.from("contact_messages").update({ is_read: true }).eq("id", id);
    load();
  };

  const del = async (id: string) => {
    if (!confirm("Hapus pesan ini?")) return;
    await supabase.from("contact_messages").delete().eq("id", id);
    load();
  };

  return (
    <>
      <h1>Pesan Masuk</h1>
      <p className="desc">Pesan dari formulir kontak website.</p>
      {loading ? <p className="loading">Memuat...</p> : rows.length === 0 ? (
        <p className="empty">Tidak ada pesan (RLS: hanya staff/admin yang dapat melihat).</p>
      ) : (
        <div className="grid" style={{ gap: 14 }}>
          {rows.map((r) => (
            <div className="card" key={r.id} style={!r.is_read ? { borderLeft: "4px solid var(--teal)" } : {}}>
              <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                <strong>{r.name} <small style={{ color: "var(--muted)" }}>&lt;{r.email}&gt;</small></strong>
                <small style={{ color: "var(--muted)" }}>{formatDate(r.created_at)} {!r.is_read && <span className="pill pill-amber">baru</span>}</small>
              </div>
              {r.subject && <p style={{ marginTop: 6 }}><strong>{r.subject}</strong></p>}
              <p style={{ marginTop: 4 }}>{r.message}</p>
              <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                {!r.is_read && <button className="btn btn-outline btn-sm" onClick={() => markRead(r.id)}>Tandai Dibaca</button>}
                <button className="btn btn-danger btn-sm" onClick={() => del(r.id)}>Hapus</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
