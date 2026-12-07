"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { useCart } from "@/components/CartProvider";
import { formatIDR } from "@/lib/format";

type Product = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  category: string;
  price: number;
  stock: number;
  is_active: boolean;
};

export default function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const { add } = useCart();

  useEffect(() => {
    supabase
      .from("products")
      .select("*")
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        setProducts(data ?? []);
        setLoading(false);
      });
  }, []);

  const categories = useMemo(
    () => ["all", ...Array.from(new Set(products.map((p) => p.category)))],
    [products]
  );

  const filtered = products.filter(
    (p) =>
      (category === "all" || p.category === category) &&
      p.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="container">
      <div className="page-head">
        <h1>Katalog Produk</h1>
        <p>Software, hardware, dan layanan teknologi dari PT Axioma Nusantara.</p>
      </div>

      <div className="toolbar">
        <input placeholder="🔍 Cari produk..." value={search} onChange={(e) => setSearch(e.target.value)} />
        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          {categories.map((c) => (
            <option key={c} value={c}>{c === "all" ? "Semua Kategori" : c}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <p className="loading">Memuat produk...</p>
      ) : filtered.length === 0 ? (
        <p className="empty">Tidak ada produk yang cocok.</p>
      ) : (
        <div className="grid grid-3" style={{ paddingBottom: 64 }}>
          {filtered.map((p) => (
            <div className="card product-card" key={p.id}>
              <span className="cat-pill">{p.category}</span>
              <h3 style={{ marginTop: 10 }}>{p.name}</h3>
              <p>{p.description}</p>
              <div className="price">{formatIDR(p.price)}</div>
              <div className="stock">{p.stock > 0 ? `Stok: ${p.stock}` : "Stok habis"}</div>
              <button
                className="btn"
                disabled={p.stock === 0}
                onClick={() => add({ product_id: p.id, name: p.name, price: Number(p.price) })}
              >
                {p.stock === 0 ? "Habis" : "🛒 Tambah ke Keranjang"}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
