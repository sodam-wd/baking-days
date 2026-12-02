import type { GameSelectors } from '../contracts/api';
import type { CustomerInstance, GameState, IngredientId, RecipeId } from '../contracts/types';
import { CONFIG, RECIPES, SHOP_ITEMS, SPECIAL_DIALOGUES } from '../data';
import {
  EPS, avgOrderQty, expectedVisitors, judge, maxPans, panNeeds, recipeById, stageDef, standardBatterG, trayCount,
} from './helpers';

function unlockedRecipes(s: GameState) {
  return RECIPES.filter((r) => r.unlockStage <= s.stage);
}

function makeableCount(s: GameState, id: RecipeId): number {
  const r = recipeById(id);
  const byBatter = r.batterG > 0 ? Math.floor((s.inventoryG.batter + EPS) / r.batterG) : Infinity;
  const byFill = r.fillingG > 0 ? Math.floor((s.inventoryG[id] + EPS) / r.fillingG) : Infinity;
  const n = Math.min(byBatter, byFill);
  return Number.isFinite(n) ? Math.max(0, n) : 0;
}

/** 속재료가 1마리분 미만이고 트레이에도 없으면 품절 */
function isSoldOut(s: GameState, id: RecipeId): boolean {
  const r = recipeById(id);
  return s.inventoryG[id] + EPS < r.fillingG && trayCount(s, id) === 0;
}

/**
 * 재고 단계. CONFIG.stockLevels(오름차순 4개 경계)가 모두 1 이하이면 stockFullG 대비 비율,
 * 아니면 절대 g 로 해석한다. 0g 은 0(공통 빈 통).
 */
function stockLevel(s: GameState, ing: IngredientId): 0 | 1 | 2 | 3 | 4 | 5 {
  const g = s.inventoryG[ing];
  if (g <= EPS) return 0;
  const bounds = CONFIG.stockLevels;
  const ratioMode = bounds.every((b) => b <= 1);
  const v = ratioMode ? g / Math.max(1, CONFIG.stockFullG[ing]) : g;
  let lvl = 1;
  for (const b of bounds) if (v >= b) lvl++;
  return Math.min(5, lvl) as 1 | 2 | 3 | 4 | 5;
}

function servingG(s: GameState, ing: IngredientId): number {
  if (ing === 'batter') {
    const u = unlockedRecipes(s);
    return u.length ? u.reduce((a, r) => a + r.batterG, 0) / u.length : standardBatterG();
  }
  return recipeById(ing).fillingG;
}

function isLowStock(s: GameState, ing: IngredientId): boolean {
  return s.inventoryG[ing] + EPS < CONFIG.lowStockWarnServings * servingG(s, ing);
}

/**
 * 추천 구매량 (임시 공식, CONFIG.recommendedBuyFactor / failureAllowance 사용)
 *  예상 판매 = 예상 방문 × 평균 주문 수량. 속재료는 해금 메뉴 수로 균등 분배.
 *  필요량 = 예상 판매 × 1마리 사용량 × factor × (1 + 실패 여유) − 현재 재고. 봉투는 예상 주문 × bagsPerOrder.
 */
function recommendedBuy(s: GameState, item: IngredientId | 'bag'): number {
  const visitors = expectedVisitors(s);
  const unlocked = unlockedRecipes(s);
  const k = CONFIG.recommendedBuyFactor * (1 + CONFIG.failureAllowance);
  let need: number;
  if (item === 'bag') {
    need = visitors * CONFIG.bagsPerOrder * CONFIG.recommendedBuyFactor - s.bags;
  } else if (item === 'batter') {
    need = visitors * avgOrderQty() * servingG(s, 'batter') * k - s.inventoryG.batter;
  } else {
    if (!unlocked.some((r) => r.id === item)) return 0;
    need = (visitors * avgOrderQty() / Math.max(1, unlocked.length)) * recipeById(item).fillingG * k - s.inventoryG[item];
  }
  return Math.max(0, Math.ceil(need));
}

function panFill(s: GameState, panId: number) {
  const pan = s.pans[panId];
  if (!pan) return { base: 0, filling: 0, cover: 0 };
  const n = panNeeds(pan);
  const f = (have: number, need: number) => (need > 0 ? Math.min(1, have / need) : 0);
  return { base: f(pan.baseG, n.base), filling: f(pan.fillingG, n.filling), cover: f(pan.coverG, n.cover) };
}

function panBake(s: GameState, panId: number) {
  const pan = s.pans[panId];
  if (!pan) return null;
  let start: number | null = null;
  let w = CONFIG.side1;
  if (pan.phase === 'side1') start = pan.side1StartClock;
  else if (pan.phase === 'side2' || pan.phase === 'flip') { start = pan.side2StartClock; w = CONFIG.side2; }
  if (start == null) return null;
  const elapsed = Math.max(0, s.clock - start);
  // 게이지 전체 길이 = 초록 끝 + 초록 폭 (초록 이후 탐 구간도 보이도록)
  const total = Math.max(1, w.greenEndMs + (w.greenEndMs - w.greenStartMs));
  return {
    progress: Math.min(1, elapsed / total),
    greenStart: w.greenStartMs / total,
    greenEnd: w.greenEndMs / total,
    quality: judge(elapsed, w),
  };
}

function orderingCustomer(s: GameState): CustomerInstance | null {
  return s.customers.find((c) => c.status === 'ordering') ?? null;
}

function queueCustomers(s: GameState): CustomerInstance[] {
  return s.customers.filter((c) => c.status === 'queue');
}

function canServe(s: GameState, uid: string): { ok: boolean; reason?: 'missing_items' | 'no_bags' } {
  const c = s.customers.find((x) => x.uid === uid);
  if (!c || c.status !== 'ordering') return { ok: false, reason: 'missing_items' };
  for (const line of c.order) if (trayCount(s, line.recipeId) < line.qty) return { ok: false, reason: 'missing_items' };
  if (s.bags < CONFIG.bagsPerOrder) return { ok: false, reason: 'no_bags' };
  return { ok: true };
}

function canExpand(s: GameState): { ok: boolean; cost: number; reason?: string } {
  if (s.stage >= 5) return { ok: false, cost: 0, reason: '최대 단계입니다' };
  const cost = stageDef(s.stage + 1).expandCost;
  if (s.phase !== 'management') return { ok: false, cost, reason: '관리 시간에만 확장할 수 있습니다' };
  if (s.cash < cost) return { ok: false, cost, reason: '자금이 부족합니다' };
  return { ok: true, cost };
}

/**
 * 폐업 확인 조건 (임시): 자금 < CONFIG.bankruptcyCashThreshold 이면서
 *  (해금 메뉴를 하나도 만들 수 없음) 또는 (봉투 부족 + 봉투 살 돈 없음)
 */
function isBankrupt(s: GameState): boolean {
  if (s.cash >= CONFIG.bankruptcyCashThreshold) return false;
  const total = unlockedRecipes(s).reduce((n, r) => n + makeableCount(s, r.id), 0);
  const bag = SHOP_ITEMS.find((i) => i.id === 'bag');
  const noBags = s.bags < CONFIG.bagsPerOrder && (!bag || s.cash < bag.unitPrice);
  return total === 0 || noBags;
}

function remainingMs(s: GameState): number {
  return s.phase === 'service' ? Math.max(0, s.dayEndClock - s.clock) : 0;
}

function currentDialogue(s: GameState) {
  if (s.special.status !== 'dialogue' || !s.special.dialogueId) return null;
  return SPECIAL_DIALOGUES.find((d) => d.id === s.special.dialogueId) ?? null;
}

export const selectors: GameSelectors = {
  unlockedRecipes, makeableCount, isSoldOut, stockLevel, isLowStock, recommendedBuy,
  panFill, panBake, orderingCustomer, queueCustomers, canServe, canExpand, isBankrupt, remainingMs, currentDialogue,
};

export { maxPans };
