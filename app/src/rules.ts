// Moteur de règles (portage des seuils calibrés dans prototype/analyze.py)
export type Point = { x: number; y: number };
export type Frame = { t: number; elbow: number; hip: Point | null };
export type Issue = { kind: string; start: number; end: number; tip: string };

export const ELBOW_BENT_DEG = 150;
export const STATIC_SPEED = 0.004;
export const HESITATION_SEC = 4;
export const MIN_EVENT_SEC = 1;

export function angle(a: Point, b: Point, c: Point): number {
  const ba = { x: a.x - b.x, y: a.y - b.y };
  const bc = { x: c.x - b.x, y: c.y - b.y };
  const cos = (ba.x * bc.x + ba.y * bc.y) / (Math.hypot(ba.x, ba.y) * Math.hypot(bc.x, bc.y) + 1e-9);
  return (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;
}

function segments(frames: Frame[], mask: boolean[], minSec: number): [number, number][] {
  const out: [number, number][] = [];
  let start = -1;
  for (let i = 0; i <= mask.length; i++) {
    const v = i < mask.length && mask[i];
    if (v && start < 0) start = i;
    else if (!v && start >= 0) {
      const a = frames[start].t, b = frames[i - 1].t;
      if (b - a >= minSec) out.push([a, b]);
      start = -1;
    }
  }
  return out;
}

export function analyze(frames: Frame[]): Issue[] {
  // Vitesse normalisée par écart de temps (fps variable selon l'échantillonnage)
  const isStatic = frames.map((f, i) => {
    const p = frames[i - 1];
    if (!p || !p.hip || !f.hip) return false;
    const dt = Math.max(f.t - p.t, 1e-3) * 30; // ramené à « par image à 30 fps »
    return Math.hypot(f.hip.x - p.hip.x, f.hip.y - p.hip.y) / dt < STATIC_SPEED;
  });
  const issues: Issue[] = [];
  for (const [a, b] of segments(frames, frames.map((f, i) => isStatic[i] && f.elbow < ELBOW_BENT_DEG), MIN_EVENT_SEC))
    issues.push({ kind: 'Bras pliés', start: a, end: b, tip: 'Tends les bras et descends les hanches' });
  for (const [a, b] of segments(frames, isStatic, HESITATION_SEC))
    issues.push({ kind: `Hésitation ${Math.round(b - a)}s`, start: a, end: b, tip: 'Lis la séquence depuis le sol' });
  return issues.sort((x, y) => x.start - y.start);
}
