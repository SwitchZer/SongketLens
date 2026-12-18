export type Motif = {
  id: string;
  name: string;
  local_name: string;
  region: string;
  short_meaning: string;
  philosophy: string;
  visual_cues: string;
  image: string;
  status: string;
};

export type ScanResult = {
  motif: Motif;
  confidence: number;
  low_confidence: boolean;
  top3: { id: string; name: string; score: number }[];
  mode: "mock" | "clip";
};

// Browser calls go through the Next.js rewrite (/api -> FastAPI).
export async function scanImage(file: File): Promise<ScanResult> {
  const body = new FormData();
  body.append("file", file);
  const res = await fetch("/api/scan", { method: "POST", body });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Gagal memindai gambar");
  }
  return res.json();
}

// Server components call FastAPI directly.
const BACKEND = process.env.BACKEND_URL || "http://127.0.0.1:8000";

export async function getMotifs(): Promise<Motif[]> {
  const res = await fetch(`${BACKEND}/motifs`, { cache: "no-store" });
  if (!res.ok) throw new Error("Gagal memuat katalog");
  return res.json();
}

export async function getMotif(id: string): Promise<Motif | null> {
  const res = await fetch(`${BACKEND}/motifs/${id}`, { cache: "no-store" });
  if (!res.ok) return null;
  return res.json();
}

// Shrink big phone photos before upload (faster on venue Wi-Fi).
export async function shrinkImage(file: File, maxSide = 1280): Promise<File> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob>((resolve) =>
    canvas.toBlob((b) => resolve(b!), "image/jpeg", 0.85)
  );
  return new File([blob], "scan.jpg", { type: "image/jpeg" });
}
