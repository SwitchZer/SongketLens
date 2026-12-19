import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SongketLens: Sistem Preservasi Tekstil & Pemindai Motif Songket",
  description:
    "Kenali motif songket Minangkabau dari foto, lengkap dengan asal daerah dan makna filosofisnya.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
