import Link from "next/link";
import { MapPin } from "lucide-react";
import { getMotifImage, type Motif } from "@/lib/api";

export default function MotifCard({ motif }: { motif: Motif }) {
  const imageUrl = getMotifImage(motif.id);

  return (
    <Link
      href={`/motif/${motif.id}`}
      className="group block overflow-hidden rounded-2xl border border-[#E6D7BA] bg-[#FFFDF8]/90 backdrop-blur-sm shadow-[0_4px_20px_rgba(92,20,20,0.04)] transition hover:border-[#C9A032] hover:shadow-md"
    >
      <div className="relative h-44 w-full overflow-hidden bg-maroon-100">
        {imageUrl ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={imageUrl}
            alt={motif.name}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center font-display text-3xl text-maroon-600">
            {motif.name.charAt(0)}
          </div>
        )}
      </div>
      <div className="p-4">
        <h3 className="font-display text-lg font-semibold text-zinc-900 group-hover:text-[#9E6F16] transition">
          {motif.name}
        </h3>
        <p className="mt-1 line-clamp-2 text-sm text-zinc-600">{motif.short_meaning}</p>
        <p className="mt-2.5 flex items-center gap-1 text-xs text-zinc-500">
          <MapPin size={12} className="text-[#B58322]" /> {motif.region.split(",")[0]}
        </p>
      </div>
    </Link>
  );
}
