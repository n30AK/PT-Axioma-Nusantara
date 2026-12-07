"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";

type Service = {
  id: string;
  code: string;
  name: string;
  pillar: string;
  description: string | null;
  scope: string;
};

const PILLAR_ORDER = [
  "Klarifikasi",
  "Penyelesaian Sengketa",
  "Data & Digital",
  "Advisory & Assurance",
  "Risk, Legal & Financial Protection",
  "Sustainability & Capability",
];

export default function Navbar() {
  const [services, setServices] = useState<Service[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    supabase
      .from("services")
      .select("id, code, name, pillar, description, scope")
      .eq("is_active", true)
      .order("code")
      .then(({ data }) => setServices(data ?? []));
  }, []);

  return (
    <header className="nav">
      <Link href="/" className="brand">
        <span className="brand-mark">A</span>
        <span>
          AXIOMA
          <small>Konsultan Proyek • Clarify. Resolve. Assure.</small>
        </span>
      </Link>
      <nav className="nav-links">
        <span
          className="nav-dropdown"
          onMouseEnter={() => setOpen(true)}
          onMouseLeave={() => setOpen(false)}
        >
          Layanan ▾
          {open && (
            <div className="dropdown-panel">
              {PILLAR_ORDER.map((pillar) => {
                const items = services.filter((s) => s.pillar === pillar);
                if (items.length === 0) return null;
                return (
                  <div key={pillar} className="dropdown-group">
                    <strong>{pillar}</strong>
                    {items.map((s) => (
                      <Link key={s.id} href={`/layanan#${s.code.toLowerCase()}`}>
                        <span className="code-pill">{s.code}</span> {s.name}
                      </Link>
                    ))}
                  </div>
                );
              })}
            </div>
          )}
        </span>
        <Link href="/#paket">Paket</Link>
        <Link href="/#tentang">Tentang</Link>
        <Link href="/#kontak">Kontak</Link>
        <Link href="/konsultasi" className="btn btn-sm">Ajukan Konsultasi</Link>
      </nav>
    </header>
  );
}
