import { FilesetResolver, PoseLandmarker, DrawingUtils } from '@mediapipe/tasks-vision';
import { analyze, angle, type Frame } from './rules';

const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
const WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm';
const SAMPLE_STEP = 1 / 10; // 10 analyses par seconde

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const video = $<HTMLVideoElement>('video');
const canvas = $<HTMLCanvasElement>('overlay');
const status = $<HTMLParagraphElement>('status');
const report = $<HTMLUListElement>('report');

let landmarker: PoseLandmarker | null = null;

async function getLandmarker(): Promise<PoseLandmarker> {
  if (landmarker) return landmarker;
  status.textContent = 'Chargement du modèle…';
  const vision = await FilesetResolver.forVisionTasks(WASM_URL);
  landmarker = await PoseLandmarker.createFromOptions(vision, {
    baseOptions: { modelAssetPath: MODEL_URL, delegate: 'GPU' },
    runningMode: 'VIDEO',
    numPoses: 1
  });
  return landmarker;
}

const seek = (t: number) =>
  new Promise<void>((res) => { video.onseeked = () => res(); video.currentTime = t; });

$<HTMLInputElement>('file').addEventListener('change', async (e) => {
  const file = (e.target as HTMLInputElement).files?.[0];
  if (!file) return;
  report.innerHTML = '';
  video.src = URL.createObjectURL(file);
  await new Promise((r) => (video.onloadedmetadata = r));
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;

  const lm = await getLandmarker();
  const ctx = canvas.getContext('2d')!;
  const draw = new DrawingUtils(ctx);
  const frames: Frame[] = [];

  for (let t = 0; t < video.duration; t += SAMPLE_STEP) {
    await seek(t);
    const res = lm.detectForVideo(video, Math.round(t * 1000));
    const p = res.landmarks[0];
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (p) {
      // 11/13/15 = épaule/coude/poignet gauche, 12/14/16 = droite, 23/24 = hanches
      const elbow = Math.min(angle(p[11], p[13], p[15]), angle(p[12], p[14], p[16]));
      frames.push({ t, elbow, hip: { x: (p[23].x + p[24].x) / 2, y: (p[23].y + p[24].y) / 2 } });
      draw.drawConnectors(p, PoseLandmarker.POSE_CONNECTIONS, { color: elbow < 150 ? '#ff3b30' : '#34c759', lineWidth: 4 });
    } else {
      frames.push({ t, elbow: 180, hip: null });
    }
    status.textContent = `Analyse… ${Math.round((t / video.duration) * 100)} %`;
  }

  const issues = analyze(frames);
  status.textContent = `${issues.length} point(s) d'amélioration`;
  for (const i of issues) {
    const li = document.createElement('li');
    li.innerHTML = `⚠ <b>${i.start.toFixed(1)}s</b> ${i.kind}<br><small>${i.tip}</small>`;
    li.onclick = () => { video.currentTime = i.start; video.play(); };
    report.appendChild(li);
  }
});
