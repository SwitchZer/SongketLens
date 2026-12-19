"use client";

import React, { useState, useRef } from "react";
import Link from "next/link";
import {
  Camera,
  CheckCircle2,
  MapPin,
  Layers,
  Sparkles,
  Bookmark,
  Download,
  Bell,
  Search,
  Scan,
  AlertCircle,
  ArrowUpRight,
} from "lucide-react";
import { shrinkImage, scanImage, getMotif } from "@/lib/api";

type RelatedMotif = {
  id: string;
  name: string;
  score: number;
  category: string;
  origin: string;
  description: string;
  technique: string;
  material: string;
};

type ActiveResult = {
  id?: string;
  motif: string;
  category: string;
  origin: string;
  confidence: number;
  description: string;
  technique: string;
  material: string;
  lowConfidence?: boolean;
  mode?: "mock" | "clip";
  related: RelatedMotif[];
};

const INITIAL_RESULT: ActiveResult = {
  id: "pucuk-rebung",
  motif: "Motif Pucuk Rebung",
  category: "Utama / Tumpal",
  origin: "Minangkabau • Sumatera Barat",
  confidence: 98,
  description:
    "Melambangkan tunas bambu yang tumbuh kokoh ke atas, bermakna kemaslahatan hidup yang bermanfaat bagi sesama sejak usia muda hingga tua. Motif wajib pada tumpal dan kepala kain Songket Minangkabau.",
  technique: "Pakan Tambahan (Songket)",
  material: "Benang Emas & Sutra",
  related: [
    {
      id: "saik-kalamai",
      name: "Saik Kalamai",
      score: 74,
      category: "Isian / Bidang Tengah",
      origin: "Minangkabau • Sumatera Barat",
      description:
        "Terinspirasi dari potongan kue wajik (kalamai) khas Minangkabau, melambangkan ketelitian, kehati-hatian dalam bertindak, dan keselarasan hidup bermasyarakat.",
      technique: "Songket Balapak",
      material: "Benang Emas & Katun",
    },
    {
      id: "saluak-laka",
      name: "Saluak Laka",
      score: 62,
      category: "Ornamen Penghubung",
      origin: "Pandai Sikek • Sumatera Barat",
      description:
        "Bentuk anyaman rotan penyangga periuk yang saling bertautan erat, melambangkan ikatan kekerabatan yang kuat dan musyawarah mufakat.",
      technique: "Songket Batabua",
      material: "Benang Makau & Sutra",
    },
    {
      id: "kaluak-paku",
      name: "Kaluak Paku",
      score: 51,
      category: "Pinggiran / Garis Batas",
      origin: "Silungkang • Sumatera Barat",
      description:
        "Terinspirasi dari lengkungan daun pakis muda yang melingkar ke dalam dan ke luar, melambangkan tanggung jawab pemimpin membimbing keluarga dan masyarakat.",
      technique: "Pakan Tambahan (Songket)",
      material: "Benang Emas & Sutra Merah",
    },
  ],
};

// Subtle woven gold-on-maroon SVG placeholder so initial render looks crisp without external network dependencies
const PLACEHOLDER_IMAGE =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600">
      <defs>
        <pattern id="songket" width="60" height="60" patternUnits="userSpaceOnUse">
          <rect width="60" height="60" fill="#3B0D11"/>
          <path d="M30 4 L56 30 L30 56 L4 30 Z" fill="none" stroke="#C9A032" stroke-width="1.5" stroke-opacity="0.65"/>
          <path d="M30 14 L46 30 L30 46 L14 30 Z" fill="#E5C16C" fill-opacity="0.18"/>
          <circle cx="30" cy="30" r="3" fill="#E5C16C" fill-opacity="0.8"/>
        </pattern>
      </defs>
      <rect width="600" height="600" fill="url(#songket)"/>
    </svg>`
  );

export default function SongketLensMinimal() {
  const [selectedImage, setSelectedImage] = useState<string>(PLACEHOLDER_IMAGE);
  const [isScanning, setIsScanning] = useState(false);
  const [saved, setSaved] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [activeResult, setActiveResult] = useState<ActiveResult>(INITIAL_RESULT);

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const previewUrl = URL.createObjectURL(file);
    setSelectedImage(previewUrl);
    setSaved(false);
    setScanError(null);
    setIsScanning(true);

    try {
      const small = await shrinkImage(file);
      const res = await scanImage(small);

      const relatedItems: RelatedMotif[] = await Promise.all(
        res.top3.map(async (item) => {
          const detail =
            item.id === res.motif.id ? res.motif : await getMotif(item.id).catch(() => null);
          return {
            id: item.id,
            name: item.name,
            score: Math.round(item.score * 100),
            category: detail?.local_name ? `Nama Lokal: ${detail.local_name}` : "Motif Songket",
            origin: detail?.region || "Minangkabau • Sumatera Barat",
            description:
              detail?.philosophy ||
              detail?.short_meaning ||
              "Motif tradisional Songket Minangkabau.",
            technique: "Pakan Tambahan (Songket)",
            material: detail?.visual_cues || "Benang Emas & Sutra",
          };
        })
      );

      setActiveResult({
        id: res.motif.id,
        motif: res.motif.name.startsWith("Motif") ? res.motif.name : `Motif ${res.motif.name}`,
        category: res.motif.local_name
          ? `Nama Lokal: ${res.motif.local_name}`
          : "Motif Teridentifikasi",
        origin: res.motif.region,
        confidence: Math.round(res.confidence * 100),
        description: res.motif.philosophy,
        technique: "Pakan Tambahan (Songket)",
        material: res.motif.visual_cues || "Benang Emas & Sutra",
        lowConfidence: res.low_confidence,
        mode: res.mode,
        related: relatedItems,
      });
    } catch (err) {
      setScanError(
        err instanceof Error
          ? `${err.message}. Menampilkan data referensi.`
          : "Gagal terhubung ke server pemindai. Menampilkan data referensi."
      );
    } finally {
      setIsScanning(false);
      e.target.value = "";
    }
  };

  const handleSelectRelated = (item: RelatedMotif) => {
    setActiveResult((prev) => ({
      ...prev,
      id: item.id,
      motif: item.name.startsWith("Motif") ? item.name : `Motif ${item.name}`,
      category: item.category,
      origin: item.origin,
      confidence: item.score,
      description: item.description,
      technique: item.technique,
      material: item.material,
      lowConfidence: item.score < 35,
    }));
    setSaved(false);
  };

  const handleDownloadReport = () => {
    const report = {
      motif: activeResult.motif,
      category: activeResult.category,
      origin: activeResult.origin,
      confidence: `${activeResult.confidence}%`,
      description: activeResult.description,
      technique: activeResult.technique,
      material: activeResult.material,
      exportedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(report, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(activeResult.id || "songket-motif").toLowerCase()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const accuracyLabel =
    activeResult.confidence >= 75
      ? "Tinggi"
      : activeResult.confidence >= 40
      ? "Sedang"
      : "Rendah";

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#18181B] font-sans antialiased">
      {/* Minimal Top Header */}
      <header className="bg-white/80 backdrop-blur-md border-b border-zinc-200/80 sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#FDF8EE] border border-[#E5C882] flex items-center justify-center text-[#B58322] font-bold text-sm">
              ❖
            </div>
            <div>
              <span className="font-semibold text-base tracking-tight text-zinc-900 block leading-none">
                SongketLens
              </span>
              <span className="text-[11px] text-zinc-400">
                Sistem Preservasi Tekstil
              </span>
            </div>
          </Link>

          {/* Right Profile & Quick Actions */}
          <div className="flex items-center gap-4">
            <nav className="hidden md:flex items-center gap-4 text-xs font-medium text-zinc-500 mr-2">
              <Link href="/" className="text-zinc-900">
                Pindai
              </Link>
              <Link href="/catalog" className="hover:text-zinc-900 transition">
                Katalog
              </Link>
            </nav>

            <div className="flex items-center gap-2.5 pr-2">
              <div className="w-7 h-7 rounded-full bg-[#5C1414] text-white text-[11px] font-medium flex items-center justify-center">
                AB
              </div>
              <div className="hidden sm:block text-left">
                <p className="text-xs font-medium text-zinc-800 leading-none">
                  Admin
                </p>
                <p className="text-[10px] text-zinc-400 mt-0.5">Balai Budaya</p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Notifikasi"
              className="p-2 text-zinc-400 hover:text-zinc-700 rounded-full hover:bg-zinc-100 transition"
            >
              <Bell className="w-4 h-4" />
            </button>
            <Link
              href="/catalog"
              aria-label="Cari Motif"
              className="p-2 text-zinc-400 hover:text-zinc-700 rounded-full hover:bg-zinc-100 transition"
            >
              <Search className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Main Centered Hero Workspace */}
      <main className="max-w-5xl mx-auto px-6 py-10 md:py-14 space-y-6">
        {scanError && (
          <div className="flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-800">
            <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
            <span>{scanError}</span>
          </div>
        )}

        {/* Main Floating Split Card */}
        <div className="bg-white rounded-2xl border border-zinc-200/90 shadow-[0_8px_30px_rgb(0,0,0,0.03)] p-6 md:p-8">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
            {/* Left Column: Square Thumbnail & Change Action */}
            <div className="md:col-span-5 flex flex-col gap-3.5">
              <div className="relative aspect-square rounded-xl overflow-hidden bg-zinc-900 border border-zinc-200">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={selectedImage}
                  alt="Tekstil Songket Terpindai"
                  onError={() => setSelectedImage(PLACEHOLDER_IMAGE)}
                  className={`w-full h-full object-cover transition duration-500 ${
                    isScanning ? "scale-105 blur-[1px]" : "scale-100"
                  }`}
                />

                {/* Top Left Status Pill */}
                <div className="absolute top-3 left-3 bg-black/55 backdrop-blur-md text-white text-[11px] font-medium px-2.5 py-1 rounded-md flex items-center gap-1.5 border border-white/15">
                  <Scan className="w-3 h-3 text-[#E5C16C]" />
                  {isScanning ? "Memindai..." : "Tekstil Terpindai"}
                </div>

                {/* Minimal Center Crosshair */}
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="w-16 h-16 relative">
                    <span className="absolute top-0 left-0 w-3 h-3 border-t-2 border-l-2 border-white/85" />
                    <span className="absolute top-0 right-0 w-3 h-3 border-t-2 border-r-2 border-white/85" />
                    <span className="absolute bottom-0 left-0 w-3 h-3 border-b-2 border-l-2 border-white/85" />
                    <span className="absolute bottom-0 right-0 w-3 h-3 border-b-2 border-r-2 border-white/85" />
                    <span className="absolute inset-0 flex items-center justify-center text-white/80 text-xs">
                      +
                    </span>
                  </div>
                </div>

                {/* Minimal Corner Frame */}
                <div className="absolute top-3 right-3 w-4 h-4 border-t border-r border-white/60" />
                <div className="absolute bottom-3 left-3 w-4 h-4 border-b border-l border-white/60" />
                <div className="absolute bottom-3 right-3 w-4 h-4 border-b border-r border-white/60" />
              </div>

              {/* Bottom Upload Control Row */}
              <div className="flex items-center justify-between gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleImageChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isScanning}
                  className="inline-flex items-center gap-2 text-xs font-medium text-zinc-700 bg-white hover:bg-zinc-50 border border-zinc-200 px-3.5 py-2 rounded-lg transition cursor-pointer disabled:opacity-50"
                >
                  <Camera className="w-3.5 h-3.5 text-zinc-500" />
                  {isScanning ? "Memproses..." : "Ganti Gambar"}
                </button>
                <span className="text-[11px] text-zinc-400">
                  Akurasi pemindaian: {accuracyLabel}
                </span>
              </div>
            </div>

            {/* Right Column: Clean Result Breakdown */}
            <div className="md:col-span-7 flex flex-col justify-between space-y-5">
              {/* Top Badges */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 bg-[#FDF8EE] text-[#9E6F16] border border-[#F0DFB4] text-xs font-medium px-2.5 py-1 rounded-full">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {activeResult.confidence}% Akurasi
                </span>
                <span className="bg-zinc-100 text-zinc-600 text-xs font-medium px-3 py-1 rounded-full">
                  {activeResult.category}
                </span>
                {activeResult.mode === "mock" && (
                  <span className="bg-zinc-100 text-zinc-500 text-[11px] px-2.5 py-1 rounded-full">
                    Mode Demo
                  </span>
                )}
              </div>

              {/* Title & Location */}
              <div>
                <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-zinc-900">
                  {activeResult.motif}
                </h1>
                <p className="mt-1.5 text-xs text-zinc-500 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-zinc-400" />
                  {activeResult.origin}
                </p>
              </div>

              {/* Single-Line Confidence Bar */}
              <div className="space-y-1.5">
                <div className="w-full h-1.5 bg-zinc-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#B58322] rounded-full transition-all duration-500"
                    style={{ width: `${Math.min(100, Math.max(0, activeResult.confidence))}%` }}
                  />
                </div>
              </div>

              {/* Philosophy / Description */}
              <p className="text-sm leading-relaxed text-zinc-600">
                {activeResult.description}
              </p>

              {/* Technique & Material Metadata */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="flex items-start gap-3 rounded-xl bg-zinc-50/80 border border-zinc-200/70 p-3.5">
                  <Layers className="w-4 h-4 text-[#B58322] mt-0.5 shrink-0" />
                  <div>
                    <p className="text-[11px] font-medium text-zinc-400 uppercase tracking-wider">
                      Teknik Tenun
                    </p>
                    <p className="text-xs font-medium text-zinc-800 mt-0.5">
                      {activeResult.technique}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3 rounded-xl bg-zinc-50/80 border border-zinc-200/70 p-3.5">
                  <Sparkles className="w-4 h-4 text-[#B58322] mt-0.5 shrink-0" />
                  <div>
                    <p className="text-[11px] font-medium text-zinc-400 uppercase tracking-wider">
                      Material / Ciri
                    </p>
                    <p className="text-xs font-medium text-zinc-800 mt-0.5 line-clamp-2">
                      {activeResult.material}
                    </p>
                  </div>
                </div>
              </div>

              {/* Action Row */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-zinc-100">
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setSaved((prev) => !prev)}
                    className={`inline-flex items-center gap-2 text-xs font-medium px-4 py-2 rounded-lg border transition cursor-pointer ${
                      saved
                        ? "bg-[#FDF8EE] text-[#9E6F16] border-[#E5C882]"
                        : "bg-zinc-900 text-white border-zinc-900 hover:bg-zinc-800"
                    }`}
                  >
                    <Bookmark className={`w-3.5 h-3.5 ${saved ? "fill-[#9E6F16]" : ""}`} />
                    {saved ? "Tersimpan" : "Simpan Arsip"}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadReport}
                    className="inline-flex items-center gap-2 text-xs font-medium text-zinc-700 bg-white hover:bg-zinc-50 border border-zinc-200 px-3.5 py-2 rounded-lg transition cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-zinc-500" />
                    Unduh Data
                  </button>
                </div>

                {activeResult.id && (
                  <Link
                    href={`/motif/${activeResult.id}`}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#9E6F16] hover:text-[#7B5510] transition"
                  >
                    Detail Motif
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Related Motifs Section */}
        {activeResult.related.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Kemungkinan & Motif Terkait
              </h2>
              <Link
                href="/catalog"
                className="text-xs font-medium text-zinc-500 hover:text-zinc-900 transition"
              >
                Lihat semua katalog →
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {activeResult.related.map((item) => {
                const isSelected =
                  activeResult.id === item.id ||
                  activeResult.motif === `Motif ${item.name}`;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectRelated(item)}
                    className={`text-left rounded-xl border p-4 transition cursor-pointer ${
                      isSelected
                        ? "bg-[#FDF8EE]/70 border-[#E5C882] shadow-sm"
                        : "bg-white border-zinc-200/90 hover:border-zinc-300 hover:shadow-sm"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-zinc-900">
                        {item.name}
                      </span>
                      <span className="text-xs font-medium tabular-nums text-[#9E6F16] bg-[#FDF8EE] border border-[#F0DFB4] px-2 py-0.5 rounded-full">
                        {item.score}%
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-500 mt-1">{item.category}</p>
                    <p className="text-xs text-zinc-600 mt-2 line-clamp-2">
                      {item.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
