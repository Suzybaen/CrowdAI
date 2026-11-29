"""Fine tune a YOLO detector on the exported Open Images Human head subset."""

from __future__ import annotations

import argparse
from pathlib import Path

from ultralytics import YOLO


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", type=Path, default=Path("data/open-images-human-head/dataset.yaml"))
    parser.add_argument("--weights", default="yolov8n.pt", help="Ultralytics pretrained checkpoint.")
    parser.add_argument("--epochs", type=int, default=50)
    parser.add_argument("--imgsz", type=int, default=640)
    parser.add_argument("--batch", type=int, default=16)
    parser.add_argument("--device", default=None, help="For example: 0 for CUDA or cpu.")
    args = parser.parse_args()

    if not args.data.is_file():
        raise SystemExit(f"Dataset config not found: {args.data}. Run prepare_open_images.py first.")

    model = YOLO(args.weights)
    model.train(
        data=str(args.data.resolve()),
        epochs=args.epochs,
        imgsz=args.imgsz,
        batch=args.batch,
        device=args.device,
        project="runs/head-detection",
        name="open-images-yolov8n",
    )


if __name__ == "__main__":
    main()
