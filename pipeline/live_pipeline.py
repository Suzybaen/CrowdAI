"""
live_pipeline.py -- CrowdGuard AI end-to-end orchestrator, per camera/zone.

ARCHITECTURE: one zone = one camera's whole frame (per team clarification
-- "venue zones" in the capstone doc means physical camera locations,
not a sub-grid within one frame). This script processes ONE camera's
video source and reports that zone's risk + motion tiers per frame. To
cover a whole venue, run one instance of this per camera, and combine
their outputs with spatial_risk.aggregate_venue_risk() (worst-case zone
wins) -- not done inside this script yet, since we only have footage
from one camera to test against so far.

Reads frames from a video source (a downloaded CCTV clip file works
identically to a live RTSP stream -- cv2.VideoCapture takes either one
as --source unchanged) and runs every module on each frame, in order:
  1. YOLOv8x head detection + ByteTrack tracking
  2. CSRNet density estimation (same preprocessing as predict_csrnet.py)
  3. fusion.py       -- decision-level YOLO+CSRNet count fusion (whole frame)
  4. spatial_risk.py -- capacity-aware risk tier for this zone/camera
  5. motion_anomaly.py -- optical flow + track-velocity motion tier,
     for this zone/camera (single MotionZoneBaseline instance)

Usage:
  python live_pipeline.py --source path/to/clip.mp4 ^
      --yolo-weights yolo/best.pt ^
      --csrnet-weights csrnet_local_finetuned_best.pth ^
      --zone-config venues/gate_a.json ^
      --save-video out_annotated.mp4
"""

import argparse

import cv2
import torch
import torchvision.transforms as transforms
from PIL import Image
from ultralytics import YOLO

from csrnet import CSRNet
import fusion
import spatial_risk
import motion_anomaly
import evacuation


CSRNET_TRANSFORM = transforms.Compose([
    transforms.ToTensor(),
    transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
])

RISK_COLORS = {
    "Low": (80, 200, 80),
    "Moderate": (0, 220, 255),
    "High": (0, 120, 255),
    "Critical": (0, 0, 255),
}
MOTION_COLORS = {
    "Calibrating": (180, 180, 180),
    "Normal Flow": (80, 200, 80),
    "Elevated Motion": (0, 165, 255),
    "Abnormal Motion": (0, 0, 255),
}


def load_csrnet(weights_path, device):
    model = CSRNet(load_pretrained_frontend=False).to(device)
    model.load_state_dict(torch.load(weights_path, map_location=device))
    model.eval()
    return model


def predict_csrnet_frame(model, frame_bgr, device):
    img = Image.fromarray(cv2.cvtColor(frame_bgr, cv2.COLOR_BGR2RGB))
    w, h = img.size
    new_w, new_h = w - w % 8, h - h % 8
    img = img.crop((0, 0, new_w, new_h))
    tensor = CSRNET_TRANSFORM(img).unsqueeze(0).to(device)
    with torch.no_grad():
        density_map = model(tensor).squeeze().cpu().numpy()
    return float(density_map.sum())


def extract_yolo_points_and_tracks(results):
    """
    Returns (yolo_count, curr_positions, boxes_xyxy).
    curr_positions: {track_id: (cx, cy)} for detections with a track ID yet.
    """
    curr_positions = {}
    boxes_xyxy = []
    boxes = results.boxes
    if boxes is None or boxes.xywh is None:
        return 0, curr_positions, boxes_xyxy

    xywh = boxes.xywh.cpu().numpy()
    xyxy = boxes.xyxy.cpu().numpy()
    ids = boxes.id.cpu().numpy() if boxes.id is not None else None

    for i in range(len(xywh)):
        boxes_xyxy.append(tuple(xyxy[i]))
        if ids is not None:
            curr_positions[int(ids[i])] = (float(xywh[i][0]), float(xywh[i][1]))
    return len(xywh), curr_positions, boxes_xyxy


def draw_overlay(frame, boxes_xyxy, zone_risk, motion_result, zone_name):
    color = RISK_COLORS.get(zone_risk["tier"], (128, 128, 128))
    overlay = frame.copy()
    cv2.rectangle(overlay, (0, 0), (frame.shape[1], frame.shape[0]), color, -1)
    frame = cv2.addWeighted(overlay, 0.12, frame, 0.88, 0)

    for (x1, y1, x2, y2) in boxes_xyxy:
        cv2.rectangle(frame, (int(x1), int(y1)), (int(x2), int(y2)), (255, 200, 0), 1)

    header = (f"{zone_name}: {zone_risk['count']:.1f}/{zone_risk['capacity']} "
              f"({zone_risk['fill_ratio']*100:.0f}%) -> {zone_risk['tier']}")
    cv2.putText(frame, header, (10, 28), cv2.FONT_HERSHEY_SIMPLEX, 0.65,
                (255, 255, 255), 2, cv2.LINE_AA)

    if motion_result is not None:
        m_color = MOTION_COLORS.get(motion_result["tier"], (200, 200, 200))
        cv2.putText(frame, motion_result["tier"], (10, 56),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.6, m_color, 2, cv2.LINE_AA)
    return frame


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--source", required=True,
                    help="Video file path OR RTSP/camera URL for THIS zone's camera")
    ap.add_argument("--yolo-weights", default="yolo/best.pt")
    ap.add_argument("--csrnet-weights", default="csrnet_local_finetuned_best.pth")
    ap.add_argument("--zone-config", required=True,
                    help="This camera's zone config (venue_id, zone_id, zone_name, capacity)")
    ap.add_argument("--imgsz", type=int, default=960)
    ap.add_argument("--conf", type=float, default=0.25)
    ap.add_argument("--frame-skip", type=int, default=1,
                    help="Process every Nth frame (dt for flow/velocity scales with this)")
    ap.add_argument("--save-video", default=None)
    ap.add_argument("--motion-alpha", type=float, default=0.1)
    ap.add_argument("--motion-warmup", type=int, default=10)
    ap.add_argument("--motion-flagged-alpha-ratio", type=float, default=0.05)
    ap.add_argument("--density-switch", type=float, default=motion_anomaly.DENSITY_SWITCH_THRESHOLD)
    ap.add_argument("--venue-map", default=None,
                    help="GIS venue map JSON (evacuation.load_venue_map format). "
                         "Omit to run without evacuation guidance (risk+motion tiers only).")
    ap.add_argument("--node-id", default=None,
                    help="This camera's zone's node ID within --venue-map (required if --venue-map is set)")
    args = ap.parse_args()
    if args.venue_map and not args.node_id:
        ap.error("--node-id is required when --venue-map is given")

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print(f"Using device: {device}")

    zone_config = spatial_risk.load_zone_config(args.zone_config)
    zone_name = zone_config.get("zone_name", zone_config.get("zone_id"))

    venue_map = evacuation.load_venue_map(args.venue_map) if args.venue_map else None

    print(f"Loading YOLO weights from {args.yolo_weights} ...")
    yolo_model = YOLO(args.yolo_weights)
    print(f"Loading CSRNet weights from {args.csrnet_weights} ...")
    csrnet_model = load_csrnet(args.csrnet_weights, device)

    cap = cv2.VideoCapture(args.source)
    if not cap.isOpened():
        raise RuntimeError(f"Could not open video source: {args.source}")

    motion_baseline = motion_anomaly.MotionZoneBaseline(
        alpha=args.motion_alpha, warmup_frames=args.motion_warmup,
        flagged_alpha_ratio=args.motion_flagged_alpha_ratio,
    )
    prev_gray = None
    prev_positions = {}
    writer = None
    frame_idx = 0
    processed_idx = 0

    try:
        while True:
            ok, frame = cap.read()
            if not ok:
                print("End of stream / cannot read further frames.")
                break
            frame_idx += 1
            if (frame_idx - 1) % args.frame_skip != 0:
                continue
            processed_idx += 1

            img_h, img_w = frame.shape[:2]
            gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)

            results = yolo_model.track(
                frame, imgsz=args.imgsz, conf=args.conf,
                tracker="bytetrack.yaml", persist=True, verbose=False,
            )[0]
            yolo_count, curr_positions, boxes_xyxy = extract_yolo_points_and_tracks(results)

            csrnet_count = predict_csrnet_frame(csrnet_model, frame, device)
            fused = fusion.fuse_counts(yolo_count, csrnet_count)

            zone_risk = spatial_risk.classify_spatial_risk(fused["primary_count"], zone_config)

            motion_result = None
            if prev_gray is not None:
                flow = motion_anomaly.compute_dense_flow(prev_gray, gray)
                flow_mag = motion_anomaly.flow_magnitude(flow)
                velocities = motion_anomaly.track_velocities(
                    prev_positions, curr_positions, dt=args.frame_skip,
                )
                track_mag = motion_anomaly.mean_track_velocity(velocities)
                combined = motion_anomaly.combine_motion(
                    flow_mag, track_mag, yolo_count, density_threshold=args.density_switch,
                )
                motion_result = motion_baseline.update(combined)

            flags = []
            if fused["flagged"]:
                flags.append(f"YOLO/CSRNet disagree {fused['relative_disagreement']*100:.0f}%")
            if zone_risk["tier"] == "Critical":
                flags.append("zone Critical")
            if motion_result is not None and motion_result["tier"] == "Abnormal Motion":
                flags.append("Abnormal Motion")
            flag_str = (" | " + "; ".join(flags)) if flags else ""
            print(f"[frame {frame_idx}] {zone_name}: primary={fused['primary_count']:.1f} "
                  f"yolo={yolo_count} tier={zone_risk['tier']}{flag_str}")

            guideline = None
            if venue_map is not None and motion_result is not None:
                guideline = evacuation.generate_guideline(
                    zone_name, args.node_id, zone_risk["tier"], motion_result["tier"], venue_map,
                )
                if guideline["severity"] != "NONE":
                    print(f"  -> [{guideline['severity']}] {guideline['action']} "
                          f"(decision latency {guideline['latency_s']*1000:.2f}ms)")

            if args.save_video:
                if writer is None:
                    fourcc = cv2.VideoWriter_fourcc(*"mp4v")
                    fps = cap.get(cv2.CAP_PROP_FPS) or 15
                    writer = cv2.VideoWriter(args.save_video, fourcc, fps / args.frame_skip,
                                              (img_w, img_h))
                annotated = draw_overlay(frame.copy(), boxes_xyxy, zone_risk, motion_result, zone_name)
                writer.write(annotated)

            prev_gray = gray
            prev_positions = curr_positions

    finally:
        cap.release()
        if writer is not None:
            writer.release()
        print(f"Done. Processed {processed_idx} of {frame_idx} frames read.")


if __name__ == "__main__":
    main()