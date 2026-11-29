import os, glob
import numpy as np
import h5py
import torch
import torch.nn as nn
import torch.optim as optim
from torch.utils.data import Dataset, DataLoader
import torchvision.transforms as T
from PIL import Image
from csrnet import CSRNet

class CrowdDataset(Dataset):
    def __init__(self, img_dir, density_dir):
        self.img_paths = sorted(glob.glob(os.path.join(img_dir, "*.jpg")))
        self.density_dir = density_dir
        self.transform = T.Compose([
            T.ToTensor(),
            T.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
        ])

    def __len__(self):
        return len(self.img_paths)

    def __getitem__(self, idx):
        img_path = self.img_paths[idx]
        name = os.path.splitext(os.path.basename(img_path))[0]
        density_path = os.path.join(self.density_dir, name + ".h5")
        img = Image.open(img_path).convert("RGB")
        with h5py.File(density_path, "r") as f:
            density = f["density"][:]

        w, h = img.size
        new_w, new_h = w - w % 8, h - h % 8
        img = img.crop((0, 0, new_w, new_h))
        density = density[:new_h, :new_w]

        img = self.transform(img)
        density = density.reshape(new_h // 8, 8, new_w // 8, 8).sum(axis=(1, 3))
        density = torch.from_numpy(density).unsqueeze(0).float()
        return img, density

def run_epoch(model, loader, device, optimizer=None, criterion=None):
    train_mode = optimizer is not None
    model.train() if train_mode else model.eval()
    total_loss, mae, mse = 0.0, 0.0, 0.0
    ctx = torch.enable_grad() if train_mode else torch.no_grad()
    with ctx:
        for imgs, gts in loader:
            imgs, gts = imgs.to(device), gts.to(device)
            out = model(imgs)
            if train_mode:
                loss = criterion(out, gts)
                optimizer.zero_grad()
                loss.backward()
                torch.nn.utils.clip_grad_norm_(model.parameters(), max_norm=5.0)
                optimizer.step()
                total_loss += loss.item()
            mae += abs(out.sum().item() - gts.sum().item())
            mse += (out.sum().item() - gts.sum().item()) ** 2
    n = len(loader)
    return (total_loss / n if train_mode else None), mae / n, (mse / n) ** 0.5

if __name__ == "__main__":
    device = "cuda" if torch.cuda.is_available() else "cpu"
    print("Using device:", device)
    base = "C:/AI/Cr/datasets/archive/ShanghaiTech/part_A"
    train_ds = CrowdDataset(f"{base}/train_data/images", f"{base}/train_data/density_maps")
    test_ds = CrowdDataset(f"{base}/test_data/images", f"{base}/test_data/density_maps")
    train_loader = DataLoader(train_ds, batch_size=1, shuffle=True, num_workers=2)
    test_loader = DataLoader(test_ds, batch_size=1, shuffle=False, num_workers=2)

    model = CSRNet().to(device)
    criterion = nn.MSELoss(reduction="sum")
    optimizer = optim.Adam(model.parameters(), lr=5e-6)

    best_mae = float("inf")
    for epoch in range(50):
        train_loss, _, _ = run_epoch(model, train_loader, device, optimizer, criterion)
        _, val_mae, val_mse = run_epoch(model, test_loader, device)
        print(f"Epoch {epoch+1}: loss={train_loss:.2f} val_MAE={val_mae:.2f} val_RMSE={val_mse:.2f}")
        if val_mae < best_mae:
            best_mae = val_mae
            torch.save(model.state_dict(), "C:/AI/Cr/training/csrnet_partA_best.pth")
    print("Best MAE:", best_mae)