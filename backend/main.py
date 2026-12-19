import json
import os
from pathlib import Path

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

import classifier

DATA_FILE = Path(__file__).parent / "data" / "motifs.json"
MOTIFS = {m["id"]: m for m in json.loads(DATA_FILE.read_text(encoding="utf-8"))}

MAX_UPLOAD_BYTES = 10 * 1024 * 1024
LOW_CONFIDENCE = float(os.getenv("LOW_CONFIDENCE", "0.35"))
MIN_SIMILARITY = float(os.getenv("MIN_SIMILARITY", "0.24"))

raw_origins = os.getenv("CORS_ORIGINS", "*")
ALLOWED_ORIGINS = ["*"] if raw_origins.strip() == "*" else [o.strip() for o in raw_origins.split(",")]

app = FastAPI(title="SongketLens API", version="0.2.0")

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

    return {
            "status": status,
        "motif": None if is_not_songket else MOTIFS[best["id"]],
        "confidence": round(best["score"], 4),
        "raw_similarity": raw_sim,
        "low_confidence": is_low_conf or is_not_songket,
        "top3": top3,
        "mode": "clip" if classifier.USE_CLIP else "mock",
    }
