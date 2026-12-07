"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { useCart } from "./CartProvider";

export default function Navbar() {
  const { count } = useCart();
  const [email, setEmail] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? null));
    const { data: listener } = supabase.auth.onAuthStateChange((_e, session) =>
      setEmail(session?.user?.email ?? null)
    );
    return () => listener.subscription.unsubscribe();
  }, []);

  const logout = async () => {
    await supabase.auth.signOut();
    window.location.href = "/";
  };

  return (
    <header className="nav">
      <Link href="/" className="brand">
        <span className="brand-mark">A</span>
        <span>
          PT Axioma Nusantara
          <small>Solusi Teknologi Terpadu</small>
        </span>
      </Link>
      <nav className="nav-links">
        <Link href="/#layanan">Layanan</Link>
        <Link href="/#tentang">Tentang</Link>
        <Link href="/products">Produk</Link>
        <Link href="/#kontak">Kontak</Link>
        <Link href="/checkout" className="cart-link">
          🛒 Keranjang {count > 0 && <span className="badge">{count}</span>}
        </Link>
        {email ? (
          <>
            <Link href="/dashboard" className="btn btn-sm">Dashboard</Link>
            <button className="btn btn-ghost btn-sm" onClick={logout}>
              Keluar
            </button>
          </>
        ) : (
          <Link href="/login" className="btn btn-sm">Masuk</Link>
        )}
      </nav>
    </header>
  );
}
