"""Group unlabeled songket images into visual clusters using CLIP + K-Means.

Usage:
    pip install scikit-learn
    python cluster_images.py --input data/unsorted --output data/clustered --clusters 5
"""
import argparse
import csv
import shutil
from pathlib import Path

import numpy as np
import open_clip
import torch
from PIL import Image, ImageOps, UnidentifiedImageError
from sklearn.cluster import KMeans

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}


def load_image(path: Path) -> Image.Image:
    img = Image.open(path)
    img = ImageOps.exif_transpose(img).convert("RGB")
    img.thumbnail((1024, 1024))
    return ImageOps.autocontrast(img, cutoff=1)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", default="data/unsorted", help="Folder with unlabeled images")
    parser.add_argument("--output", default="data/clustered", help="Output folder for clusters")
    parser.add_argument("--clusters", type=int, default=5, help="Number of visual clusters (K)")
    args = parser.parse_args()

    input_dir = Path(args.input)
    output_dir = Path(args.output)
    files = sorted(
            p for p in input_dir.rglob("*")
        if p.is_file() and p.suffix.lower() in ALLOWED_EXTENSIONS
    )
    if not files:
        raise SystemExit(f"No valid images found in {input_dir}")

    k = min(args.clusters, len(files))
    print(f"Found {len(files)} images. Loading CLIP ViT-B-32...")

    model, _, preprocess = open_clip.create_model_and_transforms(
            "ViT-B-32", pretrained="laion2b_s34b_b79k"
    )
    model.eval()

    valid_files: list[Path] = []
    embeddings: list[np.ndarray] = []

    with torch.no_grad():
        for i, path in enumerate(files, start=1):
            try:
                img = load_image(path)
                tensor = preprocess(img).unsqueeze(0)
                emb = model.encode_image(tensor)[0]
                emb = (emb / emb.norm()).cpu().numpy()
                embeddings.append(emb)
                valid_files.append(path)
            except (UnidentifiedImageError, OSError) as exc:
                print(f"Skipping unreadable file {path.name}: {exc}")
            if i % 25 == 0 or i == len(files):
                print(f"Encoded {i}/{len(files)}")

    X = np.vstack(embeddings)
    labels = KMeans(n_clusters=k, random_state=42, n_init=10).fit_predict(X)

    output_dir.mkdir(parents=True, exist_ok=True)
    summary_rows = []
    counts = {}

    for path, label in zip(valid_files, labels):
        cluster_name = f"cluster_{label}"
        cluster_dir = output_dir / cluster_name
        cluster_dir.mkdir(parents=True, exist_ok=True)

        # Avoid overwriting if different subfolders share filenames
        dest = cluster_dir / path.name
        counter = 1
        while dest.exists():
            dest = cluster_dir / f"{path.stem}_{counter}{path.suffix}"
            counter += 1

        shutil.copy2(path, dest)
        counts[cluster_name] = counts.get(cluster_name, 0) + 1
        summary_rows.append([str(path), cluster_name, dest.name])

    summary_path = output_dir / "cluster_summary.csv"
    with summary_path.open("w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow(["original_path", "cluster", "copied_filename"])
        writer.writerows(summary_rows)

    print("\nDone! Cluster counts:")
    for cname in sorted(counts):
        print(f"  {cname}: {counts[cname]} images")
    print(f"Summary saved to: {summary_path}")


if __name__ == "__main__":
    main()
