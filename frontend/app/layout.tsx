import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "SongketLens: Pemindai Motif & Filosofi Songket Minang",
  description:
    "Kenali motif songket Minangkabau dari foto, lengkap dengan asal daerah dan makna filosofisnya.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>
        <nav className="border-b border-gold-300 bg-white">
          <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
            <Link href="/" className="font-display text-xl text-maroon-700">
              Songket<span className="text-gold-500">Lens</span>
            </Link>
            <div className="flex gap-4 text-sm text-stone-600">
              <Link href="/scan" className="hover:text-maroon-700">Pindai</Link>
              <Link href="/catalog" className="hover:text-maroon-700">Katalog</Link>
            </div>
          </div>
        </nav>
        <main className="mx-auto max-w-3xl px-4 py-8">{children}</main>
      </body>
    </html>
  );
}
