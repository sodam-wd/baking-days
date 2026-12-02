/**
 * 레이아웃 상수 (visual 소유). 설계 기준 1280×720.
 * 이미지 위치/크기는 여기와 src/assets/manifest.ts 에서만 조정한다.
 * 게임 밸런스 값은 여기 두지 않는다(src/data 사용).
 *
 * 풀블리드 스테이지(D105): scale = min(vw/1280, vh/720), 스테이지 논리 크기 = (vw/scale)×(vh/scale).
 * → 항상 뷰포트를 정확히 채우고 논리 크기는 1280×720 이상. 배경은 스테이지 전체를 덮고,
 *   영업 화면 UI는 "가운데 그룹(1280 폭, 아래 정렬) + 좌/우 가장자리 그룹"으로 배치해 빈 띠가 없게 한다.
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
 * 최대 구성(금형 8, 속재료 10) 기준 고정 크기 — 잠긴 칸도 같은 자리에 그려 작업대가 항상 꽉 차 보인다.
 * queue·bags·batter 는 좌측, bubble·tray 는 우측 가장자리에 붙고, 나머지는 가운데 1280 박스에 붙는다.
 */
export const SERVICE_LAYOUT = {
  /** 카운터(나무 상판) 윗면 */
  counterTop: 252,
  // ── 상단 손님 영역 (D041) ──
  queue: { x: 10, y: 92, w: 420, h: 200 } as Rect,          // 좌측 가장자리 그룹
  ordering: { x: 520, y: 40, w: 240, h: 262 } as Rect,      // 가운데 (아래 일부는 카운터 뒤로 가려짐)
  bubble: { w: 452, h: 206, right: 10, y: 42 },             // 우측 가장자리 그룹
  // ── 작업대 ──
  tubs: { x: 214, y: 258, cols: 5, cellW: 154, cellH: 76, gap: 6 }, // 2줄×5
  griddle: { x: 204, y: 420, w: 812, h: 294 } as Rect,
  panGrid: { cols: 4, rows: 2, padX: 30, padY: 12, gap: 8 },
  bags: { x: 12, y: 262, w: 186, h: 196 } as Rect,          // 좌측 가장자리 그룹
  batter: { x: 26, y: 474, w: 160, h: 230 } as Rect,        // 좌측 가장자리 그룹
  menuBoard: { w: 214, h: 270, right: 20, y: 262 },         // 우측 가장자리 그룹 (메뉴판 칠판)
  tray: { w: 240, h: 168, right: 8, y: 544 },               // 우측 가장자리 그룹
};

/** 정면 손님은 카운터 뒤에 선다: 카운터선에서 잘리는 표시 높이 (주문·특별 대화 공통 기준선) */
export const CUSTOMER_CLIP_H = SERVICE_LAYOUT.counterTop - SERVICE_LAYOUT.ordering.y;

/** 단계별 장식 화분 위치 (창가, 가운데 박스 기준) */
export const PLANT_SPOTS = [{ x: 470, y: 204 }, { x: 800, y: 204 }, { x: 160, y: 204 }];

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
