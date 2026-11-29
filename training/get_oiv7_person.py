import fiftyone as fo
import fiftyone.zoo as foz
from fiftyone import ViewField as F

EXPORT_DIR = "datasets/oiv7_person"

for split, n in [("train", 5000), ("validation", 1000)]:
    ds = foz.load_zoo_dataset(
        "open-images-v7",
        split=split,
        label_types=["detections"],
        classes=["Person"],
        max_samples=n,
        dataset_name=f"oiv7-person-{split}",
    )

    # keep only individual Person boxes (drop "group of" boxes)
    view = ds.filter_labels(
        "ground_truth",
        (F("label") == "Person") & (F("IsGroupOf") == False),
    )

    view.export(
        export_dir=EXPORT_DIR,
        dataset_type=fo.types.YOLOv5Dataset,
        label_field="ground_truth",
        split="val" if split == "validation" else "train",
        classes=["Person"],
    )

print("Done. Dataset at", EXPORT_DIR)