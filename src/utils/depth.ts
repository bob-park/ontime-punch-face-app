export const DEPTH = {
  /** 얼굴 상자에서 가운데 이만큼만 쓴다(가장자리의 배경을 피한다) */
  FACE_INNER: 0.6,
  MIN_VALID_RATIO: 0.8,
  /** 상위 10% − 하위 10% 깊이 차가 이보다 크면 배경이 섞인 것으로 본다 */
  MAX_RANGE_M: 0.15,
  /** 가장 잘 맞는 80% 점의 평면 RMS 잔차가 이보다 작으면 사진·화면 같은 평면(임시값, 실기기에서 다시 잰다) */
  FLAT_RMS_M: 0.003,
  /** 두 평면으로 나눠 맞춘 RMS 가 이보다 작으면 평면 + 두 번째 면(엄지, 가장자리 뒤의 몸)으로 보고 평면(임시값) */
  FLAT_TWO_PLANE_RMS_M: 0.0015,
  /** 잘라 낸 굴곡이 이보다 크면 얼굴이 아니다(실제 얼굴 4.2~5.9mm, 임시값) */
  MAX_TRIMMED_RMS_M: 0.015,
  /** 얼굴로 보기에 너무 큰 굴곡(전체 점의 RMS) */
  MAX_RMS_M: 0.04,
  /** 평면 맞춤마다 잔차가 큰 쪽에서 빼는 점의 비율 */
  TRIM_RATIO: 0.2,
  /** 처음 맞춤 뒤에 점을 골라 다시 맞추는 횟수 */
  TRIM_ROUNDS: 3,
  /** 이보다 멀면 'far'(가까이 오도록 안내한다). 그보다 먼 평면의 잡음은 재 보지 않았다 */
  MAX_DISTANCE_M: 0.6,
  MIN_POINTS: 200,
  /** 다른 얼굴이 가장 큰 얼굴 넓이의 이 비율을 넘으면 어느 얼굴을 판정했는지 모호하다 */
  SECOND_FACE_RATIO: 0.6,
  VERIFY_TIMEOUT_MS: 1000,
};

export type DepthVerdict = 'live' | 'flat' | 'far' | 'unknown';

export interface DepthMeasure {
  points: number;
  validRatio: number;
  medianM: number;
  rangeM: number;
  rmsM: number;
  trimmedRmsM: number;
  /** 두 평면으로 가장 잘 나눴을 때 가까운 평면 잔차가 작은 1 − TRIM_RATIO 점의 RMS */
  twoPlaneRmsM: number;
}

// 두 평면 측정에서 처음 맞춤 뒤 다시 나눠 맞추는 최대 횟수
const TWO_PLANE_ROUNDS = 5;

/** 깊이 픽셀 좌표. x1, y1 은 포함하지 않는 끝 */
export interface DepthBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** 화면 좌표 얼굴 상자 */
export interface ScreenBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

// 실제 얼굴로 인정하는 데 필요한 연속 'live' 프레임 수
const LIVE_FRAMES = 2;

/** 한 요청에서 지금까지 본 프레임: 연속 'live' 수와 마지막 프레임 판정 */
export interface VerifyProgress {
  lives: number;
  last?: DepthVerdict;
}

/**
 * 프레임 판정 하나를 요청의 진행 상태에 더한다. 요청이 끝나면 done 에 최종 판정이 담긴다.
 * 'flat' 은 즉시 끝내고, 'live' 는 연속 두 번이어야 끝내며, 'unknown'·'far' 는 끝내지 않고 연속 'live' 만 끊는다.
 */
export function stepVerify(progress: VerifyProgress, frame: DepthVerdict): VerifyProgress & { done?: DepthVerdict } {
  if (frame === 'flat') {
    return { lives: 0, last: frame, done: 'flat' };
  }

  const lives = frame === 'live' ? progress.lives + 1 : 0;

  return { lives, last: frame, done: lives >= LIVE_FRAMES ? 'live' : undefined };
}

/** 시간 안에 끝나지 않은 요청의 판정. 마지막 프레임이 너무 멀었을 때만 'far', 그 밖에는 'unknown' */
export function timeoutVerdict(progress: VerifyProgress): DepthVerdict {
  return progress.last === 'far' ? 'far' : 'unknown';
}

/** 판정한 얼굴 상자와 지금 상자의 중심이 판정한 상자 폭의 절반 넘게 떨어지지 않았는가 */
export function isSameBox(verified: ScreenBox, current: ScreenBox): boolean {
  const dx = current.x + current.width / 2 - (verified.x + verified.width / 2);
  const dy = current.y + current.height / 2 - (verified.y + verified.height / 2);
  return Math.hypot(dx, dy) <= verified.width / 2;
}

/** 카메라 좌표(0~1) 점들을 감싸는 깊이 픽셀 상자. 프레임 밖은 잘라낸다 */
export function depthBoxFromCamera(points: { x: number; y: number }[], width: number, height: number): DepthBox {
  'worklet';
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  return {
    x0: Math.min(width, Math.max(0, Math.round(minX * width))),
    y0: Math.min(height, Math.max(0, Math.round(minY * height))),
    x1: Math.min(width, Math.max(0, Math.round(maxX * width))),
    y1: Math.min(height, Math.max(0, Math.round(maxY * height))),
  };
}

/**
 * use[i] 가 1 인 점에 최소제곱 평면 z = a·u + b·v + c 를 맞춰 out 에 [a, b, c] 를 쓴다.
 * 못 맞추면(점 없음, 행렬식 0, 유한하지 않은 값) false.
 */
function fitPlane(u: Float64Array, v: Float64Array, z: Float64Array, use: Uint8Array, out: Float64Array): boolean {
  'worklet';
  let n = 0;
  let sx = 0;
  let sy = 0;
  let sz = 0;
  let sxx = 0;
  let sxy = 0;
  let syy = 0;
  let sxz = 0;
  let syz = 0;
  for (let i = 0; i < z.length; i += 1) {
    if (!use[i]) continue;
    n += 1;
    sx += u[i];
    sy += v[i];
    sz += z[i];
    sxx += u[i] * u[i];
    sxy += u[i] * v[i];
    syy += v[i] * v[i];
    sxz += u[i] * z[i];
    syz += v[i] * z[i];
  }

  // [sxx sxy sx; sxy syy sy; sx sy n] · [a b c] = [sxz syz sz] 를 크라메르 공식으로 푼다
  const det = sxx * (syy * n - sy * sy) - sxy * (sxy * n - sy * sx) + sx * (sxy * sy - syy * sx);
  if (det === 0 || !Number.isFinite(det)) return false;
  out[0] = (sxz * (syy * n - sy * sy) - sxy * (syz * n - sy * sz) + sx * (syz * sy - syy * sz)) / det;
  out[1] = (sxx * (syz * n - sz * sy) - sxz * (sxy * n - sy * sx) + sx * (sxy * sz - syz * sx)) / det;
  out[2] = (sxx * (syy * sz - sy * syz) - sxy * (sxy * sz - syz * sx) + sxz * (sxy * sy - syy * sx)) / det;
  return Number.isFinite(out[0]) && Number.isFinite(out[1]) && Number.isFinite(out[2]);
}

/** use[i] 가 1 인 점의 평면 잔차 RMS */
function planeRms(u: Float64Array, v: Float64Array, z: Float64Array, use: Uint8Array, plane: Float64Array): number {
  'worklet';
  let n = 0;
  let sse = 0;
  for (let i = 0; i < z.length; i += 1) {
    if (!use[i]) continue;
    const r = z[i] - (plane[0] * u[i] + plane[1] * v[i] + plane[2]);
    n += 1;
    sse += r * r;
  }
  return Math.sqrt(sse / n);
}

/**
 * 처음 나눈 두 무리(inA[i] 가 1 / 0)에 평면을 하나씩 맞추고, 점마다 잔차가 작은 평면으로 다시 나눠 맞추기를
 * 최대 TWO_PLANE_ROUNDS 번 한다(바뀐 점이 없으면 멈춘다). 마지막으로 맞춘 두 평면에 대해 점마다 가까운 평면의
 * 잔차를 구하고 작은 keep 개의 RMS 를 돌려준다. 한 번도 두 평면을 맞추지 못하면 NaN. inA 를 고쳐 쓴다.
 */
function twoPlaneRms(u: Float64Array, v: Float64Array, z: Float64Array, inA: Uint8Array, keep: number): number {
  'worklet';
  const n = z.length;
  const inB = new Uint8Array(n);
  const pa = new Float64Array(3);
  const pb = new Float64Array(3);
  const best = new Float64Array(6);
  let fitted = false;
  for (let round = 0; ; round += 1) {
    let countA = 0;
    for (let i = 0; i < n; i += 1) {
      inB[i] = 1 - inA[i];
      countA += inA[i];
    }
    if (countA < 3 || n - countA < 3 || !fitPlane(u, v, z, inA, pa) || !fitPlane(u, v, z, inB, pb)) break;
    best.set(pa, 0);
    best.set(pb, 3);
    fitted = true;
    if (round === TWO_PLANE_ROUNDS) break;
    let changed = false;
    for (let i = 0; i < n; i += 1) {
      const ra = Math.abs(z[i] - (pa[0] * u[i] + pa[1] * v[i] + pa[2]));
      const rb = Math.abs(z[i] - (pb[0] * u[i] + pb[1] * v[i] + pb[2]));
      const a = ra <= rb ? 1 : 0;
      if (a !== inA[i]) {
        inA[i] = a;
        changed = true;
      }
    }
    if (!changed) break;
  }
  if (!fitted) return NaN;

  const residuals = new Float64Array(n);
  for (let i = 0; i < n; i += 1) {
    const ra = Math.abs(z[i] - (best[0] * u[i] + best[1] * v[i] + best[2]));
    const rb = Math.abs(z[i] - (best[3] * u[i] + best[4] * v[i] + best[5]));
    residuals[i] = Math.min(ra, rb);
  }
  residuals.sort();
  let sse = 0;
  for (let i = 0; i < keep; i += 1) sse += residuals[i] * residuals[i];
  return Math.sqrt(sse / keep);
}

/**
 * 상자 안의 유효 점(유한, 0 초과이고 깊이 중앙값에서 MAX_RANGE_M 이내) 수·비율, 깊이 중앙값,
 * 상위 10% − 하위 10% 깊이 차, 최소제곱 평면 z = a·x + b·y + c 의 RMS 잔차(rmsM, 전체 점)와
 * 평면에 가장 잘 맞는 1 − TRIM_RATIO 의 점만으로 다시 맞춘 RMS 잔차(trimmedRmsM).
 * 두 평면으로 나눠 맞춘 RMS(twoPlaneRmsM).
 * 평면을 못 맞추면(유효 점 없음, 행렬식 0) 해당 RMS 는 NaN.
 */
export function measureDepth(data: ArrayLike<number>, stride: number, box: DepthBox): DepthMeasure {
  'worklet';
  const { x0, y0, x1, y1 } = box;
  const area = Math.max(0, x1 - x0) * Math.max(0, y1 - y0);
  // 상자 중심을 원점으로 두어 정규방정식의 수치 오차를 줄인다. 한 줄짜리 상자는 y 가 모두 0 이 되어 행렬식이 정확히 0
  const cx = (x0 + x1 - 1) / 2;
  const cy = (y0 + y1 - 1) / 2;
  const none = { points: 0, validRatio: 0, medianM: NaN, rangeM: NaN, rmsM: NaN, trimmedRmsM: NaN, twoPlaneRmsM: NaN };

  // 1) 유효 점(유한, 0 초과)의 깊이 중앙값
  const values = new Float64Array(area);
  let valid = 0;
  for (let y = y0; y < y1; y += 1) {
    for (let x = x0; x < x1; x += 1) {
      const z = data[y * stride + x];
      if (Number.isFinite(z) && z > 0) {
        values[valid] = z;
        valid += 1;
      }
    }
  }
  if (valid === 0) return none;
  const sorted = values.subarray(0, valid).sort();
  const median = (sorted[(valid - 1) >> 1] + sorted[valid >> 1]) / 2;
  // 2) 중앙값에서 MAX_RANGE_M 넘게 떨어진 점(얼굴 뒤 배경)은 유효 점으로 세지 않는다
  const lo = median - DEPTH.MAX_RANGE_M;
  const hi = median + DEPTH.MAX_RANGE_M;

  const us = new Float64Array(valid);
  const vs = new Float64Array(valid);
  const zs = new Float64Array(valid);
  let n = 0;
  for (let y = y0; y < y1; y += 1) {
    for (let x = x0; x < x1; x += 1) {
      const z = data[y * stride + x];
      if (!(z > 0 && z >= lo && z <= hi)) continue;
      us[n] = x - cx;
      vs[n] = y - cy;
      zs[n] = z;
      n += 1;
    }
  }
  if (n === 0) return none;
  const u = us.subarray(0, n);
  const v = vs.subarray(0, n);
  const z = zs.subarray(0, n);

  // 남긴 점은 sorted 에서 [lo, hi] 안의 연속 구간이다
  let first = 0;
  while (sorted[first] < lo) first += 1;
  const medianM = (sorted[first + ((n - 1) >> 1)] + sorted[first + (n >> 1)]) / 2;
  const rangeM = sorted[first + Math.floor(n * 0.9)] - sorted[first + Math.floor(n * 0.1)];

  // 3) 전체 점으로 맞춘 뒤, 잔차가 작은 점만 골라 다시 맞추기를 TRIM_ROUNDS 번 한다.
  // 평면 일부를 가린 손가락이나 가장자리 뒤의 몸처럼 소수의 점이 RMS 를 부풀리지 못하게 한다
  const use = new Uint8Array(n).fill(1);
  const plane = new Float64Array(3);
  if (!fitPlane(u, v, z, use, plane))
    return { points: n, validRatio: n / area, medianM, rangeM, rmsM: NaN, trimmedRmsM: NaN, twoPlaneRmsM: NaN };
  const rmsM = planeRms(u, v, z, use, plane);
  const keep = n - Math.floor(n * DEPTH.TRIM_RATIO);

  // 4) 두 평면 측정: 한 평면 잔차의 부호로 나눠 시작한 값과 깊이 중앙값 위아래로 나눠 시작한 값 중 작은 쪽
  const bySign = new Uint8Array(n);
  const byDepth = new Uint8Array(n);
  for (let i = 0; i < n; i += 1) {
    bySign[i] = z[i] - (plane[0] * u[i] + plane[1] * v[i] + plane[2]) < 0 ? 1 : 0;
    byDepth[i] = z[i] < medianM ? 1 : 0;
  }
  const twoA = twoPlaneRms(u, v, z, bySign, keep);
  const twoB = twoPlaneRms(u, v, z, byDepth, keep);
  const twoPlaneRmsM = Number.isFinite(twoA) && !(twoB < twoA) ? twoA : twoB;

  const residuals = new Float64Array(n);
  let trimmedRmsM = NaN;
  for (let round = 0; round < DEPTH.TRIM_ROUNDS; round += 1) {
    for (let i = 0; i < n; i += 1) residuals[i] = Math.abs(z[i] - (plane[0] * u[i] + plane[1] * v[i] + plane[2]));
    const limit = residuals.slice().sort()[keep - 1];
    let kept = 0;
    for (let i = 0; i < n; i += 1) {
      use[i] = kept < keep && residuals[i] <= limit ? 1 : 0;
      kept += use[i];
    }
    if (!fitPlane(u, v, z, use, plane)) break;
    if (round === DEPTH.TRIM_ROUNDS - 1) trimmedRmsM = planeRms(u, v, z, use, plane);
  }

  return { points: n, validRatio: n / area, medianM, rangeM, rmsM, trimmedRmsM, twoPlaneRmsM };
}

/**
 * 판정할 수 없는 경우는 모두 'unknown', 너무 멀면 'far'(fail closed).
 * 'live' 는 한 평면으로도 두 평면으로도 설명되지 않는 굴곡이 얼굴 범위 안에 있을 때만
 */
export function judgeDepth(data: ArrayLike<number>, stride: number, box: DepthBox): DepthVerdict {
  'worklet';
  const { points, validRatio, medianM, rangeM, rmsM, trimmedRmsM, twoPlaneRmsM } = measureDepth(data, stride, box);
  if (points < DEPTH.MIN_POINTS) return 'unknown';
  if (validRatio < DEPTH.MIN_VALID_RATIO) return 'unknown';
  if (!(medianM <= DEPTH.MAX_DISTANCE_M)) return 'far';
  if (rangeM > DEPTH.MAX_RANGE_M) return 'unknown';
  if (!Number.isFinite(trimmedRmsM)) return 'unknown';
  if (trimmedRmsM < DEPTH.FLAT_RMS_M) return 'flat';
  // NaN 은 여기서 정하지 않는다(잡음 없는 평면은 위에서 이미 걸린다)
  if (twoPlaneRmsM < DEPTH.FLAT_TWO_PLANE_RMS_M) return 'flat';
  if (trimmedRmsM > DEPTH.MAX_TRIMMED_RMS_M) return 'unknown';
  if (!(rmsM <= DEPTH.MAX_RMS_M)) return 'unknown';
  return 'live';
}
