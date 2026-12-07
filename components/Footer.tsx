import Link from "next/link";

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
          <p><Link href="/layanan">Semua Layanan S1–S16</Link></p>
          <p><Link href="/#paket">Paket Enterprise</Link></p>
          <p><Link href="/konsultasi">Ajukan Konsultasi</Link></p>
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
