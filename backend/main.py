import json
from pathlib import Path

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

import classifier

DATA_FILE = Path(__file__).parent / "data" / "motifs.json"
MOTIFS = {m["id"]: m for m in json.loads(DATA_FILE.read_text(encoding="utf-8"))}

MAX_UPLOAD_BYTES = 10 * 1024 * 1024
LOW_CONFIDENCE = 0.35

app = FastAPI(title="SongketLens API", version="0.1.0")

# Wide open for hackathon use. Tighten before any real deployment.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health():
    return {"status": "ok", "motifs": len(MOTIFS), "clip": classifier.USE_CLIP}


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
    except Exception:
        raise HTTPException(400, "Gambar tidak dapat dibaca")

    top3 = [
        {"id": r["id"], "name": MOTIFS[r["id"]]["name"], "score": round(r["score"], 4)}
        for r in ranked[:3]
    ]
    best = ranked[0]
    return {
        "motif": MOTIFS[best["id"]],
        "confidence": round(best["score"], 4),
        "low_confidence": best["score"] < LOW_CONFIDENCE,
        "top3": top3,
        "mode": "clip" if classifier.USE_CLIP else "mock",
    }
