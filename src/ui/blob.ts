/**
 * 반죽 퍼짐 모양 생성 (D033: 중앙부터 불규칙한 액체처럼, 원 확대 금지).
 * 여러 개의 노이즈 blob을 시간차로 키우고, 각 blob의 외곽은 고조파 노이즈 + 투입량에 따른 위상 이동으로
 * 출렁이며 금형 clipPath 안에서 모양을 따라 채워진다.
 */

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Pt = [number, number];

/** Catmull-Rom → 닫힌 cubic bezier path */
function smoothClosed(pts: Pt[]): string {
  const n = pts.length;
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C${c1x.toFixed(1)} ${c1y.toFixed(1)} ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d + ' Z';
}

interface BlobSpec {
  dx: number;
  dy: number;
  delay: number; // 0~1 투입량 중 이 시점부터 성장
  size: number; // 최대 반경 배율
  harmonics: { k: number; amp: number; phase: number; drift: number }[];
}

const cache = new Map<number, BlobSpec[]>();

function specsFor(seed: number): BlobSpec[] {
  const hit = cache.get(seed);
  if (hit) return hit;
  const rnd = mulberry32(seed * 7919 + 13);
  const mk = (dx: number, dy: number, delay: number, size: number): BlobSpec => ({
    dx,
    dy,
    delay,
    size,
    harmonics: [2, 3, 4, 5, 7].map((k) => ({
      k,
      amp: (0.05 + rnd() * 0.11) / (k * 0.45),
      phase: rnd() * Math.PI * 2,
      drift: (rnd() - 0.5) * 6,
    })),
  });
  const specs: BlobSpec[] = [
    mk((rnd() - 0.5) * 6, (rnd() - 0.5) * 4, 0, 1),
    // 몸통 → 머리/꼬리 방향으로 뒤늦게 번지는 보조 흐름
    mk(-22 - rnd() * 8, (rnd() - 0.5) * 8, 0.18 + rnd() * 0.12, 0.62),
    mk(22 + rnd() * 10, (rnd() - 0.5) * 8, 0.22 + rnd() * 0.15, 0.6),
    mk((rnd() - 0.5) * 20, (rnd() > 0.5 ? 1 : -1) * (8 + rnd() * 6), 0.35 + rnd() * 0.15, 0.5),
  ];
  cache.set(seed, specs);
  return specs;
}

const easeOut = (t: number) => 1 - Math.pow(1 - t, 1.7);

/**
 * @param t 0~1 투입 진행도
 * @param cx,cy 금형 중심
 * @param maxR 완전히 찼을 때(가로) 반경. 세로는 aspect 배율.
 */
export function batterBlobPaths(seed: number, t: number, cx: number, cy: number, maxR: number, aspect = 0.62): string[] {
  if (t <= 0.001) return [];
  const out: string[] = [];
  const N = 36;
  for (const sp of specsFor(seed)) {
    const local = (t - sp.delay) / (1 - sp.delay);
    if (local <= 0) continue;
    // 다 찼을 때는 확실히 금형을 덮도록 1.15배
    const R = maxR * sp.size * (t >= 0.999 ? 1.25 : easeOut(Math.min(1, local)) * 1.08) + 2;
    const pts: Pt[] = [];
    for (let i = 0; i < N; i++) {
      const th = (i / N) * Math.PI * 2;
      let m = 1;
      for (const h of sp.harmonics) m += h.amp * Math.sin(h.k * th + h.phase + local * h.drift);
      // 가장자리로 갈수록 출렁임이 줄어들도록(가득 차면 금형 모양 그대로)
      const wobble = 1 - Math.min(1, t) * 0.55;
      m = 1 + (m - 1) * wobble;
      pts.push([cx + sp.dx * Math.min(1, local * 1.4) + Math.cos(th) * R * m, cy + sp.dy * Math.min(1, local * 1.4) + Math.sin(th) * R * m * aspect]);
    }
    out.push(smoothClosed(pts));
  }
  return out;
}
