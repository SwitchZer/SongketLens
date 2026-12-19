"""Augment minority motif folders inside backend/data/reference/ up to a target count.

Usage:
    python augment_minority.py --ref data/reference --target 12
"""
import argparse
import random
from pathlib import Path

from PIL import Image, ImageEnhance, ImageOps

ALLOWED = {".jpg", ".jpeg", ".png", ".webp"}


def random_augment(img: Image.Image, rng: random.Random) -> Image.Image:
    out = img.copy()

    if rng.random() < 0.5:
        out = ImageOps.mirror(out)

    # Small rotation (keep background neutral/edge-safe with slight crop)
    angle = rng.uniform(-8, 8)
    out = out.rotate(angle, resample=Image.Resampling.BICUBIC, expand=False)

    # Slight zoom crop (86%–96%) to simulate varied phone distance
    w, h = out.size
    crop_ratio = rng.uniform(0.86, 0.96)
    cw, ch = int(w * crop_ratio), int(h * crop_ratio)
    left = rng.randint(0, max(0, w - cw))
    top = rng.randint(0, max(0, h - ch))
    out = out.crop((left, top, left + cw, top + ch)).resize((w, h), Image.Resampling.LANCZOS)

    # Simulate varied indoor/daylight glare on gold thread
    out = ImageEnhance.Brightness(out).enhance(rng.uniform(0.82, 1.18))
    out = ImageEnhance.Contrast(out).enhance(rng.uniform(0.85, 1.20))
    out = ImageEnhance.Color(out).enhance(rng.uniform(0.85, 1.15))
    return out


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--ref", default="data/reference")
    parser.add_argument("--target", type=int, default=12, help="Minimum images per motif")
    args = parser.parse_args()

    ref_dir = Path(args.ref)
    rng = random.Random(42)

    for motif_dir in sorted(p for p in ref_dir.iterdir() if p.is_dir()):
        # Only augment from original (non-aug) images
        originals = sorted(
                p for p in motif_dir.iterdir()
            if p.is_file() and p.suffix.lower() in ALLOWED and not p.stem.startswith("aug_")
        )
        existing_total = sum(
                1 for p in motif_dir.iterdir()
            if p.is_file() and p.suffix.lower() in ALLOWED
        )
        if not originals or existing_total >= args.target:
            print(f"[SKIP] {motif_dir.name}: {existing_total} images")
            continue

        needed = args.target - existing_total
        for i in range(needed):
            src = originals[i % len(originals)]
            img = ImageOps.exif_transpose(Image.open(src)).convert("RGB")
            aug = random_augment(img, rng)
            dest = motif_dir / f"aug_{motif_dir.name}_{i+1:03d}.jpg"
            aug.save(dest, quality=92)
        print(f"[AUG]  {motif_dir.name}: {existing_total} -> {args.target} (+{needed})")


if __name__ == "__main__":
    main()
