export type Motif = {
  id: string;
  name: string;
  local_name: string;
  region: string;
  short_meaning: string;
  philosophy: string;
  visual_cues: string;
  traditional_usage?: string;
  sources?: string[];
  image: string;
  status: string;
};

export type HealthResponse = {
  status: string;
  motifs: number;
  mode: "mock" | "clip";
  min_similarity: number;
  low_confidence: number;
};

export type ScanStatus = "matched" | "low_confidence" | "not_songket";

export type ScanResult = {
  scan_id: number;
  status: ScanStatus;
  motif: Motif | null;
  confidence: number;
  raw_similarity: number;
  low_confidence: boolean;
  top3: { id: string; name: string; score: number; raw_similarity: number }[];
  mode: "mock" | "clip";
};

export type AskResponse = {
  motif_id: string;
  answer: string;
  mode: "gemini" | "local_fallback";
  sources: string[];
};

export type ScanHistoryItem = {
  id: number;
  created_at: string;
  status: ScanStatus;
  predicted_motif_id: string | null;
  predicted_motif_name: string | null;
  confidence: number;
  raw_similarity: number;
  mode: "mock" | "clip";
  corrected_motif_id: string | null;
  feedback_note: string | null;
};

export type FeedbackPayload = {
  corrected_motif_id?: string | null;
  note?: string | null;
};

// Browser calls go through the Next.js rewrite (/api -> FastAPI).
export async function getHealth(): Promise<HealthResponse> {
  const res = await fetch("/api/health", { cache: "no-store" });
  if (!res.ok) throw new Error("Backend tidak merespons");
  return res.json();
}

export async function getMotifsClient(): Promise<Motif[]> {
  const res = await fetch("/api/motifs", { cache: "no-store" });
  if (!res.ok) throw new Error("Gagal memuat daftar motif");
  return res.json();
}

export async function getMotifClient(id: string): Promise<Motif | null> {
  const res = await fetch(`/api/motifs/${encodeURIComponent(id)}`, { cache: "no-store" });
  if (!res.ok) return null;
  return res.json();
}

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

export async function askMotif(motifId: string, question: string): Promise<AskResponse> {
  const res = await fetch(`/api/motifs/${encodeURIComponent(motifId)}/ask`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Gagal mengajukan pertanyaan");
  }
  return res.json();
}

export async function getHistory(limit = 20): Promise<ScanHistoryItem[]> {
  const res = await fetch(`/api/history?limit=${limit}`, { cache: "no-store" });
  if (!res.ok) throw new Error("Gagal memuat riwayat pemindaian");
  return res.json();
}

export async function submitFeedback(
  scanId: number,
  payload: FeedbackPayload
): Promise<ScanHistoryItem> {
  const res = await fetch(`/api/scan/${scanId}/feedback`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Gagal mengirim koreksi");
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

// Map backend motif IDs to image files located in frontend/public/
const MOTIF_IMAGE_MAP: Record<string, string> = {
  "pucuk-rebung": "/Pucuk%20Rebung.jpg",
  "itik-pulang-patang": "/itikpp.jpg",
  "saik-kalamai": "/Saik%20Kalamai.jpg",
  "kaluak-paku": "/Kaluak%20Paku.jpg",
  "tampuk-manggis": "/Tampuk%20Manggis.jpg",
  "batang-pinang": "/Batang%20Pinang.jpg",
  "bungo-lado": "/Bungo%20Lado.jpg",
  "bungo-padi": "/Bungo%20Padi.jpg",
  "daun-bodi": "/Daun%20Bodi.jpg",
  "daun-lado": "/Daun%20Lado.png",
  "ramo-ramo": "/Ramo%20Ramo.jpg",
};

export function getMotifImage(motifId: string): string | null {
  return MOTIF_IMAGE_MAP[motifId] || null;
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
