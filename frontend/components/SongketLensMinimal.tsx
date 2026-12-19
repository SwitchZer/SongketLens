"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Camera,
  CheckCircle2,
  MapPin,
  Layers,
  Sparkles,
  Bookmark,
  Download,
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
  MessageSquare,
  Send,
  History,
  RefreshCw,
  Flag,
} from "lucide-react";
import {
  shrinkImage,
  scanImage,
  getHealth,
  getMotifsClient,
  getMotifClient,
  askMotif,
  getHistory,
  submitFeedback,
  type HealthResponse,
  type Motif,
  type ScanHistoryItem,
  type ScanStatus,
  type AskResponse,
} from "@/lib/api";
import Image from "next/image";

type RelatedMotif = {
  id: string;
  name: string;
  score: number;
  rawSimilarity?: number;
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
  scanId?: number;
  status: ScanStatus;
  id?: string;
  motif: string;
  category: string;
  origin: string;
  confidence: number;
  rawSimilarity?: number;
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

const QUICK_QUESTIONS = [
  "Apa filosofi motif ini?",
  "Kapan dan di acara apa dipakai?",
  "Apa ciri visual yang membedakannya?",
];

// Reusable glass surface classes synced with animated background
const GLASS_CARD =
  "bg-[#FFFDF8]/45 backdrop-blur-xl backdrop-saturate-150 border border-[#D8BE87]/40 shadow-[0_8px_32px_rgba(92,20,20,0.06),inset_0_1px_0_rgba(255,255,255,0.45)] transition-all duration-300 ease-out will-change-[backdrop-filter]";
const GLASS_SUBCARD =
  "bg-[#FBF8F1]/40 backdrop-blur-md border border-[#D8BE87]/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.35)] transition-all duration-300 ease-out";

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

function statusBadge(status: ScanStatus) {
  if (status === "not_songket") {
    return {
      label: "Bukan Songket",
      className: "bg-red-500/10 text-red-800 border-red-300/60 backdrop-blur-md",
    };
  }
  if (status === "low_confidence") {
    return {
      label: "Keyakinan Rendah",
      className:
        "bg-amber-500/10 text-amber-900 border-amber-300/60 backdrop-blur-md",
    };
  }
  return {
    label: "Teridentifikasi",
    className:
      "bg-[#FDF8EE]/65 text-[#9E6F16] border-[#E5C882]/60 backdrop-blur-md",
  };
}

export default function SongketLensMinimal() {
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scanStep, setScanStep] = useState(0);
  const [saved, setSaved] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [analysisKey, setAnalysisKey] = useState(0);
  const [isScrolled, setIsScrolled] = useState(false);

  // Camera state
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Backend integration state
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthOffline, setHealthOffline] = useState(false);
  const [catalogMotifs, setCatalogMotifs] = useState<Motif[]>([]);
  const [history, setHistory] = useState<ScanHistoryItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  // RAG Q&A state (/motifs/{id}/ask)
  const [question, setQuestion] = useState("");
  const [askLoading, setAskLoading] = useState(false);
  const [askError, setAskError] = useState<string | null>(null);
  const [askResult, setAskResult] = useState<AskResponse | null>(null);

  // Feedback state (/scan/{scan_id}/feedback)
  const [feedbackMotifId, setFeedbackMotifId] = useState("");
  const [feedbackNote, setFeedbackNote] = useState("");
  const [feedbackSaving, setFeedbackSaving] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  const [activeResult, setActiveResult] = useState<ActiveResult | null>(null);

  // Smooth navbar glass transition on scroll
  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const resetScan = () => {
    setSelectedImage(null);
    setActiveResult(null);
    setScanError(null);
    setAskResult(null);
    setAskError(null);
    setFeedbackMessage(null);
    setFeedbackNote("");
    setSaved(false);
  };

  const refreshHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const items = await getHistory(10);
      setHistory(items);
    } catch {
      // Backend might be offline; leave existing history as-is
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    getHealth()
      .then((h) => {
        setHealth(h);
        setHealthOffline(false);
      })
      .catch(() => setHealthOffline(true));

    getMotifsClient()
      .then((list) => setCatalogMotifs(list))
      .catch(() => {});

    refreshHistory();
  }, [refreshHistory]);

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
    const video = videoRef.current;
    if (isCameraOpen && video && streamRef.current) {
      video.srcObject = streamRef.current;
      video.play().catch(() => {});
    }
  }, [isCameraOpen]);

  const startCamera = async () => {
    setCameraError(null);
    setScanError(null);

    if (
      typeof window === "undefined" ||
      !window.isSecureContext ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      cameraInputRef.current?.click();
      return;
    }

    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
      } catch (err) {
        if (err instanceof Error && err.name === "NotAllowedError") throw err;
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }
      streamRef.current = stream;
      setIsCameraOpen(true);
    } catch (err) {
      const denied = err instanceof Error && err.name === "NotAllowedError";
      const msg = denied
        ? "Izin kamera ditolak. Aktifkan izin kamera di browser atau gunakan Pilih File."
        : "Kamera langsung tidak tersedia. Menggunakan kamera bawaan perangkat.";
      setCameraError(msg);
      setScanError(msg);
      if (!denied) cameraInputRef.current?.click();
    }
  };

  const processImageFile = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      setScanError(
        "Guardrail: File ditolak. Hanya format gambar (JPG, PNG, WebP) yang diperbolehkan."
      );
      return;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      setScanError(
        "Guardrail: Ukuran gambar melebihi batas maksimal 10 MB. Silakan kompres atau pilih foto lain."
      );
      return;
    }

    const previewUrl = URL.createObjectURL(file);
    setSelectedImage(previewUrl);
    setSaved(false);
    setScanError(null);
    setAskResult(null);
    setAskError(null);
    setFeedbackMessage(null);
    setFeedbackNote("");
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
            res.motif && item.id === res.motif.id
              ? res.motif
              : await getMotifClient(item.id).catch(() => null);
          return {
            id: item.id,
            name: item.name,
            score: Math.round(item.score * 100),
            rawSimilarity: item.raw_similarity,
            category: detail?.local_name
              ? `Nama Lokal: ${detail.local_name}`
              : "Motif Songket",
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
            history:
              detail?.traditional_usage ||
              `Berasal dari tradisi tenun ${detail?.region || "Minangkabau"} dan diwariskan turun-temurun sebagai bagian dari busana adat dan upacara resmi.`,
            historicalValue:
              "Tinggi — mengandung dokumentasi visual filsafat dan struktur sosial masyarakat adat setempat.",
            valueScore: Math.max(
              70,
              Math.min(96, Math.round(item.score * 100) + 12)
            ),
          };
        })
      );

      if (res.status === "not_songket" || !res.motif) {
        setActiveResult({
          scanId: res.scan_id,
          status: "not_songket",
          id: undefined,
          motif: "Objek Tidak Teridentifikasi sebagai Songket",
          category: "Guardrail Aktif",
          origin: "Foto tidak memiliki kemiripan yang cukup dengan Songket Minangkabau",
          confidence: Math.round(res.confidence * 100),
          rawSimilarity: res.raw_similarity,
          description:
            "Foto ini belum terlihat seperti motif Songket Minangkabau. Coba ambil foto lebih dekat dengan pencahayaan yang cukup agar pola kainnya terlihat jelas.",
          technique: "Tidak terdeteksi",
          material: "Tidak terdeteksi",
          patternNotes:
            "Struktur pola geometris songket tidak ditemukan dalam gambar ini.",
          era: "Tidak tersedia",
          history:
            "Tidak ada kecocokan arsip karena gambar tidak memenuhi syarat kemiripan.",
          historicalValue: "Tidak dinilai untuk objek non-songket.",
          valueScore: 0,
          lowConfidence: true,
          mode: res.mode,
          related: relatedItems,
        });
        setFeedbackMotifId("");
      } else {
        setActiveResult({
          scanId: res.scan_id,
          status: res.status,
          id: res.motif.id,
          motif: res.motif.name.startsWith("Motif")
            ? res.motif.name
            : `Motif ${res.motif.name}`,
          category: res.motif.local_name
            ? `Nama Lokal: ${res.motif.local_name}`
            : "Motif Teridentifikasi",
          origin: res.motif.region,
          confidence: Math.round(res.confidence * 100),
          rawSimilarity: res.raw_similarity,
          description: res.motif.philosophy,
          technique: "Pakan Tambahan (Songket)",
          material: res.motif.visual_cues || "Benang Emas & Sutra",
          patternNotes:
            res.motif.visual_cues ||
            "Pola geometris berulang khas tenun songket Minangkabau yang tersusun simetris.",
          era: "Abad ke-18 – 19 (Estimasi Arsip)",
          history:
            res.motif.traditional_usage ||
            `Berasal dari tradisi tenun ${res.motif.region} dan diwariskan turun-temurun sebagai bagian dari busana adat dan upacara resmi.`,
          historicalValue:
            "Tinggi — mengandung dokumentasi visual filsafat dan struktur sosial masyarakat adat setempat.",
          valueScore: Math.max(
            72,
            Math.min(98, Math.round(res.confidence * 100))
          ),
          lowConfidence: res.low_confidence,
          mode: res.mode,
          related: relatedItems,
        });
        setFeedbackMotifId(res.motif.id);
      }

      setAnalysisKey((k) => k + 1);
      refreshHistory();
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
    setActiveResult((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        status: item.score < 35 ? "low_confidence" : "matched",
        id: item.id,
        motif: item.name.startsWith("Motif") ? item.name : `Motif ${item.name}`,
        category: item.category,
        origin: item.origin,
        confidence: item.score,
        rawSimilarity: item.rawSimilarity,
        description: item.description,
        technique: item.technique,
        material: item.material,
        patternNotes: item.patternNotes,
        era: item.era,
        history: item.history,
        historicalValue: item.historicalValue,
        valueScore: item.valueScore,
        lowConfidence: item.score < 35,
      };
    });
    setFeedbackMotifId(item.id);
    setAskResult(null);
    setAskError(null);
    setAnalysisKey((k) => k + 1);
    setSaved(false);
  };

  const handleAskSubmit = async (qText?: string) => {
    const trimmed = (qText ?? question).trim();
    if (!activeResult?.id || trimmed.length < 2) return;
    setAskLoading(true);
    setAskError(null);
    if (qText) setQuestion(qText);
    try {
      const res = await askMotif(activeResult.id, trimmed);
      setAskResult(res);
    } catch (err) {
      setAskError(
        err instanceof Error ? err.message : "Gagal menjawab pertanyaan"
      );
    } finally {
      setAskLoading(false);
    }
  };

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeResult?.scanId) return;
    setFeedbackSaving(true);
    setFeedbackMessage(null);
    try {
      await submitFeedback(activeResult.scanId, {
        corrected_motif_id: feedbackMotifId || null,
        note: feedbackNote.trim() || null,
      });
      setFeedbackMessage("Koreksi tersimpan ke database SQLite.");
      refreshHistory();
    } catch (err) {
      setFeedbackMessage(
        err instanceof Error ? err.message : "Gagal mengirim koreksi"
      );
    } finally {
      setFeedbackSaving(false);
    }
  };

  const handleDownloadReport = () => {
    if (!activeResult) return;
    const report = {
      scan_id: activeResult.scanId,
      status: activeResult.status,
      motif: activeResult.motif,
      category: activeResult.category,
      origin: activeResult.origin,
      confidence: `${activeResult.confidence}%`,
      raw_similarity: activeResult.rawSimilarity,
      description: activeResult.description,
      technique: activeResult.technique,
      material: activeResult.material,
      era: activeResult.era,
      history: activeResult.history,
      historical_value: activeResult.historicalValue,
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

  const accuracyLabel = !activeResult
    ? "-"
    : activeResult.status === "not_songket"
    ? "Tidak Cocok"
    : activeResult.confidence >= 75
    ? "Tinggi"
    : activeResult.confidence >= 40
    ? "Sedang"
    : "Rendah";

  const badge = statusBadge(activeResult?.status ?? "matched");

  return (
    <div className="min-h-screen bg-transparent text-[#18181B] font-sans antialiased">
      {/* Smooth Frosted Top Header synced with Animated Background */}
      <header
        className={`sticky top-0 z-10 border-b transition-all duration-500 ease-out will-change-[background-color,backdrop-filter,box-shadow] ${
          isScrolled
            ? "bg-[#FBF8F1]/65 backdrop-blur-xl backdrop-saturate-150 border-[#D8BE87]/45 shadow-[0_4px_24px_rgba(92,20,20,0.06)]"
            : "bg-[#FBF8F1]/30 backdrop-blur-lg backdrop-saturate-125 border-[#D8BE87]/25 shadow-none"
        }`}
      >
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-3 group shrink-0">
            <Image src="/logo2.png" width={220} height={220} alt="logo" />
          </Link>

          {/* Right Status & Navigation */}
          <div className="flex items-center gap-3">
            {health && (
              <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 backdrop-blur-md border border-emerald-500/25 px-2.5 py-1 text-[11px] font-medium text-emerald-800 transition-colors duration-300">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                {health.mode.toUpperCase()} • {health.motifs} motif
              </span>
            )}
            {healthOffline && (
              <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[#FBF8F1]/45 backdrop-blur-md border border-[#D8BE87]/35 px-2.5 py-1 text-[11px] font-medium text-zinc-600 transition-colors duration-300">
                <span className="w-1.5 h-1.5 rounded-full bg-zinc-400" />
                API Offline
              </span>
            )}

            <nav className="hidden md:flex items-center gap-4 text-xs font-medium text-zinc-600">
              <Link
                href="/"
                className="text-zinc-900 transition-colors duration-200"
              >
                Pindai
              </Link>
              <Link
                href="/catalog"
                className="hover:text-zinc-900 transition-colors duration-200"
              >
                Katalog
              </Link>
            </nav>

            <Link
              href="/catalog"
              aria-label="Cari Motif"
              className="p-2 text-zinc-500 hover:text-zinc-800 rounded-full hover:bg-[#FBF8F1]/50 transition-all duration-200"
            >
              <Search className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Main Centered Hero Workspace */}
      <main className="max-w-5xl mx-auto px-6 py-10 md:py-14 space-y-6">
        {scanError && (
          <div className="flex items-center gap-2.5 rounded-xl border border-amber-300/60 bg-amber-50/55 backdrop-blur-md px-4 py-3 text-xs text-amber-900 transition-all duration-300">
            <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
            <span>{scanError}</span>
          </div>
        )}

        {/* Always-mounted file & native camera inputs */}
        <input
          id="songket-file-input"
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleImageChange}
          className="sr-only"
        />
        <input
          id="songket-camera-input"
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleImageChange}
          className="sr-only"
        />

        {/* Guided Empty State */}
        {!activeResult && !isScanning && (
          <section
            className={`${GLASS_CARD} rounded-2xl p-8 md:p-12 text-center space-y-8`}
          >
            <div className="mx-auto w-16 h-16 rounded-2xl bg-[#FDF8EE]/55 backdrop-blur-md border border-[#E5C882]/60 flex items-center justify-center shadow-sm">
              <Camera className="w-7 h-7 text-[#9E6F16]" />
            </div>

            <div className="max-w-lg mx-auto space-y-2.5">
              <h1 className="font-display text-3xl md:text-4xl font-semibold tracking-tight text-zinc-900">
                Pindai Motif Songket Anda
              </h1>
              <p className="text-sm text-zinc-600 leading-relaxed">
                Ambil foto kain songket menggunakan kamera atau pilih gambar dari
                perangkat untuk mengidentifikasi motif, filosofi, perkiraan era,
                dan nilai historisnya.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={startCamera}
                disabled={isScanning}
                className="inline-flex items-center gap-2 text-sm font-medium text-white bg-[#3B0D11]/95 hover:bg-[#521318] border border-[#3B0D11] px-6 py-3 rounded-xl transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-lg cursor-pointer disabled:opacity-50 disabled:pointer-events-none"
              >
                <Camera className="w-4 h-4 text-[#E5C16C]" />
                Kamera
              </button>
              <label
                htmlFor="songket-file-input"
                className="inline-flex items-center gap-2 text-sm font-medium text-zinc-800 bg-[#FFFDF8]/50 hover:bg-[#FFFDF8]/80 backdrop-blur-md border border-[#D8BE87]/45 px-6 py-3 rounded-xl transition-all duration-300 ease-out hover:-translate-y-0.5 cursor-pointer"
              >
                <Upload className="w-4 h-4 text-zinc-600" />
                Pilih File Gambar
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-6 border-t border-[#D8BE87]/35 text-left">
              {[
                {
                  step: "01",
                  title: "Arahkan ke motif",
                  desc: "Dekatkan kamera ke pola tenun agar garis dan bentuk geometris terlihat jelas.",
                },
                {
                  step: "02",
                  title: "Cahaya merata",
                  desc: "Hindari bayangan gelap atau pantulan berlebih dari benang emas.",
                },
                {
                  step: "03",
                  title: "Pindai & pelajari",
                  desc: "Dapatkan nama motif, asal daerah, nilai historis, serta fitur Tanya Budaya (RAG).",
                },
              ].map((tip) => (
                <div
                  key={tip.step}
                  className={`${GLASS_SUBCARD} rounded-xl p-4 space-y-1.5 hover:bg-[#FBF8F1]/60 hover:-translate-y-0.5`}
                >
                  <span className="text-[11px] font-semibold tracking-wider text-[#9E6F16]">
                    LANGKAH {tip.step}
                  </span>
                  <h3 className="text-sm font-semibold text-zinc-900">
                    {tip.title}
                  </h3>
                  <p className="text-xs text-zinc-600 leading-relaxed">
                    {tip.desc}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Main Floating Split Card */}
        {(isScanning || activeResult) && (
          <div className={`${GLASS_CARD} rounded-2xl p-6 md:p-8`}>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
              {/* Left Column: Square Thumbnail & Controls */}
              <div className="md:col-span-5 flex flex-col gap-3.5">
                <div className="relative aspect-square rounded-xl overflow-hidden bg-zinc-900/90 border border-[#D8BE87]/40 shadow-sm">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={selectedImage || PLACEHOLDER_IMAGE}
                    alt="Tekstil Songket Terpindai"
                    onError={() => setSelectedImage(PLACEHOLDER_IMAGE)}
                    className={`w-full h-full object-cover transition duration-500 ease-out ${
                      isScanning ? "scale-105 blur-[1px]" : "scale-100"
                    }`}
                  />

                  <div className="absolute top-3 left-3 bg-black/55 backdrop-blur-md text-white text-[11px] font-medium px-2.5 py-1 rounded-md flex items-center gap-1.5 border border-white/15">
                    <Scan className="w-3 h-3 text-[#E5C16C]" />
                    {isScanning ? "Memindai..." : badge.label}
                  </div>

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

                  {isScanning && (
                    <div className="pointer-events-none absolute inset-0 overflow-hidden">
                      <div className="animate-scan-line absolute left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-[#E5C16C] to-transparent shadow-[0_0_16px_4px_rgba(229,193,108,0.65)]" />
                      <div className="absolute inset-x-3 bottom-3 rounded-lg bg-black/65 backdrop-blur-md border border-white/15 px-3 py-2 text-[11px] text-white/90">
                        <p className="font-medium text-[#E5C16C]">
                          {SCAN_STEPS[scanStep]}
                        </p>
                        <div className="mt-1.5 h-1 w-full rounded-full bg-white/15 overflow-hidden">
                          <div
                            className="h-full bg-[#E5C16C] transition-all duration-300 ease-out"
                            style={{
                              width: `${((scanStep + 1) / SCAN_STEPS.length) * 100}%`,
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="absolute top-3 right-3 w-4 h-4 border-t border-r border-white/60" />
                  <div className="absolute bottom-3 left-3 w-4 h-4 border-b border-l border-white/60" />
                  <div className="absolute bottom-3 right-3 w-4 h-4 border-b border-r border-white/60" />
                </div>

                {/* Bottom Upload & Live Camera Control Row */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={startCamera}
                      disabled={isScanning}
                      className="inline-flex items-center gap-2 text-xs font-medium text-white bg-[#3B0D11]/95 hover:bg-[#521318] border border-[#3B0D11] px-3.5 py-2 rounded-lg transition-all duration-200 cursor-pointer disabled:opacity-50 disabled:pointer-events-none"
                    >
                      <Camera className="w-4 h-4 text-[#E5C16C]" />
                      Kamera
                    </button>
                    <label
                      htmlFor="songket-file-input"
                      className={`inline-flex items-center gap-2 text-xs font-medium text-zinc-800 bg-[#FFFDF8]/50 hover:bg-[#FFFDF8]/80 backdrop-blur-md border border-[#D8BE87]/45 px-3.5 py-2 rounded-lg transition-all duration-200 cursor-pointer ${
                        isScanning ? "opacity-50 pointer-events-none" : ""
                      }`}
                    >
                      <Upload className="w-3.5 h-3.5 text-zinc-600" />
                      {isScanning ? "Memproses..." : "Pilih File"}
                    </label>
                  </div>
                  <span className="text-[11px] text-zinc-500">
                    Akurasi: {accuracyLabel}
                  </span>
                </div>
              </div>

              {/* Right Column: Clean Result Breakdown */}
              <div className="md:col-span-7 flex flex-col justify-between space-y-5">
                {!activeResult ? (
                  <div className="space-y-4 py-6">
                    <span className="inline-flex items-center gap-1.5 bg-[#FDF8EE]/60 backdrop-blur-md text-[#9E6F16] border border-[#E5C882]/60 text-xs font-medium px-3 py-1 rounded-full">
                      <Scan className="w-3.5 h-3.5 animate-pulse" />
                      Menganalisis Citra...
                    </span>
                    <h2 className="font-display text-2xl md:text-3xl font-semibold text-zinc-900">
                      {SCAN_STEPS[scanStep]}
                    </h2>
                    <p className="text-sm text-zinc-600">
                      Harap tunggu sebentar, sistem sedang mencocokkan struktur
                      pola songket dengan basis data arsip.
                    </p>
                    <div className="space-y-2.5 pt-2">
                      <div className="h-2.5 w-3/4 rounded-full bg-[#D8BE87]/30 animate-pulse" />
                      <div className="h-2.5 w-full rounded-full bg-[#D8BE87]/25 animate-pulse" />
                      <div className="h-2.5 w-5/6 rounded-full bg-[#D8BE87]/30 animate-pulse" />
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 border text-xs font-medium px-2.5 py-1 rounded-full ${badge.className}`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {activeResult.confidence}% Akurasi
                      </span>
                      <span className="bg-[#FBF8F1]/55 backdrop-blur-md border border-[#D8BE87]/35 text-zinc-700 text-xs font-medium px-3 py-1 rounded-full">
                        {activeResult.category}
                      </span>
                      {typeof activeResult.rawSimilarity === "number" && (
                        <span className="bg-[#FBF8F1]/45 backdrop-blur-md border border-[#D8BE87]/30 text-zinc-600 text-[11px] tabular-nums px-2.5 py-1 rounded-full">
                          Sim: {activeResult.rawSimilarity.toFixed(3)}
                        </span>
                      )}
                      {activeResult.mode && (
                        <span className="bg-[#FBF8F1]/45 backdrop-blur-md border border-[#D8BE87]/30 text-zinc-600 text-[11px] px-2.5 py-1 rounded-full">
                          {activeResult.mode === "clip" ? "CLIP" : "Mode Demo"}
                        </span>
                      )}
                    </div>

                    <div>
                      <h1 className="font-display text-3xl md:text-4xl font-semibold tracking-tight text-zinc-900">
                        {activeResult.motif}
                      </h1>
                      <p className="mt-1.5 text-xs text-zinc-600 flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-zinc-500" />
                        {activeResult.origin}
                        {activeResult.scanId
                          ? ` • Scan #${activeResult.scanId}`
                          : ""}
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <div className="w-full h-1.5 bg-[#D8BE87]/25 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-700 ease-out ${
                            activeResult.status === "not_songket"
                              ? "bg-red-500"
                              : activeResult.status === "low_confidence"
                              ? "bg-amber-500"
                              : "bg-[#B58322]"
                          }`}
                          style={{
                            width: `${Math.min(
                              100,
                              Math.max(0, activeResult.confidence)
                            )}%`,
                          }}
                        />
                      </div>
                    </div>

                    <p className="text-sm leading-relaxed text-zinc-700">
                      {activeResult.description}
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      <div
                        className={`${GLASS_SUBCARD} flex items-start gap-3 rounded-xl p-3.5 hover:bg-[#FBF8F1]/60`}
                      >
                        <Layers className="w-4 h-4 text-[#B58322] mt-0.5 shrink-0" />
                        <div>
                          <p className="text-[11px] font-medium text-zinc-500 uppercase tracking-wider">
                            Teknik Tenun
                          </p>
                          <p className="text-xs font-medium text-zinc-900 mt-0.5">
                            {activeResult.technique}
                          </p>
                        </div>
                      </div>
                      <div
                        className={`${GLASS_SUBCARD} flex items-start gap-3 rounded-xl p-3.5 hover:bg-[#FBF8F1]/60`}
                      >
                        <Sparkles className="w-4 h-4 text-[#B58322] mt-0.5 shrink-0" />
                        <div>
                          <p className="text-[11px] font-medium text-zinc-500 uppercase tracking-wider">
                            Material / Ciri
                          </p>
                          <p className="text-xs font-medium text-zinc-900 mt-0.5 line-clamp-2">
                            {activeResult.material}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#D8BE87]/35">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => setSaved((prev) => !prev)}
                          className={`inline-flex items-center gap-2 text-xs font-medium px-4 py-2 rounded-lg border transition-all duration-200 cursor-pointer ${
                            saved
                              ? "bg-[#FDF8EE]/75 text-[#9E6F16] border-[#E5C882]"
                              : "bg-zinc-900/95 text-white border-zinc-900 hover:bg-zinc-800"
                          }`}
                        >
                          <Bookmark
                            className={`w-3.5 h-3.5 ${
                              saved ? "fill-[#9E6F16]" : ""
                            }`}
                          />
                          {saved ? "Tersimpan" : "Simpan Arsip"}
                        </button>
                        <button
                          type="button"
                          onClick={handleDownloadReport}
                          className="inline-flex items-center gap-2 text-xs font-medium text-zinc-800 bg-[#FFFDF8]/50 hover:bg-[#FFFDF8]/80 backdrop-blur-md border border-[#D8BE87]/45 px-3.5 py-2 rounded-lg transition-all duration-200 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5 text-zinc-600" />
                          Unduh Data
                        </button>
                        <button
                          type="button"
                          onClick={resetScan}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-900 px-2 py-2 transition-colors duration-200 cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          Pindai Ulang
                        </button>
                      </div>

                      {activeResult.id && (
                        <Link
                          href={`/motif/${activeResult.id}`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#9E6F16] hover:text-[#7B5510] transition-colors duration-200"
                        >
                          Detail Motif
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </Link>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Guardrail Warning */}
        {activeResult &&
          (activeResult.status === "not_songket" ||
            activeResult.lowConfidence ||
            activeResult.confidence < 50) && (
            <div
              className={`animate-fade-slide-up flex items-start gap-3 rounded-xl border backdrop-blur-xl px-4 py-3.5 text-xs transition-all duration-300 ${
                activeResult.status === "not_songket"
                  ? "border-red-300/60 bg-red-50/55 text-red-950"
                  : "border-amber-300/60 bg-amber-50/55 text-amber-950"
              }`}
            >
              <ShieldAlert
                className={`w-4 h-4 shrink-0 mt-0.5 ${
                  activeResult.status === "not_songket"
                    ? "text-red-600"
                    : "text-amber-600"
                }`}
              />
              <div className="space-y-0.5">
                <p className="font-semibold">
                  {activeResult.status === "not_songket"
                    ? "Guardrail: Gambar Terdeteksi Bukan Songket"
                    : "Guardrail: Keyakinan Deteksi Rendah"}
                </p>
                <p className="opacity-90 leading-relaxed">
                  Sistem tidak cukup yakin bahwa gambar ini merupakan motif
                  songket yang jelas. Pastikan objek berupa kain songket,
                  dekatkan kamera ke pola motif, dan hindari pantulan cahaya
                  berlebih sebelum memindai ulang.
                </p>
              </div>
            </div>
          )}

        {/* Animated Pattern Analysis & Historical Value Section */}
        {activeResult && (
          <section key={analysisKey} className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Analisa Pola & Nilai Historis
              </h2>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-800 bg-emerald-500/10 backdrop-blur-md border border-emerald-500/25 px-2.5 py-0.5 rounded-full">
                <ShieldCheck className="w-3 h-3" />
                Guardrail Aktif • Referensi Arsip
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div
                className={`animate-fade-slide-up ${GLASS_CARD} rounded-xl p-5 space-y-2 hover:bg-[#FFFDF8]/60 hover:-translate-y-0.5`}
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

              <div
                className={`animate-fade-slide-up ${GLASS_CARD} rounded-xl p-5 space-y-2 hover:bg-[#FFFDF8]/60 hover:-translate-y-0.5`}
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
                <p className="text-[11px] text-zinc-500">
                  Estimasi berdasarkan gaya motif & arsip tradisi tenun (bukan
                  uji karbon laboratorium).
                </p>
              </div>

              <div
                className={`animate-fade-slide-up ${GLASS_CARD} rounded-xl p-5 space-y-2 hover:bg-[#FFFDF8]/60 hover:-translate-y-0.5`}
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

              <div
                className={`animate-fade-slide-up ${GLASS_CARD} rounded-xl p-5 space-y-3 hover:bg-[#FFFDF8]/60 hover:-translate-y-0.5`}
                style={{ animationDelay: "280ms" }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-[#9E6F16]">
                    <Landmark className="w-4 h-4" />
                    <h3 className="text-xs font-semibold uppercase tracking-wider">
                      Nilai Historis
                    </h3>
                  </div>
                  <span className="text-xs font-semibold tabular-nums text-[#9E6F16] bg-[#FDF8EE]/65 border border-[#E5C882]/60 px-2 py-0.5 rounded-full">
                    Indeks {activeResult.valueScore}/100
                  </span>
                </div>
                <div className="w-full h-1.5 bg-[#D8BE87]/25 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#C9A032] to-[#9E6F16] rounded-full transition-all duration-700 ease-out"
                    style={{ width: `${activeResult.valueScore}%` }}
                  />
                </div>
                <p className="text-sm text-zinc-700 leading-relaxed">
                  {activeResult.historicalValue}
                </p>
              </div>
            </div>
          </section>
        )}

        {/* RAG Q&A Section */}
        {activeResult?.id && (
          <section className={`${GLASS_CARD} rounded-2xl p-5 md:p-6 space-y-4`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-[#9E6F16]" />
                <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-800">
                  Tanya Budaya (RAG) — {activeResult.motif}
                </h2>
              </div>
              {askResult && (
                <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[#FBF8F1]/55 border border-[#D8BE87]/35 text-zinc-700">
                  {askResult.mode === "gemini" ? "Gemini RAG" : "Arsip Lokal"}
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {QUICK_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => handleAskSubmit(q)}
                  disabled={askLoading}
                  className="text-[11px] font-medium text-zinc-700 bg-[#FBF8F1]/45 hover:bg-[#FDF8EE]/75 hover:text-[#9E6F16] hover:border-[#E5C882] border border-[#D8BE87]/35 backdrop-blur-md px-3 py-1.5 rounded-full transition-all duration-200 cursor-pointer disabled:opacity-50"
                >
                  {q}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAskSubmit();
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Tanyakan makna, asal daerah, atau ciri visual motif ini..."
                minLength={2}
                maxLength={300}
                className="flex-1 rounded-lg border border-[#D8BE87]/40 bg-[#FFFDF8]/50 backdrop-blur-md px-3.5 py-2 text-sm text-zinc-900 placeholder:text-zinc-500 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-[#C9A032]/40 focus:border-[#C9A032] focus:bg-[#FFFDF8]/75"
              />
              <button
                type="submit"
                disabled={askLoading || question.trim().length < 2}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B0D11]/95 hover:bg-[#521318] text-white text-xs font-medium px-4 py-2 transition-all duration-200 cursor-pointer disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5 text-[#E5C16C]" />
                {askLoading ? "Mencari..." : "Tanya"}
              </button>
            </form>

            {askError && <p className="text-xs text-red-700">{askError}</p>}

            {askResult && (
              <div className="animate-fade-slide-up rounded-xl bg-[#FDF8EE]/55 backdrop-blur-md border border-[#E5C882]/50 p-4 space-y-2">
                <p className="text-sm text-zinc-800 leading-relaxed">
                  {askResult.answer}
                </p>
                {askResult.sources.length > 0 && (
                  <p className="text-[11px] text-zinc-600">
                    Sumber: {askResult.sources.join(", ")}
                  </p>
                )}
              </div>
            )}
          </section>
        )}

        {/* Feedback / Correction Card */}
        {activeResult?.scanId && (
          <section className={`${GLASS_CARD} rounded-2xl p-5 md:p-6 space-y-3`}>
            <div className="flex items-center gap-2">
              <Flag className="w-4 h-4 text-[#9E6F16]" />
              <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-800">
                Koreksi Hasil Pemindaian #{activeResult.scanId}
              </h2>
            </div>
            <form
              onSubmit={handleFeedbackSubmit}
              className="grid grid-cols-1 sm:grid-cols-12 gap-3"
            >
              <select
                value={feedbackMotifId}
                onChange={(e) => setFeedbackMotifId(e.target.value)}
                className="sm:col-span-4 rounded-lg border border-[#D8BE87]/40 bg-[#FFFDF8]/50 backdrop-blur-md px-3 py-2 text-xs text-zinc-800 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-[#C9A032]/40 focus:bg-[#FFFDF8]/75"
              >
                <option value="">-- Pilih motif yang benar --</option>
                {catalogMotifs.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={feedbackNote}
                onChange={(e) => setFeedbackNote(e.target.value)}
                maxLength={300}
                placeholder="Catatan tambahan (opsional)..."
                className="sm:col-span-6 rounded-lg border border-[#D8BE87]/40 bg-[#FFFDF8]/50 backdrop-blur-md px-3 py-2 text-xs text-zinc-800 placeholder:text-zinc-500 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-[#C9A032]/40 focus:bg-[#FFFDF8]/75"
              />
              <button
                type="submit"
                disabled={feedbackSaving}
                className="sm:col-span-2 rounded-lg bg-zinc-900/95 hover:bg-zinc-800 text-white text-xs font-medium px-3 py-2 transition-all duration-200 cursor-pointer disabled:opacity-50"
              >
                {feedbackSaving ? "Menyimpan..." : "Kirim"}
              </button>
            </form>
            {feedbackMessage && (
              <p className="text-xs text-emerald-800">{feedbackMessage}</p>
            )}
          </section>
        )}

        {/* Related Motifs Section */}
        {activeResult && activeResult.related.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Kemungkinan & Motif Terkait
              </h2>
              <Link
                href="/catalog"
                className="text-xs font-medium text-zinc-600 hover:text-zinc-900 transition-colors duration-200"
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
                    className={`text-left rounded-xl border backdrop-blur-xl p-4 transition-all duration-300 ease-out cursor-pointer hover:-translate-y-0.5 ${
                      isSelected
                        ? "bg-[#FDF8EE]/65 border-[#E5C882] shadow-[0_8px_24px_rgba(181,131,34,0.12)]"
                        : "bg-[#FFFDF8]/40 border-[#D8BE87]/35 hover:bg-[#FFFDF8]/60 hover:border-[#D8BE87]/65 hover:shadow-[0_8px_24px_rgba(92,20,20,0.06)]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-zinc-900">
                        {item.name}
                      </span>
                      <span className="text-xs font-medium tabular-nums text-[#9E6F16] bg-[#FDF8EE]/70 border border-[#E5C882]/60 px-2 py-0.5 rounded-full">
                        {item.score}%
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-600 mt-1">
                      {item.category}
                    </p>
                    <p className="text-xs text-zinc-700 mt-2 line-clamp-2">
                      {item.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Scan History Section */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <History className="w-3.5 h-3.5 text-zinc-500" />
              <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Riwayat Pemindaian (SQLite)
              </h2>
            </div>
            <button
              type="button"
              onClick={refreshHistory}
              disabled={historyLoading}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-900 transition-colors duration-200 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${historyLoading ? "animate-spin" : ""}`}
              />
              Muat Ulang
            </button>
          </div>

          {history.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#D8BE87]/55 bg-[#FFFDF8]/35 backdrop-blur-lg px-4 py-6 text-center text-xs text-zinc-600 transition-all duration-300">
              Belum ada riwayat pemindaian tersimpan di server.
            </div>
          ) : (
            <div
              className={`${GLASS_CARD} rounded-xl divide-y divide-[#D8BE87]/25 overflow-hidden`}
            >
              {history.map((item) => {
                const st = statusBadge(item.status);
                return (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs hover:bg-[#FFFDF8]/35 transition-colors duration-200"
                  >
                    <div className="space-y-0.5">
                      <p className="font-medium text-zinc-900">
                        #{item.id} •{" "}
                        {item.predicted_motif_name || "Tidak teridentifikasi"}
                      </p>
                      <p className="text-[11px] text-zinc-500">
                        {new Date(item.created_at).toLocaleString("id-ID")} •{" "}
                        {item.mode.toUpperCase()} • Sim:{" "}
                        {item.raw_similarity.toFixed(3)}
                        {item.corrected_motif_id
                          ? ` • Koreksi: ${item.corrected_motif_id}`
                          : ""}
                        {item.feedback_note ? ` (“${item.feedback_note}”)` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="tabular-nums font-medium text-zinc-700">
                        {Math.round(item.confidence * 100)}%
                      </span>
                      <span
                        className={`border px-2 py-0.5 rounded-full text-[11px] font-medium ${st.className}`}
                      >
                        {st.label}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Live Camera Capture Modal */}
      {isCameraOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 transition-opacity duration-300"
          role="dialog"
          aria-modal="true"
          aria-label="Kamera Pemindai Songket"
        >
          <div className="w-full max-w-lg overflow-hidden rounded-2xl bg-zinc-950/95 border border-white/15 shadow-2xl">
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
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors duration-200 cursor-pointer"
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
                {cameraError ||
                  "Pastikan pencahayaan merata dan pola terlihat jelas."}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={stopCamera}
                  className="text-xs font-medium text-zinc-300 hover:text-white px-3 py-2 rounded-lg transition-colors duration-200 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={capturePhoto}
                  className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-950 bg-[#E5C16C] hover:bg-[#d8b35e] px-4 py-2 rounded-lg transition-colors duration-200 cursor-pointer"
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