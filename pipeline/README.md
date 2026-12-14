# CrowdGuard AI -- vision pipeline (objectives 1.5.1-1.5.4)

Python modules behind the capstone's hybrid detection/decision pipeline. These
run per camera feed (offline against a downloaded clip, or live against an
RTSP source) and are separate from the Next.js dashboard in the repo root,
which currently runs on mock data (`lib/mock-data.ts`) pending integration.

## Modules

| File | Objective | What it does |
| --- | --- | --- |
| `fusion.py` | 1.5.1 | Decision-level fusion of YOLOv8x head counts and CSRNet density estimates (CSRNet is the reported count; YOLO is a cross-check, flagged on >30% disagreement). |
| `spatial_risk.py` | 1.5.2 | Camera-as-zone risk classification: one zone = one camera's whole frame, four density tiers (Low/Moderate/High/Critical), worst-case-zone-wins venue aggregation. |
| `motion_anomaly.py` | 1.5.3 | Dense optical flow (Farneback) + ByteTrack per-person velocity, adaptive per-zone baseline, three motion tiers (Normal/Elevated/Abnormal). |
| `evacuation.py` | 1.5.4 | Action-rule escalation table (NONE/MONITOR/ALERT/EVACUATE) + Dijkstra routing to the nearest open exit on a venue's GIS node graph. |
| `live_pipeline.py` | -- | Orchestrates all of the above per camera, frame by frame, against a video source. |

## Dependencies not in this folder

- `csrnet.py` (the `CSRNet` model class) lives in `../training/csrnet.py` --
  `live_pipeline.py` expects it importable as `from csrnet import CSRNet`, so
  run it from a working directory that has that module on the path (or copy
  it alongside these files).
- Trained weights (`yolo/best.pt`, `csrnet_local_finetuned_best.pth`) are not
  committed here -- they're large binary checkpoints that currently live only
  on the team's local training machine.

## Venue data

- `venues/*.json` -- per-zone (per-camera) configs used for testing against
  downloaded clips (`zone1.json`/`zone2.json`), not real venues.
- `venues_gis/rizal_park.json` -- the only venue with a real GIS node graph so
  far (real access points, team-provided; edge distances are estimated, not
  surveyed -- see its `_source_note`). Dawis Transit Area and Don Mariano
  Marcos Avenue still need real access-point data before they get one.

## Validated so far

Tested end-to-end against two downloaded CCTV clips (not live feeds yet) --
see the "YOLOv8x and CSRNet Training Summary" doc for the full writeup,
including the real bugs found and fixed on real footage (a motion-baseline
lockup and a sky-zone capacity artifact) and the known clip2 domain-gap
limitation.
