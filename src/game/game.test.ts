import { describe, expect, it } from 'vitest';
import type { GameAction } from '../contracts/api';
import type { CustomerInstance, GameState, RecipeId } from '../contracts/types';
import { CONFIG, EVENTS, RECIPES, SHOP_ITEMS, SPECIAL_DIALOGUES, STAGES } from '../data';
import { createNewGame, normalizeLoaded, reduce, selectors } from './index';
import { panNeeds } from './helpers';

// ───────── 헬퍼 ─────────
const run = (s: GameState, ...actions: GameAction[]) => actions.reduce(reduce, s);
function tickFor(s: GameState, ms: number, step = 50): GameState {
  let t = 0;
  while (t < ms) { const dt = Math.min(step, ms - t); s = reduce(s, { type: 'TICK', dtMs: dt }); t += dt; }
  return s;
}
/** 손님 자동 유입이 없는 영업 상태 */
function quietService(seed = 7, patch: Partial<GameState> = {}): GameState {
  let s = run(createNewGame(seed), { type: 'START_DAY' });
  s = { ...s, acceptingCustomers: false, visitorsRemaining: 0, notices: [], ...patch };
  return s;
}
function tickUntil(s: GameState, pred: (s: GameState) => boolean, step = 10, maxMs = 120000): GameState {
  let t = 0;
  while (!pred(s) && t < maxMs) { s = reduce(s, { type: 'TICK', dtMs: step }); t += step; }
  return s;
}
const tap = (s: GameState, panId: number) => reduce(s, { type: 'TAP_PAN', panId });
const pouring = (panId: number) => (s: GameState) => s.pans[panId].holding == null;
/** 탭 3번(하판→속→뚜껑)으로 채우기. 뚜껑 완료 시 자동 side1 시작 직후 상태를 돌려준다. */
function fillPan(s: GameState, panId: number, recipe: RecipeId): GameState {
  s = reduce(s, { type: 'SELECT', ingredient: recipe });
  s = tickUntil(tap(s, panId), pouring(panId));
  s = tickUntil(tap(s, panId), pouring(panId));
  return tickUntil(tap(s, panId), (x) => x.pans[panId].phase === 'side1');
}
/** side1 경과 ms 를 side1StartClock 기준으로 정확히 맞춘다 */
function bakeFor(s: GameState, panId: number, ms: number, startKey: 'side1StartClock' | 'side2StartClock'): GameState {
  const start = s.pans[panId][startKey]!;
  return tickFor(s, Math.max(0, ms - (s.clock - start)));
}
function bake(s: GameState, panId: number, recipe: RecipeId, side1Ms: number, side2Ms: number): GameState {
  s = fillPan(s, panId, recipe);
  s = bakeFor(s, panId, side1Ms, 'side1StartClock');
  s = tap(s, panId); // 뒤집기
  s = bakeFor(s, panId, side2Ms, 'side2StartClock');
  return tap(s, panId); // 꺼내기
}
function customer(uid: string, recipeId: RecipeId, qty: number, patch: Partial<CustomerInstance> = {}): CustomerInstance {
  return {
    uid, kind: 'general', mainId: null, sprite: 'adult_2', order: [{ recipeId, qty }], substitute: null,
    patienceMs: 999999, arrivedClock: 0, orderingClock: null, status: 'queue', visitType: 'purchase',
    smallTalkId: null, expression: 'neutral', pendingSpecialId: null, result: null, leaveClock: null, ...patch,
  };
}
const golden1 = (CONFIG.side1.greenStartMs + CONFIG.side1.greenEndMs) / 2;
const golden2 = (CONFIG.side2.greenStartMs + CONFIG.side2.greenEndMs) / 2;
const stage1Recipes = RECIPES.filter((r) => r.unlockStage === 1).map((r) => r.id);
const R1 = stage1Recipes[0];
const R2 = stage1Recipes[1] ?? stage1Recipes[0];

describe('흐름', () => {
  it('NEW_GAME → management, START_DAY → service, 결정적 RNG', () => {
    const a = run(createNewGame(1), { type: 'START_DAY' });
    const b = run(createNewGame(1), { type: 'START_DAY' });
    expect(a.phase).toBe('service');
    expect(tickFor(a, 20000)).toEqual(tickFor(b, 20000));
    const t = run({ ...createNewGame(1), phase: 'title' }, { type: 'NEW_GAME' });
    expect(t.phase).toBe('management');
  });

  it('하루 전체 시뮬레이션: 손님 유입·시간초과 후 정산 도달', () => {
    let s = run(createNewGame(3), { type: 'START_DAY' });
    const visitors = s.visitorsRemaining;
    expect(visitors).toBeGreaterThan(0);
    let guard = 0;
    while (s.phase === 'service' && guard++ < 10000) s = reduce(s, { type: 'TICK', dtMs: 250 });
    expect(s.phase).toBe('settlement');
    expect(s.today.timeouts).toBeGreaterThan(0); // 아무것도 안 팔면 시간초과
  });

  it('영업 중 구매/가격/확장 불가', () => {
    const s = quietService(1, { cash: 10_000_000 });
    expect(reduce(s, { type: 'BUY', itemId: 'batter', units: 1 })).toBe(s);
    expect(reduce(s, { type: 'EXPAND' })).toBe(s);
    expect(reduce(s, { type: 'SET_PRICE', recipeId: R1, price: 1 })).toBe(s);
  });
});

describe('조리 (D026a/D104 탭 자동 투입)', () => {
  it('빈 금형 탭 → 하판 자동 투입, 필요량 clamp, 진행 중 탭 무시, 속→뚜껑 → 자동 side1', () => {
    let s = quietService();
    const need = panNeeds(s.pans[0]);
    const inv0 = s.inventoryG.batter;
    s = tap(s, 0); // selected 없어도 반죽
    expect(s.pans[0].phase).toBe('base');
    expect(s.pans[0].holding).toBe('batter');
    expect(s.pans[0].holdStartClock).toBe(s.clock);
    const partialMs = Math.min(100, (need.base / CONFIG.pourRateGPerSec) * 1000 / 2);
    s = tickFor(s, partialMs);
    expect(s.pans[0].baseG).toBeCloseTo(CONFIG.pourRateGPerSec * partialMs / 1000, 5);
    expect(s.pans[0].baseG).toBeLessThan(need.base);
    expect(s.inventoryG.batter).toBeCloseTo(inv0 - s.pans[0].baseG, 5);
    expect(tap(s, 0)).toBe(s); // 자동 투입 중 탭 무시(멱등)
    s = tickUntil(s, pouring(0));
    expect(s.pans[0].baseG).toBe(need.base);
    expect(s.inventoryG.batter).toBeCloseTo(inv0 - need.base, 5);
    s = tickFor(s, 2000); // 더 기다려도 넘치지 않음
    expect(s.pans[0].baseG).toBe(need.base);
    // 속재료 미선택 탭 → 안내 후 무시
    s = tap(s, 0);
    expect(s.pans[0].phase).toBe('base');
    expect(s.pans[0].holding).toBeNull();
    expect(s.notices.at(-1)!.text).toContain('속재료');
    // 속재료 선택 후 탭 → 속재료 자동 투입
    s = reduce(s, { type: 'SELECT', ingredient: R1 });
    const f0 = s.inventoryG[R1];
    s = tap(s, 0);
    expect(s.pans[0].phase).toBe('filling');
    expect(s.pans[0].recipeId).toBe(R1);
    expect(s.pans[0].holding).toBe(R1);
    expect(tap(s, 0)).toBe(s);
    s = tickUntil(s, pouring(0));
    const n2 = panNeeds(s.pans[0]);
    expect(s.pans[0].fillingG).toBe(n2.filling);
    expect(s.inventoryG[R1]).toBeCloseTo(f0 - n2.filling, 5);
    // 탭 → 뚜껑 반죽 자동 투입 → 필요량 도달 시 자동으로 side1
    s = tap(s, 0);
    expect(s.pans[0].phase).toBe('cover');
    expect(s.pans[0].holding).toBe('batter');
    s = tickUntil(s, (x) => x.pans[0].phase === 'side1');
    expect(s.pans[0].coverG).toBe(n2.cover);
    expect(s.pans[0].holding).toBeNull();
    expect(s.pans[0].side1StartClock).not.toBeNull();
    expect(s.clock - s.pans[0].side1StartClock!).toBeLessThanOrEqual(10);
    expect(selectors.panBake(s, 0)!.progress).toBeLessThan(0.01);
    expect(s.inventoryG.batter).toBeCloseTo(inv0 - n2.base - n2.cover, 5);
    expect(s.selected).toBe(R1); // 선택 유지
  });

  it('panFill: 각 단계 필요량 대비 0~1', () => {
    let s = quietService();
    expect(selectors.panFill(s, 0)).toEqual({ base: 0, filling: 0, cover: 0 });
    s = reduce(s, { type: 'SELECT', ingredient: R1 });
    s = tickUntil(tap(s, 0), pouring(0));
    expect(selectors.panFill(s, 0).base).toBe(1);
    s = tickUntil(tap(s, 0), pouring(0));
    s = tickUntil(tap(s, 0), (x) => x.pans[0].phase === 'side1');
    expect(selectors.panFill(s, 0)).toEqual({ base: 1, filling: 1, cover: 1 });
  });

  it('재고 부족 시 투입 정지 + 알림, 다시 탭하면 재개', () => {
    let s = quietService(5);
    const need = panNeeds(s.pans[0]);
    s = { ...s, inventoryG: { ...s.inventoryG, batter: 10 } };
    s = tap(s, 0);
    s = tickFor(s, 3000);
    expect(s.pans[0].baseG).toBeCloseTo(10, 5);
    expect(s.pans[0].holding).toBeNull();
    expect(s.inventoryG.batter).toBe(0);
    expect(s.notices.some((n) => n.text.includes('부족'))).toBe(true);
    // 재고 없음 → 탭해도 시작 안 함, 다음 단계 불가
    s = reduce(s, { type: 'SELECT', ingredient: R1 });
    s = tap(s, 0);
    expect(s.pans[0].phase).toBe('base');
    expect(s.pans[0].holding).toBeNull();
    expect(s.notices.at(-1)!.text).toContain('재고가 없어요');
    // 재고가 생기면 다시 탭 → 재개, 필요량에서 정지
    s = { ...s, inventoryG: { ...s.inventoryG, batter: 1000 } };
    s = tap(s, 0);
    expect(s.pans[0].holding).toBe('batter');
    s = tickUntil(s, pouring(0));
    expect(s.pans[0].baseG).toBe(need.base);
    expect(s.inventoryG.batter).toBeCloseTo(1000 - (need.base - 10), 5);
  });

  it('속재료 품절이면 투입 시작 안 함', () => {
    let s = quietService(5);
    s = tickUntil(tap(s, 0), pouring(0));
    s = { ...s, inventoryG: { ...s.inventoryG, [R1]: 0 } };
    s = reduce(s, { type: 'SELECT', ingredient: R1 });
    s = tap(s, 0);
    expect(s.pans[0].phase).toBe('base');
    expect(s.pans[0].recipeId).toBeNull();
    expect(s.notices.at(-1)!.text).toContain('부족');
  });

  it('탭 뒤집기/꺼내기: golden → 트레이, 덜익음/탐 → 자동 폐기(실패 집계 + 알림)', () => {
    let s = quietService(2, { inventoryG: { ...createNewGame().inventoryG, batter: 10000, [R1]: 10000 } as GameState['inventoryG'] });
    s = fillPan(s, 0, R1);
    s = bakeFor(s, 0, golden1, 'side1StartClock');
    s = tap(s, 0);
    expect(s.pans[0].phase).toBe('side2');
    expect(s.pans[0].side1Quality).toBe('golden');
    expect(selectors.panBake(s, 0)!.progress).toBe(0);
    s = bakeFor(s, 0, golden2, 'side2StartClock');
    s = tap(s, 0);
    expect(s.tray).toHaveLength(1);
    expect(s.tray[0].quality).toBe('golden');
    expect(s.pans[0].phase).toBe('empty');
    expect(s.today.failed).toBe(0);

    s = bake(s, 0, R1, golden1, CONFIG.side2.greenStartMs / 2);
    expect(s.tray).toHaveLength(1);
    expect(s.today.failed).toBe(1);
    expect(s.today.discarded).toBe(1);
    expect(s.notices.at(-1)!.text).toBe('덜 익어서 버렸어요');
    expect(s.pans[0].phase).toBe('empty');

    s = bake(s, 0, R1, CONFIG.side1.greenEndMs + 1000, golden2);
    expect(s.notices.at(-1)!.text).toBe('타서 버렸어요');
    // 탐 + 덜익음 → 나쁜 쪽(탐)
    s = bake(s, 0, R1, CONFIG.side1.greenStartMs / 2, CONFIG.side2.greenEndMs + 1000);
    expect(s.notices.at(-1)!.text).toBe('타서 버렸어요');
    expect(s.tray).toHaveLength(1);
    expect(s.today.failed).toBe(3);
    expect(s.today.discarded).toBe(3);
  });

  it('금형 8개 독립 타이머/투입, 단계 금형 수 제한', () => {
    let s = quietService(4, { stage: 5, inventoryG: { ...createNewGame().inventoryG, batter: 100000, [R1]: 100000 } as GameState['inventoryG'] });
    // 여러 금형 동시 자동 투입
    s = tap(tap(s, 0), 1);
    expect(s.pans[0].holding).toBe('batter');
    expect(s.pans[1].holding).toBe('batter');
    expect(s.pans[2].holding).toBeNull();
    s = tickUntil(s, (x) => !x.pans[0].holding && !x.pans[1].holding);
    expect(s.pans[0].baseG).toBe(s.pans[1].baseG);
    s = quietService(4, { stage: 5, inventoryG: { ...createNewGame().inventoryG, batter: 100000, [R1]: 100000 } as GameState['inventoryG'] });
    for (let i = 0; i < 8; i++) {
      s = fillPan(s, i, R1);
      s = tickFor(s, 1000);
    }
    const starts = s.pans.map((p) => p.side1StartClock!);
    expect(new Set(starts).size).toBe(8);
    expect(s.pans.every((p) => p.phase === 'side1')).toBe(true);
    expect(selectors.panBake(s, 7)!.quality).toBe('undercooked');
    expect(selectors.panBake(s, 0)!.progress).toBeGreaterThan(selectors.panBake(s, 7)!.progress);
    // 금형 3만 뒤집어도 나머지는 그대로
    s = tap(s, 3);
    expect(s.pans[3].phase).toBe('side2');
    expect(s.pans.filter((p) => p.phase === 'side1')).toHaveLength(7);
    // stage 1: 금형 수 밖 금형은 조작 불가
    const s1 = quietService();
    const max1 = STAGES[0].maxPans;
    expect(tap(s1, max1)).toBe(s1);
  });

  it('호환 액션: HOLD_END 무동작(자동 투입 유지), HOLD_START=투입 단계 탭, DISCARD_PAN 재료 복구 없음', () => {
    let s = quietService(6);
    s = reduce(s, { type: 'HOLD_START', panId: 0 });
    expect(s.pans[0].holding).toBe('batter');
    expect(reduce(s, { type: 'HOLD_END', panId: 0 })).toBe(s);
    s = tickFor(s, 100);
    const inv = s.inventoryG.batter;
    s = reduce(s, { type: 'DISCARD_PAN', panId: 0 });
    expect(s.pans[0].phase).toBe('empty');
    expect(s.pans[0].holding).toBeNull();
    expect(s.inventoryG.batter).toBe(inv);
    expect(s.today.discarded).toBe(1);
    expect(s.today.failed).toBe(1);
  });

  it('특별 대화 중 자동 투입·굽기 정지, 대화 후 이어서 진행', () => {
    let s = quietService(8);
    s = tap(s, 0);
    s = tickFor(s, 20);
    const g = s.pans[0].baseG;
    s = { ...s, special: { status: 'dialogue', dialogueId: SPECIAL_DIALOGUES[0].id, customerId: SPECIAL_DIALOGUES[0].customerId, step: 'intro', chosenId: null } };
    expect(reduce(s, { type: 'TICK', dtMs: 200 })).toBe(s);
    expect(tap(s, 1)).toBe(s);
    s = { ...s, special: { status: 'none', dialogueId: null, customerId: null, step: 'intro', chosenId: null } };
    expect(s.pans[0].holding).toBe('batter');
    s = tickFor(s, 20);
    expect(s.pans[0].baseG).toBeGreaterThan(g);
  });
});

describe('가게 이름 (D108)', () => {
  const fallback = CONFIG.defaultShopName ?? '우리 붕어빵';
  const max = CONFIG.shopNameMaxLength ?? 10;
  const title = () => ({ ...createNewGame(1), phase: 'title' as const });
  it('NEW_GAME: 기본값 / trim / 최대 길이 자르기', () => {
    expect(reduce(title(), { type: 'NEW_GAME' }).shopName).toBe(fallback);
    expect(reduce(title(), { type: 'NEW_GAME', shopName: '   ' }).shopName).toBe(fallback);
    expect(reduce(title(), { type: 'NEW_GAME', shopName: '  소담 붕어빵  ' }).shopName).toBe('소담 붕어빵'.slice(0, max));
    const long = '가'.repeat(max + 5);
    expect(reduce(title(), { type: 'NEW_GAME', shopName: long }).shopName).toBe('가'.repeat(max));
    expect(createNewGame(1).shopName).toBe(fallback);
  });
  it('불러오기: 이름 없는 옛 상태에 기본 이름', () => {
    const { shopName: _x, ...old } = createNewGame(2, '다른 이름');
    expect(normalizeLoaded(old as GameState).shopName).toBe(fallback);
    expect(normalizeLoaded(createNewGame(2, '다른 이름')).shopName).toBe('다른 이름'.slice(0, max));
  });
});

describe('재고', () => {
  it('stockLevel / isLowStock / makeableCount', () => {
    const s = createNewGame(1);
    const z = { ...s, inventoryG: { ...s.inventoryG, [R1]: 0 } };
    expect(selectors.stockLevel(z, R1)).toBe(0);
    const full = { ...s, inventoryG: { ...s.inventoryG, [R1]: CONFIG.stockFullG[R1] } };
    expect(selectors.stockLevel(full, R1)).toBe(5);
    const tiny = { ...s, inventoryG: { ...s.inventoryG, [R1]: 1 } };
    expect(selectors.stockLevel(tiny, R1)).toBe(1);
    expect(selectors.isLowStock(tiny, R1)).toBe(true);
    expect(selectors.isLowStock(full, R1)).toBe(false);
    const r = RECIPES.find((x) => x.id === R1)!;
    expect(selectors.makeableCount(s, R1)).toBe(Math.min(Math.floor(s.inventoryG.batter / r.batterG), Math.floor(s.inventoryG[R1] / r.fillingG)));
  });

  it('추천 구매량: 재고 적을수록 많음, 미해금 0', () => {
    const s = createNewGame(1);
    const empty = { ...s, inventoryG: { ...s.inventoryG, batter: 0, [R1]: 0 }, bags: 0 };
    expect(selectors.recommendedBuy(empty, 'batter')).toBeGreaterThan(0);
    expect(selectors.recommendedBuy(empty, R1)).toBeGreaterThan(selectors.recommendedBuy(s, R1));
    expect(selectors.recommendedBuy(empty, 'bag')).toBeGreaterThan(0);
    const locked = RECIPES.find((r) => r.unlockStage > 1)!.id;
    expect(selectors.recommendedBuy(empty, locked)).toBe(0);
    const huge = { ...s, inventoryG: { ...s.inventoryG, batter: 1e9 } };
    expect(selectors.recommendedBuy(huge, 'batter')).toBe(0);
  });

  it('BUY: 자금 차감·재고 증가·재료비 집계, 자금 부족/미해금 거부', () => {
    const s = createNewGame(1);
    const item = SHOP_ITEMS.find((i) => i.id === 'batter')!;
    const t = reduce(s, { type: 'BUY', itemId: 'batter', units: 2 });
    expect(t.cash).toBe(s.cash - item.unitPrice * 2);
    expect(t.inventoryG.batter).toBe(s.inventoryG.batter + item.unitAmount * 2);
    expect(t.today.ingredientCost).toBe(item.unitPrice * 2);
    const poor = reduce({ ...s, cash: 0 }, { type: 'BUY', itemId: 'batter', units: 1 });
    expect(poor.inventoryG.batter).toBe(s.inventoryG.batter);
    const locked = RECIPES.find((r) => r.unlockStage > 1)!.id;
    expect(reduce(s, { type: 'BUY', itemId: locked, units: 1 })).toBe(s);
    const bag = SHOP_ITEMS.find((i) => i.id === 'bag')!;
    expect(reduce(s, { type: 'BUY', itemId: 'bag', units: 1 }).bags).toBe(s.bags + bag.unitAmount);
  });

  it('재고 이월(유통기한 없음): 다음날 관리 화면에 그대로', () => {
    let s = run(createNewGame(9), { type: 'START_DAY' });
    s = { ...s, acceptingCustomers: false, visitorsRemaining: 0 };
    s = tickUntil(tap(s, 0), pouring(0));
    const inv = { ...s.inventoryG };
    s = reduce(s, { type: 'CLOSE_EARLY' });
    s = tickFor(s, 100);
    expect(s.phase).toBe('settlement');
    s = reduce(s, { type: 'FINISH_SETTLEMENT' });
    expect(s.phase).toBe('management');
    expect(s.inventoryG).toEqual(inv);
    s = reduce(s, { type: 'START_DAY' });
    expect(s.inventoryG).toEqual(inv);
  });
});

describe('주문/판매', () => {
  function servingState(patch: Partial<GameState> = {}) {
    const s = quietService(10);
    return { ...s, customers: [customer('c1', R1, 2)], ...patch };
  }

  it('SERVE: 원자적 포장·판매 (현금/매출/봉투/만족도/인지도)', () => {
    let s = servingState({ tray: [{ uid: 'a', recipeId: R1, quality: 'golden' }, { uid: 'b', recipeId: R1, quality: 'golden' }, { uid: 'x', recipeId: R2, quality: 'golden' }] });
    s = tickFor(s, 50);
    expect(selectors.orderingCustomer(s)?.uid).toBe('c1');
    expect(selectors.canServe(s, 'c1').ok).toBe(true);
    const cash = s.cash;
    s = reduce(s, { type: 'SERVE', customerUid: 'c1' });
    expect(s.cash).toBe(cash + s.prices[R1] * 2);
    expect(s.today.revenue).toBe(s.prices[R1] * 2);
    expect(s.today.sold).toBe(2);
    expect(s.bags).toBe(CONFIG.startingBags - CONFIG.bagsPerOrder);
    expect(s.tray.map((t) => t.uid)).toEqual(['x']);
    expect(s.customers[0].status).toBe('leaving');
    expect(s.customers[0].result).toBe('sold');
    expect(s.today.satisfactionAvg).toBe(CONFIG.satisfactionByQuality.golden);
    expect(s.awareness).toBe(CONFIG.awarenessPerSatisfiedSale);
    s = tickFor(s, 2000);
    expect(s.customers[0].status).toBe('left');
  });

  it('트레이 부족 시 판매 불가', () => {
    let s = servingState({ tray: [{ uid: 'a', recipeId: R1, quality: 'golden' }] });
    s = tickFor(s, 50);
    expect(selectors.canServe(s, 'c1')).toEqual({ ok: false, reason: 'missing_items' });
    const t = reduce(s, { type: 'SERVE', customerUid: 'c1' });
    expect(t.tray).toHaveLength(1);
    expect(t.cash).toBe(s.cash);
  });

  it('봉투 부족 시 포장 불가 + 알림, 아무것도 차감 안 됨', () => {
    let s = servingState({ bags: 0, tray: [{ uid: 'a', recipeId: R1, quality: 'golden' }, { uid: 'b', recipeId: R1, quality: 'burnt' }] });
    s = tickFor(s, 50);
    expect(selectors.canServe(s, 'c1')).toEqual({ ok: false, reason: 'no_bags' });
    const t = reduce(s, { type: 'SERVE', customerUid: 'c1' });
    expect(t.tray).toHaveLength(2);
    expect(t.cash).toBe(s.cash);
    expect(t.notices.at(-1)!.text).toContain('봉투');
  });

  it('품절 → 대체 추천 수락/거절, 거절 주문', () => {
    let s = servingState({ inventoryG: { ...createNewGame().inventoryG, [R1]: 0 } });
    s = tickFor(s, 50);
    expect(selectors.isSoldOut(s, R1)).toBe(true);
    expect(selectors.isSoldOut(s, R2)).toBe(R2 === R1);
    // adult_2 는 custard 선호 → 선호 메뉴로 대체하면 반드시 수락 (데이터 기준)
    const fav = 'custard' as RecipeId;
    if (fav !== R1) {
      const t = reduce(s, { type: 'OFFER_SUBSTITUTE', customerUid: 'c1', from: R1, to: fav });
      expect(t.customers[0].substitute?.state).toBe('accepted');
      expect(t.customers[0].order[0].recipeId).toBe(fav);
    }
    // 주요 손님 비선호 메뉴 → 거절
    const seoa = { ...quietService(11), customers: [customer('m1', 'custard', 1, { kind: 'main', mainId: 'seoa', sprite: 'seoa' })] };
    let m = tickFor({ ...seoa, inventoryG: { ...seoa.inventoryG, custard: 0 } }, 50);
    m = reduce(m, { type: 'OFFER_SUBSTITUTE', customerUid: 'm1', from: 'custard', to: 'redbean' });
    expect(m.customers[0].substitute?.state).toBe('rejected');
    expect(m.customers[0].order[0].recipeId).toBe('custard');
    m = reduce(m, { type: 'REFUSE_ORDER', customerUid: 'm1' });
    expect(m.customers[0].result).toBe('refused');
    expect(m.today.refused).toBe(1);
  });

  it('개인별 대기 시간 초과 → timeout 퇴장', () => {
    let s = quietService(12, { customers: [customer('a', R1, 1, { patienceMs: 1000 }), customer('b', R1, 1, { patienceMs: 5000 })] });
    s = tickFor(s, 1500);
    expect(s.customers[0].result).toBe('timeout');
    expect(s.customers[1].result).toBeNull();
    expect(selectors.orderingCustomer(s)?.uid).toBe('b');
    expect(s.today.timeouts).toBe(1);
  });

  it('조기 마감: 신규 유입 중지, 기존 대기열 처리 후 정산', () => {
    let s = run(createNewGame(13), { type: 'START_DAY' });
    s = tickFor(s, 1);
    s = { ...s, customers: [customer('a', R1, 1), customer('b', R1, 1)], nextArrivalClock: 0 };
    s = reduce(s, { type: 'CLOSE_EARLY' });
    expect(s.acceptingCustomers).toBe(false);
    expect(s.today.closedEarly).toBe(true);
    s = tickFor(s, 3000);
    expect(s.customers).toHaveLength(2); // 신규 유입 없음
    expect(s.phase).toBe('service');
    s = reduce(s, { type: 'REFUSE_ORDER', customerUid: 'a' });
    s = tickFor(s, 50);
    s = reduce(s, { type: 'REFUSE_ORDER', customerUid: 'b' });
    s = tickFor(s, 50);
    expect(s.phase).toBe('settlement');
    expect(s.today.closedEarly).toBe(true);
  });
});

describe('정산/확장/이벤트/폐업', () => {
  it('정산: history 추가, day 증가, 재료비 포함', () => {
    let s = createNewGame(14);
    s = reduce(s, { type: 'BUY', itemId: 'batter', units: 1 });
    const cost = s.today.ingredientCost;
    s = run(s, { type: 'START_DAY' }, { type: 'CLOSE_EARLY' });
    s = tickFor(s, 100);
    expect(s.phase).toBe('settlement');
    expect(s.today.ingredientCost).toBe(cost);
    s = reduce(s, { type: 'FINISH_SETTLEMENT' });
    expect(s.history).toHaveLength(1);
    expect(s.history[0].day).toBe(1);
    expect(s.history[0].ingredientCost).toBe(cost);
    expect(s.day).toBe(2);
    expect(s.today.ingredientCost).toBe(0);
  });

  it('확장: 비용 차감, 단계/금형/해금 증가, 최대 5', () => {
    let s = createNewGame(15);
    const cost = STAGES[1].expandCost;
    expect(selectors.canExpand({ ...s, cash: cost - 1 }).ok).toBe(false);
    expect(reduce({ ...s, cash: cost - 1 }, { type: 'EXPAND' }).stage).toBe(1);
    s = reduce({ ...s, cash: cost }, { type: 'EXPAND' });
    expect(s.stage).toBe(2);
    expect(s.cash).toBe(0);
    expect(selectors.unlockedRecipes(s).length).toBeGreaterThan(stage1Recipes.length);
    s = { ...s, cash: 1e12 };
    for (let i = 0; i < 5; i++) s = reduce(s, { type: 'EXPAND' });
    expect(s.stage).toBe(5);
    expect(selectors.canExpand(s).ok).toBe(false);
    expect(selectors.unlockedRecipes(s)).toHaveLength(10);
  });

  it('SNS 바이럴 이벤트: 조건 충족 시 발생, 방문 배율 적용, 기간 감소', () => {
    const sns = EVENTS.find((e) => e.kind === 'sns_viral')!;
    let found: GameState | null = null;
    let lowFound = false;
    for (let seed = 1; seed < 400 && !found; seed++) {
      const base = { ...createNewGame(seed), stage: sns.minStage, awareness: sns.minAwareness ?? 0 };
      const t = reduce(base, { type: 'START_DAY' });
      if (t.events.some((e) => e.kind === 'sns_viral')) found = t;
    }
    for (let seed = 1; seed < 400; seed++) {
      const t = reduce({ ...createNewGame(seed), stage: 1 }, { type: 'START_DAY' });
      if (t.events.some((e) => e.kind === 'sns_viral')) lowFound = true;
    }
    expect(lowFound).toBe(sns.minStage <= 1 && !(sns.minAwareness && sns.minAwareness > 0));
    expect(found).not.toBeNull();
    const s = found!;
    expect(s.events.find((e) => e.kind === 'sns_viral')!.remainingDays).toBe(sns.durationDays);
    expect(s.notices.some((n) => n.text.includes(sns.title))).toBe(true);
    let n = run({ ...s, acceptingCustomers: false, visitorsRemaining: 0 }, { type: 'CLOSE_EARLY' });
    n = tickFor(n, 100);
    n = reduce(n, { type: 'FINISH_SETTLEMENT' });
    const ev = n.events.find((e) => e.kind === 'sns_viral');
    if (sns.durationDays > 1) expect(ev!.remainingDays).toBe(sns.durationDays - 1);
    else expect(ev).toBeUndefined();
  });

  it('폐업: 자금·재고 바닥이면 정산 후 closed → CONFIRM_CLOSE_SHOP 시 종료(title)', () => {
    let s = createNewGame(16);
    const zero = Object.fromEntries(Object.keys(s.inventoryG).map((k) => [k, 0])) as GameState['inventoryG'];
    s = run({ ...s, cash: 0, inventoryG: zero }, { type: 'START_DAY' }, { type: 'CLOSE_EARLY' });
    s = tickFor(s, 100);
    expect(selectors.isBankrupt(s)).toBe(true);
    s = reduce(s, { type: 'FINISH_SETTLEMENT' });
    expect(s.phase).toBe('closed');
    s = reduce(s, { type: 'CONFIRM_CLOSE_SHOP' });
    expect(s.phase).toBe('title');
    // 정상 자금이면 폐업 아님
    expect(selectors.isBankrupt(createNewGame(1))).toBe(false);
  });
});

describe('특별 대화 (D050–058)', () => {
  it('판매 후 요청 → drain(신규 유입 정지, 기존 대기열 처리) → dialogue(시계 정지) → 선택 호감도 → 재개', () => {
    const sd = SPECIAL_DIALOGUES.find((d) => d.choices.length > 0)!;
    expect(sd).toBeTruthy();
    let s = run(createNewGame(17), { type: 'START_DAY' });
    s = {
      ...s, stage: sd.minStage, affinity: { ...s.affinity, [sd.customerId]: sd.minAffinity },
      flags: sd.requiresFlag ? { [sd.requiresFlag]: true } : {},
      nextArrivalClock: 1e9,
      customers: [
        customer('m', R1, 1, { kind: 'main', mainId: sd.customerId, sprite: sd.customerId, pendingSpecialId: sd.id, visitType: 'special' }),
        customer('g', R1, 1),
      ],
      tray: [{ uid: 't1', recipeId: R1, quality: 'golden' }],
    };
    s = tickFor(s, 50);
    s = reduce(s, { type: 'SERVE', customerUid: 'm' });
    expect(s.special.status).toBe('pending');
    expect(s.acceptingCustomers).toBe(false);
    s = { ...s, nextArrivalClock: 0 };
    s = tickFor(s, 50);
    expect(s.special.status).toBe('drain');
    s = tickFor(s, 2000);
    expect(s.customers.filter((c) => c.status !== 'left' && c.status !== 'leaving')).toHaveLength(1); // 신규 유입 없음
    expect(s.special.status).toBe('drain');
    s = reduce(s, { type: 'REFUSE_ORDER', customerUid: 'g' });
    s = tickFor(s, 50);
    expect(s.special.status).toBe('dialogue');
    expect(s.specialToday).toBe(1);
    expect(selectors.currentDialogue(s)?.id).toBe(sd.id);
    // 대화 중 시계 정지 + 조리 불가
    const clock = s.clock;
    expect(reduce(s, { type: 'TICK', dtMs: 100 })).toBe(s);
    expect(reduce(s, { type: 'TAP_PAN', panId: 0 })).toBe(s);
    expect(s.clock).toBe(clock);
    const aff0 = s.affinity[sd.customerId];
    s = reduce(s, { type: 'DIALOGUE_ADVANCE' });
    expect(s.special.step).toBe('choice');
    const ch = sd.choices[0];
    s = reduce(s, { type: 'DIALOGUE_CHOICE', choiceId: ch.id });
    expect(s.special.step).toBe('reply');
    expect(s.affinity[sd.customerId]).toBe(Math.max(0, Math.min(100, aff0 + ch.affinityDelta)));
    if (ch.setsFlag) expect(s.flags[ch.setsFlag]).toBe(true);
    s = run(s, { type: 'DIALOGUE_ADVANCE' }, { type: 'DIALOGUE_ADVANCE' });
    expect(s.special.status).toBe('none');
    expect(s.acceptingCustomers).toBe(true);
    expect(s.seenDialogues).toContain(sd.id);
    expect(s.today.specialTalks).toContain(sd.id);
    // 재개 후 신규 유입
    s = tickFor(s, 30000);
    expect(s.customers.length).toBeGreaterThan(2);
  });

  it('once 대화는 다시 요청되지 않음, 하루 최대치 준수', () => {
    let s = run(createNewGame(18), { type: 'START_DAY' });
    s = { ...s, stage: 5, affinity: Object.fromEntries(Object.keys(s.affinity).map((k) => [k, 100])) as GameState['affinity'] };
    let guard = 0;
    while (s.phase === 'service' && guard++ < 5000) {
      s = reduce(s, { type: 'TICK', dtMs: 250 });
      const c = selectors.orderingCustomer(s);
      if (c) {
        s = { ...s, tray: c.order.map((l, i) => Array.from({ length: l.qty }, (_, k) => ({ uid: `x${guard}-${i}-${k}`, recipeId: l.recipeId, quality: 'golden' as const }))).flat() };
        s = reduce(s, { type: 'SERVE', customerUid: c.uid });
      }
      if (s.special.status === 'dialogue') {
        s = reduce(s, { type: 'DIALOGUE_ADVANCE' });
        const d = selectors.currentDialogue(s)!;
        if (s.special.step === 'choice') s = reduce(s, { type: 'DIALOGUE_CHOICE', choiceId: d.choices[0].id });
        while (s.special.status === 'dialogue') s = reduce(s, { type: 'DIALOGUE_ADVANCE' });
      }
    }
    expect(s.phase).toBe('settlement');
    expect(s.specialToday).toBeGreaterThanOrEqual(1);
    expect(s.specialToday).toBeLessThanOrEqual(CONFIG.maxSpecialPerDay);
    const onceIds = s.today.specialTalks.filter((id) => SPECIAL_DIALOGUES.find((d) => d.id === id)?.once);
    expect(new Set(onceIds).size).toBe(onceIds.length);
  });
});

describe('복원 정규화', () => {
  it('영업 중 상태는 그날 management 로 되돌림', () => {
    let s = run(createNewGame(19), { type: 'START_DAY' });
    s = tickFor(s, 5000);
    const n = normalizeLoaded(s);
    expect(n.phase).toBe('management');
    expect(n.day).toBe(s.day);
    expect(n.customers).toHaveLength(0);
    expect(n.pans.every((p) => p.phase === 'empty')).toBe(true);
    expect(reduce(n, { type: 'START_DAY' }).phase).toBe('service');
  });
});
