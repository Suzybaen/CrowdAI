import argparse, os, time
from datetime import datetime
import cv2

ap = argparse.ArgumentParser()
ap.add_argument("--source", required=True, help="RTSP URL or video file")
ap.add_argument("--out", default="frames/home_test")
ap.add_argument("--every", type=float, default=2.0, help="seconds between saved frames")
ap.add_argument("--max", type=int, default=500, help="stop after this many frames")
ap.add_argument("--min-motion", type=float, default=0.0,
                help="skip near-identical frames (try 2.0; 0 = save all)")
a = ap.parse_args()

os.makedirs(a.out, exist_ok=True)
is_live = a.source.lower().startswith("rtsp")
cap = cv2.VideoCapture(a.source)
fps = cap.get(cv2.CAP_PROP_FPS) or 15
step = max(1, int(a.every * fps))
prefix = datetime.now().strftime("%Y%m%d_%H%M%S")
saved, idx, fails, prev = 0, 0, 0, None

while saved < a.max:
    ok, frame = cap.read()
    if not ok:
        if not is_live:
            break
        fails += 1
        if fails > 10:
            print("Stream lost, stopping.")
            break
        time.sleep(2)
        cap.release()
        cap = cv2.VideoCapture(a.source)
        continue
    fails = 0
    idx += 1
    if idx % step:
        continue
    if a.min_motion > 0:
        small = cv2.cvtColor(cv2.resize(frame, (160, 90)), cv2.COLOR_BGR2GRAY)
        if prev is not None and cv2.absdiff(small, prev).mean() < a.min_motion:
            continue
        prev = small
    cv2.imwrite(os.path.join(a.out, f"{prefix}_{saved:05d}.jpg"), frame,
                [cv2.IMWRITE_JPEG_QUALITY, 95])
    saved += 1
    if saved % 25 == 0:
        print(f"saved {saved}")

cap.release()
print(f"Done. {saved} frames in {a.out}")