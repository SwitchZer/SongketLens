import Link from "next/link";
import { MapPin } from "lucide-react";
import type { Motif } from "@/lib/api";

export default function MotifCard({ motif }: { motif: Motif }) {
  return (
    <Link
      href={`/motif/${motif.id}`}
      className="block rounded-2xl border border-gold-300 bg-white p-4 shadow-sm transition hover:shadow-md"
    >
      <div className="mb-3 flex h-28 items-center justify-center rounded-xl bg-maroon-100 font-display text-3xl text-maroon-600">
        {motif.name.charAt(0)}
      </div>
      <h3 className="font-display text-lg text-maroon-700">{motif.name}</h3>
      <p className="mt-1 line-clamp-2 text-sm text-stone-600">{motif.short_meaning}</p>
      <p className="mt-2 flex items-center gap-1 text-xs text-stone-500">
        <MapPin size={12} /> {motif.region.split(",")[0]}
      </p>
    </Link>
  );
}
