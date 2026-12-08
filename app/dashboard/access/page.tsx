"use client";

// ═══════════════════════════════════════════════════════════════════════════
// 👥 ACCESS & PORTAL — RBAC multi-peran + penerbitan kode Client Portal
// Role: admin / hr / finance / legal / compliance / qs / staff
// Kode portal di-hash SHA-256 sebelum disimpan; kode mentah hanya tampil saat penerbitan.
// ═══════════════════════════════════════════════════════════════════════════
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { formatDate } from "@/lib/format";
import EnterpriseModal, { F } from "@/components/enterprise/EnterpriseModal";

interface RoleRow { email: string; role: string; updated_at: string }
interface GrantRow {
  id: string; client_name: string; project_code: string; code_hash: string;
  expires_at: string | null; revoked: boolean; last_used_at: string | null; created_at: string;
}

const ROLES: Record<string, { label: string; scope: string; bg: string; fg: string }> = {
  admin: { label: "Admin", scope: "Akses penuh semua modul", bg: "#fef2f2", fg: "#b91c1c" },
  hr: { label: "HR", scope: "HRD, karyawan, absensi, payroll", bg: "#eff6ff", fg: "#1d4ed8" },
  finance: { label: "Finance", scope: "Accounting, faktur, jurnal, BOQ", bg: "#f5f3ff", fg: "#6d28d9" },
  legal: { label: "Legal", scope: "Dokumen legal", bg: "#fffbeb", fg: "#b45309" },
  compliance: { label: "Compliance", scope: "Kanal pengaduan/whistleblowing", bg: "#ecfeff", fg: "#0e7490" },
  qs: { label: "QS", scope: "Cost Engineering / BOQ", bg: "#f0fdfa", fg: "#0f766e" },
  staff: { label: "Staff", scope: "Modul operasional umum", bg: "#f5f5f4", fg: "#57534e" },
};

async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function genCode(): string {
  const seg = () => Math.random().toString(36).slice(2, 6).toUpperCase();
  return `AXM-${seg()}-${seg()}-${seg()}`;
}

export default function AccessPortalPage() {
  const [myRole, setMyRole] = useState("staff");
  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [grants, setGrants] = useState<GrantRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalRole, setModalRole] = useState(false);
  const [modalGrant, setModalGrant] = useState(false);
  const [form, setForm] = useState<Record<string, string>>({ email: "", role: "staff" });
  const [gform, setGform] = useState<Record<string, string>>({ client_name: "", project_code: "", expires_at: "" });
  const [issued, setIssued] = useState<string | null>(null); // kode mentah — tampil sekali
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    const [rr, gg, mr] = await Promise.all([
      supabase.from("access_roles").select("*").order("email"),
      supabase.from("portal_grants").select("*").order("created_at", { ascending: false }).limit(100),
      supabase.rpc("my_role"),
    ]);
    setMyRole((mr.data as unknown as string) ?? "staff");
    setRoles((rr.data as RoleRow[]) ?? []);
    setGrants((gg.data as GrantRow[]) ?? []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const isAdmin = myRole === "admin";

  // ── Roles ──
  async function submitRole(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    if (!form.email.includes("@")) { setError("Email tidak valid."); return; }
    setSaving(true); setError("");
    const { error: upErr } = await supabase.from("access_roles")
      .upsert({ email: form.email.toLowerCase().trim(), role: form.role }, { onConflict: "email" });
    if (upErr) { setError(upErr.message); setSaving(false); return; }
    setRoles((p) => {
      const rest = p.filter((r) => r.email !== form.email.toLowerCase().trim());
      return [...rest, { email: form.email.toLowerCase().trim(), role: form.role, updated_at: new Date().toISOString() }].sort((a, b) => a.email.localeCompare(b.email));
    });
    setSaving(false); setModalRole(false);
  }

  async function removeRole(email: string) {
    if (!confirm(`Hapus role ${email}? (kembali ke 'staff')`)) return;
    const { error: delErr } = await supabase.from("access_roles").delete().eq("email", email);
    if (delErr) { alert(delErr.message); return; }
    setRoles((p) => p.filter((r) => r.email !== email));
  }

  // ── Portal grants ──
  async function submitGrant(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    if (!gform.client_name || !gform.project_code) { setError("Nama klien & proyek wajib diisi."); return; }
    setSaving(true); setError("");
    const code = genCode();
    const hash = await sha256Hex(code);
    const payload = {
      client_name: gform.client_name, project_code: gform.project_code,
      code_hash: hash, expires_at: gform.expires_at || null, revoked: false,
    };
    const { data, error: insErr } = await supabase.from("portal_grants").insert(payload).select("id");
    if (insErr) { setError(insErr.message); setSaving(false); return; }
    setGrants((p) => [{ ...payload, id: (data as { id: string }[])[0].id, last_used_at: null, created_at: new Date().toISOString() } as GrantRow, ...p]);
    setIssued(code);
    setSaving(false); setModalGrant(false);
    setGform({ client_name: "", project_code: "", expires_at: "" });
  }

  async function revoke(id: string) {
    if (!confirm("Cabut kode akses ini? Klien tidak akan bisa masuk portal.")) return;
    const { error: uErr } = await supabase.from("portal_grants").update({ revoked: true }).eq("id", id);
    if (uErr) { alert(uErr.message); return; }
    setGrants((p) => p.map((g) => (g.id === id ? { ...g, revoked: true } : g)));
  }

  const chip = (label: string, bg: string, fg: string) => (
    <span style={{ fontSize: 12, fontWeight: 700, padding: "2px 9px", borderRadius: 999, background: bg, color: fg }}>{label}</span>
  );

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 16 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800 }}>👥 Access Control &amp; Client Portal</h1>
          <div style={{ fontSize: 13, color: "var(--muted)" }}>
            RBAC multi-peran (RLS my_role()) · penerbitan &amp; pencabutan kode akses klien
          </div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          {isAdmin && (
            <>
              <button className="btn btn-secondary" onClick={() => { setForm({ email: "", role: "staff" }); setError(""); setModalRole(true); }}>
                ＋ Role User
              </button>
              <button className="btn btn-primary" onClick={() => { setError(""); setIssued(null); setModalGrant(true); }}>
                ＋ Terbitkan Kode Portal
              </button>
            </>
          )}
        </div>
      </div>

      {!isAdmin && (
        <div className="card" style={{ marginBottom: 16, background: "#fffbeb", border: "1px solid #fde68a", fontSize: 13, color: "#92400e" }}>
          ⚠️ Anda login sebagai <b>{ROLES[myRole]?.label ?? myRole}</b> — pengelolaan role &amp; kode portal hanya untuk <b>Admin</b>.
        </div>
      )}

      {/* Kode baru diterbitkan — tampil sekali */}
      {issued && (
        <div className="card" style={{ marginBottom: 16, border: "2px solid #0f766e", background: "#f0fdfa" }}>
          <div style={{ fontSize: 13, fontWeight: 800, color: "#0f766e" }}>✅ KODE AKSES DITERBITKAN — salin &amp; berikan ke klien (tidak ditampilkan lagi):</div>
          <div style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 8, flexWrap: "wrap" }}>
            <code style={{ fontSize: 22, fontWeight: 900, letterSpacing: 2, background: "#fff", padding: "8px 16px", borderRadius: 10, border: "1px dashed #0f766e" }}>
              {issued}
            </code>
            <button className="btn btn-secondary" onClick={() => { navigator.clipboard?.writeText(issued); }}>📋 Salin</button>
            <button className="btn btn-outline" onClick={() => setIssued(null)}>Sudah disimpan ✓</button>
          </div>
        </div>
      )}

      {/* ── ROLES ── */}
      <div className="domain-h">🔐 Role-Based Access Control</div>
      <div className="card" style={{ marginBottom: 16 }}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
          {Object.entries(ROLES).map(([k, v]) => (
            <div key={k} style={{ padding: "8px 12px", borderRadius: 10, background: v.bg, color: v.fg, minWidth: 150 }}>
              <div style={{ fontSize: 13, fontWeight: 800 }}>{v.label}</div>
              <div style={{ fontSize: 11, opacity: 0.85 }}>{v.scope}</div>
            </div>
          ))}
        </div>
        {loading ? (
          <div className="empty">Memuat…</div>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table>
              <thead><tr><th>Email</th><th>Role</th><th>Cakupan</th><th>Diubah</th>{isAdmin && <th>Aksi</th>}</tr></thead>
              <tbody>
                {roles.map((r) => (
                  <tr key={r.email}>
                    <td style={{ fontSize: 13, fontWeight: 600 }}>{r.email}</td>
                    <td>{chip(ROLES[r.role]?.label ?? r.role, ROLES[r.role]?.bg ?? "#f5f5f4", ROLES[r.role]?.fg ?? "#57534e")}</td>
                    <td style={{ fontSize: 12, color: "var(--muted)" }}>{ROLES[r.role]?.scope ?? "—"}</td>
                    <td style={{ fontSize: 12, color: "var(--muted)" }}>{formatDate(r.updated_at.slice(0, 10))}</td>
                    {isAdmin && (
                      <td>
                        <div style={{ display: "flex", gap: 6 }}>
                          <button className="btn btn-secondary" style={{ fontSize: 12, padding: "4px 8px" }}
                            onClick={() => { setForm({ email: r.email, role: r.role }); setError(""); setModalRole(true); }}>
                            Ubah
                          </button>
                          {r.email !== "admin@axioma.co.id" && (
                            <button className="btn btn-secondary" style={{ fontSize: 12, padding: "4px 8px", color: "#b91c1c" }}
                              onClick={() => removeRole(r.email)}>Hapus</button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── PORTAL GRANTS ── */}
      <div className="domain-h">🌐 Kode Akses Client Portal</div>
      <div className="card">
        {grants.length === 0 ? (
          <div className="empty" style={{ padding: "20px 0" }}>
            <p>Belum ada kode portal diterbitkan. Kode bersifat sekali-tampil (hanya hash tersimpan).</p>
          </div>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table>
              <thead>
                <tr><th>Klien</th><th>Proyek</th><th>Hash (SHA-256)</th><th>Kedaluwarsa</th><th>Terakhir Dipakai</th><th>Status</th>{isAdmin && <th>Aksi</th>}</tr>
              </thead>
              <tbody>
                {grants.map((g) => (
                  <tr key={g.id}>
                    <td style={{ fontSize: 13, fontWeight: 700 }}>{g.client_name}</td>
                    <td style={{ fontSize: 13 }}>{g.project_code}</td>
                    <td style={{ fontSize: 11, fontFamily: "monospace", color: "var(--muted)" }}>
                      {g.code_hash.slice(0, 16)}…
                    </td>
                    <td style={{ fontSize: 13 }}>{g.expires_at ? formatDate(g.expires_at) : "tanpa batas"}</td>
                    <td style={{ fontSize: 13 }}>
                      {g.last_used_at ? new Date(g.last_used_at).toLocaleString("id-ID", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "—"}
                    </td>
                    <td>{g.revoked ? chip("DICABUT", "#fef2f2", "#b91c1c")
                      : g.expires_at && g.expires_at < new Date().toISOString().slice(0, 10) ? chip("KEDALUWARSA", "#fffbeb", "#b45309")
                      : chip("AKTIF", "#ecfdf5", "#065f46")}</td>
                    {isAdmin && (
                      <td>
                        {!g.revoked && (
                          <button className="btn btn-secondary" style={{ fontSize: 12, padding: "4px 8px", color: "#b91c1c" }}
                            onClick={() => revoke(g.id)}>Cabut</button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <EnterpriseModal
        open={modalRole}
        title="Atur Role User"
        standard="RBAC — my_role() membatasi akses tabel divisi via RLS"
        submitLabel="Simpan Role"
        error={error}
        onClose={() => setModalRole(false)}
        onSubmit={submitRole}
        sections={[
          {
            title: "User & Role",
            hint: "User tanpa entri otomatis berrole 'staff'.",
            fields: (
              <>
                <F label="Email" required>
                  <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="nama@axioma.co.id" />
                </F>
                <F label="Role" required>
                  <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                    {Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                  </select>
                </F>
              </>
            ),
          },
        ]}
      />

      <EnterpriseModal
        open={modalGrant}
        title="Terbitkan Kode Portal Klien"
        standard="Client Portal — kode SHA-256, tampil sekali saat penerbitan"
        submitLabel="Terbitkan Kode"
        error={error}
        onClose={() => setModalGrant(false)}
        onSubmit={submitGrant}
        sections={[
          {
            title: "Detail Akses",
            hint: "Kode akan ditampilkan satu kali — salin segera.",
            fields: (
              <>
                <F label="Nama Klien" required>
                  <input required value={gform.client_name} onChange={(e) => setGform({ ...gform, client_name: e.target.value })} placeholder="PT Sigma Karya" />
                </F>
                <F label="Kode Proyek" required>
                  <input required value={gform.project_code} onChange={(e) => setGform({ ...gform, project_code: e.target.value })} placeholder="CGK-CLF" />
                </F>
                <F label="Berlaku Sampai" hint="Kosongkan = tanpa batas.">
                  <input type="date" value={gform.expires_at} onChange={(e) => setGform({ ...gform, expires_at: e.target.value })} />
                </F>
              </>
            ),
          },
        ]}
      />
    </div>
  );
}
