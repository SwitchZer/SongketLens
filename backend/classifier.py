"""Motif classifier.

Two modes:
  * MOCK (default): deterministic fake scores so the whole app works end-to-end
    on day one, before any reference images or models exist.
  * CLIP: set USE_CLIP=1 and put reference photos in backend/reference/<motif-id>/*.jpg.
    The query photo is embedded and compared (cosine similarity) with the mean
    embedding of each motif's reference photos.

Both modes return the same shape: a list of {"id", "score"} sorted high to low.
"""
import hashlib
import io
import os
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps

REFERENCE_DIR = Path(__file__).parent / "reference"
USE_CLIP = os.getenv("USE_CLIP") == "1"

_clip = None  # lazy-loaded (model, preprocess, ref_embeddings)


def load_image(image_bytes: bytes) -> Image.Image:
    img = Image.open(io.BytesIO(image_bytes))
    img = ImageOps.exif_transpose(img)  # fix phone rotation
    img = img.convert("RGB")
    img.thumbnail((1024, 1024))
    return img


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
    return [{"id": mid, "score": float(p)} for mid, p in ranked]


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
    refs = {}
    for mid in motif_ids:
        files = sorted((REFERENCE_DIR / mid).glob("*.*")) if (REFERENCE_DIR / mid).exists() else []
        if not files:
            continue
        with torch.no_grad():
            embs = [
                model.encode_image(preprocess(load_image(f.read_bytes())).unsqueeze(0))
                for f in files
            ]
            e = torch.cat(embs).mean(0)
            refs[mid] = (e / e.norm()).numpy()
    _clip = (model, preprocess, refs)
    return _clip


def _clip_predict(image_bytes: bytes, motif_ids: list[str]) -> list[dict]:
    import torch

    model, preprocess, refs = _load_clip(motif_ids)
    if not refs:
        return _mock_predict(image_bytes, motif_ids)
    with torch.no_grad():
        q = model.encode_image(preprocess(load_image(image_bytes)).unsqueeze(0))[0]
        q = (q / q.norm()).numpy()
    ids = list(refs.keys())
    sims = np.array([float(q @ refs[i]) for i in ids])
    probs = _softmax(sims, temperature=0.05)
    ranked = sorted(zip(ids, probs), key=lambda t: -t[1])
    return [{"id": mid, "score": float(p)} for mid, p in ranked]


def predict(image_bytes: bytes, motif_ids: list[str]) -> list[dict]:
    load_image(image_bytes)  # raises if not a valid image
    if USE_CLIP:
        return _clip_predict(image_bytes, motif_ids)
    return _mock_predict(image_bytes, motif_ids)
