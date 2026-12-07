"use client";

import { useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";

const SERVICES = [
  { icon: "💻", title: "Pengembangan Software", desc: "Aplikasi web & mobile custom, ERP, CRM, dan sistem informasi enterprise yang scalable." },
  { icon: "☁️", title: "Cloud & Infrastruktur", desc: "Migrasi cloud, managed infrastructure, dan solusi hybrid untuk operasional tanpa downtime." },
  { icon: "📡", title: "IoT & Smart Factory", desc: "Sensor, gateway IoT, dan dashboard monitoring real-time untuk industri 4.0." },
  { icon: "🛒", title: "E-commerce & POS", desc: "Platform penjualan online dan terminal kasir terintegrasi untuk retail modern." },
  { icon: "🛡️", title: "Keamanan Siber", desc: "Audit keamanan, enkripsi, dan proteksi data sesuai standar industri." },
  { icon: "🎧", title: "Managed IT Support", desc: "Dukungan IT 24/7 dengan SLA 99.9% untuk menjaga bisnis Anda tetap berjalan." },
];

const STATS = [
  { num: "250+", label: "Proyek Selesai" },
  { num: "120+", label: "Klien Enterprise" },
  { num: "98%", label: "Tingkat Kepuasan" },
  { num: "15", label: "Tahun Pengalaman" },
];

export default function Home() {
  const [form, setForm] = useState({ name: "", email: "", subject: "", message: "" });
  const [status, setStatus] = useState<"idle" | "sending" | "ok" | "err">("idle");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("sending");
    const { error } = await supabase.from("contact_messages").insert(form);
    setStatus(error ? "err" : "ok");
    if (!error) setForm({ name: "", email: "", subject: "", message: "" });
  };

  return (
    <>
      <section className="hero">
        <div className="container">
          <h1>Membangun Masa Depan Digital <span>Indonesia</span></h1>
          <p>
            PT Axioma Nusantara adalah perusahaan solusi teknologi terpadu yang
            membantu bisnis Indonesia bertransformasi melalui software, hardware,
            IoT, dan layanan IT kelas enterprise.
          </p>
          <div className="hero-cta">
            <Link href="/products" className="btn">Lihat Produk</Link>
            <Link href="#kontak" className="btn btn-ghost">Hubungi Kami</Link>
          </div>
        </div>
      </section>

      <section className="stats-band">
        <div className="container grid grid-4">
          {STATS.map((s) => (
            <div key={s.label} style={{ textAlign: "center" }}>
              <div className="stat-num">{s.num}</div>
              <div className="stat-label">{s.label}</div>
            </div>
          ))}
        </div>
      </section>

      <section id="layanan" className="section">
        <div className="container">
          <h2>Layanan Kami</h2>
          <p className="sub">Solusi end-to-end dari konsultasi, implementasi, hingga dukungan berkelanjutan.</p>
          <div className="grid grid-3">
            {SERVICES.map((s) => (
              <div className="card" key={s.title}>
                <div className="icon">{s.icon}</div>
                <h3>{s.title}</h3>
                <p>{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="tentang" className="section" style={{ background: "#fff" }}>
        <div className="container">
          <h2>Tentang PT Axioma Nusantara</h2>
          <p className="sub">
            Berdiri sejak 2011, kami telah dipercaya 120+ perusahaan di seluruh
            Indonesia untuk proyek transformasi digital — dari manufaktur,
            perbankan, hingga retail. Dengan tim engineer berpengalaman dan
            teknologi terkini, kami menghadirkan solusi yang aman, scalable, dan
            berdampak nyata bagi bisnis Anda.
          </p>
          <div className="grid grid-3">
            <div className="card"><h3>🎯 Visi</h3><p>Menjadi mitra teknologi terpercaya #1 untuk transformasi digital Indonesia.</p></div>
            <div className="card"><h3>🚀 Misi</h3><p>Menghadirkan solusi inovatif yang mudah diadopsi dan memberikan ROI terukur.</p></div>
            <div className="card"><h3>🤝 Nilai</h3><p>Integritas, kolaborasi, dan komitmen pada kualitas di setiap proyek.</p></div>
          </div>
        </div>
      </section>

      <section id="kontak" className="section">
        <div className="container">
          <h2>Hubungi Kami</h2>
          <p className="sub">Ceritakan kebutuhan bisnis Anda — tim kami akan menghubungi dalam 1×24 jam.</p>
          <div className="contact-grid">
            <div className="card">
              <h3>📍 Alamat</h3>
              <p>Jl. Sudirman Kav. 52-53, Jakarta Selatan 12190</p>
              <h3 style={{ marginTop: 18 }}>📧 Email</h3>
              <p>info@axioma.co.id</p>
              <h3 style={{ marginTop: 18 }}>📞 Telepon</h3>
              <p>+62 21 5080 1234 (Senin–Jumat, 08.00–17.00 WIB)</p>
            </div>
            <form className="card" onSubmit={submit}>
              {status === "ok" && <div className="ok-msg">✅ Pesan terkirim! Terima kasih, kami akan segera menghubungi Anda.</div>}
              {status === "err" && <div className="error-msg">❌ Gagal mengirim pesan. Silakan coba lagi.</div>}
              <div className="field"><label>Nama</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
              <div className="field"><label>Email</label><input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
              <div className="field"><label>Subjek</label><input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} /></div>
              <div className="field"><label>Pesan</label><textarea required rows={4} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} /></div>
              <button className="btn" disabled={status === "sending"}>{status === "sending" ? "Mengirim..." : "Kirim Pesan"}</button>
            </form>
          </div>
        </div>
      </section>
    </>
  );
}
