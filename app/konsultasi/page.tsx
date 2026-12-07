"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";

type Service = { code: string; name: string; pillar: string };

export default function ConsultationPage() {
  const [services, setServices] = useState<Service[]>([]);
  const [form, setForm] = useState({
    name: "",
    email: "",
    company: "",
    phone: "",
    message: "",
  });
  const [selected, setSelected] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    supabase
      .from("services")
      .select("code, name, pillar")
      .eq("is_active", true)
      .order("code")
      .then(({ data }) => setServices(data ?? []));
    supabase.auth.getUser().then(({ data }) => {
      if (data.user?.email) {
        setForm((f) => ({ ...f, email: data.user!.email! }));
      }
    });
  }, []);

  const toggle = (code: string) =>
    setSelected((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code].sort()
    );

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSending(true);
    const { error: err } = await supabase.from("consultation_requests").insert({
      ...form,
      company: form.company || null,
      phone: form.phone || null,
      service_codes: selected,
      message: form.message,
    });
    setSending(false);
    if (err) setError(err.message);
    else setDone(true);
  };

  if (done) {
    return (
      <div className="container" style={{ padding: "64px 0" }}>
        <div className="card" style={{ maxWidth: 560, margin: "0 auto", textAlign: "center" }}>
          <div style={{ fontSize: 48 }}>🤝</div>
          <h2 style={{ color: "var(--navy)", margin: "12px 0" }}>Permintaan Terkirim!</h2>
          <p style={{ color: "var(--muted)", marginBottom: 20 }}>
            Tim advisory AXIOMA akan menghubungi Anda dalam 1×24 jam kerja.
            Setiap penugasan akan melewati cek konflik kepentingan terlebih dahulu.
          </p>
          <Link href="/" className="btn">Kembali ke Beranda</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container" style={{ padding: "48px 0 64px" }}>
      <div className="page-head" style={{ padding: 0 }}>
        <h1>Ajukan Konsultasi</h1>
        <p>
          Ceritakan kebutuhan proyek Anda. Tidak ada biaya untuk permintaan
          awal — kami akan melakukan cek independensi sebelum proposal.
        </p>
      </div>

      <div className="contact-grid" style={{ marginTop: 28 }}>
        <form className="card" onSubmit={submit}>
          {error && <div className="error-msg">{error}</div>}
          <div className="field"><label>Nama Lengkap *</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div className="field"><label>Email *</label><input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
          <div className="field"><label>Perusahaan / Instansi</label><input value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} /></div>
          <div className="field"><label>Telepon</label><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
          <div className="field">
            <label>Layanan yang Diminati</label>
            <div className="checkbox-grid">
              {services.map((s) => (
                <label key={s.code} className="checkbox-item">
                  <input
                    type="checkbox"
                    checked={selected.includes(s.code)}
                    onChange={() => toggle(s.code)}
                  />
                  <span className="code-pill">{s.code}</span> {s.name}
                </label>
              ))}
            </div>
          </div>
          <div className="field">
            <label>Deskripsi Kebutuhan *</label>
            <textarea
              required
              rows={5}
              placeholder="Contoh: proyek jalan tol Rp 800 M, kontrak FIDIC Yellow, terlambat 4 bulan, butuh delay analysis & review asuransi..."
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
            />
          </div>
          <button className="btn" disabled={sending} style={{ width: "100%" }}>
            {sending ? "Mengirim..." : "Kirim Permintaan Konsultasi"}
          </button>
        </form>

        <div>
          <div className="card" style={{ marginBottom: 18 }}>
            <h3>🛡️ Independensi Terjamin</h3>
            <p>
              Setiap penugasan melewati <strong>COI check + deklarasi
              independensi</strong> sebelum kontrak ditandatangani. Kami tidak
              pernah menjadi pengawas pelaksana pada proyek yang sama.
            </p>
          </div>
          <div className="card" style={{ marginBottom: 18 }}>
            <h3>⚡ Respons Cepat</h3>
            <p>Permintaan dijawab dalam 1×24 jam kerja. Kasus darurat proyek (S15) diprioritaskan.</p>
          </div>
          <div className="card">
            <h3>📋 Yang Terjadi Setelahnya</h3>
            <p>
              1. Cek konflik kepentingan → 2. Konsultasi awal gratis → 3.
              Proposal lingkup & fee → 4. Penugasan tim khusus.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
