export default function Footer() {
  return (
    <footer className="footer">
      <div className="container footer-grid">
        <div>
          <strong>AXIOMA</strong>
          <p style={{ fontStyle: "italic", color: "var(--teal)", marginBottom: 8 }}>
            Clarify. Resolve. Assure.
          </p>
          <p>
            PT Axioma Konsultan Proyek Nusantara — konsultan proyek independen
            untuk mid-market hingga enterprise. Fakta, bukti, kepastian.
          </p>
        </div>
        <div>
          <strong>Layanan</strong>
          <p><a href="/layanan">Semua Layanan S1–S16</a></p>
          <p><a href="/#paket">Paket Enterprise</a></p>
          <p><a href="/konsultasi">Ajukan Konsultasi</a></p>
        </div>
        <div>
          <strong>Kontak</strong>
          <p>Jakarta Selatan, Indonesia</p>
          <p>advisory@axioma.co.id</p>
          <p>+62 21 5080 1234</p>
        </div>
      </div>
      <p className="footer-copy">
        © {new Date().getFullYear()} PT Axioma Konsultan Proyek Nusantara. Layanan
        asuransi bersama broker berlisensi OJK • opini hukum bersama kantor
        advokat mitra • sertifikasi melalui LSP berizin.
      </p>
    </footer>
  );
}
