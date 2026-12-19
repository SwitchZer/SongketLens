"""Enhance and upscale songket dataset images in color, grayscale, or black & white.

Usage:
    pip install opencv-python-headless pillow
    python enhance_images.py --input data/unsorted --output data/enhanced_color --scale 2 --mode color
    python enhance_images.py --input data/unsorted --output data/enhanced_gray --scale 2 --mode gray
    python enhance_images.py --input data/unsorted --output data/enhanced_bw --scale 2 --mode bw
"""
import argparse
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageFilter, ImageOps, UnidentifiedImageError

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}


def enhance_image(path: Path, scale: int, mode: str) -> Image.Image:
    img = Image.open(path)
    img = ImageOps.exif_transpose(img).convert("RGB")

    if scale > 1:
        new_size = (img.width * scale, img.height * scale)
        img = img.resize(new_size, Image.Resampling.LANCZOS)

    clahe = cv2.createCLAHE(clipLimit=2.5, tileGridSize=(8, 8))

    if mode == "color":
        # Apply CLAHE only to lightness (L) so gold threads pop without distorting colors
        lab = cv2.cvtColor(np.array(img), cv2.COLOR_RGB2LAB)
        l, a, b = cv2.split(lab)
        l = clahe.apply(l)
        merged = cv2.cvtColor(cv2.merge((l, a, b)), cv2.COLOR_LAB2RGB)
        result = Image.fromarray(merged)
    else:
        gray = np.array(img.convert("L"))
        enhanced_gray = clahe.apply(gray)
        if mode == "bw":
            out = cv2.adaptiveThreshold(
                    enhanced_gray, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
                cv2.THRESH_BINARY, 21, 5
            )
            result = Image.fromarray(out).convert("RGB")
        else:
            result = Image.fromarray(enhanced_gray).convert("RGB")

    return result.filter(ImageFilter.UnsharpMask(radius=1.2, percent=120, threshold=3))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", default="data/unsorted")
    parser.add_argument("--output", default="data/enhanced")
    parser.add_argument("--scale", type=int, default=2, help="Upscale factor (1 = no resize)")
    parser.add_argument(
            "--mode",
        choices=["color", "gray", "bw"],
        default="color",
        help="color = LAB contrast boost, gray = soft grayscale, bw = strict black & white",
    )
    args = parser.parse_args()

    in_dir, out_dir = Path(args.input), Path(args.output)
    files = sorted(
            p for p in in_dir.rglob("*")
        if p.is_file() and p.suffix.lower() in ALLOWED_EXTENSIONS
    )
    if not files:
        raise SystemExit(f"No valid images found in {in_dir}")

    for i, path in enumerate(files, start=1):
        try:
            rel = path.relative_to(in_dir)
            dest = out_dir / rel
            dest.parent.mkdir(parents=True, exist_ok=True)
            img = enhance_image(path, args.scale, args.mode)
            img.save(dest, quality=95)
        except (UnidentifiedImageError, OSError) as exc:
            print(f"Skipping {path.name}: {exc}")
        if i % 25 == 0 or i == len(files):
            print(f"Processed {i}/{len(files)}")

    print(f"Done! Saved to {out_dir}")


if __name__ == "__main__":
    main()
