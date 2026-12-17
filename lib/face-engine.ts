// The PSL measurement engine. MediaPipe's FaceLandmarker (478 landmarks)
// runs in the visitor's own browser: the photo is decoded, measured and
// scored on the device, and nothing about it is ever uploaded. The landmark
// model is served same-origin from /models (pinned by sha256 in the repo);
// the wasm runtime comes from the publisher's pinned CDN copy, as the tool
// spec's privacy note states.
//
// The four published measurements follow the names the Deep Report contract
// reads: eye_spacing_ratio, canthal_tilt, midface_ratio, jawline_angle.
// Symmetry and harmony feed the score and are shown beside it.

export const WASM_BASE =
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.4.0/wasm";
export const MODEL_URL = "/models/face_landmarker.task";
export const SAMPLE_URL = "/sample/face-sample.jpg";
export const MAX_FILE_MB = 10;
export const MAX_EDGE = 1024;

export type ScanErrorCode =
  | "no-face"
  | "engine"
  | "file-too-large"
  | "file-type"
  | "unknown";

export class ScanError extends Error {
  code: ScanErrorCode;
  constructor(code: ScanErrorCode, message?: string) {
    super(message ?? code);
    this.code = code;
  }
}

export type DimensionKey = "eyeSpacing" | "canthalTilt" | "midface" | "jawline";
export type Verdict = 0 | 1 | 2; // low | near ideal | high
export type DimensionResult = { key: DimensionKey; value: number; verdict: Verdict };

export type ScanResult = {
  score: number; // 0..8 integer, indexes the tier chart
  dimensions: DimensionResult[];
  symmetry: number; // 0..100
  harmony: number; // 0..100
  width: number;
  height: number;
};

type Landmark = { x: number; y: number; z: number };
type Detection = { faceLandmarks: Landmark[][] };
type FaceLandmarkerLike = {
  detect: (input: HTMLCanvasElement | ImageBitmap) => Detection;
  close?: () => void;
};

let landmarker: FaceLandmarkerLike | null = null;
let landmarkerPromise: Promise<FaceLandmarkerLike> | null = null;

/** Start loading the engine in the background; resolves to the same
 * landmarker the scan uses. Safe to call repeatedly. */
export function warmEngine(): Promise<FaceLandmarkerLike> {
  if (landmarker) return Promise.resolve(landmarker);
  if (!landmarkerPromise) {
    landmarkerPromise = (async () => {
      const vision = await import("@mediapipe/tasks-vision");
      const fileset = await vision.FilesetResolver.forVisionTasks(WASM_BASE);
      const make = (delegate: "GPU" | "CPU") =>
        vision.FaceLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: MODEL_URL, delegate },
          runningMode: "IMAGE",
          numFaces: 1,
        });
      let engine: FaceLandmarkerLike;
      try {
        engine = (await make("GPU")) as FaceLandmarkerLike;
      } catch {
        engine = (await make("CPU")) as FaceLandmarkerLike;
      }
      landmarker = engine;
      return engine;
    })();
    landmarkerPromise.catch(() => {
      landmarkerPromise = null;
    });
  }
  return landmarkerPromise;
}

export function engineReady(): boolean {
  return landmarker !== null;
}

/** Decode a visitor file into a canvas capped at MAX_EDGE on its long side. */
export async function loadPhotoCanvas(file: File): Promise<HTMLCanvasElement> {
  if (!/image\/(jpeg|png|webp)/.test(file.type)) {
    throw new ScanError("file-type");
  }
  if (file.size > MAX_FILE_MB * 1024 * 1024) {
    throw new ScanError("file-too-large");
  }
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new ScanError("file-type");
  }
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new ScanError("unknown");
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  return canvas;
}

/** Fetch and decode the sample photo (a real public-domain portrait). */
export async function loadSampleCanvas(): Promise<HTMLCanvasElement> {
  const res = await fetch(SAMPLE_URL);
  if (!res.ok) throw new ScanError("unknown");
  const blob = await res.blob();
  const file = new File([blob], "face-sample.jpg", { type: "image/jpeg" });
  return loadPhotoCanvas(file);
}

/** Run the scan on a prepared canvas. Throws ScanError("no-face") when the
 * photo holds no detectable face. */
export async function scanCanvas(
  canvas: HTMLCanvasElement,
  onStage?: (stage: "engine" | "measure" | "score") => void,
): Promise<ScanResult> {
  let engine: FaceLandmarkerLike;
  try {
    onStage?.("engine");
    engine = await warmEngine();
  } catch (err) {
    throw err instanceof ScanError ? err : new ScanError("engine");
  }
  onStage?.("measure");
  let faces: Landmark[][] | undefined;
  try {
    const detection = engine.detect(canvas);
    faces = detection?.faceLandmarks;
  } catch {
    // Some builds fall over on the GPU delegate mid-run; one CPU retry.
    try {
      const vision = await import("@mediapipe/tasks-vision");
      const fileset = await vision.FilesetResolver.forVisionTasks(WASM_BASE);
      const cpu = (await vision.FaceLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: MODEL_URL, delegate: "CPU" },
        runningMode: "IMAGE",
        numFaces: 1,
      })) as FaceLandmarkerLike;
      landmarker = cpu;
      faces = cpu.detect(canvas)?.faceLandmarks;
    } catch {
      throw new ScanError("engine");
    }
  }
  if (!faces || faces.length === 0) throw new ScanError("no-face");
  onStage?.("score");
  return measure(faces[0], canvas.width, canvas.height);
}

// Canonical FaceMesh topology (478 points: 468 face + 10 iris).
const P = {
  eyeOuterL: 33, eyeInnerL: 133, eyeInnerR: 362, eyeOuterR: 263,
  irisL: 468, irisR: 473,
  cheekL: 234, cheekR: 454,
  forehead: 10, chin: 152, nasion: 168, subnasale: 2,
  mouthL: 61, mouthR: 291,
  noseL: 129, noseR: 358,
  gonionL: 58, gonionR: 288,
} as const;

// Mirrored pairs read across the face midline (forehead 10 → chin 152).
const PAIRS: [number, number][] = [
  [33, 263], [133, 362], [159, 386], [145, 374], [158, 385], [153, 380],
  [70, 300], [105, 334], [46, 276], [107, 336], [61, 291], [129, 358],
  [234, 454], [93, 323], [132, 361], [58, 288], [172, 397], [136, 365],
  [150, 379], [205, 425],
];

type Pt = { x: number; y: number };
const dist = (a: Pt, b: Pt): number => Math.hypot(a.x - b.x, a.y - b.y);
const gauss = (v: number, ideal: number, sigma: number): number =>
  Math.exp(-((v - ideal) * (v - ideal)) / (2 * sigma * sigma));
const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
const deg = (rad: number): number => (rad * 180) / Math.PI;

export function measure(lm: Landmark[], W: number, H: number): ScanResult {
  const px = (i: number): Pt => ({ x: lm[i].x * W, y: lm[i].y * H });

  const faceWidth = Math.max(1e-6, dist(px(P.cheekL), px(P.cheekR)));

  // 1. Eye spacing ratio: inner-corner distance over eye width (ideal 1.0).
  const eyeWidthL = dist(px(P.eyeOuterL), px(P.eyeInnerL));
  const eyeWidthR = dist(px(P.eyeInnerR), px(P.eyeOuterR));
  const eyeWidth = Math.max(1e-6, (eyeWidthL + eyeWidthR) / 2);
  const eyeSpacingRatio = dist(px(P.eyeInnerL), px(P.eyeInnerR)) / eyeWidth;

  // 2. Canthal tilt: outer corner height over the inner corner, degrees.
  const tiltOf = (inner: number, outer: number): number => {
    const dy = px(inner).y - px(outer).y; // image y grows downward
    const dx = Math.abs(px(outer).x - px(inner).x);
    return deg(Math.atan2(dy, Math.max(1e-6, dx)));
  };
  const canthalTilt =
    (tiltOf(P.eyeInnerL, P.eyeOuterL) + tiltOf(P.eyeInnerR, P.eyeOuterR)) / 2;

  // 3. Midface ratio: interpupillary distance over pupil-to-nose-base height.
  const ipd = dist(px(P.irisL), px(P.irisR));
  const pupilY = (lm[P.irisL].y + lm[P.irisR].y) / 2;
  const midfaceHeight = Math.max(1e-6, (lm[P.subnasale].y - pupilY) * H);
  const midfaceRatio = ipd / midfaceHeight;

  // 4. Jawline angle: gonial angle, ramus line against the mandible line.
  const gonial = (tragion: number, gonion: number): number => {
    const g = px(gonion);
    const u = { x: px(tragion).x - g.x, y: px(tragion).y - g.y };
    const v = { x: px(P.chin).x - g.x, y: px(P.chin).y - g.y };
    const dot = u.x * v.x + u.y * v.y;
    return deg(
      Math.acos(clamp01(dot / (Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y) || 1e-6))),
    );
  };
  const jawlineAngle =
    (gonial(P.cheekL, P.gonionL) + gonial(P.cheekR, P.gonionR)) / 2;

  // Symmetry: mirrored pairs should sit at mirror distances from the midline.
  const top = px(P.forehead);
  const chinPt = px(P.chin);
  const axis = { x: chinPt.x - top.x, y: chinPt.y - top.y };
  const axisLen = Math.max(1e-6, Math.hypot(axis.x, axis.y));
  const sideOf = (p: Pt): number =>
    (axis.x * (p.y - top.y) - axis.y * (p.x - top.x)) / axisLen;
  let errSum = 0;
  for (const [a, b] of PAIRS) errSum += Math.abs(sideOf(px(a)) + sideOf(px(b)));
  const symmetryError = errSum / PAIRS.length / faceWidth;
  const symmetry = 100 * (1 - Math.min(1, symmetryError / 0.045));

  // Harmony: thirds uniformity, phi mouth/nose, face index.
  const t1 = dist(px(P.forehead), px(P.nasion));
  const t2 = dist(px(P.nasion), px(P.subnasale));
  const t3 = dist(px(P.subnasale), px(P.chin));
  const tMean = (t1 + t2 + t3) / 3 || 1e-6;
  const tSd = Math.sqrt(
    ((t1 - tMean) ** 2 + (t2 - tMean) ** 2 + (t3 - tMean) ** 2) / 3,
  );
  const thirds = clamp01(1 - tSd / tMean / 0.28);
  const phi = gauss(
    dist(px(P.mouthL), px(P.mouthR)) /
      Math.max(1e-6, dist(px(P.noseL), px(P.noseR))),
    1.618,
    0.22,
  );
  const faceIndex = gauss(dist(px(P.forehead), px(P.chin)) / faceWidth, 1.42, 0.13);
  const harmony = 100 * (0.34 * thirds + 0.33 * phi + 0.33 * faceIndex);

  // Score: weighted quality, mapped onto the 0–8 PSL scale.
  const qEsr = gauss(eyeSpacingRatio, 1.0, 0.16);
  const qCan = 1 / (1 + Math.exp(-canthalTilt / 3));
  const qMid = gauss(midfaceRatio, 1.0, 0.11);
  const qJaw = gauss(jawlineAngle, 106, 13);
  const qSym = symmetry / 100;
  const qHar = harmony / 100;
  const q =
    0.2 * qEsr + 0.14 * qCan + 0.18 * qMid + 0.2 * qJaw + 0.16 * qSym + 0.12 * qHar;
  const score = Math.max(0, Math.min(8, Math.round(8 * q * q)));

  const verdictOf = (key: DimensionKey): Verdict => {
    switch (key) {
      case "eyeSpacing":
        return eyeSpacingRatio < 0.9 ? 0 : eyeSpacingRatio > 1.1 ? 2 : 1;
      case "canthalTilt":
        return canthalTilt < -2 ? 0 : canthalTilt > 2 ? 2 : 1;
      case "midface":
        return midfaceRatio < 0.92 ? 0 : midfaceRatio > 1.08 ? 2 : 1;
      case "jawline":
        return jawlineAngle < 98 ? 0 : jawlineAngle > 118 ? 2 : 1;
    }
  };

  return {
    score,
    dimensions: [
      { key: "eyeSpacing", value: eyeSpacingRatio, verdict: verdictOf("eyeSpacing") },
      { key: "canthalTilt", value: canthalTilt, verdict: verdictOf("canthalTilt") },
      { key: "midface", value: midfaceRatio, verdict: verdictOf("midface") },
      { key: "jawline", value: jawlineAngle, verdict: verdictOf("jawline") },
    ],
    symmetry,
    harmony,
    width: W,
    height: H,
  };
}
