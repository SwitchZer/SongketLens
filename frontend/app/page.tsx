import Link from "next/link";
import { Camera, BookOpen, HeartHandshake } from "lucide-react";

export default function Home() {
  return (
    <div className="space-y-10 text-center">
      <section className="space-y-4 pt-6">
        <h1 className="font-display text-4xl text-maroon-700">
          Kenali motif songket Minang dalam sekali foto
        </h1>
        <p className="mx-auto max-w-xl text-stone-600">
          Arahkan kamera ke kain songket, dan SongketLens menampilkan nama motif,
          daerah asal, dan makna filosofisnya.
        </p>
        <Link
          href="/scan"
          className="inline-flex items-center gap-2 rounded-xl bg-maroon-700 px-6 py-3 font-medium text-white shadow hover:bg-maroon-800"
        >
          <Camera size={18} /> Mulai memindai
        </Link>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {[
          { icon: Camera, t: "Pindai instan", d: "Foto dari kamera, hasil dalam hitungan detik." },
          { icon: BookOpen, t: "Edukasi budaya", d: "Makna dan filosofi di balik setiap motif." },
          { icon: HeartHandshake, t: "Dukung perajin", d: "Mengenalkan songket lokal kepada lebih banyak orang." },
        ].map(({ icon: Icon, t, d }) => (
          <div key={t} className="rounded-2xl border border-gold-300 bg-white p-5">
            <Icon className="mx-auto mb-2 text-gold-500" />
            <h3 className="font-semibold text-maroon-700">{t}</h3>
            <p className="mt-1 text-sm text-stone-600">{d}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
