"""Motif classifier for SongketLens.

Modes:
  * MOCK (default): deterministic scores so the frontend/API work end-to-end
    before reference photos are loaded.
  * CLIP (USE_CLIP=1): compares the uploaded image's CLIP embedding against
    mean embeddings of reference photos in backend/reference/<motif-id>/.
    Returns both softmax probability (`score`) and raw cosine similarity
    (`raw_similarity`) so non-songket images can be rejected.
"""
import hashlib
import io
import os
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps, UnidentifiedImageError

REFERENCE_DIR = Path(__file__).parent / "data" / "reference"
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
USE_CLIP = os.getenv("USE_CLIP") == "1"

_clip = None  # lazy-loaded: (model, preprocess, refs)


def load_image(image_bytes: bytes) -> Image.Image:
    try:
        img = Image.open(io.BytesIO(image_bytes))
        img = ImageOps.exif_transpose(img)  # fix phone orientation
        img = img.convert("RGB")
        img.thumbnail((1024, 1024))
        img = ImageOps.autocontrast(img, cutoff=1)  # mild glare/lighting normalization
        return img
    except (UnidentifiedImageError, OSError) as exc:
        raise ValueError("Gambar tidak valid atau rusak") from exc


def _softmax(x: np.ndarray, temperature: float = 1.0) -> np.ndarray:
    x = x / temperature
    e = np.exp(x - x.max())
    return e / e.sum()


def _mock_predict(image_bytes: bytes, motif_ids: list[str]) -> list[dict]:
    seed = int(hashlib.sha256(image_bytes).hexdigest(), 16) % (2**32)
    rng = np.random.default_rng(seed)
    logits = rng.normal(size=len(motif_ids)) * 2.0
    probs = _softmax(logits)
    ranked = sorted(zip(motif_ids, probs), key=lambda t: -t[1])
    return [
            {"id": mid, "score": float(p), "raw_similarity": round(0.30 + float(p) * 0.5, 4)}
        for mid, p in ranked
    ]


def _list_reference_images(motif_dir: Path) -> list[Path]:
    if not motif_dir.exists():
        return []
    return sorted(
            p for p in motif_dir.iterdir()
        if p.is_file() and p.suffix.lower() in ALLOWED_EXTENSIONS
    )


def _load_clip(motif_ids: list[str]):
    global _clip
    if _clip is not None:
        return _clip

    import open_clip
    import torch

    model, _, preprocess = open_clip.create_model_and_transforms(
            "ViT-B-32", pretrained="laion2b_s34b_b79k"
    )
    model.eval()

    refs: dict[str, np.ndarray] = {}
    for mid in motif_ids:
        files = _list_reference_images(REFERENCE_DIR / mid)
        if not files:
            continue
        with torch.no_grad():
            embs = [
                    model.encode_image(preprocess(load_image(f.read_bytes())).unsqueeze(0))
                for f in files
            ]
            mean_emb = torch.cat(embs).mean(0)
            refs[mid] = (mean_emb / mean_emb.norm()).numpy()

    if not refs:
        raise RuntimeError(
                f"USE_CLIP=1 aktif, tetapi tidak ada foto referensi valid di {REFERENCE_DIR}"
        )

    _clip = (model, preprocess, refs)
    return _clip


def _clip_predict(img: Image.Image, motif_ids: list[str]) -> list[dict]:
    import torch

    model, preprocess, refs = _load_clip(motif_ids)
    with torch.no_grad():
        q = model.encode_image(preprocess(img).unsqueeze(0))[0]
        q = (q / q.norm()).numpy()

    ids = list(refs.keys())
    raw_sims = np.array([float(q @ refs[i]) for i in ids])
    probs = _softmax(raw_sims, temperature=0.05)

    results = [
            {"id": mid, "score": float(p), "raw_similarity": float(s)}
        for mid, p, s in zip(ids, probs, raw_sims)
    ]
    results.sort(key=lambda r: -r["score"])
    return results


def predict(image_bytes: bytes, motif_ids: list[str]) -> list[dict]:
    img = load_image(image_bytes)  # decode & validate once
    if USE_CLIP:
        return _clip_predict(img, motif_ids)
    return _mock_predict(image_bytes, motif_ids)
