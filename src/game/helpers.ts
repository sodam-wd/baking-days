/** 게임 로직 공통 헬퍼 (순수) */
import type {
  BakeWindow, CookQuality, GameState, IngredientId, MainCustomerId, PanState, Recipe, RecipeId, StageDef,
} from '../contracts/types';
import { CONFIG, RECIPES, STAGES, EVENTS } from '../data';
import { tune } from './tuning';

export const EPS = 1e-6;
export const MAX_PANS = 8;
export const MAIN_IDS: readonly MainCustomerId[] = ['haeun', 'doyun', 'yujin', 'sunja', 'seoa', 'regular_other'];

export function recipeById(id: RecipeId): Recipe {
  const r = RECIPES.find((x) => x.id === id);
  if (!r) throw new Error(`unknown recipe ${id}`);
  return r;
}

export function stageDef(stage: number): StageDef {
  return STAGES.find((x) => x.stage === stage) ?? STAGES[0];
}

export function maxPans(s: GameState): number {
  return Math.min(MAX_PANS, stageDef(s.stage).maxPans);
}

export function isRecipeId(id: IngredientId | 'bag' | null | undefined): id is RecipeId {
  return !!id && id !== 'batter' && id !== 'bag';
}

export function isUnlocked(s: GameState, id: RecipeId): boolean {
  return recipeById(id).unlockStage <= s.stage;
}

/** 표준 반죽량: 속재료 결정 전 하판 필요량 계산용(레시피별 반죽량 중 최소) */
export function standardBatterG(): number {
  return Math.min(...RECIPES.map((r) => r.batterG));
}

/** 금형 단계별 필요량 */
export function panNeeds(pan: PanState): { base: number; filling: number; cover: number } {
  const base = standardBatterG() * CONFIG.batterBaseRatio;
  const r = pan.recipeId ? recipeById(pan.recipeId) : null;
  const total = r ? r.batterG : standardBatterG();
  return { base, filling: r ? r.fillingG : 0, cover: Math.max(0, total - base) };
}

export function isFull(have: number, need: number): boolean {
  return have >= need - EPS;
}

export function judge(elapsedMs: number, w: BakeWindow): CookQuality {
  if (elapsedMs < w.greenStartMs) return 'undercooked';
  if (elapsedMs > w.greenEndMs) return 'burnt';
  return 'golden';
}

const QUALITY_RANK: Record<CookQuality, number> = { golden: 0, undercooked: 1, burnt: 2 };
export function worseQuality(a: CookQuality, b: CookQuality): CookQuality {
  return QUALITY_RANK[a] >= QUALITY_RANK[b] ? a : b;
}

export function emptyPan(id: number, shapeSeed: number): PanState {
  return {
    id, phase: 'empty', recipeId: null, baseG: 0, fillingG: 0, coverG: 0,
    holdStartClock: null, holding: null,
    side1StartClock: null, side1Quality: null, side2StartClock: null, shapeSeed,
  };
}

export function eventMultiplier(s: GameState): number {
  return s.events.reduce((m, e) => {
    const def = EVENTS.find((d) => d.kind === e.kind);
    return def && e.remainingDays > 0 ? m * def.visitorMultiplier : m;
  }, 1);
}

/** 변동 없는 예상 방문 수 */
export function expectedVisitors(s: GameState): number {
  const base = stageDef(s.stage).baseVisitorsPerDay;
  return Math.max(0, base * (1 + s.awareness * tune('awarenessVisitorBonus')) * eventMultiplier(s));
}

export function avgOrderQty(): number {
  return (1 + Math.max(1, tune('maxOrderQty'))) / 2;
}

export function clampInt(v: number, lo: number, hi: number): number {
  return Math.round(Math.min(hi, Math.max(lo, v)));
}

export function trayCount(s: GameState, id: RecipeId): number {
  return s.tray.reduce((n, t) => n + (t.recipeId === id ? 1 : 0), 0);
}

/** {menu} {qty} 치환 */
export function fillPhrase(tpl: string, vars: { menu?: string; qty?: number }): string {
  return tpl.replace(/\{menu\}/g, vars.menu ?? '').replace(/\{qty\}/g, vars.qty != null ? String(vars.qty) : '');
}
