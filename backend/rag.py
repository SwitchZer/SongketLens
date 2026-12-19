"""Grounded cultural Q&A (Stage 2 RAG) for SongketLens.

Uses Gemini (google-genai) when GEMINI_API_KEY is set, strictly grounded in the
verified motif record from motifs.json. Falls back to local field matching when
no API key is configured or the network fails during a live demo.
"""
import os
import re
import json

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

def _fallback_explanation(motif: dict) -> str:
    cues = motif.get("visual_cues", "")
    name = motif.get("local_name") or motif["name"]
    return f"Prediksi ini didasarkan pada kemiripan pola dengan ciri khas {name}: {cues}".strip()


def explain_scan(
        image_bytes: bytes,
    mime_type: str,
    candidates: list[dict],
    status: str,
) -> dict:
    """Ask Gemini Vision to inspect the photo against CLIP's top-3 candidates.

    Returns:
      {
            "best_id": str,
        "explanation": str,
        "vision_mode": "gemini_vision" | "local_fallback"
      }
    """
    top_motif = candidates[0]
    default_result = {
            "best_id": top_motif["id"],
        "explanation": _fallback_explanation(top_motif),
        "vision_mode": "local_fallback",
    }

    if not GEMINI_API_KEY or status == "not_songket":
        return default_result

    candidate_lines = "\n".join(
            f"- id: {m['id']} | nama: {m['name']} ({m.get('local_name', m['name'])}) | "
        f"ciri visual: {m.get('visual_cues', '-')}"
        for m in candidates
    )

    prompt = (
            "Kamu adalah pakar motif songket Minangkabau untuk aplikasi SongketLens.\n"
        "Model visi (CLIP) telah mengusulkan kandidat motif berikut:\n"
        f"{candidate_lines}\n\n"
        "Amati foto kain songket ini dengan teliti. Pilih SATU `id` kandidat di atas "
        "yang paling sesuai dengan bentuk geometris yang benar-benar terlihat di foto, "
        "lalu tulis penjelasan singkat (1-2 kalimat, Bahasa Indonesia) yang menyebut ciri "
        "visual konkret yang terlihat (misalnya segitiga runcing, belah ketupat, zigzag, "
        "spiral, atau bunga berkelopak). Jika kain memuat lebih dari satu motif, sebutkan "
        "motif paling dominan.\n\n"
        'Balas HANYA dalam JSON valid tanpa markdown:\n'
        '{"best_id": "<id kandidat>", "explanation": "<1-2 kalimat>"}'
    )

    try:
        from google import genai
        from google.genai import types

        client = genai.Client(api_key=GEMINI_API_KEY)
        response = client.models.generate_content(
                model=GEMINI_MODEL,
            contents=[
                    types.Part.from_bytes(
                        data=image_bytes,
                    mime_type=mime_type or "image/jpeg",
                ),
                prompt,
            ],
        )
        raw = (response.text or "").strip()
        raw = raw.removeprefix("```json").removeprefix("```").removesuffix("```").strip()
        parsed = json.loads(raw)

        valid_ids = {m["id"] for m in candidates}
        best_id = parsed.get("best_id")
        explanation = (parsed.get("explanation") or "").strip()
        if best_id in valid_ids and explanation:
            return {
                    "best_id": best_id,
                "explanation": explanation,
                "vision_mode": "gemini_vision",
            }
    except Exception:
        pass

    return default_result
