import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MapPin } from "lucide-react";
import { getMotif } from "@/lib/api";

export const dynamic = "force-dynamic";

export default async function MotifPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const motif = await getMotif(id);
  if (!motif) notFound();

  return (
    <div className="max-w-3xl mx-auto px-6 py-10 space-y-6">
      <Link href="/catalog" className="flex items-center gap-1 text-sm text-stone-500 hover:text-maroon-700">
        <ArrowLeft size={14} /> Katalog
      </Link>

      <header>
        <h1 className="font-display text-4xl text-maroon-700">{motif.name}</h1>
        <p className="text-stone-500">Nama lokal: {motif.local_name}</p>
        <p className="mt-1 flex items-center gap-1 text-sm text-stone-600">
          <MapPin size={14} /> {motif.region}
        </p>
      </header>

      <section className="rounded-2xl border border-gold-300 bg-white p-5">
        <h2 className="mb-1 font-semibold text-maroon-700">Arti singkat</h2>
        <p className="text-stone-700">{motif.short_meaning}</p>
      </section>

      <section className="rounded-2xl border border-gold-300 bg-white p-5">
        <h2 className="mb-1 font-semibold text-maroon-700">Filosofi</h2>
        <p className="leading-relaxed text-stone-700">{motif.philosophy}</p>
      </section>

      <section className="rounded-2xl border border-gold-300 bg-white p-5">
        <h2 className="mb-1 font-semibold text-maroon-700">Ciri visual</h2>
        <p className="text-stone-700">{motif.visual_cues}</p>
      </section>
    </div>
  );
}
