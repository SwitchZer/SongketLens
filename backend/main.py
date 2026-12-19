import json
import os
from pathlib import Path

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from dotenv import load_dotenv
load_dotenv()

import db
import classifier

from pydantic import BaseModel, Field
import rag

DATA_FILE = Path(__file__).parent / "data" / "motifs.json"
MOTIFS = {m["id"]: m for m in json.loads(DATA_FILE.read_text(encoding="utf-8"))}

MAX_UPLOAD_BYTES = 10 * 1024 * 1024
LOW_CONFIDENCE = float(os.getenv("LOW_CONFIDENCE", "0.35"))
MIN_SIMILARITY = float(os.getenv("MIN_SIMILARITY", "0.24"))

raw_origins = os.getenv("CORS_ORIGINS", "*")
ALLOWED_ORIGINS = ["*"] if raw_origins.strip() == "*" else [o.strip() for o in raw_origins.split(",")]

app = FastAPI(title="SongketLens API", version="0.2.0")

db.init_db()

app.add_middleware(
        CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health():
    return {
            "status": "ok",
        "motifs": len(MOTIFS),
        "mode": "clip" if classifier.USE_CLIP else "mock",
        "min_similarity": MIN_SIMILARITY,
        "low_confidence": LOW_CONFIDENCE,
    }


@app.get("/motifs")
def list_motifs():
    return list(MOTIFS.values())


@app.get("/motifs/{motif_id}")
def get_motif(motif_id: str):
    motif = MOTIFS.get(motif_id)
    if not motif:
        raise HTTPException(404, "Motif tidak ditemukan")
    return motif


@app.post("/scan")
async def scan(file: UploadFile = File(...)):
    if not (file.content_type or "").startswith("image/"):
        raise HTTPException(400, "File harus berupa gambar")

    data = await file.read()
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(413, "Gambar terlalu besar (maks 10 MB)")

    try:
        ranked = classifier.predict(data, list(MOTIFS.keys()))
    except ValueError as exc:
        raise HTTPException(400, str(exc))
    except RuntimeError as exc:
        raise HTTPException(500, str(exc))

    best = ranked[0]
    raw_sim = round(best["raw_similarity"], 4)
    is_not_songket = classifier.USE_CLIP and raw_sim < MIN_SIMILARITY
    is_low_conf = best["score"] < LOW_CONFIDENCE

    if is_not_songket:
        status = "not_songket"
    elif is_low_conf:
        status = "low_confidence"
    else:
        status = "matched"

    top3 = [
            {
                "id": r["id"],
            "name": MOTIFS[r["id"]]["name"],
            "score": round(r["score"], 4),
            "raw_similarity": round(r["raw_similarity"], 4),
        }
        for r in ranked[:3]
    ]

    candidate_motifs = [MOTIFS[r["id"]] for r in ranked[:3]]
    vision_result = rag.explain_scan(
            image_bytes=data,
        mime_type=file.content_type or "image/jpeg",
        candidates=candidate_motifs,
        clip_score=best["score"],
        clip_status=status,
    )

    final_score = vision_result["adjusted_score"]
    is_not_songket = not vision_result["is_songket"]
    is_low_conf = final_score < LOW_CONFIDENCE

    if is_not_songket:
        final_status = "not_songket"
    elif is_low_conf:
        final_status = "low_confidence"
    else:
        final_status = "matched"

    matched_motif = None if is_not_songket else MOTIFS[vision_result["best_id"]]
    scan_id = db.save_scan(
            status=final_status,
        predicted_motif_id=matched_motif["id"] if matched_motif else None,
        predicted_motif_name=matched_motif["name"] if matched_motif else None,
        confidence=final_score,
        raw_similarity=raw_sim,
        mode="clip+gemini_vision" if vision_result["vision_mode"] == "gemini_vision" else ("clip" if classifier.USE_CLIP else "mock"),
    )

    return {
            "scan_id": scan_id,
        "status": final_status,
        "motif": matched_motif,
        "confidence": final_score,
        "clip_confidence": round(best["score"], 4),
        "raw_similarity": raw_sim,
        "low_confidence": is_low_conf or is_not_songket,
        "top3": top3,
        "visual_explanation": vision_result["explanation"],
        "vision_mode": vision_result["vision_mode"],
        "mode": "clip" if classifier.USE_CLIP else "mock",
    }

class AskRequest(BaseModel):
    question: str = Field(..., min_length=2, max_length=300)


@app.post("/motifs/{motif_id}/ask")
def ask_motif(motif_id: str, payload: AskRequest):
    motif = MOTIFS.get(motif_id)
    if not motif:
        raise HTTPException(404, "Motif tidak ditemukan")
    return rag.answer_question(motif, payload.question.strip())

class FeedbackRequest(BaseModel):
    corrected_motif_id: str | None = None
    note: str | None = Field(default=None, max_length=300)


@app.get("/history")
def get_history(limit: int = 20):
    return db.list_scans(limit=limit)


@app.post("/scan/{scan_id}/feedback")
def submit_feedback(scan_id: int, payload: FeedbackRequest):
    if payload.corrected_motif_id and payload.corrected_motif_id not in MOTIFS:
        raise HTTPException(400, "corrected_motif_id tidak valid")
    updated = db.save_feedback(
            scan_id=scan_id,
        corrected_motif_id=payload.corrected_motif_id,
        note=(payload.note or "").strip() or None,
    )
    if not updated:
        raise HTTPException(404, "Scan tidak ditemukan")
    return updated
