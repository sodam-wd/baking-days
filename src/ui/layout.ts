/**
 * 레이아웃 상수 (visual 소유). 설계 기준 1280×720.
 * 이미지 위치/크기는 여기와 src/assets/manifest.ts 에서만 조정한다.
 * 게임 밸런스 값은 여기 두지 않는다(src/data 사용).
 *
 * 풀블리드 스테이지(D105): scale = min(vw/1280, vh/720), 스테이지 논리 크기 = (vw/scale)×(vh/scale).
 * → 항상 뷰포트를 정확히 채우고 논리 크기는 1280×720 이상. 배경은 스테이지 전체를 덮고,
 *   영업 화면: 손님 영역은 가운데 설계 박스(1280 폭, 아래 정렬) + 좌측 대기열, 작업대는 스테이지 전체 폭.
 */
import type { Stage } from '../contracts/types';

export const STAGE_W = 1280;
export const STAGE_H = 720;

/** 탭 비활성 복귀 등 큰 프레임 간격 clamp */
export const MAX_TICK_DT_MS = 100;

/** 알림 토스트 자동 닫힘 */
export const TOAST_MS = 3500;

/** 금형 탭 판정: pointerdown→pointerup 사이 이동 허용치(논리 px) */
export const TAP_SLOP_PX = 28;

export type Rect = { x: number; y: number; w: number; h: number };

/**
 * 영업 화면 좌표 (설계 박스 1280×720 기준, 아래 정렬).
 * 손님 영역(대기열·정면 손님·말풍선·대화 초상화)은 1차 버전(499683f) 크기·위치 그대로.
 * 작업대는 카운터선 아래 남은 높이 × 스테이지 전체 폭을 쓰고, 현재 단계에 필요한 통·금형만 배치한다
 * (개수·실제 폭에 맞춰 benchLayout 으로 크기·간격 계산).
 */
export const SERVICE_LAYOUT = {
  /** 카운터(나무 상판) 윗면 = 1차 버전 카운터선 */
  counterTop: 330,
  // ── 상단 손님 영역 (D041, 1차 버전 값) ──
  queue: { x: 12, y: 64, w: 330, h: 258 } as Rect,          // 좌측 가장자리 그룹
  ordering: { x: 360, y: 58, w: 280, h: 272 } as Rect,      // 가운데 (아래 끝 = 카운터선)
  bubble: { x: 656, y: 66, w: 612, h: 256 } as Rect,        // 가운데 박스 (정면 손님 오른쪽)
};

/** 작업대 치수 (논리 px). 좌 봉투 · 가운데 통+불판 · 우 트레이 */
export const BENCH = {
  topGap: 10, bottomGap: 6, sideInset: 8, colGap: 14,
  bags: { w: 168, h: 196 },
  tray: { w: 256, h: 196 },
  vGap: 8,
  tubGap: 8, tubAspect: 2.0, tubH1: 96, tubH2: 64, tubMinW: 100, tubSpread: 0.3,
  panAspect: 160 / 108, panGap: 10, panMaxH: 210, panSpread: 0.4,
  griddlePadX: 30, griddlePadY: 12, griddleHandle: 26,
};

export type BenchLayout = {
  tub: { rows: number; cols: number; w: number; h: number; gapX: number; gapY: number };
  pan: { rows: number; cols: number; w: number; h: number; gapX: number; gapY: number };
  griddle: { w: number; h: number };
};

/** 가운데 영역(w×h)에 통 nTubs개, 금형 nPans개를 가장 크게·넓게 배치하는 그리드 계산 */
export function benchLayout(w: number, h: number, nTubs: number, nPans: number): BenchLayout {
  const B = BENCH;
  const tubN = Math.max(1, nTubs);
  const panN = Math.max(1, nPans);
  let best: (BenchLayout & { score: number }) | null = null;
  for (const tubRows of [1, 2]) {
    if (tubRows > tubN) continue;
    const tubCols = Math.ceil(tubN / tubRows);
    const tubH0 = tubRows === 1 ? B.tubH1 : B.tubH2;
    let tubW = Math.min(tubH0 * B.tubAspect, (w - (tubCols - 1) * B.tubGap) / tubCols);
    const tubH = Math.min(tubH0, tubW / 1.6);
    if (tubW < B.tubMinW && tubRows === 1 && tubN > 2) continue;
    tubW = Math.floor(tubW);
    const tubGapX = Math.floor(Math.min(tubW * B.tubSpread, tubCols > 1 ? (w - tubCols * tubW) / (tubCols - 1) : 0));
    const tubsH = tubRows * tubH + (tubRows - 1) * B.tubGap;
    const griddleMaxH = h - tubsH - B.vGap;
    for (const panRows of [1, 2]) {
      if (panRows > panN) continue;
      const panCols = Math.ceil(panN / panRows);
      const innerW = w - 2 * B.griddleHandle - 2 * B.griddlePadX;
      const innerH = griddleMaxH - 2 * B.griddlePadY;
      let ph = Math.min(B.panMaxH, (innerH - (panRows - 1) * B.panGap) / panRows);
      let pw = ph * B.panAspect;
      if (pw * panCols + (panCols - 1) * B.panGap > innerW) {
        pw = (innerW - (panCols - 1) * B.panGap) / panCols;
        ph = pw / B.panAspect;
      }
      pw = Math.floor(pw);
      ph = Math.floor(ph);
      if (ph < 60) continue;
      const panGapX = Math.floor(Math.max(B.panGap, Math.min(pw * B.panSpread, panCols > 1 ? (innerW - panCols * pw) / (panCols - 1) : 0)));
      const gw = panCols * pw + (panCols - 1) * panGapX + 2 * B.griddlePadX;
      const gh = panRows * ph + (panRows - 1) * B.panGap + 2 * B.griddlePadY;
      // 금형 크기 우선, 그다음 가로 활용(빈 나무 띠 최소화)
      const score = ph * 1000 + gw + tubH;
      if (!best || score > best.score) {
        best = {
          score,
          tub: { rows: tubRows, cols: tubCols, w: tubW, h: Math.floor(tubH), gapX: Math.max(B.tubGap, tubGapX), gapY: B.tubGap },
          pan: { rows: panRows, cols: panCols, w: pw, h: ph, gapX: panGapX, gapY: B.panGap },
          griddle: { w: gw, h: gh },
        };
      }
    }
  }
  if (!best) {
    const ph = 60;
    const pw = Math.floor(ph * B.panAspect);
    const cols = Math.ceil(panN / 2);
    return {
      tub: { rows: 2, cols: Math.ceil(tubN / 2), w: 96, h: 56, gapX: 6, gapY: 6 },
      pan: { rows: 2, cols, w: pw, h: ph, gapX: 8, gapY: 8 },
      griddle: { w: cols * pw + (cols - 1) * 8 + 2 * B.griddlePadX, h: 2 * ph + 8 + 2 * B.griddlePadY },
    };
  }
  return best;
}

/** 정면 손님은 카운터 뒤에 선다: 카운터선에서 잘리는 표시 높이 (주문·특별 대화 공통 기준선) */
export const CUSTOMER_CLIP_H = SERVICE_LAYOUT.counterTop - SERVICE_LAYOUT.ordering.y;

/** 단계별 장식 화분 위치 (창가, 가운데 박스 기준, 1차 버전 값) */
export const PLANT_SPOTS = [{ x: 600, y: 270 }, { x: 318, y: 270 }, { x: 8, y: 270 }];

/** 단계별 영업 배경 레이어(간판/카운터/벽/조명) — 순수 시각 데이터 */
export const SERVICE_THEME: Record<Stage, {
  wall: string; counter: string; counterEdge: string; light: number; signText: string;
  stringLights: boolean; plants: number; awning: [string, string];
}> = {
  1: { wall: '#6b4a3a', counter: '#d4a473', counterEdge: '#a8774c', light: 0.25, signText: '골목길 붕어빵', stringLights: false, plants: 0, awning: ['#d9644f', '#FFF3DF'] },
  2: { wall: '#704c3b', counter: '#d8aa78', counterEdge: '#aa7a4e', light: 0.35, signText: '포장마차 붕어빵', stringLights: false, plants: 0, awning: ['#d0533f', '#FFF3DF'] },
  3: { wall: '#7a5442', counter: '#ddb07e', counterEdge: '#ae7f52', light: 0.45, signText: '작은 붕어빵 가게', stringLights: false, plants: 1, awning: ['#c9573f', '#F7E3C3'] },
  4: { wall: '#835c48', counter: '#e2b785', counterEdge: '#b48557', light: 0.6, signText: '붕어빵 전문점', stringLights: true, plants: 2, awning: ['#e0894a', '#FFF3DF'] },
  5: { wall: '#8d634c', counter: '#e8c08e', counterEdge: '#ba8b5c', light: 0.75, signText: '프리미엄 붕어빵 전문점', stringLights: true, plants: 3, awning: ['#E9B567', '#FFF3DF'] },
};

/** 손님 fallback 색 (이미지 로드 실패 시) */
export const PERSON_COLORS = ['#C9A78F', '#A4B39A', '#E9B567', '#d98e73', '#9fb3c8'];
