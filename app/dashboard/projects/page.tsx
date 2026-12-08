"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { formatIDR, formatDate } from "@/lib/format";
import EnterpriseModal, { F } from "@/components/enterprise/EnterpriseModal";

type Project = {
  id: string; name: string; description: string | null; client_name: string | null;
  status: string; start_date: string | null; end_date: string | null; budget: number;
  project_code: string | null; manager: string | null; progress_pct: number;
  risk_level: string; methodology: string;
};

type Task = {
  id: string; project_id: string; title: string; description: string | null;
  assignee_id: string | null; status: string; due_date: string | null;
  priority: string; estimated_hours: number | null; progress_pct: number;
};

const empty = {
  name: "", description: "", client_name: "", status: "planning",
  start_date: "", end_date: "", budget: "", project_code: "", manager: "",
  progress_pct: "0", risk_level: "medium", methodology: "PMBOK",
};
const TASK_STATUS = ["todo", "in_progress", "done"] as const;
const TASK_LABEL: Record<string, string> = { todo: "Belum", in_progress: "Proses", done: "Selesai" };
const RISK_LABEL: Record<string, string> = { low: "Rendah", medium: "Sedang", high: "Tinggi", critical: "Kritis" };

export default function DashboardProjects() {
  const [rows, setRows] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<any>(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");

  // task panel
  const [taskProject, setTaskProject] = useState<Project | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [newTask, setNewTask] = useState("");
  const [taskErr, setTaskErr] = useState("");

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from("projects").select("*").order("created_at", { ascending: false });
    setRows(data ?? []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (form.start_date && form.end_date && form.end_date < form.start_date) {
      setError("Tanggal selesai harus setelah tanggal mulai.");
      return;
    }
    const payload = {
      name: form.name, description: form.description || null, client_name: form.client_name || null,
      status: form.status, start_date: form.start_date || null, end_date: form.end_date || null,
      budget: Number(form.budget) || 0,
      project_code: form.project_code || null, manager: form.manager || null,
      progress_pct: Math.min(100, Math.max(0, Number(form.progress_pct) || 0)),
      risk_level: form.risk_level, methodology: form.methodology,
    };
    const res = editing
      ? await supabase.from("projects").update(payload).eq("id", editing)
      : await supabase.from("projects").insert(payload);
    if (res.error) setError(res.error.message);
    else { setOpen(false); setEditing(null); setForm(empty); load(); }
  };

  const del = async (id: string) => {
    if (!confirm("Hapus proyek ini beserta tugasnya?")) return;
    await supabase.from("projects").delete().eq("id", id);
    load();
  };

  const openTasks = async (p: Project) => {
    setTaskProject(p);
    setTaskErr("");
    setNewTask("");
    const { data } = await supabase
      .from("project_tasks")
      .select("*")
      .eq("project_id", p.id)
      .order("created_at");
    setTasks(data ?? []);
  };

  const addTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskProject || !newTask.trim()) return;
    const { error: err } = await supabase
      .from("project_tasks")
      .insert({ project_id: taskProject.id, title: newTask.trim() });
    if (err) setTaskErr(err.message);
    else { setNewTask(""); openTasks(taskProject); }
  };

  const cycleTask = async (t: Task) => {
    const next = TASK_STATUS[(TASK_STATUS.indexOf(t.status as any) + 1) % TASK_STATUS.length];
    await supabase.from("project_tasks").update({ status: next, progress_pct: next === "done" ? 100 : next === "in_progress" ? 50 : 0 }).eq("id", t.id);
    if (taskProject) openTasks(taskProject);
  };

  const delTask = async (t: Task) => {
    await supabase.from("project_tasks").delete().eq("id", t.id);
    if (taskProject) openTasks(taskProject);
  };

  return (
    <>
      <h1>Proyek</h1>
      <p className="desc">
        Project governance ala PMBOK — kode proyek, manajer, metodologi, progres terukur,
        dan level risiko. Klik “Tugas” untuk membuka task tracker.
      </p>
      <button className="btn" style={{ marginBottom: 18 }} onClick={() => { setForm(empty); setEditing(null); setOpen(true); }}>+ Tambah Proyek</button>
      {loading ? <p className="loading">Memuat...</p> : rows.length === 0 ? (
        <p className="empty">Tidak ada data proyek (RLS: hanya staff/admin).</p>
      ) : (
        <div className="grid grid-3">
          {rows.map((r) => (
            <div className="card" key={r.id}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 6, flexWrap: "wrap" }}>
                <span className={`pill ${r.status === "active" ? "pill-green" : r.status === "completed" ? "pill-blue" : r.status === "on_hold" ? "pill-red" : "pill-amber"}`}>{r.status}</span>
                <span className={`pill ${r.risk_level === "critical" || r.risk_level === "high" ? "pill-red" : r.risk_level === "medium" ? "pill-amber" : "pill-green"}`}>
                  Risiko {RISK_LABEL[r.risk_level] ?? r.risk_level}
                </span>
              </div>
              <h3 style={{ marginTop: 10 }}>{r.name}</h3>
              <small style={{ color: "var(--muted)" }}>{r.project_code ?? "tanpa kode"} · {r.methodology}</small>
              <p style={{ marginTop: 6 }}>{r.description}</p>
              <p style={{ marginTop: 8 }}><strong>Klien:</strong> {r.client_name ?? "-"} {r.manager && <>· <strong>PM:</strong> {r.manager}</>}</p>
              <p><strong>Periode:</strong> {formatDate(r.start_date)} → {formatDate(r.end_date)}</p>
              <p><strong>Budget:</strong> {formatIDR(r.budget)}</p>
              <div style={{ marginTop: 8 }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 4 }}>
                  <span style={{ color: "var(--muted)" }}>Progres</span><strong>{r.progress_pct ?? 0}%</strong>
                </div>
                <div style={{ background: "#e2e8f0", borderRadius: 999, height: 8 }}>
                  <div style={{ width: `${r.progress_pct ?? 0}%`, background: "var(--teal)", height: 8, borderRadius: 999 }} />
                </div>
              </div>
              <div style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
                <button className="btn btn-sm" onClick={() => openTasks(r)}>✓ Tugas</button>
                <button className="btn btn-outline btn-sm" onClick={() => { setForm({ ...r, start_date: r.start_date ?? "", end_date: r.end_date ?? "", budget: String(r.budget), project_code: r.project_code ?? "", manager: r.manager ?? "", progress_pct: String(r.progress_pct ?? 0), description: r.description ?? "", client_name: r.client_name ?? "" }); setEditing(r.id); setOpen(true); }}>Edit</button>
                <button className="btn btn-danger btn-sm" onClick={() => del(r.id)}>Hapus</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal proyek enterprise */}
      <EnterpriseModal
        open={open}
        title={editing ? "Edit Proyek" : "Tambah Proyek"}
        standard="Project governance · PMBOK — identitas & kode, jadwal, anggaran, manajer, progres terukur, dan penilaian risiko."
        onClose={() => { setOpen(false); setEditing(null); }}
        onSubmit={save}
        submitLabel="Simpan Proyek"
        error={error}
        sections={[
          {
            title: "Identitas Proyek",
            fields: (
              <>
                <F label="Nama Proyek" required>
                  <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                </F>
                <F label="Kode Proyek" hint="Format internal PRJ-AXI-XXX.">
                  <input value={form.project_code} onChange={(e) => setForm({ ...form, project_code: e.target.value })} placeholder="PRJ-AXI-014" />
                </F>
                <F label="Klien">
                  <input value={form.client_name ?? ""} onChange={(e) => setForm({ ...form, client_name: e.target.value })} />
                </F>
                <F label="Manajer Proyek">
                  <input value={form.manager} onChange={(e) => setForm({ ...form, manager: e.target.value })} placeholder="mis. Dedi K., PMP" />
                </F>
                <F label="Deskripsi" span={2}>
                  <textarea rows={3} value={form.description ?? ""} onChange={(e) => setForm({ ...form, description: e.target.value })} />
                </F>
              </>
            ),
          },
          {
            title: "Jadwal & Status",
            fields: (
              <>
                <F label="Status" required>
                  <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                    <option value="planning">planning</option><option value="active">active</option><option value="on_hold">on_hold</option><option value="completed">completed</option>
                  </select>
                </F>
                <F label="Metodologi" hint="Kerangka kerja manajemen proyek.">
                  <select value={form.methodology} onChange={(e) => setForm({ ...form, methodology: e.target.value })}>
                    <option>PMBOK</option><option>PRINCE2</option><option>Agile/Scrum</option><option>Waterfall</option><option>Hybrid</option>
                  </select>
                </F>
                <F label="Tanggal Mulai">
                  <input type="date" value={form.start_date ?? ""} onChange={(e) => setForm({ ...form, start_date: e.target.value })} />
                </F>
                <F label="Tanggal Selesai" hint="Validasi: selesai ≥ mulai.">
                  <input type="date" value={form.end_date ?? ""} onChange={(e) => setForm({ ...form, end_date: e.target.value })} />
                </F>
              </>
            ),
          },
          {
            title: "Anggaran, Progres & Risiko",
            hint: "Earned-value lite: budget, progres fisik terukur, dan level risiko proyek.",
            fields: (
              <>
                <F label="Budget (Rp)">
                  <input type="number" min="0" value={form.budget} onChange={(e) => setForm({ ...form, budget: e.target.value })} />
                </F>
                <F label="Progres (%)" hint="0–100, ditampilkan sebagai bar di kartu.">
                  <input type="number" min="0" max="100" value={form.progress_pct} onChange={(e) => setForm({ ...form, progress_pct: e.target.value })} />
                </F>
                <F label="Level Risiko" required span={2}>
                  <select value={form.risk_level} onChange={(e) => setForm({ ...form, risk_level: e.target.value })}>
                    {Object.entries(RISK_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </F>
              </>
            ),
          },
        ]}
      />

      {/* Modal tugas */}
      {taskProject && (
        <div className="modal-overlay" onClick={() => setTaskProject(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>✓ Tugas — {taskProject.name}</h3>
            {taskErr && <div className="error-msg">{taskErr}</div>}
            <form onSubmit={addTask} style={{ display: "flex", gap: 8, marginBottom: 14 }}>
              <input
                placeholder="Judul tugas baru..."
                value={newTask}
                onChange={(e) => setNewTask(e.target.value)}
              />
              <button className="btn btn-sm" style={{ whiteSpace: "nowrap" }}>+ Tambah</button>
            </form>
            {tasks.length === 0 ? (
              <p className="empty" style={{ padding: "24px 10px" }}>Belum ada tugas. Tambahkan tugas pertama di atas.</p>
            ) : (
              <ul className="task-list">
                {tasks.map((t) => (
                  <li key={t.id} className={`task-item task-${t.status}`}>
                    <button className="task-check" onClick={() => cycleTask(t)} title="Klik untuk mengubah status">
                      {t.status === "done" ? "✅" : t.status === "in_progress" ? "🔄" : "⬜"}
                    </button>
                    <span className={`task-title ${t.status === "done" ? "task-done" : ""}`}>{t.title}</span>
                    <span className={`pill ${t.status === "done" ? "pill-green" : t.status === "in_progress" ? "pill-blue" : "pill-gray"}`}>
                      {TASK_LABEL[t.status]}
                    </span>
                    <button className="btn btn-danger btn-sm" onClick={() => delTask(t)}>✕</button>
                  </li>
                ))}
              </ul>
            )}
            <div className="modal-actions">
              <button className="btn btn-outline" onClick={() => setTaskProject(null)}>Tutup</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
