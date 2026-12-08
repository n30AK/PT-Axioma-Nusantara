"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) setError(error.message);
    else router.push("/dashboard");
  };

  return (
    <div className="container">
      <form className="form-card" onSubmit={submit}>
        <h2 style={{ color: "var(--navy)", marginBottom: 6 }}>Masuk</h2>
        <p style={{ color: "var(--muted)", marginBottom: 20 }}>Masuk ke akun PT Axioma Nusantara Anda.</p>
        <div className="ok-msg" style={{ marginBottom: 16 }}>
          <strong>Akun demo admin (SIGAP Console)</strong><br />
          admin@axioma.co.id &nbsp;•&nbsp; Admin12345!
        </div>
        {error && <div className="error-msg">{error}</div>}
        <div className="field"><label>Email</label><input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <div className="field"><label>Password</label><input required type="password" value={password} onChange={(e) => setPassword(e.target.value)} /></div>
        <button className="btn" disabled={loading} style={{ width: "100%" }}>{loading ? "Memproses..." : "Masuk"}</button>
        <p style={{ textAlign: "center", marginTop: 16, fontSize: 14, color: "var(--muted)" }}>
          Belum punya akun? <Link href="/register" style={{ color: "var(--teal-dark)", fontWeight: 700 }}>Daftar di sini</Link>
        </p>
        <p style={{ textAlign: "center", marginTop: 8, fontSize: 14 }}>
          <Link href="/portal" style={{ color: "var(--teal-dark)", fontWeight: 700 }}>🌐 Masuk Client Portal (klien)</Link>
        </p>
      </form>
    </div>
  );
}
