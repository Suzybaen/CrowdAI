import os, glob
import numpy as np
import h5py
import scipy.io as io
import scipy.spatial
from scipy.ndimage import gaussian_filter
from PIL import Image

def generate_density_map(img_shape, points, adaptive=True, fixed_sigma=15.0):
    density = np.zeros(img_shape, dtype=np.float32)
    if len(points) == 0:
        return density
    if adaptive and len(points) > 3:
        tree = scipy.spatial.KDTree(points, leafsize=2048)
        distances, _ = tree.query(points, k=4)
    for i, pt in enumerate(points):
        pt2d = np.zeros(img_shape, dtype=np.float32)
        x = min(int(pt[1]), img_shape[0] - 1)
        y = min(int(pt[0]), img_shape[1] - 1)
        if x < 0 or y < 0:
            continue
        pt2d[x, y] = 1.0
        if adaptive and len(points) > 3:
            sigma = max((distances[i][1] + distances[i][2] + distances[i][3]) * 0.1, 1.0)
        else:
            sigma = fixed_sigma
        density += gaussian_filter(pt2d, sigma, mode="constant")
    return density

def process_split(part_dir, adaptive):
    img_dir = os.path.join(part_dir, "images")
    gt_dir = os.path.join(part_dir, "ground-truth")
    out_dir = os.path.join(part_dir, "density_maps")
    os.makedirs(out_dir, exist_ok=True)

    img_paths = sorted(glob.glob(os.path.join(img_dir, "*.jpg")))
    for i, img_path in enumerate(img_paths):
        name = os.path.splitext(os.path.basename(img_path))[0]
        gt_path = os.path.join(gt_dir, f"GT_{name}.mat")
        if not os.path.exists(gt_path):
            print("missing gt for", name)
            continue
        mat = io.loadmat(gt_path)
        points = mat["image_info"][0, 0][0, 0][0]  # Nx2 (x, y)
        img = Image.open(img_path).convert("RGB")
        w, h = img.size
        density = generate_density_map((h, w), points, adaptive=adaptive)
        out_path = os.path.join(out_dir, name + ".h5")
        with h5py.File(out_path, "w") as f:
            f.create_dataset("density", data=density)
        if (i + 1) % 50 == 0:
            print(f"{i+1}/{len(img_paths)} done")
    print(f"Done: {out_dir} ({len(img_paths)} processed)")

if __name__ == "__main__":
    base = "C:/AI/Cr/datasets/archive/ShanghaiTech"
    process_split(os.path.join(base, "part_B/train_data"), adaptive=False)
    process_split(os.path.join(base, "part_B/test_data"), adaptive=False)
    process_split(os.path.join(base, "part_A/train_data"), adaptive=True)
    process_split(os.path.join(base, "part_A/test_data"), adaptive=True)