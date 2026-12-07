"use client";

import { useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";

const PILLARS = [
  {
    name: "1. Klarifikasi",
    desc: "Menetapkan fakta proyek sebelum diperselisihkan.",
    services: [{ code: "S1", name: "Klarifikasi Proyek (RFI, dokumen, berita acara)" }],
  },
  {
    name: "2. Penyelesaian Sengketa",
    desc: "Mediasi, avoidance, dan bukti ilmiah saat sengketa terjadi.",
    services: [
      { code: "S2", name: "Mediasi & Dispute Avoidance" },
      { code: "S8", name: "Forensic Claims, Delay Analysis & Expert Witness" },
    ],
  },
  {
    name: "3. Data & Digital",
    desc: "Single source of truth untuk seluruh ekosistem proyek.",
    services: [
      { code: "S3", name: "Manajemen Data & Dokumen Proyek (CDE)" },
      { code: "S14", name: "Digital Enterprise: BIM/CDE, VDR & Cyber Assurance" },
    ],
  },
  {
    name: "4. Advisory & Assurance",
    desc: "Tinjauan independen di seluruh siklus hidup proyek.",
    services: [
      { code: "S4", name: "Independent Project Review" },
      { code: "S5", name: "Advisory & Kepatuhan" },
      { code: "S10", name: "Risk, HSE & Project Assurance (SMK3)" },
      { code: "S12", name: "Procurement Integrity & Tender Advisory" },
      { code: "S15", name: "Project Rescue & Turnaround" },
    ],
  },
  {
    name: "5. Risk, Legal & Financial Protection",
    desc: "Perlindungan kontrak, biaya, asuransi, dan pembiayaan.",
    services: [
      { code: "S6", name: "Asuransi Proyek, Jaminan & Manajemen Klaim" },
      { code: "S7", name: "Legal & Contract Engineering" },
      { code: "S9", name: "Independent Cost Engineering, QS & Value Engineering" },
      { code: "S13", name: "Bankability & Project Finance Advisory (LTA)" },
    ],
  },
  {
    name: "6. Sustainability & Capability",
    desc: "Kepatuhan hijau dan pengembangan kapabilitas tim klien.",
    services: [
      { code: "S11", name: "ESG, Green Building & Sustainability Compliance" },
      { code: "S16", name: "AXIOMA Academy: Training & Certification" },
    ],
  },
];

const PACKAGES = [
  {
    name: "Enterprise Core",
    codes: "S1 + S3 + S6 + S7",
    desc: "Klarifikasi, data terpusat, proteksi asuransi, dan ketahanan kontrak — fondasi wajib setiap proyek besar.",
  },
  {
    name: "Enterprise Assurance",
    codes: "S4 + S8 + S10 + S13",
    desc: "Review independen, forensic claims, risiko/HSE, dan kelayakan pembiayaan — jaminan bagi owner & lender.",
    highlight: true,
  },
  {
    name: "Enterprise Full",
    codes: "S1 – S16",
    desc: "Seluruh 16 layanan dengan tim khusus per proyek (dedicated project war room).",
  },
];

const CLIENTS = ["Developer", "BUMN", "Kontraktor Besar", "Bank", "Pemerintah Daerah", "Investor Asing"];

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
          <p className="hero-eyebrow">PT Axioma Konsultan Proyek Nusantara</p>
          <h1>
            Clarify. Resolve. <span>Assure.</span>
          </h1>
          <p>
            Klarifikasi • Penyelesaian • Jaminan — konsultan proyek independen
            untuk mid-market hingga enterprise. Kami menetapkan fakta,
            menyelesaikan sengketa, dan menjamin hasil tanpa pernah menjadi
            pengawas proyek Anda.
          </p>
          <div className="hero-cta">
            <Link href="/layanan" className="btn">Layanan S1–S16</Link>
            <Link href="/konsultasi" className="btn btn-ghost">Ajukan Konsultasi</Link>
          </div>
        </div>
      </section>

      <section className="stats-band">
        <div className="container grid grid-4">
          <div style={{ textAlign: "center" }}>
            <div className="stat-num">16</div>
            <div className="stat-label">Layanan Enterprise (S1–S16)</div>
          </div>
          <div style={{ textAlign: "center" }}>
            <div className="stat-num">6</div>
            <div className="stat-label">Pilar Konsultasi</div>
          </div>
          <div style={{ textAlign: "center" }}>
            <div className="stat-num">3</div>
            <div className="stat-label">Paket Enterprise</div>
          </div>
          <div style={{ textAlign: "center" }}>
            <div className="stat-num">Rp 10 M–2 T</div>
            <div className="stat-label">Cakupan Nilai Proyek</div>
          </div>
        </div>
      </section>

      <section id="layanan" className="section">
        <div className="container">
          <h2>Enam Pilar Layanan</h2>
          <p className="sub">
            AXIOMA adalah perusahaan jasa advisory proyek — bukan pengawas,
            bukan pelaksana. Setiap penugasan melewati cek konflik kepentingan
            dan deklarasi independensi sebelum kontrak ditandatangani.
          </p>
          <div className="grid grid-3">
            {PILLARS.map((p) => (
              <div className="card" key={p.name}>
                <h3>{p.name}</h3>
                <p style={{ marginBottom: 10 }}>{p.desc}</p>
                <ul className="service-list">
                  {p.services.map((s) => (
                    <li key={s.code}>
                      <span className="code-pill">{s.code}</span> {s.name}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div style={{ textAlign: "center", marginTop: 32 }}>
            <Link href="/layanan" className="btn btn-outline">Lihat Rincian Semua Layanan →</Link>
          </div>
        </div>
      </section>

      <section id="paket" className="section" style={{ background: "#fff" }}>
        <div className="container">
          <h2>Paket Enterprise</h2>
          <p className="sub">Bundling standar untuk klien besar — dari fondasi hingga war room penuh.</p>
          <div className="grid grid-3">
            {PACKAGES.map((pk) => (
              <div className={`card ${pk.highlight ? "card-highlight" : ""}`} key={pk.name}>
                <span className="cat-pill">{pk.codes}</span>
                <h3 style={{ marginTop: 12 }}>{pk.name}</h3>
                <p>{pk.desc}</p>
                <Link href="/konsultasi" className="btn btn-sm" style={{ marginTop: 14 }}>
                  Minta Penawaran
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="tentang" className="section">
        <div className="container">
          <h2>Kenapa AXIOMA</h2>
          <p className="sub">
            <em>Aksioma</em> — pernyataan yang kebenarannya tidak perlu
            dibuktikan lagi. Itulah identitas kami: <strong>fakta, bukti,
            kepastian</strong>.
          </p>
          <div className="grid grid-3">
            <div className="card"><h3>🎯 Netral by Design</h3><p>Konsultan pengawas/perencana dilarang jadi penengah — kami hanya klarifikasi, mediasi, dan advisory.</p></div>
            <div className="card"><h3>⚖️ Hybrid Legal Desk</h3><p>Contract engineer + advokat partner: kantor hukum paham teknis proyek, konsultan teknis didukung opini hukum berkekuatan.</p></div>
            <div className="card"><h3>🛡️ Claims Advocacy</h3><p>Kepihak pembeli/pengklaim — honorarium dari Anda, bukan komisi penjualan polis dari broker.</p></div>
            <div className="card"><h3>🔬 Standar Internasional</h3><p>AACE, SCL, FIDIC 2017, RICS, ISO 31000 — dilokalkan dengan pemahaman UU No. 2/2017.</p></div>
            <div className="card"><h3>🏦 LTA Boutique</h3><p>Penilai teknis independen untuk bank nasional & proyek mid-market — biasanya hanya tersedia dari Big-4.</p></div>
            <div className="card"><h3>💻 SIGAP</h3><p>Platform digital bawaan di setiap engagement: satu sumber kebenaran untuk dokumen, risiko, dan klaim proyek.</p></div>
          </div>
        </div>
      </section>

      <section className="stats-band">
        <div className="container" style={{ textAlign: "center" }}>
          <h2 style={{ color: "#fff", marginBottom: 10 }}>Posisi Pasar</h2>
          <p style={{ color: "#cbd5e1", maxWidth: 720, margin: "0 auto 18px" }}>
            Mid-market to enterprise — proyek Rp 10 M hingga Rp 2 T.
          </p>
          <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
            {CLIENTS.map((c) => (
              <span key={c} style={{ background: "#12294d", border: "1px solid #1e3a5f", padding: "6px 16px", borderRadius: 999, fontSize: 14, color: "#e2e8f0" }}>
                {c}
              </span>
            ))}
          </div>
        </div>
      </section>

      <section id="kontak" className="section">
        <div className="container">
          <h2>Hubungi Kami</h2>
          <p className="sub">Ceritakan proyek Anda — tim kami menghubungi dalam 1×24 jam kerja.</p>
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
                Layanan asuransi (S6) dilakukan bersama broker berlisensi OJK;
                opini hukum (S7) bersama kantor advokat mitra; sertifikasi
                (S16) melalui LSP berizin.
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
