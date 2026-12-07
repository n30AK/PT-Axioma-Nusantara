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
  const [email, setEmail] = useState<string | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? null));
    const { data: listener } = supabase.auth.onAuthStateChange((_e, session) =>
      setEmail(session?.user?.email ?? null)
    );
    supabase
      .from("services")
      .select("id, code, name, pillar, description, scope")
      .eq("is_active", true)
      .order("code")
      .then(({ data }) => setServices(data ?? []));
    return () => listener.subscription.unsubscribe();
  }, []);

  const logout = async () => {
    await supabase.auth.signOut();
    window.location.href = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/`;
  };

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
        {email ? (
          <>
            <Link href="/dashboard" className="btn btn-ghost btn-sm">Dashboard</Link>
            <button className="btn btn-ghost btn-sm" onClick={logout}>Keluar</button>
          </>
        ) : (
          <Link href="/login" className="btn btn-ghost btn-sm">Masuk</Link>
        )}
      </nav>
    </header>
  );
}
