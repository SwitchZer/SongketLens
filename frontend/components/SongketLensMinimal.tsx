"use client";

import React, { useState, useRef, useEffect } from "react";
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
  Clock,
  Landmark,
  ShieldAlert,
  ShieldCheck,
  BookOpen,
  Upload,
  X,
  Aperture,
} from "lucide-react";
import { shrinkImage, scanImage, getMotif } from "@/lib/api";
import Image from "next/image";

type RelatedMotif = {
  id: string;
  name: string;
  score: number;
  category: string;
  origin: string;
  description: string;
  technique: string;
  material: string;
  patternNotes: string;
  era: string;
  history: string;
  historicalValue: string;
  valueScore: number;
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
  patternNotes: string;
  era: string;
  history: string;
  historicalValue: string;
  valueScore: number;
  lowConfidence?: boolean;
  mode?: "mock" | "clip";
  related: RelatedMotif[];
};

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB guardrail

const SCAN_STEPS = [
  "Memvalidasi format & kualitas citra...",
  "Mendeteksi geometri & struktur pola...",
  "Menganalisis teknik tenun & benang...",
  "Mencocokkan arsip sejarah & nilai historis...",
];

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
  patternNotes:
    "Tersusun dari deretan segitiga sama kaki berulang dengan puncak meruncing ke atas, membentuk ritme simetris yang mengunci bidang pinggir dan kepala kain.",
  era: "Abad ke-18 – 19 (Tradisi Klasik)",
  history:
    "Berkembang pesat pada masa kerajaan Minangkabau dan pusat tenun nagari seperti Pandai Sikek serta Silungkang sebagai penanda status adat pada upacara perkawinan dan pelantikan penghulu.",
  historicalValue:
    "Sangat tinggi — menjadi arsip visual filsafat 'Alam Takambang Jadi Guru' yang diwariskan lintas generasi melalui tradisi lisan dan tenun tangan.",
  valueScore: 95,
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
      patternNotes:
        "Pola belah ketupat diagonal yang saling bersisian rapat sehingga menciptakan efek kisi geometris berirama pada badan kain.",
      era: "Abad ke-19 (Periode Nagari)",
      history:
        "Muncul sebagai motif pengisi bidang tengah songket upacara untuk menyeimbangkan dominasi motif tumpal di tepian kain.",
      historicalValue:
        "Tinggi — merekam kearifan kuliner dan tata krama sosial masyarakat Minangkabau dalam bentuk visual tenun.",
      valueScore: 86,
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
      patternNotes:
        "Garis lengkung dan silang bersambung menyerupai lilitan anyaman melingkar tanpa ujung putus.",
      era: "Abad ke-19 – awal ke-20",
      history:
        "Banyak ditenun di kawasan Pandai Sikek sebagai penghubung antar-motif utama pada selendang dan kain balapak.",
      historicalValue:
        "Tinggi — melambangkan ketahanan sistem kekerabatan matrilineal dan gotong royong dalam masyarakat adat.",
      valueScore: 82,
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
      patternNotes:
        "Motif spiral teratur yang berhadapan searah, membingkai pinggiran kain dengan kesan dinamis dan luwes.",
      era: "Abad ke-19 (Silungkang)",
      history:
        "Diadaptasi dari ukiran rumah gadang ke dalam medium tenun untuk memperkuat pesan kepemimpinan adat Minang.",
      historicalValue:
        "Tinggi — menjadi jembatan estetika antara seni ukir kayu tradisional dan kriya tekstil songket.",
      valueScore: 84,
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
  const [scanStep, setScanStep] = useState(0);
  const [saved, setSaved] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [analysisKey, setAnalysisKey] = useState(0);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [activeResult, setActiveResult] = useState<ActiveResult>(INITIAL_RESULT);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setIsCameraOpen(false);
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  useEffect(() => {
    if (isCameraOpen && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
    }
  }, [isCameraOpen]);

  const startCamera = async () => {
    setCameraError(null);
    setScanError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setScanError(
        "Kamera langsung tidak didukung di browser ini. Gunakan tombol Pilih File sebagai alternatif."
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      streamRef.current = stream;
      setIsCameraOpen(true);
    } catch (err) {
      const msg =
        err instanceof Error && err.name === "NotAllowedError"
          ? "Izin kamera ditolak. Aktifkan izin kamera di browser atau gunakan Pilih File."
          : "Tidak dapat mengakses kamera. Pastikan perangkat memiliki kamera dan tidak sedang dipakai aplikasi lain.";
      setCameraError(msg);
      setScanError(msg);
    }
  };

  const processImageFile = async (file: File) => {
    // Guardrail 1: Format file harus berupa gambar
    if (!file.type.startsWith("image/")) {
      setScanError("Guardrail: File ditolak. Hanya format gambar (JPG, PNG, WebP) yang diperbolehkan.");
      return;
    }

    // Guardrail 2: Ukuran file maksimal 10 MB
    if (file.size > MAX_FILE_SIZE_BYTES) {
      setScanError("Guardrail: Ukuran gambar melebihi batas maksimal 10 MB. Silakan kompres atau pilih foto lain.");
      return;
    }

    const previewUrl = URL.createObjectURL(file);
    setSelectedImage(previewUrl);
    setSaved(false);
    setScanError(null);
    setIsScanning(true);
    setScanStep(0);

    const stepTimer = window.setInterval(() => {
      setScanStep((prev) => (prev < SCAN_STEPS.length - 1 ? prev + 1 : prev));
    }, 450);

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
            patternNotes:
              detail?.visual_cues ||
              "Pola geometris berulang khas tenun songket Minangkabau yang tersusun simetris.",
            era: "Abad ke-18 – 19 (Estimasi Arsip)",
            history: `Berasal dari tradisi tenun ${detail?.region || "Minangkabau"} dan diwariskan turun-temurun sebagai bagian dari busana adat dan upacara resmi.`,
            historicalValue:
              "Tinggi — mengandung dokumentasi visual filsafat dan struktur sosial masyarakat adat setempat.",
            valueScore: Math.max(70, Math.min(96, Math.round(item.score * 100) + 12)),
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
        patternNotes:
          res.motif.visual_cues ||
          "Pola geometris berulang khas tenun songket Minangkabau yang tersusun simetris.",
        era: "Abad ke-18 – 19 (Estimasi Arsip)",
        history: `Berasal dari tradisi tenun ${res.motif.region} dan diwariskan turun-temurun sebagai bagian dari busana adat dan upacara resmi.`,
        historicalValue:
          "Tinggi — mengandung dokumentasi visual filsafat dan struktur sosial masyarakat adat setempat.",
        valueScore: Math.max(72, Math.min(98, Math.round(res.confidence * 100))),
        lowConfidence: res.low_confidence,
        mode: res.mode,
        related: relatedItems,
      });
      setAnalysisKey((k) => k + 1);
    } catch (err) {
      setScanError(
        err instanceof Error
          ? `${err.message}. Menampilkan data referensi.`
          : "Gagal terhubung ke server pemindai. Menampilkan data referensi."
      );
    } finally {
      window.clearInterval(stepTimer);
      setIsScanning(false);
    }
  };

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processImageFile(file);
    e.target.value = "";
  };

  const capturePhoto = async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/jpeg", 0.9)
    );
    stopCamera();
    if (!blob) return;

    const file = new File([blob], `camera-scan-${Date.now()}.jpg`, {
      type: "image/jpeg",
    });
    await processImageFile(file);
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
      patternNotes: item.patternNotes,
      era: item.era,
      history: item.history,
      historicalValue: item.historicalValue,
      valueScore: item.valueScore,
      lowConfidence: item.score < 35,
    }));
    setAnalysisKey((k) => k + 1);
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
          <Link href="/" className="flex items-center gap-3 group">

            <div>
              <Image src="/logo2.png" alt="Logo" width={220} height={220} />
              {/* <span className="font-display font-semibold text-lg tracking-tight text-zinc-900 block leading-none">
                SongketLens
              </span>
              <span className="text-[11px] text-zinc-400 tracking-wide">
                Sistem Preservasi Tekstil
              </span> */}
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

                {/* Animated Gold Laser Scan Line */}
                {isScanning && (
                  <div className="pointer-events-none absolute inset-0 overflow-hidden">
                    <div className="animate-scan-line absolute left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-[#E5C16C] to-transparent shadow-[0_0_16px_4px_rgba(229,193,108,0.65)]" />
                    <div className="absolute inset-x-3 bottom-3 rounded-lg bg-black/65 backdrop-blur-md border border-white/15 px-3 py-2 text-[11px] text-white/90">
                      <p className="font-medium text-[#E5C16C]">{SCAN_STEPS[scanStep]}</p>
                      <div className="mt-1.5 h-1 w-full rounded-full bg-white/15 overflow-hidden">
                        <div
                          className="h-full bg-[#E5C16C] transition-all duration-300"
                          style={{ width: `${((scanStep + 1) / SCAN_STEPS.length) * 100}%` }}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Minimal Corner Frame */}
                <div className="absolute top-3 right-3 w-4 h-4 border-t border-r border-white/60" />
                <div className="absolute bottom-3 left-3 w-4 h-4 border-b border-l border-white/60" />
                <div className="absolute bottom-3 right-3 w-4 h-4 border-b border-r border-white/60" />
              </div>

              {/* Bottom Upload & Live Camera Control Row */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageChange}
                  className="hidden"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={startCamera}
                    disabled={isScanning}
                    className="inline-flex items-center gap-2 text-xs font-medium text-white bg-[#3B0D11] hover:bg-[#521318] border border-[#3B0D11] px-3.5 py-2 rounded-lg transition cursor-pointer disabled:opacity-50"
                  >
                    <Camera className="w-3.5 h-3.5 text-[#E5C16C]" />
                    Kamera
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isScanning}
                    className="inline-flex items-center gap-2 text-xs font-medium text-zinc-700 bg-white hover:bg-zinc-50 border border-zinc-200 px-3.5 py-2 rounded-lg transition cursor-pointer disabled:opacity-50"
                  >
                    <Upload className="w-3.5 h-3.5 text-zinc-500" />
                    {isScanning ? "Memproses..." : "Pilih File"}
                  </button>
                </div>
                <span className="text-[11px] text-zinc-400">
                  Akurasi: {accuracyLabel}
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
                <h1 className="font-display text-3xl md:text-4xl font-semibold tracking-tight text-zinc-900">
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

        {/* Guardrail: Peringatan Akurasi Rendah */}
        {(activeResult.lowConfidence || activeResult.confidence < 50) && (
          <div className="animate-fade-slide-up flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-3.5 text-xs text-amber-900">
            <ShieldAlert className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
            <div className="space-y-0.5">
              <p className="font-semibold">Guardrail: Keyakinan Deteksi Rendah</p>
              <p className="text-amber-800/90 leading-relaxed">
                Sistem tidak cukup yakin bahwa gambar ini merupakan motif songket yang jelas.
                Pastikan objek berupa kain songket, dekatkan kamera ke pola motif, dan hindari
                pantulan cahaya berlebih sebelum memindai ulang.
              </p>
            </div>
          </div>
        )}

        {/* Animated Pattern Analysis & Historical Value Section */}
        <section
          key={analysisKey}
          className="space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Analisa Pola & Nilai Historis
            </h2>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-2.5 py-0.5 rounded-full">
              <ShieldCheck className="w-3 h-3" />
              Guardrail Aktif • Referensi Arsip
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Penjelasan Pola */}
            <div
              className="animate-fade-slide-up bg-white rounded-xl border border-zinc-200/90 p-5 space-y-2 shadow-[0_4px_20px_rgb(0,0,0,0.02)]"
              style={{ animationDelay: "40ms" }}
            >
              <div className="flex items-center gap-2 text-[#9E6F16]">
                <Scan className="w-4 h-4" />
                <h3 className="text-xs font-semibold uppercase tracking-wider">
                  Penjelasan Pola
                </h3>
              </div>
              <p className="text-sm text-zinc-700 leading-relaxed">
                {activeResult.patternNotes}
              </p>
            </div>

            {/* Perkiraan Tahun / Era */}
            <div
              className="animate-fade-slide-up bg-white rounded-xl border border-zinc-200/90 p-5 space-y-2 shadow-[0_4px_20px_rgb(0,0,0,0.02)]"
              style={{ animationDelay: "120ms" }}
            >
              <div className="flex items-center gap-2 text-[#9E6F16]">
                <Clock className="w-4 h-4" />
                <h3 className="text-xs font-semibold uppercase tracking-wider">
                  Perkiraan Tahun / Era Pembuatan
                </h3>
              </div>
              <p className="text-base font-semibold text-zinc-900">
                {activeResult.era}
              </p>
              <p className="text-[11px] text-zinc-400">
                Estimasi berdasarkan gaya motif & arsip tradisi tenun (bukan uji karbon laboratorium).
              </p>
            </div>

            {/* Sejarah */}
            <div
              className="animate-fade-slide-up bg-white rounded-xl border border-zinc-200/90 p-5 space-y-2 shadow-[0_4px_20px_rgb(0,0,0,0.02)]"
              style={{ animationDelay: "200ms" }}
            >
              <div className="flex items-center gap-2 text-[#9E6F16]">
                <BookOpen className="w-4 h-4" />
                <h3 className="text-xs font-semibold uppercase tracking-wider">
                  Sejarah Singkat
                </h3>
              </div>
              <p className="text-sm text-zinc-700 leading-relaxed">
                {activeResult.history}
              </p>
            </div>

            {/* Nilai Historis */}
            <div
              className="animate-fade-slide-up bg-white rounded-xl border border-zinc-200/90 p-5 space-y-3 shadow-[0_4px_20px_rgb(0,0,0,0.02)]"
              style={{ animationDelay: "280ms" }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[#9E6F16]">
                  <Landmark className="w-4 h-4" />
                  <h3 className="text-xs font-semibold uppercase tracking-wider">
                    Nilai Historis
                  </h3>
                </div>
                <span className="text-xs font-semibold tabular-nums text-[#9E6F16] bg-[#FDF8EE] border border-[#F0DFB4] px-2 py-0.5 rounded-full">
                  Indeks {activeResult.valueScore}/100
                </span>
              </div>
              <div className="w-full h-1.5 bg-zinc-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#C9A032] to-[#9E6F16] rounded-full transition-all duration-700"
                  style={{ width: `${activeResult.valueScore}%` }}
                />
              </div>
              <p className="text-sm text-zinc-700 leading-relaxed">
                {activeResult.historicalValue}
              </p>
            </div>
          </div>
        </section>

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

      {/* Live Camera Capture Modal */}
      {isCameraOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Kamera Pemindai Songket"
        >
          <div className="w-full max-w-lg overflow-hidden rounded-2xl bg-zinc-950 border border-white/15 shadow-2xl">
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
              <div className="flex items-center gap-2 text-white">
                <Aperture className="w-4 h-4 text-[#E5C16C]" />
                <span className="text-xs font-medium tracking-wide">
                  Arahkan Kamera ke Motif Songket
                </span>
              </div>
              <button
                type="button"
                onClick={stopCamera}
                aria-label="Tutup Kamera"
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="relative aspect-[4/3] bg-black">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover"
              />
              {/* Framing Guide */}
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="w-48 h-48 relative">
                  <span className="absolute top-0 left-0 w-5 h-5 border-t-2 border-l-2 border-[#E5C16C]" />
                  <span className="absolute top-0 right-0 w-5 h-5 border-t-2 border-r-2 border-[#E5C16C]" />
                  <span className="absolute bottom-0 left-0 w-5 h-5 border-b-2 border-l-2 border-[#E5C16C]" />
                  <span className="absolute bottom-0 right-0 w-5 h-5 border-b-2 border-r-2 border-[#E5C16C]" />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 px-4 py-3.5 bg-zinc-900">
              <span className="text-[11px] text-zinc-400">
                {cameraError || "Pastikan pencahayaan merata dan pola terlihat jelas."}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={stopCamera}
                  className="text-xs font-medium text-zinc-300 hover:text-white px-3 py-2 rounded-lg transition cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={capturePhoto}
                  className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-950 bg-[#E5C16C] hover:bg-[#d8b35e] px-4 py-2 rounded-lg transition cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  Ambil Foto
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
