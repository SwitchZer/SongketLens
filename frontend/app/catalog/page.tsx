import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getMotifs } from "@/lib/api";
import MotifCard from "@/components/MotifCard";

export const dynamic = "force-dynamic";

export default async function CatalogPage() {
  const motifs = await getMotifs();
  return (
    <div className="max-w-5xl mx-auto px-6 py-10 space-y-6">
      <Link href="/" className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-900">
        <ArrowLeft size={14} /> Kembali ke Pemindai
      </Link>
      <header>
        <h1 className="font-display text-3xl text-maroon-700">Katalog motif</h1>
        <p className="text-stone-600">Jelajahi motif songket Minangkabau dan maknanya.</p>
      </header>
      <div className="grid gap-4 sm:grid-cols-2">
        {motifs.map((m) => (
          <MotifCard key={m.id} motif={m} />
        ))}
      </div>
    </div>
  );
}
