"""Prototype BetaCoach : analyse d'une vidéo d'escalade.

Détecte :
- les bras pliés pendant les phases statiques (fatigue inutile) ;
- les hésitations (corps quasi immobile plus de N secondes).

Usage : python analyze.py video.mp4 [--out annotee.mp4]
"""
from __future__ import annotations

import argparse
from dataclasses import dataclass

import cv2
import mediapipe as mp
import numpy as np

mp_pose = mp.solutions.pose
L = mp_pose.PoseLandmark

# Seuils à calibrer sur tes propres vidéos
ELBOW_BENT_DEG = 150.0      # en dessous : bras considéré plié
STATIC_SPEED = 0.004        # vitesse (coord. normalisées / image) sous laquelle on est statique
HESITATION_SEC = 4.0        # durée d'immobilité considérée comme hésitation
MIN_EVENT_SEC = 1.0         # durée minimale d'un événement « bras pliés »


@dataclass
class Event:
    kind: str
    start: float
    end: float
    detail: str = ""

    def __str__(self) -> str:
        return f"[{self.start:6.1f}s → {self.end:6.1f}s] {self.kind} {self.detail}"


def angle(a: np.ndarray, b: np.ndarray, c: np.ndarray) -> float:
    """Angle ABC en degrés."""
    ba, bc = a - b, c - b
    cos = np.dot(ba, bc) / (np.linalg.norm(ba) * np.linalg.norm(bc) + 1e-9)
    return float(np.degrees(np.arccos(np.clip(cos, -1.0, 1.0))))


def segments(mask: list[bool], fps: float, min_sec: float) -> list[tuple[float, float]]:
    """Regroupe les images consécutives à True en intervalles (début, fin) en secondes."""
    out, start = [], None
    for i, v in enumerate(mask + [False]):
        if v and start is None:
            start = i
        elif not v and start is not None:
            if (i - start) / fps >= min_sec:
                out.append((start / fps, i / fps))
            start = None
    return out


def analyze(path: str, out_path: str | None = None) -> list[Event]:
    cap = cv2.VideoCapture(path)
    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    writer = None
    drawing = mp.solutions.drawing_utils

    elbows: list[float] = []
    centers: list[np.ndarray | None] = []

    with mp_pose.Pose(model_complexity=1, smooth_landmarks=True) as pose:
        while True:
            ok, frame = cap.read()
            if not ok:
                break
            res = pose.process(cv2.cvtColor(frame, cv2.COLOR_BGR2RGB))
            if res.pose_landmarks:
                lm = res.pose_landmarks.landmark
                p = lambda i: np.array([lm[i].x, lm[i].y])
                e = min(
                    angle(p(L.LEFT_SHOULDER), p(L.LEFT_ELBOW), p(L.LEFT_WRIST)),
                    angle(p(L.RIGHT_SHOULDER), p(L.RIGHT_ELBOW), p(L.RIGHT_WRIST)),
                )
                elbows.append(e)
                centers.append((p(L.LEFT_HIP) + p(L.RIGHT_HIP)) / 2)
                if out_path:
                    drawing.draw_landmarks(frame, res.pose_landmarks, mp_pose.POSE_CONNECTIONS)
                    color = (0, 0, 255) if e < ELBOW_BENT_DEG else (0, 200, 0)
                    cv2.putText(frame, f"Coude {e:.0f}", (20, 40), cv2.FONT_HERSHEY_SIMPLEX, 1, color, 2)
            else:
                elbows.append(180.0)
                centers.append(None)

            if out_path:
                if writer is None:
                    h, w = frame.shape[:2]
                    writer = cv2.VideoWriter(out_path, cv2.VideoWriter_fourcc(*"mp4v"), fps, (w, h))
                writer.write(frame)

    cap.release()
    if writer:
        writer.release()

    # Vitesse du bassin image par image
    speeds = [1.0]
    for prev, cur in zip(centers, centers[1:]):
        speeds.append(float(np.linalg.norm(cur - prev)) if prev is not None and cur is not None else 1.0)
    static = [s < STATIC_SPEED for s in speeds]

    events: list[Event] = []
    bent_static = [s and e < ELBOW_BENT_DEG for s, e in zip(static, elbows)]
    for a, b in segments(bent_static, fps, MIN_EVENT_SEC):
        events.append(Event("Bras pliés", a, b, "→ tends les bras et descends les hanches"))
    for a, b in segments(static, fps, HESITATION_SEC):
        events.append(Event("Hésitation", a, b, f"({b - a:.0f}s) → lis la séquence avant de partir"))

    return sorted(events, key=lambda ev: ev.start)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("video")
    parser.add_argument("--out", help="Vidéo annotée en sortie")
    args = parser.parse_args()
    evts = analyze(args.video, args.out)
    print(f"{len(evts)} point(s) d'amélioration :")
    for ev in evts:
        print(" ", ev)
