export const DEPTH = {
  /** 얼굴 상자에서 가운데 이만큼만 쓴다(가장자리의 배경을 피한다) */
  FACE_INNER: 0.6,
  MIN_VALID_RATIO: 0.8,
  /** 상위 10% − 하위 10% 깊이 차가 이보다 크면 배경이 섞인 것으로 본다 */
  MAX_RANGE_M: 0.15,
  /** 평면 맞춤 RMS 잔차가 이보다 작으면 사진·화면 같은 평면 */
  FLAT_RMS_M: 0.005,
  /** 얼굴로 보기에 너무 큰 굴곡 */
  MAX_RMS_M: 0.04,
  MIN_POINTS: 30,
  VERIFY_TIMEOUT_MS: 1000,
};

export type DepthVerdict = 'live' | 'flat' | 'unknown';

/** 깊이 픽셀 좌표. x1, y1 은 포함하지 않는 끝 */
export interface DepthBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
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
 * 상자 안의 유효 점(유한, 0 초과이고 깊이 중앙값에서 MAX_RANGE_M 이내) 수·비율, 상위 10% − 하위 10% 깊이 차,
 * 최소제곱 평면 z = a·x + b·y + c 의 RMS 잔차. 평면을 못 맞추면(유효 점 없음, 행렬식 0) rmsM 은 NaN.
 */
export function measureDepth(
  data: ArrayLike<number>,
  stride: number,
  box: DepthBox,
): { points: number; validRatio: number; rangeM: number; rmsM: number } {
  'worklet';
  const { x0, y0, x1, y1 } = box;
  const area = Math.max(0, x1 - x0) * Math.max(0, y1 - y0);
  // 상자 중심을 원점으로 두어 정규방정식의 수치 오차를 줄인다. 한 줄짜리 상자는 y 가 모두 0 이 되어 행렬식이 정확히 0
  const cx = (x0 + x1 - 1) / 2;
  const cy = (y0 + y1 - 1) / 2;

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
  if (valid === 0) return { points: 0, validRatio: 0, rangeM: NaN, rmsM: NaN };
  const sorted = values.subarray(0, valid).sort();
  const median = (sorted[(valid - 1) >> 1] + sorted[valid >> 1]) / 2;
  // 2) 중앙값에서 MAX_RANGE_M 넘게 떨어진 점(얼굴 뒤 배경)은 유효 점으로 세지 않는다
  const lo = median - DEPTH.MAX_RANGE_M;
  const hi = median + DEPTH.MAX_RANGE_M;

  let n = 0;
  let sx = 0;
  let sy = 0;
  let sz = 0;
  let sxx = 0;
  let sxy = 0;
  let syy = 0;
  let sxz = 0;
  let syz = 0;
  for (let y = y0; y < y1; y += 1) {
    for (let x = x0; x < x1; x += 1) {
      const z = data[y * stride + x];
      if (!(z > 0 && z >= lo && z <= hi)) continue;
      const u = x - cx;
      const v = y - cy;
      n += 1;
      sx += u;
      sy += v;
      sz += z;
      sxx += u * u;
      sxy += u * v;
      syy += v * v;
      sxz += u * z;
      syz += v * z;
    }
  }
  if (n === 0) return { points: 0, validRatio: 0, rangeM: NaN, rmsM: NaN };

  // 남긴 점은 sorted 에서 [lo, hi] 안의 연속 구간이다
  let first = 0;
  while (sorted[first] < lo) first += 1;
  const rangeM = sorted[first + Math.floor(n * 0.9)] - sorted[first + Math.floor(n * 0.1)];

  // [sxx sxy sx; sxy syy sy; sx sy n] · [a b c] = [sxz syz sz] 를 크라메르 공식으로 푼다
  const det = sxx * (syy * n - sy * sy) - sxy * (sxy * n - sy * sx) + sx * (sxy * sy - syy * sx);
  let rmsM = NaN;
  if (det !== 0 && Number.isFinite(det)) {
    const a = (sxz * (syy * n - sy * sy) - sxy * (syz * n - sy * sz) + sx * (syz * sy - syy * sz)) / det;
    const b = (sxx * (syz * n - sz * sy) - sxz * (sxy * n - sy * sx) + sx * (sxy * sz - syz * sx)) / det;
    const c = (sxx * (syy * sz - sy * syz) - sxy * (sxy * sz - syz * sx) + sxz * (sxy * sy - syy * sx)) / det;
    let sse = 0;
    for (let y = y0; y < y1; y += 1) {
      for (let x = x0; x < x1; x += 1) {
        const z = data[y * stride + x];
        if (!(z > 0 && z >= lo && z <= hi)) continue;
        const r = z - (a * (x - cx) + b * (y - cy) + c);
        sse += r * r;
      }
    }
    rmsM = Math.sqrt(sse / n);
  }

  return { points: n, validRatio: n / area, rangeM, rmsM };
}

/** 판정할 수 없는 경우는 모두 'unknown'(fail closed). 'live' 는 굴곡이 얼굴 범위 안에 있을 때만 */
export function judgeDepth(data: ArrayLike<number>, stride: number, box: DepthBox): DepthVerdict {
  'worklet';
  const { points, validRatio, rangeM, rmsM } = measureDepth(data, stride, box);
  if (points < DEPTH.MIN_POINTS) return 'unknown';
  if (validRatio < DEPTH.MIN_VALID_RATIO) return 'unknown';
  if (rangeM > DEPTH.MAX_RANGE_M) return 'unknown';
  if (!Number.isFinite(rmsM)) return 'unknown';
  if (rmsM < DEPTH.FLAT_RMS_M) return 'flat';
  if (rmsM > DEPTH.MAX_RMS_M) return 'unknown';
  return 'live';
}
