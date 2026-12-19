"""Evaluate CLIP classifier on held_out_test/ and not_songket/ folders.

Usage:
    USE_CLIP=1 python evaluate.py
"""
import os
from pathlib import Path
import classifier

ALLOWED = {".jpg", ".jpeg", ".png", ".webp"}
TEST_DIR = Path(__file__).parent / "data" / "held_out_test"
NEG_DIR = Path(__file__).parent / "data" / "not_songket"
MIN_SIMILARITY = float(os.getenv("MIN_SIMILARITY", "0.24"))


def main():
    if not classifier.USE_CLIP:
        raise SystemExit("Run with USE_CLIP=1 python evaluate.py")

    motif_dirs = sorted(p for p in (Path(__file__).parent / "data" / "reference").iterdir() if p.is_dir())
    motif_ids = [p.name for p in motif_dirs]
    print(f"Loaded reference classes ({len(motif_ids)}): {motif_ids}\n")

    total = top1 = top3 = 0
    for cls_dir in sorted(p for p in TEST_DIR.iterdir() if p.is_dir()):
        true_id = cls_dir.name
        if true_id not in motif_ids:
            continue
        for img_path in sorted(cls_dir.iterdir()):
            if img_path.suffix.lower() not in ALLOWED:
                continue
            ranked = classifier.predict(img_path.read_bytes(), motif_ids)
            preds = [r["id"] for r in ranked[:3]]
            raw_sim = ranked[0]["raw_similarity"]
            hit1 = preds[0] == true_id
            hit3 = true_id in preds
            total += 1
            top1 += int(hit1)
            top3 += int(hit3)
            print(f"[TEST] {true_id}/{img_path.name} -> {preds[0]} (score={ranked[0]['score']:.3f}, sim={raw_sim:.3f}) {'OK' if hit1 else 'MISS'}")

    if total:
        print(f"\nHeld-out Top-1 Accuracy: {top1}/{total} ({top1/total:.1%})")
        print(f"Held-out Top-3 Accuracy: {top3}/{total} ({top3/total:.1%})")

    if NEG_DIR.exists():
        neg_total = rejected = 0
        for img_path in sorted(NEG_DIR.iterdir()):
            if img_path.suffix.lower() not in ALLOWED:
                continue
            ranked = classifier.predict(img_path.read_bytes(), motif_ids)
            raw_sim = ranked[0]["raw_similarity"]
            is_rej = raw_sim < MIN_SIMILARITY
            neg_total += 1
            rejected += int(is_rej)
            print(f"[NEG]  {img_path.name} -> max_sim={raw_sim:.3f} {'REJECTED' if is_rej else 'FALSE_ACCEPT'}")
        if neg_total:
            print(f"\nNon-Songket Rejection Rate (MIN_SIMILARITY={MIN_SIMILARITY}): {rejected}/{neg_total} ({rejected/neg_total:.1%})")


if __name__ == "__main__":
    main()
