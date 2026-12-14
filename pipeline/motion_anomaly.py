"""
motion_anomaly.py -- Motion anomaly detection for CrowdGuard AI (1.5.3).

ARCHITECTURE (same zone = one camera clarification as spatial_risk.py):
each camera/zone gets ONE motion reading per frame (not an intra-frame
grid). If a venue has several cameras, run one MotionZoneBaseline
instance per camera -- each camera tracks its own recent-normal motion
level independently, since different zones (e.g. a busy platform vs. a
quiet food court) naturally have different normal motion levels.

Unchanged from the original design:
  - Dense optical flow: classical Farneback (OpenCV) -- CPU-friendly.
  - Per-person velocity: via ByteTrack track histories (consumed here,
    not computed here -- that happens via Ultralytics' .track()).
  - No labeled stampede/panic footage exists to fit thresholds against,
    so this is an ADAPTIVE STATISTICAL BASELINE per zone/camera (EMA
    mean + EMA variance), not hand-picked magic numbers.
  - Decision-level signal choice: trust per-person ByteTrack velocity
    when the zone is sparse enough for individuals to be resolvable;
    fall back to dense optical flow (robust to occlusion) when the
    zone is dense. The zone's head count (from fusion.fuse_counts())
    decides which signal to trust, instead of blending both blindly.
  - Freeze-while-flagged bug fix (found testing on real footage): the
    baseline does NOT fully freeze while a zone is flagged Elevated/
    Abnormal -- it adapts slowly (flagged_alpha_ratio) instead of not
    at all, so a brief real spike still stays clearly flagged, but a
    sustained regime shift (e.g. a zone that's just naturally busier
    for a while) eventually gets relearned as normal instead of being
    stuck "Abnormal" forever.
"""

import cv2
import numpy as np


Z_ELEVATED = 1.5
Z_ABNORMAL = 3.0

# Zone head-count threshold below which per-person ByteTrack velocity
# is trusted over dense optical flow (individuals still resolvable).
DENSITY_SWITCH_THRESHOLD = 15


def compute_dense_flow(prev_gray, curr_gray):
    """Farneback dense optical flow between two consecutive grayscale frames."""
    return cv2.calcOpticalFlowFarneback(
        prev_gray, curr_gray, None,
        pyr_scale=0.5, levels=3, winsize=15,
        iterations=3, poly_n=5, poly_sigma=1.2, flags=0,
    )


def flow_magnitude(flow):
    """Average optical-flow magnitude over the WHOLE frame (one zone = one camera)."""
    mag = np.sqrt(flow[..., 0] ** 2 + flow[..., 1] ** 2)
    return float(mag.mean()) if mag.size else 0.0


def track_velocities(prev_positions, curr_positions, dt=1.0):
    """
    prev_positions, curr_positions: dict {track_id: (x, y)} for two
    consecutive frames (from Ultralytics' .track() boxes.id).
    Returns dict {track_id: velocity_magnitude} for tracks present in
    both frames.
    """
    vel = {}
    for tid, (x1, y1) in curr_positions.items():
        if tid in prev_positions:
            x0, y0 = prev_positions[tid]
            dist = ((x1 - x0) ** 2 + (y1 - y0) ** 2) ** 0.5
            vel[tid] = dist / dt
    return vel


def mean_track_velocity(velocities):
    """Average per-person velocity over the whole frame, or None if no tracks."""
    if not velocities:
        return None
    return sum(velocities.values()) / len(velocities)


def combine_motion(flow_mag, track_mag, zone_count,
                    density_threshold=DENSITY_SWITCH_THRESHOLD):
    """
    Pick per-person ByteTrack velocity when the zone is sparse enough
    for individuals to be resolvable AND a track velocity exists;
    otherwise fall back to dense optical flow.
    """
    use_track = track_mag is not None and zone_count < density_threshold
    return track_mag if use_track else flow_mag


class MotionZoneBaseline:
    """
    Adaptive statistical baseline (EMA mean + EMA variance) for ONE
    zone/camera. Create one instance per camera you're monitoring. Call
    update() once per frame with that frame's combined motion score;
    get back the current tier. Needs a short warm-up before flagging
    anything (no "normal" to compare against yet).
    """

    def __init__(self, alpha=0.1, warmup_frames=10, flagged_alpha_ratio=0.05):
        self.alpha = alpha
        self.warmup_frames = warmup_frames
        self.flagged_alpha_ratio = flagged_alpha_ratio
        self.mean = 0.0
        self.var = 0.0
        self.n_seen = 0

    def update(self, motion_score):
        self.n_seen += 1
        x = motion_score

        std = self.var ** 0.5
        z = (x - self.mean) / std if std > 1e-6 else 0.0

        if self.n_seen <= self.warmup_frames:
            tier = "Calibrating"
        elif z >= Z_ABNORMAL:
            tier = "Abnormal Motion"
        elif z >= Z_ELEVATED:
            tier = "Elevated Motion"
        else:
            tier = "Normal Flow"

        if self.n_seen == 1:
            self.mean = x
            self.var = 0.0
        else:
            eff_alpha = self.alpha if tier in ("Calibrating", "Normal Flow") else (
                self.alpha * self.flagged_alpha_ratio
            )
            prev_mean = self.mean
            self.mean = (1 - eff_alpha) * prev_mean + eff_alpha * x
            diff = x - prev_mean
            self.var = (1 - eff_alpha) * (self.var + eff_alpha * diff ** 2)

        return {"score": x, "zscore": z, "tier": tier}


if __name__ == "__main__":
    # SYNTHETIC demo: one zone, calm baseline, brief real spike at
    # frames 40-44, confirming it flags clearly and recovers quickly.
    import random
    random.seed(42)

    baseline = MotionZoneBaseline(alpha=0.1, warmup_frames=10)
    for i in range(1, 61):
        score = random.gauss(2.0, 0.3)
        if 40 <= i <= 44:
            score = 12.0
        result = baseline.update(score)
        if i in (10, 20, 39, 40, 42, 44, 46, 50, 60):
            print(f"frame {i:>2}: score={result['score']:.2f} "
                  f"z={result['zscore']:.1f} -> {result['tier']}")