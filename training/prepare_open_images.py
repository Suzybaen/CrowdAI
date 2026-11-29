"""Download Human head boxes from Open Images V7 and export a YOLO dataset."""

from __future__ import annotations

import argparse
from pathlib import Path

import fiftyone as fo
import fiftyone.zoo as foz


CLASS_NAME = "Human head"


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=Path("data/open-images-human-head"))
    parser.add_argument("--max-train-samples", type=int, default=None,
                        help="Limit training images for a small first run; omit for all available data.")
    parser.add_argument("--max-validation-samples", type=int, default=None)
    args = parser.parse_args()

    args.output.mkdir(parents=True, exist_ok=True)
    for split, max_samples in (
        ("train", args.max_train_samples),
        ("validation", args.max_validation_samples),
    ):
        dataset = foz.load_zoo_dataset(
            "open-images-v7",
            split=split,
            label_types=["detections"],
            classes=[CLASS_NAME],
            only_matching=True,
            max_samples=max_samples,
            dataset_name=f"crowdguard-open-images-head-{split}",
        )
        dataset.export(
            export_dir=str(args.output),
            dataset_type=fo.types.YOLOv5Dataset,
            label_field="ground_truth",
            classes=[CLASS_NAME],
            split=split,
        )
        print(f"Exported {len(dataset)} {split} images to {args.output}")

    yaml_path = args.output / "dataset.yaml"
    yaml_path.write_text(
        "path: .\ntrain: images/train\nval: images/validation\nnames:\n  0: human_head\n",
        encoding="utf-8",
    )
    print(f"Dataset config: {yaml_path}")


if __name__ == "__main__":
    main()
