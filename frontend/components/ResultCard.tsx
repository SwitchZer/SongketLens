import Link from "next/link";
import { AlertTriangle, MapPin, Store } from "lucide-react";
import type { ScanResult } from "@/lib/api";
import ConfidenceBar from "./ConfidenceBar";

export default function ResultCard({ result }: { result: ScanResult }) {
  const { motif, confidence, low_confidence, top3, mode } = result;
  if (!motif) {
    return (
      <article className="overflow-hidden rounded-2xl border border-red-200 bg-white p-5 shadow">
        <p className="flex items-start gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-800">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          Gambar tidak terdeteksi sebagai motif songket. Coba foto lebih dekat dengan cahaya merata.
        </p>
      </article>
    );
  }
  return (
    <article className="overflow-hidden rounded-2xl border border-gold-300 bg-white shadow">
      <header className="bg-maroon-700 px-5 py-4 text-white">
        <p className="text-xs uppercase tracking-widest text-gold-300">Motif terdeteksi</p>
        <h2 className="font-display text-2xl">{motif.name}</h2>
        <p className="flex items-center gap-1 text-sm text-maroon-100">
          <MapPin size={14} /> {motif.region}
        </p>
      </header>

      <div className="space-y-5 p-5">
        {low_confidence && (
          <p className="flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
            <AlertTriangle size={16} className="mt-0.5 shrink-0" />
            Keyakinan rendah. Coba foto lebih dekat dengan cahaya merata, atau lihat alternatif di bawah.
          </p>
        )}

        <section>
          <h3 className="mb-1 font-semibold text-maroon-700">Filosofi</h3>
          <p className="text-sm leading-relaxed text-stone-700">{motif.philosophy}</p>
        </section>

        <section className="space-y-3">
          <h3 className="font-semibold text-maroon-700">Kemungkinan motif</h3>
          {top3.map((t, i) => (
            <ConfidenceBar key={t.id} label={t.name} score={t.score} highlight={i === 0} />
          ))}
          <p className="text-xs text-stone-400">
            Keyakinan teratas {Math.round(confidence * 100)}%
            {mode === "mock" && " · mode demo (belum memakai model nyata)"}
          </p>
        </section>

        <div className="flex flex-col gap-2 sm:flex-row">
          <Link
            href={`/motif/${motif.id}`}
            className="rounded-xl bg-gold-500 px-4 py-2 text-center font-medium text-white hover:bg-gold-600"
          >
            Pelajari motif ini
          </Link>
          <Link
            href="/catalog"
            className="flex items-center justify-center gap-2 rounded-xl border border-maroon-600 px-4 py-2 text-maroon-700 hover:bg-maroon-50"
          >
            <Store size={16} /> Dukung perajin songket lokal
          </Link>
        </div>
      </div>
    </article>
  );
}
