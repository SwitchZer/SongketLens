import type { Metadata } from "next";
import { Plus_Jakarta_Sans, Playfair_Display } from "next/font/google";
import SongketBackground from "@/components/SongketBackground";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  weight: ["400", "500", "600", "700"],
});

const playfairDisplay = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-display",
  weight: ["500", "600", "700"],
});

export const metadata: Metadata = {
  title: "SongketLens: Sistem Preservasi Tekstil & Pemindai Motif Songket",
  description:
    "Kenali motif songket Minangkabau dari foto, lengkap dengan asal daerah dan makna filosofisnya.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${plusJakartaSans.variable} ${playfairDisplay.variable}`}>
      <body className="font-sans bg-transparent">
        <SongketBackground />
        {children}
      </body>
    </html>
  );
}
