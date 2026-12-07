import type { Metadata } from "next";
import "./globals.css";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

export const metadata: Metadata = {
  title: "AXIOMA — Konsultan Proyek | Clarify. Resolve. Assure.",
  description:
    "PT Axioma Konsultan Proyek Nusantara — konsultan proyek independen: klarifikasi, penyelesaian sengketa, dan jaminan (advisory, forensic claims, cost engineering, LTA, ESG). Layanan S1–S16.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>
        <Navbar />
        <main>{children}</main>
        <Footer />
      </body>
    </html>
  );
}
