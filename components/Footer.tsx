export default function Footer() {
  return (
    <footer className="footer">
      <div className="container footer-grid">
        <div>
          <strong>PT Axioma Nusantara</strong>
          <p>
            Perusahaan solusi teknologi terpadu — software, hardware, IoT, dan
            layanan IT untuk transformasi digital bisnis Indonesia.
          </p>
        </div>
        <div>
          <strong>Menu</strong>
          <p><a href="/#layanan">Layanan</a></p>
          <p><a href="/products">Produk</a></p>
          <p><a href="/dashboard">Dashboard</a></p>
        </div>
        <div>
          <strong>Kontak</strong>
          <p>Jl. Sudirman Kav. 52-53, Jakarta Selatan</p>
          <p>info@axioma.co.id</p>
          <p>+62 21 5080 1234</p>
        </div>
      </div>
      <p className="footer-copy">© {new Date().getFullYear()} PT Axioma Nusantara. Seluruh hak cipta dilindungi.</p>
    </footer>
  );
}
