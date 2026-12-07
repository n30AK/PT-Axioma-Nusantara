"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase/client";

export default function RegisterPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName } },
    });
    setLoading(false);
    if (error) setError(error.message);
    else router.push("/dashboard");
  };

  return (
    <div className="container">
      <form className="form-card" onSubmit={submit}>
        <h2 style={{ color: "var(--navy)", marginBottom: 6 }}>Daftar Akun</h2>
        <p style={{ color: "var(--muted)", marginBottom: 20 }}>Buat akun untuk berbelanja & mengakses dashboard.</p>
        {error && <div className="error-msg">{error}</div>}
        <div className="field"><label>Nama Lengkap</label><input required value={fullName} onChange={(e) => setFullName(e.target.value)} /></div>
        <div className="field"><label>Email</label><input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <div className="field"><label>Password</label><input required type="password" minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} /></div>
        <button className="btn" disabled={loading} style={{ width: "100%" }}>{loading ? "Memproses..." : "Daftar"}</button>
        <p style={{ textAlign: "center", marginTop: 16, fontSize: 14, color: "var(--muted)" }}>
          Sudah punya akun? <Link href="/login" style={{ color: "var(--teal-dark)", fontWeight: 700 }}>Masuk di sini</Link>
        </p>
      </form>
    </div>
  );
}
