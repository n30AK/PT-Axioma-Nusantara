"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";

type Service = {
  id: string;
  code: string;
  name: string;
  pillar: string;
  description: string | null;
  scope: string;
  is_active: boolean;
};

const PILLAR_ORDER = [
  "Klarifikasi",
  "Penyelesaian Sengketa",
  "Data & Digital",
  "Advisory & Assurance",
  "Risk, Legal & Financial Protection",
  "Sustainability & Capability",
];

const DETAIL: Record<string, string[]> = {
  S1: ["RFI & klarifikasi dokumen proyek", "Berita acara bersama (BAST) & rekonsiliasi fakta", "Penyusunan single source of truth dokumen"],
  S2: ["Mediasi & dispute avoidance", "Pencegahan eskalasi sebelum sengketa", "Koordinasi musyawarah multipihak"],
  S3: ["Common Data Environment (CDE)", "Repositori & hierarki dokumen proyek", "Kontrol revisi & audit trail"],
  S4: ["Independent Project Review", "Tinjauan kemajuan, kualitas, tata kelola", "Laporan ke owner & lender"],
  S5: ["Advisory kepatuhan kontrak & regulasi", "Tata kelola proyek", "Pendampingan audit"],
  S6: ["Gap analysis polis ↔ kontrak (FIDIC/PUPR)", "Advisory bank garansi & jaminan", "Manajemen klaim & subrogasi", "⚠️ bersama broker berlisensi OJK"],
  S7: ["Drafting & review kontrak, addendum, LoI", "Adaptasi FIDIC ↔ kontrak model PUPR", "Negosiasi klausul risiko", "⚠️ legal opinion oleh advokat mitra"],
  S8: ["Delay analysis: TIA, Windows, Collapsed As-Built", "Quantum claims & loss of productivity", "Laporan ahli pengadilan/arbitrase", "Notice & claim procedure FIDIC (time bar)"],
  S9: ["Audit estimasi biaya & benchmark pasar", "Review RAB/BoQ & cash flow S-curve", "Value Engineering workshop", "Verifikasi termin & retensi"],
  S10: ["ISO 31000 risk register & early warning", "SMK3 sesuai PP 50/2012", "Audit HSE & safety culture", "Independent design/peer review"],
  S11: ["Green building roadmap (GREEN/EDGE/LEED)", "AMDAL/UKL-UPL & kepatuhan lingkungan", "Kerangka ESG & pelaporan karbon", "ESG due diligence untuk green loan"],
  S12: ["Evaluasi teknis & harga independen", "Integrity due diligence calon pemenang", "Red-flag anti-suap (ISO 37001)", "Analitik anomali harga tender"],
  S13: ["Technical & commercial due diligence", "Lender's Technical Advisor (LTA)", "Review feasibility study & asumsi", "Safeguards review pembiayaan internasional"],
  S14: ["Implementasi CDE & BIM Execution Plan (ISO 19650)", "Virtual Data Room (VDR) terkontrol", "Cyber assurance & DPIA/ROPA (UU PDP)", "SaaS SIGAP untuk enterprise"],
  S15: ["Project Health Check (diagnosis 10–15 hari)", "Turnaround plan & re-baseline", "Workout proyek & negosiasi kreditur", "Early warning retainer"],
  S16: ["Kelas FIDIC 2017 suite & penanganan klaim", "Sertifikasi mediator & negosiasi", "Manajemen proyek, QS/cost, HSE/SMK3", "In-house academy & e-learning (SIGAP)"],
};

export default function ServicesPage() {
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [pillar, setPillar] = useState("all");
  const [search, setSearch] = useState("");

  useEffect(() => {
    supabase
      .from("services")
      .select("*")
      .eq("is_active", true)
      .order("code")
      .then(({ data }) => {
        setServices(data ?? []);
        setLoading(false);
      });
  }, []);

  const filtered = services.filter(
    (s) =>
      (pillar === "all" || s.pillar === pillar) &&
      (s.name.toLowerCase().includes(search.toLowerCase()) ||
        s.code.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="container">
      <div className="page-head">
        <h1>Layanan S1–S16</h1>
        <p>
          Enam pilar konsultasi proyek AXIOMA — dari klarifikasi hingga academy.
          Netral, independen, berbasis standar internasional.
        </p>
      </div>

      <div className="toolbar">
        <input placeholder="🔍 Cari layanan atau kode (S1, forensic, klaim...)" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select value={pillar} onChange={(e) => setPillar(e.target.value)}>
          <option value="all">Semua Pilar</option>
          {PILLAR_ORDER.map((p) => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <p className="loading">Memuat layanan...</p>
      ) : filtered.length === 0 ? (
        <p className="empty">Tidak ada layanan yang cocok.</p>
      ) : (
        <div className="grid grid-3" style={{ paddingBottom: 64 }}>
          {filtered.map((s) => (
            <div className="card product-card" id={s.code.toLowerCase()} key={s.id}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span className="code-pill code-pill-lg">{s.code}</span>
                <span className={`pill ${s.scope === "new" ? "pill-amber" : "pill-blue"}`}>
                  {s.scope === "new" ? "Baru" : "Inti"}
                </span>
              </div>
              <h3 style={{ marginTop: 10 }}>{s.name}</h3>
              <p style={{ fontSize: 13, color: "var(--teal-dark)", fontWeight: 600, marginBottom: 8 }}>
                {s.pillar}
              </p>
              <p>{s.description}</p>
              <ul className="service-list" style={{ marginTop: 10 }}>
                {(DETAIL[s.code] ?? []).map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
              <Link href="/konsultasi" className="btn" style={{ marginTop: "auto" }}>
                Ajukan Konsultasi →
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
