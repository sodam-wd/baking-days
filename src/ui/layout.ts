/**
 * 레이아웃 상수 (visual 소유). 1280×720 스테이지 좌표.
 * 이미지 위치/크기는 여기와 src/assets/manifest.ts 에서만 조정한다.
 * 게임 밸런스 값은 여기 두지 않는다(src/data 사용).
 */
import type { Stage } from '../contracts/types';

export const STAGE_W = 1280;
export const STAGE_H = 720;

/** 탭 비활성 복귀 등 큰 프레임 간격 clamp */
export const MAX_TICK_DT_MS = 100;

/** 알림 토스트 자동 닫힘 */
export const TOAST_MS = 3500;

export type Rect = { x: number; y: number; w: number; h: number };

/** 영업 화면 영역 */
export const SERVICE_LAYOUT = {
  hud: { x: 0, y: 0, w: 1280, h: 52 } as Rect,
  customerZone: { x: 0, y: 52, w: 1280, h: 278 } as Rect,
  queue: { x: 12, y: 64, w: 330, h: 258 } as Rect,
  ordering: { x: 360, y: 58, w: 280, h: 272 } as Rect,
  bubble: { x: 656, y: 66, w: 612, h: 256 } as Rect,
  counter: { x: 0, y: 330, w: 1280, h: 390 } as Rect,
  batter: { x: 10, y: 340, w: 112, h: 150 } as Rect,
  tubs: { x: 130, y: 338, w: 1000, h: 112 } as Rect,
  pans: { x: 130, y: 456, w: 660, h: 258 } as Rect,
  tray: { x: 800, y: 456, w: 330, h: 258 } as Rect,
  bags: { x: 1140, y: 338, w: 130, h: 200 } as Rect,
  bin: { x: 1140, y: 546, w: 130, h: 168 } as Rect,
  leftTools: { x: 10, y: 500, w: 112, h: 214 } as Rect,
};

/** 금형 그리드: 2행 × 4열 (최대 8, 확정) */
export const PAN_GRID = { cols: 4, cellW: 160, cellH: 124, gap: 6, maxCellW: 220 };

/** 단계별 장식 화분 위치 (창가) */
export const PLANT_SPOTS = [{ x: 600, y: 270 }, { x: 318, y: 270 }, { x: 8, y: 270 }];

/** 단계별 영업 배경 레이어(간판/카운터/벽/조명) — 순수 시각 데이터 */
export const SERVICE_THEME: Record<Stage, {
  wall: string; counter: string; counterEdge: string; light: number; signText: string;
  stringLights: boolean; plants: number; awning: [string, string];
}> = {
  1: { wall: '#6b4a3a', counter: '#b98a5e', counterEdge: '#8a5f3c', light: 0.25, signText: '붕어빵', stringLights: false, plants: 0, awning: ['#d9644f', '#FFF3DF'] },
  2: { wall: '#704c3b', counter: '#c29265', counterEdge: '#8f633f', light: 0.35, signText: '포장마차 붕어빵', stringLights: false, plants: 0, awning: ['#d0533f', '#FFF3DF'] },
  3: { wall: '#7a5442', counter: '#c99a6b', counterEdge: '#946742', light: 0.45, signText: '작은 붕어빵 가게', stringLights: false, plants: 1, awning: ['#c9573f', '#F7E3C3'] },
  4: { wall: '#835c48', counter: '#d2a473', counterEdge: '#9a6c45', light: 0.6, signText: '붕어빵 전문점', stringLights: true, plants: 2, awning: ['#e0894a', '#FFF3DF'] },
  5: { wall: '#8d634c', counter: '#dbb07e', counterEdge: '#a2744b', light: 0.75, signText: '프리미엄 붕어빵 전문점', stringLights: true, plants: 3, awning: ['#E9B567', '#FFF3DF'] },
};

/** 손님 fallback 색 (이미지 로드 실패 시) */
export const PERSON_COLORS = ['#C9A78F', '#A4B39A', '#E9B567', '#d98e73', '#9fb3c8'];
