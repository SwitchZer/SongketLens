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
    clip_score: float,
    clip_status: str,
) -> dict:
    """Independent Gemini Vision verification + open-ended description + score adjustment.

    Returns:
      {
            "is_songket": bool,
        "best_id": str | None,
        "explanation": str,
        "adjusted_score": float,
        "vision_mode": "gemini_vision" | "local_fallback"
      }
    """
    top_motif = candidates[0]
    default_is_songket = clip_status != "not_songket"
    if not default_is_songket:
        fallback_text = "Foto tidak terdeteksi sebagai songket (mode offline)."
    elif clip_status == "low_confidence":
        fallback_text = (
                f"Keyakinan rendah (mode offline). Kandidat terdekat: "
            f"{top_motif.get('local_name') or top_motif['name']}."
        )
    else:
        fallback_text = _fallback_explanation(top_motif)

    default_result = {
            "is_songket": default_is_songket,
        "best_id": top_motif["id"] if default_is_songket else None,
        "explanation": fallback_text,
        "adjusted_score": round(clip_score, 4),
        "vision_mode": "local_fallback",
    }

    if not GEMINI_API_KEY:
        return default_result

    candidate_lines = "\n".join(
            f"- id: {m['id']} | nama: {m['name']} ({m.get('local_name', m['name'])}) | "
        f"ciri visual: {m.get('visual_cues', '-')}"
        for m in candidates
    )

    prompt = (
            "Kamu adalah sistem verifikasi visual untuk SongketLens (pengenal motif songket Minangkabau).\n"
        "Amati foto ini secara jujur dan bebas—jangan asal membenarkan tebakan model sebelumnya.\n\n"
        "Kandidat terdekat dari model CLIP:\n"
        f"{candidate_lines}\n\n"
        "Tugasmu:\n"
        "1. Tentukan `is_songket` (true jika foto benar-benar memperlihatkan kain tenun songket, "
        "false jika ini foto orang, benda, layar, makanan, batik/kain lain, atau tidak jelas).\n"
        "2. Tulis `explanation` (1-2 kalimat alami, Bahasa Indonesia) yang menggambarkan apa yang "
        "benar-benar kamu lihat di foto. Contoh jika bukan songket: "
        "\"Foto ini terlihat seperti potret seseorang di dalam ruangan, bukan kain songket.\" "
        "Contoh jika songket: sebutkan bentuk geometris spesifik yang terlihat.\n"
        "3. Jika `is_songket` true, pilih `best_id` dari daftar kandidat di atas yang paling cocok "
        "(atau null jika bukan songket).\n"
        "4. Beri `vision_confidence` (angka 0.0 sampai 1.0) seberapa yakin kamu terhadap penilaianmu.\n\n"
        "Balas HANYA JSON valid tanpa markdown:\n"
        '{"is_songket": true/false, "best_id": "<id atau null>", '
        '"vision_confidence": 0.0, "explanation": "<1-2 kalimat>"}'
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

        is_songket = bool(parsed.get("is_songket", default_is_songket))
        explanation = (parsed.get("explanation") or "").strip()
        if not explanation:
            return default_result

        try:
            v_conf = max(0.0, min(1.0, float(parsed.get("vision_confidence", clip_score))))
        except (TypeError, ValueError):
            v_conf = clip_score

        valid_ids = {m["id"] for m in candidates}
        best_id = parsed.get("best_id")

        if not is_songket:
            # Penalize final score strongly when Vision confirms it is NOT songket
            adjusted = round(min(clip_score * 0.2, 1.0 - v_conf), 4)
            return {
                    "is_songket": False,
                "best_id": None,
                "explanation": explanation,
                "adjusted_score": max(0.0, adjusted),
                "vision_mode": "gemini_vision",
            }

        if best_id not in valid_ids:
            best_id = top_motif["id"]

        # Blend CLIP score (40%) + Gemini Vision confidence (60%)
        adjusted = round(0.4 * clip_score + 0.6 * v_conf, 4)
        return {
                "is_songket": True,
            "best_id": best_id,
            "explanation": explanation,
            "adjusted_score": adjusted,
            "vision_mode": "gemini_vision",
        }
    except Exception:
        pass

    return default_result
