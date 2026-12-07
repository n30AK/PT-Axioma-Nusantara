"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";
import { useCart } from "@/components/CartProvider";
import { formatIDR } from "@/lib/format";

export default function CheckoutPage() {
  const { items, remove, clear, total } = useCart();
  const [user, setUser] = useState<any>(null);
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [placing, setPlacing] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user ?? null);
      if (data.user?.email) setName(data.user.email.split("@")[0]);
    });
  }, []);

  const placeOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!user) return;
    setPlacing(true);
    try {
      const { data: order, error: orderErr } = await supabase
        .from("orders")
        .insert({
          customer_id: user.id,
          customer_name: name,
          customer_email: user.email,
          shipping_address: address,
          total_amount: total,
          status: "pending",
        })
        .select("id")
        .single();
      if (orderErr) throw orderErr;

      const rows = items.map((i) => ({
        order_id: order.id,
        product_id: i.product_id,
        product_name: i.name,
        quantity: i.qty,
        unit_price: i.price,
        subtotal: i.price * i.qty,
      }));
      const { error: itemsErr } = await supabase.from("order_items").insert(rows);
      if (itemsErr) throw itemsErr;

      setDone(order.id);
      clear();
    } catch (err: any) {
      setError(err.message ?? "Gagal membuat pesanan.");
    } finally {
      setPlacing(false);
    }
  };

  if (done) {
    return (
      <div className="container" style={{ padding: "64px 0" }}>
        <div className="card" style={{ maxWidth: 560, margin: "0 auto", textAlign: "center" }}>
          <div style={{ fontSize: 48 }}>🎉</div>
          <h2 style={{ color: "var(--navy)", margin: "12px 0" }}>Pesanan Berhasil!</h2>
          <p style={{ color: "var(--muted)" }}>ID Pesanan: <code>{done}</code></p>
          <p style={{ color: "var(--muted)", marginBottom: 20 }}>Tim kami akan menghubungi Anda untuk konfirmasi pembayaran.</p>
          <Link href="/products" className="btn">Belanja Lagi</Link>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="container" style={{ padding: "64px 0" }}>
        <div className="card" style={{ maxWidth: 480, margin: "0 auto", textAlign: "center" }}>
          <h2 style={{ color: "var(--navy)", marginBottom: 10 }}>Masuk untuk Checkout</h2>
          <p style={{ color: "var(--muted)", marginBottom: 20 }}>Anda perlu masuk terlebih dahulu untuk menyelesaikan pesanan.</p>
          <Link href="/login" className="btn">Masuk Sekarang</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container" style={{ padding: "48px 0 64px" }}>
      <h1 style={{ color: "var(--navy)", marginBottom: 24 }}>Checkout</h1>
      {items.length === 0 ? (
        <p className="empty">Keranjang kosong. <Link href="/products" style={{ color: "var(--teal-dark)", fontWeight: 700 }}>Lihat produk →</Link></p>
      ) : (
        <div className="contact-grid">
          <div className="card">
            <h3 style={{ marginBottom: 14 }}>Ringkasan Pesanan</h3>
            {items.map((i) => (
              <div key={i.product_id} style={{ display: "flex", justifyContent: "space-between", padding: "10px 0", borderBottom: "1px solid var(--border)" }}>
                <span>{i.name} × {i.qty}</span>
                <span>
                  {formatIDR(i.price * i.qty)}{" "}
                  <button className="btn btn-ghost btn-sm" style={{ color: "var(--danger)", borderColor: "#fecaca" }} onClick={() => remove(i.product_id)}>✕</button>
                </span>
              </div>
            ))}
            <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 800, fontSize: 18, paddingTop: 14 }}>
              <span>Total</span><span>{formatIDR(total)}</span>
            </div>
          </div>
          <form className="card" onSubmit={placeOrder}>
            {error && <div className="error-msg">{error}</div>}
            <div className="field"><label>Nama Penerima</label><input required value={name} onChange={(e) => setName(e.target.value)} /></div>
            <div className="field"><label>Email</label><input value={user.email} disabled /></div>
            <div className="field"><label>Alamat Pengiriman</label><textarea required rows={3} value={address} onChange={(e) => setAddress(e.target.value)} /></div>
            <button className="btn" disabled={placing} style={{ width: "100%" }}>
              {placing ? "Memproses..." : `Buat Pesanan • ${formatIDR(total)}`}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
