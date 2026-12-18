"use client";

import { useState } from "react";
import { Camera, Loader2, RotateCcw } from "lucide-react";
import { scanImage, shrinkImage, type ScanResult } from "@/lib/api";
import ResultCard from "@/components/ResultCard";

export default function ScanPage() {
  const [preview, setPreview] = useState<string | null>(null);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setResult(null);
    setPreview(URL.createObjectURL(file));
    setLoading(true);
    try {
      const small = await shrinkImage(file);
      setResult(await scanImage(small));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan");
    } finally {
      setLoading(false);
      e.target.value = ""; // allow re-selecting the same photo
    }
  }

  function reset() {
    setPreview(null);
    setResult(null);
    setError(null);
  }

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl text-maroon-700">Pindai songket</h1>

      {!preview && (
        <label className="flex cursor-pointer flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-gold-400 bg-white p-10 text-center hover:bg-gold-300/10">
          <Camera size={40} className="text-gold-500" />
          <span className="font-medium text-maroon-700">Ambil foto atau pilih gambar</span>
          <span className="text-sm text-stone-500">
            Dekatkan kamera ke motif, cahaya merata, hindari pantulan benang emas.
          </span>
          {/* capture="environment" opens the rear camera on phones, no HTTPS needed */}
          <input
            type="file"
            accept="image/*"
            capture="environment"
            onChange={onFile}
            className="hidden"
          />
        </label>
      )}

      {preview && (
        <div className="space-y-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview} alt="Foto songket" className="max-h-72 w-full rounded-2xl object-cover" />

          {loading && (
            <p className="flex items-center justify-center gap-2 text-stone-600">
              <Loader2 className="animate-spin" size={18} /> Menganalisis motif...
            </p>
          )}
          {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          {result && <ResultCard result={result} />}

          {!loading && (
            <button
              onClick={reset}
              className="mx-auto flex items-center gap-2 rounded-xl border border-stone-300 px-4 py-2 text-stone-600 hover:bg-white"
            >
              <RotateCcw size={16} /> Pindai lagi
            </button>
          )}
        </div>
      )}
    </div>
  );
}
