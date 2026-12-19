"""Grounded cultural Q&A (Stage 2 RAG) for SongketLens.

Uses Gemini (google-genai) when GEMINI_API_KEY is set, strictly grounded in the
verified motif record from motifs.json. Falls back to local field matching when
no API key is configured or the network fails during a live demo.
"""
import os
import re

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")

_FIELD_KEYWORDS = {
        "region": ["asal", "daerah", "kota", "wilayah", "pandai sikek", "silungkang", "mana"],
    "short_meaning": ["arti singkat", "singkat", "intinya", "ringkas"],
    "philosophy": ["filosofi", "makna", "arti", "melambangkan", "pesan", "nilai", "pepatah"],
    "visual_cues": ["ciri", "bentuk", "pola", "visual", "terlihat", "membedakan", "beda", "gambar", "motifnya"],
    "traditional_usage": ["acara", "dipakai", "digunakan", "fungsi", "upacara", "pakaian", "adat", "kapan"],
    "local_name": ["nama minang", "bahasa minang", "lokal", "sebutan"],
}


def _build_context(motif: dict) -> str:
    fields = [
            ("Nama", motif.get("name")),
        ("Nama Lokal (Minang)", motif.get("local_name")),
        ("Asal Daerah", motif.get("region")),
        ("Makna Singkat", motif.get("short_meaning")),
        ("Filosofi", motif.get("philosophy")),
        ("Ciri Visual", motif.get("visual_cues")),
        ("Penggunaan Tradisional", motif.get("traditional_usage")),
        ("Status Verifikasi", motif.get("status")),
    ]
    return "\n".join(f"- {label}: {val}" for label, val in fields if val)


def _local_fallback(motif: dict, question: str) -> str:
    q = question.lower()
    matched_fields = []
    for field, keywords in _FIELD_KEYWORDS.items():
        if motif.get(field) and any(re.search(rf"\b{re.escape(kw)}\b", q) for kw in keywords):
            matched_fields.append(field)

    if not matched_fields:
        return (
                f"Berdasarkan data terverifikasi untuk motif {motif['name']} "
            f"({motif.get('local_name', motif['name'])}): "
            f"{motif.get('short_meaning', '')} "
            f"{motif.get('philosophy', '')}"
        ).strip()

    parts = []
    labels = {
            "local_name": "Nama lokal",
        "region": "Asal daerah",
        "short_meaning": "Makna singkat",
        "philosophy": "Filosofi",
        "visual_cues": "Ciri visual",
        "traditional_usage": "Penggunaan tradisional",
    }
    for f in matched_fields:
        parts.append(f"{labels[f]}: {motif[f]}")
    return " ".join(parts)


def answer_question(motif: dict, question: str) -> dict:
    context = _build_context(motif)
    sources = motif.get("sources", ["backend/data/motifs.json"])

    if GEMINI_API_KEY:
        try:
            from google import genai

            client = genai.Client(api_key=GEMINI_API_KEY)
            prompt = (
                    "Kamu adalah asisten literasi budaya Minangkabau untuk aplikasi SongketLens.\n"
                "Jawab pertanyaan pengguna HANYA berdasarkan data referensi motif di bawah ini "
                "dalam Bahasa Indonesia yang singkat, jelas, dan mudah dipahami (maksimal 3-4 kalimat).\n"
                "Jika informasi tidak tersedia di data referensi, katakan dengan jujur bahwa "
                "data tersebut belum terverifikasi dan jangan mengarang.\n\n"
                f"Data Motif:\n{context}\n\n"
                f"Pertanyaan: {question}\n"
                "Jawaban:"
            )
            response = client.models.generate_content(
                    model=GEMINI_MODEL,
                contents=prompt,
            )
            text = (response.text or "").strip()
            if text:
                return {
                        "motif_id": motif["id"],
                    "answer": text,
                    "mode": "gemini",
                    "sources": sources,
                }
        except Exception:
            # Graceful fallback so live demo stays up even if Wi-Fi/API fails
            pass

    return {
            "motif_id": motif["id"],
        "answer": _local_fallback(motif, question),
        "mode": "local_fallback",
        "sources": sources,
    }
