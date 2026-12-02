/**
 * 에셋 매니페스트 (visual 소유).
 * - 모든 PNG는 public/assets 아래, base './' 기준 상대 경로로 참조한다.
 * - 파일명을 유지하므로 추후 같은 이름의 PNG로 교체하면 그대로 반영된다.
 * - 현재 모든 이미지는 사용자 승인 범위의 임시 분리본(status: 'provisional')이다.
 * - 이미지 로드 실패 시 UI는 fallback(SVG/CSS)을 그린다(SafeImg 참고).
 */
import type { AssetEntry } from '../contracts/api';
import type {
  CookQuality, Expression, GeneralSpriteId, IngredientId, MainCustomerId, RecipeId,
} from '../contracts/types';
import { RECIPE_IDS } from '../contracts/types';

const BASE = './';

type Size = { w: number; h: number; ax?: number; ay?: number; fallback?: AssetEntry['fallback'] };

/** 폴더별 표시 기준 크기(1280×720 스테이지 기준 px). 실제 배치 크기는 레이아웃에서 조정 가능. */
const FOLDER_SIZE: Record<string, Size> = {
  backgrounds: { w: 1280, h: 720, ax: 0, ay: 0, fallback: 'css' },
  characters: { w: 240, h: 300, ax: 0.5, ay: 1, fallback: 'svg' },
  queue: { w: 64, h: 160, ax: 0.5, ay: 1, fallback: 'svg' },
  ordering: { w: 240, h: 300, ax: 0.5, ay: 1, fallback: 'svg' },
  cooking: { w: 120, h: 96, ax: 0.5, ay: 0.5, fallback: 'svg' },
  fillings: { w: 96, h: 60, ax: 0.5, ay: 0.5, fallback: 'css' },
  menu: { w: 96, h: 60, ax: 0.5, ay: 0.5, fallback: 'svg' },
  packaging: { w: 72, h: 120, ax: 0.5, ay: 1, fallback: 'svg' },
  stock: { w: 104, h: 56, ax: 0.5, ay: 1, fallback: 'css' },
  tools: { w: 110, h: 110, ax: 0.5, ay: 1, fallback: 'svg' },
  ui: { w: 320, h: 240, ax: 0.5, ay: 0.5, fallback: 'css' },
};

const FILES: string[] = [
  'backgrounds/service_provisional',
  ...(['doyun', 'haeun', 'regular_other', 'seoa', 'sunja', 'yujin'] as const).flatMap((c) =>
    ['happy', 'neutral', 'queue', 'sad', 'surprised'].map((e) => `characters/${c}_${e}`),
  ),
  ...['burnt', 'golden', 'raw', 'undercooked'].map((q) => `cooking/${q}`),
  ...RECIPE_IDS.map((r) => `fillings/${r}`),
  ...RECIPE_IDS.map((r) => `menu/${r}`),
  ...[1, 2, 3, 4, 5].map((n) => `ordering/adult_${n}`),
  ...[1, 2, 3, 4, 5].map((n) => `ordering/youth_${n}`),
  ...[1, 2, 3, 4, 5].map((n) => `packaging/bag_${n}`),
  ...[1, 2, 3, 4, 5].map((n) => `queue/adult_${n}`),
  ...[1, 2, 3, 4, 5].map((n) => `queue/youth_${n}`),
  ...RECIPE_IDS.flatMap((r) => [1, 2, 3, 4, 5].map((n) => `stock/${r}_0${n}`)),
  'stock/empty',
  ...['bag_holder', 'batter_pot', 'bin', 'kettle', 'ladle', 'lid', 'mold', 'piping_bag', 'tongs', 'tray', 'tub_top'].map(
    (t) => `tools/${t}`,
  ),
  'ui/icon',
  'ui/logo',
  'ui/title_background',
];

export const ASSETS: AssetEntry[] = FILES.map((id) => {
  const folder = id.split('/')[0];
  const s = FOLDER_SIZE[folder] ?? { w: 100, h: 100 };
  return {
    id,
    path: `assets/${id}.png`,
    width: s.w,
    height: s.h,
    anchor: { x: s.ax ?? 0.5, y: s.ay ?? 0.5 },
    fallback: s.fallback ?? 'css',
    status: 'provisional',
  };
});

const BY_ID = new Map(ASSETS.map((a) => [a.id, a]));

export function getAsset(id: string): AssetEntry | undefined {
  return BY_ID.get(id);
}

/** 매니페스트 ID → URL. 등록되지 않은 ID도 같은 규칙으로 경로를 만든다(교체 대비). */
export function assetUrl(id: string): string {
  const a = BY_ID.get(id);
  return BASE + (a ? a.path : `assets/${id}.png`);
}

/** 재고 이미지: level 0 = 공통 빈 통 */
export function stockImage(ing: RecipeId, level: 0 | 1 | 2 | 3 | 4 | 5): string {
  return level === 0 ? assetUrl('stock/empty') : assetUrl(`stock/${ing}_0${level}`);
}

export function characterImage(id: MainCustomerId, expr: Expression | 'queue'): string {
  return assetUrl(`characters/${id}_${expr}`);
}

const MAIN_IDS: readonly string[] = ['haeun', 'doyun', 'yujin', 'sunja', 'seoa', 'regular_other'];
export function isMainSprite(s: string): s is MainCustomerId {
  return MAIN_IDS.includes(s);
}

/** 대기열 이미지: 일반 손님은 queue/, 주요 손님은 characters/*_queue */
export function queueImage(sprite: GeneralSpriteId | MainCustomerId): string {
  return isMainSprite(sprite) ? characterImage(sprite, 'queue') : assetUrl(`queue/${sprite}`);
}

/** 주문 중(정면) 이미지: 일반 손님은 ordering/, 주요 손님은 표정별 */
export function orderingImage(sprite: GeneralSpriteId | MainCustomerId, expr: Expression = 'neutral'): string {
  return isMainSprite(sprite) ? characterImage(sprite, expr) : assetUrl(`ordering/${sprite}`);
}

export function menuImage(r: RecipeId): string {
  return assetUrl(`menu/${r}`);
}

export function fillingImage(r: RecipeId): string {
  return assetUrl(`fillings/${r}`);
}

export function cookingImage(q: CookQuality | 'raw'): string {
  return assetUrl(`cooking/${q}`);
}

export function toolImage(t: string): string {
  return assetUrl(`tools/${t}`);
}

export function bagImage(n: 1 | 2 | 3 | 4 | 5 = 1): string {
  return assetUrl(`packaging/bag_${n}`);
}

export function uiImage(n: 'icon' | 'logo' | 'title_background'): string {
  return assetUrl(`ui/${n}`);
}

export const SERVICE_BACKGROUND = assetUrl('backgrounds/service_provisional');

/** 속재료가 아닌 반죽 등 재고 이미지가 없는 품목 판단 */
export function hasStockImage(ing: IngredientId): ing is RecipeId {
  return ing !== 'batter';
}
