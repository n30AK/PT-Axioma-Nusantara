import type { Metadata } from "next";
import "./globals.css";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { CartProvider } from "@/components/CartProvider";

export const metadata: Metadata = {
  title: "PT Axioma Nusantara — Solusi Teknologi Terpadu",
  description:
    "PT Axioma Nusantara: perusahaan solusi teknologi terpadu — software, hardware, IoT, dan layanan IT untuk transformasi digital bisnis Indonesia.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>
        <CartProvider>
          <Navbar />
          <main>{children}</main>
          <Footer />
        </CartProvider>
      </body>
    </html>
  );
}
