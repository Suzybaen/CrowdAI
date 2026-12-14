"""
spatial_risk.py -- Capacity-aware spatial risk classification (1.5.2).

ARCHITECTURE (per team clarification): a "venue zone" in the capstone
document means ONE PHYSICAL CAMERA's whole field of view -- e.g. Camera 1
at Gate A is one zone, Camera 2 at the Food Court is another zone -- NOT
a sub-grid within a single camera's frame. A venue (e.g. Dawis Transit
Area) is made up of several such zones/cameras, and the system reports:
  - a risk tier for each zone (each camera's own count vs. its own
    configured capacity), and
  - one overall tier for the venue, combining all its zones.

Venue-level combination rule (per team decision): WORST-CASE ZONE WINS.
The venue's overall tier is the single most severe tier among its zones
-- one critical zone makes the whole venue read "Critical" even if
every other zone is calm. This is the standard crowd-safety convention:
averaging away a real danger spot would be actively dangerous. Zone
counts are also summed into a venue total (safe to do -- zones are
distinct, non-overlapping areas per team confirmation, so there's no
double-counting the same person across cameras).

Capacity is still manually configured per zone/camera (unchanged from
the original design decision), not estimated.
"""

import json


RISK_TIERS = [
    (1.00, "Critical"),
    (0.75, "High"),
    (0.50, "Moderate"),
    (0.0, "Low"),
]

TIER_SEVERITY = {"Low": 0, "Moderate": 1, "High": 2, "Critical": 3}


def classify_tier(fill_ratio):
    """Map a fill ratio (count / capacity) to a risk tier label."""
    for threshold, label in RISK_TIERS:
        if fill_ratio >= threshold:
            return label
    return "Low"


def load_zone_config(path):
    """
    Load ONE zone's (one camera's) config, e.g.:
    {
      "venue_id": "dawis_transit",
      "zone_id": "gate_a",
      "zone_name": "Gate A entrance",
      "camera_id": "cam_01",
      "capacity": 60
    }
    """
    with open(path, "r") as f:
        cfg = json.load(f)
    required = ("venue_id", "zone_id", "capacity")
    missing = [k for k in required if k not in cfg]
    if missing:
        raise ValueError(f"Zone config {path} missing keys: {missing}")
    return cfg


def classify_zone_risk(count, capacity):
    """
    count: the zone's (camera's) current crowd estimate -- pass
      fusion.fuse_counts(...)["primary_count"] for that camera's frame.
    capacity: that zone's configured max capacity.

    Returns {"count", "capacity", "fill_ratio", "tier"}.
    """
    fill_ratio = count / capacity if capacity > 0 else (1.0 if count > 0 else 0.0)
    return {
        "count": count,
        "capacity": capacity,
        "fill_ratio": fill_ratio,
        "tier": classify_tier(fill_ratio),
    }


def classify_spatial_risk(count, zone_config):
    """
    Convenience: classify one zone/camera's current frame, tagging the
    result with its zone identity from zone_config (load_zone_config()).
    """
    result = classify_zone_risk(count, zone_config["capacity"])
    result["venue_id"] = zone_config.get("venue_id")
    result["zone_id"] = zone_config.get("zone_id")
    result["zone_name"] = zone_config.get("zone_name", zone_config.get("zone_id"))
    result["camera_id"] = zone_config.get("camera_id")
    return result


def aggregate_venue_risk(zone_results):
    """
    Combine several zones' classify_spatial_risk() results (one per
    camera in the same venue) into one venue-level picture.

    overall_tier: the single worst (most severe) tier among all zones.
    combined_count / combined_capacity: summed across zones (safe --
      zones are distinct, non-overlapping areas, so no double-counting).

    Returns:
      {
        "venue_id": ...,
        "overall_tier": "Critical",
        "combined_count": ..., "combined_capacity": ..., "combined_fill_ratio": ...,
        "worst_zone": <the zone result that set overall_tier>,
        "zones": [zone_result, ...],
      }
    """
    if not zone_results:
        raise ValueError("aggregate_venue_risk() needs at least one zone result")

    combined_count = sum(z["count"] for z in zone_results)
    combined_capacity = sum(z["capacity"] for z in zone_results)
    combined_fill_ratio = (
        combined_count / combined_capacity if combined_capacity > 0 else
        (1.0 if combined_count > 0 else 0.0)
    )

    worst_zone = max(zone_results, key=lambda z: TIER_SEVERITY[z["tier"]])

    return {
        "venue_id": zone_results[0].get("venue_id"),
        "overall_tier": worst_zone["tier"],
        "combined_count": combined_count,
        "combined_capacity": combined_capacity,
        "combined_fill_ratio": combined_fill_ratio,
        "worst_zone": worst_zone,
        "zones": zone_results,
    }


def print_venue_risk(venue_result):
    """Pretty-print an aggregate_venue_risk() result for terminal/debug use."""
    print(f"Venue: {venue_result['venue_id']}  Overall tier: {venue_result['overall_tier']}")
    print(f"Combined: {venue_result['combined_count']:.1f}/{venue_result['combined_capacity']} "
          f"({venue_result['combined_fill_ratio']*100:.0f}%)")
    print(f"Worst zone: {venue_result['worst_zone']['zone_name']} "
          f"({venue_result['worst_zone']['tier']})")
    print("Per-zone breakdown:")
    for z in venue_result["zones"]:
        print(f"  {z['zone_name']:<20} {z['count']:>6.1f}/{z['capacity']:<6} "
              f"({z['fill_ratio']*100:>5.0f}%) -> {z['tier']}")


if __name__ == "__main__":
    # Illustrative demo: a venue with 3 camera-zones, one of which is
    # overcrowded even though the venue's combined total looks fine.
    zone_a = classify_spatial_risk(55, {
        "venue_id": "dawis_transit", "zone_id": "gate_a",
        "zone_name": "Gate A entrance", "camera_id": "cam_01", "capacity": 60,
    })
    zone_b = classify_spatial_risk(180, {
        "venue_id": "dawis_transit", "zone_id": "platform",
        "zone_name": "Main platform", "camera_id": "cam_02", "capacity": 200,
    })
    zone_c = classify_spatial_risk(40, {
        "venue_id": "dawis_transit", "zone_id": "food_court",
        "zone_name": "Food court", "camera_id": "cam_03", "capacity": 30,
    })

    venue_result = aggregate_venue_risk([zone_a, zone_b, zone_c])
    print_venue_risk(venue_result)