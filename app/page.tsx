"use client";

import { useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";
import { asset } from "@/lib/asset";

const FEATURED = [
  {
    code: "S1",
    img: "/images/svc-klarifikasi.jpg",
    title: "Klarifikasi Proyek",
    desc: "Menetapkan fakta proyek sebelum diperselisihkan: RFI, dokumen, berita acara, dan rekonsiliasi multipihak — fondasi setiap proyek besar.",
    perfect: "Owner & kontraktor sebelum lingkup kerja diperdebatkan.",
  },
  {
    code: "S7",
    img: "/images/svc-contract.jpg",
    title: "Legal & Contract Engineering",
    desc: "Membangun kontrak yang tahan sengketa: adaptasi FIDIC ke kontrak model PUPR, negosiasi klausul risiko, didukung advokat mitra.",
    perfect: "Proyek bernilai besar dengan kontrak internasional.",
  },
  {
    code: "S8",
    img: "/images/svc-forensic.jpg",
    title: "Forensic Claims & Delay Analysis",
    desc: "Analisis ilmiah keterlambatan dan klaim biaya — Time Impact Analysis, Windows, Collapsed As-Built — admissible untuk arbitrase.",
    perfect: "Proyek terlambat yang klaimnya hampir kadaluarsa.",
  },
  {
    code: "S9",
    img: "/images/svc-cost.jpg",
    title: "Independent Cost Engineering & QS",
    desc: "Memastikan angka biaya benar: audit estimasi, review RAB/BoQ, value engineering, dan verifikasi termin sebelum maupun sesudah kontrak.",
    perfect: "Sebelum termin dibayar dan saat audit biaya.",
  },
];

const STATS = [
  { num: "16", label: "Layanan Enterprise (S1–S16)" },
  { num: "6", label: "Pilar Konsultasi" },
  { num: "3", label: "Paket Enterprise" },
  { num: "Rp 10 M–2 T", label: "Cakupan Nilai Proyek" },
];

const STANDARDS = ["FIDIC 2017", "AACE International", "SCL Protocol", "RICS Red Book", "ISO 31000", "ISO 19650", "PMBOK", "SAVE VMGP"];

const PRINCIPLES = [
  {
    quote: "Konsultan pengawas dan perencana dilarang menjadi penengah. AXIOMA hanya klarifikasi, mediasi, dan advisory — netral by design.",
    who: "Prinsip 1",
    role: "Independensi",
  },
  {
    quote: "Honorarium kami dari klien, bukan komisi penjualan polis dari broker. Kami berpihak pada pengklaim — claims advocacy sejati.",
    who: "Prinsip 2",
    role: "Claims Advocacy",
  },
  {
    quote: "Kantor hukum paham teknis proyek, konsultan teknis didukung opini hukum berkekuatan — hybrid legal desk yang jarang ada di Indonesia.",
    who: "Prinsip 3",
    role: "Hybrid Legal Desk",
  },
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
      {/* ============ HERO (template: dark city + portrait + stat card) ============ */}
      <section className="t-hero">
        <div className="t-hero-overlay">
          <img src={asset("/images/hero-city.jpg")} alt="" className="t-hero-bgimg" />
        </div>
        <div className="container t-hero-inner">
          <p className="t-eyebrow t-eyebrow-light">PT Axioma Konsultan Proyek Nusantara</p>
          <h1 className="t-hero-title">
            Klarifikasi yang Menghasilkan <em>Kepastian.</em>
          </h1>
          <div className="t-hero-grid">
            <div className="t-hero-portrait-wrap">
              <img
                src={asset("/images/hero-portrait.jpg")}
                alt="Konsultan senior AXIOMA"
                className="t-hero-portrait"
              />
              <div className="t-stat-card">
                <strong>S1–S16</strong>
                <span>Enam pilar layanan advisory proyek — dari klarifikasi hingga forensic &amp; academy.</span>
              </div>
            </div>
            <div className="t-hero-copy">
              <p>
                AXIOMA adalah konsultan proyek independen untuk mid-market hingga
                enterprise. Kami menetapkan fakta, menyelesaikan sengketa, dan
                menjamin hasil — tanpa pernah menjadi pengawas proyek Anda.
              </p>
              <Link href="/konsultasi" className="btn btn-uppercase">
                Ajukan Konsultasi
              </Link>
              <Link href="/layanan" className="t-hero-secondary">
                Lihat Layanan S1–S16 →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ============ SERVICES (template: staggered grid) ============ */}
      <section id="layanan" className="section t-section">
        <div className="container">
          <p className="t-eyebrow">Layanan</p>
          <h2 className="t-sec-title">Dukungan Ahli untuk Setiap Fase Proyek…</h2>
          <hr className="t-rule" />
          <div className="t-svc-grid">
            {FEATURED.map((s) => (
              <article className="t-svc-card" key={s.code}>
                <img src={asset(s.img)} alt={s.title} className="t-svc-img" />
                <span className="code-pill">{s.code}</span>
                <h3>{s.title}</h3>
                <p>{s.desc}</p>
                <p className="t-svc-perfect">
                  <strong>Cocok untuk:</strong> {s.perfect}
                </p>
                <Link href="/layanan" className="t-link">
                  Detail Layanan
                </Link>
              </article>
            ))}
          </div>
          <div style={{ textAlign: "center", marginTop: 48 }}>
            <Link href="/layanan" className="btn btn-outline">
              Lihat Semua 16 Layanan →
            </Link>
          </div>
        </div>
      </section>

      {/* ============ QUOTE BAND ============ */}
      <section className="t-quote-band">
        <div className="container">
          <blockquote>
            “Aksioma — pernyataan yang kebenarannya tidak perlu dibuktikan lagi.
            Itulah identitas kami: <em>fakta, bukti, kepastian</em>.”
          </blockquote>
          <p className="t-quote-by">— Filosofi AXIOMA</p>
        </div>
      </section>

      {/* ============ STATS (template style) ============ */}
      <section className="section t-section">
        <div className="container">
          <p className="t-eyebrow">Cakupan</p>
          <h2 className="t-sec-title">Skala Enterprise, Standar Internasional…</h2>
          <hr className="t-rule" />
          <p className="t-sec-lead">
            Dari klarifikasi hingga penilaian lender — AXIOMA menutup celah yang
            biasanya hanya diisi konsultan asing Big-4, dengan pemahaman penuh
            UU No. 2/2017 dan praktik pasar Indonesia.
          </p>
          <div className="t-stats-grid">
            {STATS.map((s) => (
              <div className="t-stat" key={s.label}>
                <strong>{s.num}</strong>
                <span>{s.label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ============ PACKAGES ============ */}
      <section id="paket" className="t-paket-band">
        <div className="container">
          <p className="t-eyebrow">Paket</p>
          <h2 className="t-sec-title" style={{ color: "#fff" }}>
            Tiga Paket Enterprise…
          </h2>
          <hr className="t-rule t-rule-dark" />
          <div className="t-paket-grid">
            <div className="t-paket-card">
              <span className="cat-pill">S1 + S3 + S6 + S7</span>
              <h3>Enterprise Core</h3>
              <p>Klarifikasi, data terpusat, proteksi asuransi, dan ketahanan kontrak — fondasi wajib setiap proyek besar.</p>
              <Link href="/konsultasi" className="t-link">Minta Penawaran</Link>
            </div>
            <div className="t-paket-card t-paket-highlight">
              <span className="cat-pill">S4 + S8 + S10 + S13</span>
              <h3>Enterprise Assurance</h3>
              <p>Review independen, forensic claims, risiko/HSE, dan kelayakan pembiayaan — jaminan bagi owner &amp; lender.</p>
              <Link href="/konsultasi" className="t-link">Minta Penawaran</Link>
            </div>
            <div className="t-paket-card">
              <span className="cat-pill">S1 – S16</span>
              <h3>Enterprise Full</h3>
              <p>Seluruh 16 layanan dengan tim khusus per proyek (dedicated project war room).</p>
              <Link href="/konsultasi" className="t-link">Minta Penawaran</Link>
            </div>
          </div>
        </div>
      </section>

      {/* ============ PRINCIPLES (template testimonial layout, honest content) ============ */}
      <section id="tentang" className="section t-section">
        <div className="container">
          <p className="t-eyebrow">Prinsip</p>
          <h2 className="t-sec-title">Mengapa Klien Memilih AXIOMA…</h2>
          <hr className="t-rule" />
          <div className="t-principle-grid">
            {PRINCIPLES.map((p) => (
              <div className="t-principle-card" key={p.who}>
                <span className="t-principle-mark">”</span>
                <p>{p.quote}</p>
                <strong>— {p.who}</strong>
                <span className="t-principle-role">{p.role}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ============ STANDARDS (template logo cloud) ============ */}
      <section className="t-standards">
        <div className="container" style={{ textAlign: "center" }}>
          <p className="t-standards-intro">
            Standar &amp; kerangka kerja yang kami pegang di setiap penugasan:
          </p>
          <div className="t-standards-row">
            {STANDARDS.map((s) => (
              <span key={s}>{s}</span>
            ))}
          </div>
        </div>
      </section>

      {/* ============ CTA BAND ============ */}
      <section className="t-cta">
        <img src={asset("/images/cta-meeting.jpg")} alt="" className="t-cta-bg" />
        <div className="t-cta-overlay" />
        <div className="container t-cta-inner">
          <p className="t-eyebrow t-eyebrow-light">Mulai Sekarang</p>
          <h2>Mari mulai dari satu percakapan.</h2>
          <p>
            Jelaskan proyek Anda — kami bantu tetapkan fakta, cegah sengketa,
            dan jamin hasilnya.
          </p>
          <Link href="/konsultasi" className="btn btn-uppercase">
            Ajukan Konsultasi Gratis
          </Link>
        </div>
      </section>

      {/* ============ CONTACT ============ */}
      <section id="kontak" className="section">
        <div className="container">
          <p className="t-eyebrow">Kontak</p>
          <h2 className="t-sec-title">Hubungi Kami…</h2>
          <hr className="t-rule" />
          <div className="contact-grid">
            <div className="card">
              <h3>📍 Kantor</h3>
              <p>Jakarta Selatan, Indonesia</p>
              <h3 style={{ marginTop: 18 }}>📧 Email</h3>
              <p>advisory@axioma.co.id</p>
              <h3 style={{ marginTop: 18 }}>📞 Telepon</h3>
              <p>+62 21 5080 1234 (Senin–Jumat, 08.00–17.00 WIB)</p>
              <h3 style={{ marginTop: 18 }}>ℹ️ Catatan</h3>
              <p style={{ fontSize: 14 }}>
                Layanan asuransi (S6) bersama broker berlisensi OJK; opini hukum
                (S7) bersama kantor advokat mitra; sertifikasi (S16) melalui LSP
                berizin.
              </p>
            </div>
            <form className="card" onSubmit={submit}>
              {status === "ok" && <div className="ok-msg">✅ Pesan terkirim! Tim kami akan menghubungi Anda.</div>}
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
