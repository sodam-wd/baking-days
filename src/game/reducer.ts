/**
 * 순수 게임 리듀서. reduce(state, action) → 새 state (입력 불변).
 * 변경이 없으면 같은 참조를 반환한다(불필요한 렌더 방지).
 * 모든 무작위는 state.rngSeed 기반 시드 RNG → 같은 상태+액션이면 같은 결과(결정적 테스트).
 */
import type { GameAction } from '../contracts/api';
import type {
  CookQuality, CustomerInstance, DayStats, GameState, IngredientId, MainCustomerId, Notice, RecipeId,
  SmallTalk, SpecialDialogue, VisitType,
} from '../contracts/types';
import {
  CONFIG, EVENTS, GENERAL_CUSTOMERS, MAIN_CUSTOMERS, ORDER_PHRASES, RECIPES, SHOP_ITEMS, SMALL_TALKS, SPECIAL_DIALOGUES,
} from '../data';
import {
  EPS, MAIN_IDS, MAX_PANS, clampInt, emptyPan, expectedVisitors, fillPhrase, isFull, isRecipeId, isUnlocked, judge,
  maxPans, panNeeds, recipeById, stageDef, worseQuality,
} from './helpers';
import { selectors } from './selectors';
import { tune } from './tuning';

export const SCHEMA_VERSION = 2;

/** 가게 이름 정규화 (D108): trim → 최대 길이 자르기 → 빈 값이면 기본 이름 (모두 CONFIG, 임시값) */
export function sanitizeShopName(name?: string | null): string {
  const fallback = CONFIG.defaultShopName ?? '우리 붕어빵';
  const max = Math.max(1, CONFIG.shopNameMaxLength ?? 10);
  const t = typeof name === 'string' ? name.trim() : '';
  const cut = Array.from(t).slice(0, max).join('').trim();
  return cut || fallback;
}

/** 계약 보완 요청 중인 퇴장 시각 필드(optional) */
type Cust = CustomerInstance & { leaveClock?: number | null };

// ───────────────────────── RNG (mulberry32, 상태에 시드 보관) ─────────────────────────
function rand(d: GameState): number {
  let t = (d.rngSeed + 0x6d2b79f5) | 0;
  d.rngSeed = t;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function randInt(d: GameState, lo: number, hi: number): number {
  return lo + Math.floor(rand(d) * (hi - lo + 1));
}
function pick<T>(d: GameState, arr: readonly T[]): T | null {
  return arr.length ? arr[Math.floor(rand(d) * arr.length)] : null;
}

// ───────────────────────── 생성 ─────────────────────────
export function emptyStats(day: number): DayStats {
  return {
    day, revenue: 0, sold: 0, served: 0, timeouts: 0, refused: 0, failed: 0, discarded: 0,
    ingredientCost: 0, satisfactionAvg: 0, closedEarly: false, specialTalks: [],
  };
}

function freshPans(d: GameState): GameState['pans'] {
  return Array.from({ length: MAX_PANS }, (_, i) => emptyPan(i, Math.floor(rand(d) * 1e9)));
}

export function createNewGame(seed?: number, shopName?: string): GameState {
  const s: GameState = {
    schemaVersion: SCHEMA_VERSION,
    shopName: sanitizeShopName(shopName),
    day: 1,
    phase: 'management',
    cash: CONFIG.startingCash,
    stage: 1,
    inventoryG: { ...CONFIG.startingInventoryG },
    bags: CONFIG.startingBags,
    prices: Object.fromEntries(RECIPES.map((r) => [r.id, r.price])) as Record<RecipeId, number>,
    clock: 0,
    dayEndClock: CONFIG.dayLengthMs,
    acceptingCustomers: false,
    customers: [],
    visitorsRemaining: 0,
    nextArrivalClock: 0,
    affinity: Object.fromEntries(MAIN_IDS.map((id) => [id, 0])) as Record<MainCustomerId, number>,
    flags: {},
    seenDialogues: [],
    awareness: 0,
    satisfaction: tune('initialSatisfaction'),
    events: [],
    special: { status: 'none', dialogueId: null, customerId: null, step: 'intro', chosenId: null },
    specialToday: 0,
    selected: null,
    pans: [],
    tray: [],
    today: emptyStats(1),
    history: [],
    notices: [],
    rngSeed: (seed ?? Math.floor(Math.random() * 0x7fffffff)) | 0,
  };
  s.pans = freshPans(s);
  return s;
}

// ───────────────────────── 공통 ─────────────────────────
/** 얕은 복사 + 수정 대상 하위 구조 복사. history 는 추가 시에만 새 배열. */
function draft(s: GameState): GameState {
  return {
    ...s,
    inventoryG: { ...s.inventoryG },
    prices: { ...s.prices },
    customers: s.customers.map((c) => ({ ...c, order: c.order.map((l) => ({ ...l })), substitute: c.substitute ? { ...c.substitute } : null })),
    affinity: { ...s.affinity },
    flags: { ...s.flags },
    seenDialogues: [...s.seenDialogues],
    events: s.events.map((e) => ({ ...e })),
    special: { ...s.special },
    pans: s.pans.map((p) => ({ ...p })),
    tray: [...s.tray],
    today: { ...s.today, specialTalks: [...s.today.specialTalks] },
    notices: [...s.notices],
  };
}

function notice(d: GameState, kind: Notice['kind'], text: string): void {
  if (!text) return;
  const id = d.notices.reduce((m, n) => Math.max(m, n.id), 0) + 1;
  d.notices.push({ id, kind, text, clock: d.clock });
  const max = tune('maxNotices');
  if (d.notices.length > max) d.notices.splice(0, d.notices.length - max);
}

function phrase(d: GameState, key: keyof typeof ORDER_PHRASES, vars: { menu?: string; qty?: number } = {}): string {
  const tpl = pick(d, ORDER_PHRASES[key]);
  return tpl ? fillPhrase(tpl, vars) : '';
}

function isActive(c: CustomerInstance): boolean {
  return c.status === 'queue' || c.status === 'ordering';
}

function sampleSatisfaction(d: GameState, value: number): void {
  const n = d.today.served + d.today.timeouts;
  d.today.satisfactionAvg = (d.today.satisfactionAvg * n + value) / (n + 1);
  const a = tune('satisfactionEmaAlpha');
  d.satisfaction = Math.max(0, Math.min(100, d.satisfaction * (1 - a) + value * a));
}

function leave(d: GameState, c: Cust, result: CustomerInstance['result'], expression: CustomerInstance['expression']): void {
  c.status = 'leaving';
  c.result = result;
  c.expression = expression;
  c.leaveClock = d.clock;
}

function resetPan(d: GameState, id: number): void {
  d.pans[id] = emptyPan(id, Math.floor(rand(d) * 1e9));
}

function inService(s: GameState): boolean {
  return s.phase === 'service';
}
function cookLocked(s: GameState): boolean {
  return !inService(s) || s.special.status === 'dialogue';
}

// ───────────────────────── 손님 ─────────────────────────
function eligibleSpecial(d: GameState, mainId: MainCustomerId): SpecialDialogue | null {
  return SPECIAL_DIALOGUES.find((sd) =>
    sd.customerId === mainId &&
    d.affinity[mainId] >= sd.minAffinity &&
    d.stage >= sd.minStage &&
    (!sd.requiresFlag || d.flags[sd.requiresFlag]) &&
    !(sd.once && d.seenDialogues.includes(sd.id)),
  ) ?? null;
}

function pickSmallTalk(d: GameState, who: MainCustomerId | 'general', visitType: VisitType): SmallTalk | null {
  const aff = who === 'general' ? 0 : d.affinity[who];
  const cands = SMALL_TALKS.filter((t) =>
    t.customerId === who && t.visitType === visitType && aff >= t.minAffinity && (!t.requiresFlag || d.flags[t.requiresFlag]));
  return pick(d, cands);
}

function pickOrderRecipe(d: GameState, favorites: RecipeId[], favChance: number): RecipeId {
  const unlocked = selectors.unlockedRecipes(d).map((r) => r.id);
  const fav = favorites.filter((f) => unlocked.includes(f));
  if (fav.length && rand(d) < favChance) return pick(d, fav)!;
  return pick(d, unlocked) ?? RECIPES[0].id;
}

function spawnCustomer(d: GameState): void {
  const maxQty = Math.max(1, tune('maxOrderQty'));
  const visited = new Set(d.customers.map((c) => c.mainId).filter(Boolean));
  const mains = MAIN_CUSTOMERS.filter((m) => m.firstStage <= d.stage && !visited.has(m.id));
  const uid = `d${d.day}c${d.customers.length + 1}`;
  let c: Cust;
  if (mains.length && rand(d) < tune('mainVisitChance')) {
    const m = pick(d, mains)!;
    const aff = d.affinity[m.id];
    const th = tune('visitTypeAffinity');
    let visitType: VisitType = aff >= th.personal ? 'personal' : aff >= th.daily ? 'daily' : 'purchase';
    let pendingSpecialId: string | null = null;
    const sd = eligibleSpecial(d, m.id);
    const pendingCount = d.customers.filter((x) => x.pendingSpecialId && isActive(x)).length + (d.special.status !== 'none' ? 1 : 0);
    const planned = d.specialToday + pendingCount;
    if (sd && planned < CONFIG.maxSpecialPerDay && (planned < CONFIG.minSpecialPerDay || rand(d) < tune('specialRequestChance'))) {
      pendingSpecialId = sd.id;
      visitType = 'special';
    }
    c = {
      uid, kind: 'main', mainId: m.id, sprite: m.id,
      order: [{ recipeId: pickOrderRecipe(d, m.favorite, 1), qty: randInt(d, 1, maxQty) }],
      substitute: null, patienceMs: m.patienceMs, arrivedClock: d.clock, orderingClock: null, status: 'queue',
      visitType, smallTalkId: pickSmallTalk(d, m.id, visitType)?.id ?? null, expression: 'neutral',
      pendingSpecialId, result: null, leaveClock: null,
    };
  } else {
    const g = pick(d, GENERAL_CUSTOMERS)!;
    const visitType: VisitType = rand(d) < tune('generalDailyChance') ? 'daily' : 'purchase';
    c = {
      uid, kind: 'general', mainId: null, sprite: g.sprite,
      order: [{ recipeId: pickOrderRecipe(d, g.favorite, tune('favoriteOrderChance')), qty: randInt(d, 1, maxQty) }],
      substitute: null, patienceMs: g.patienceMs, arrivedClock: d.clock, orderingClock: null, status: 'queue',
      visitType, smallTalkId: pickSmallTalk(d, 'general', visitType)?.id ?? null, expression: 'neutral',
      pendingSpecialId: null, result: null, leaveClock: null,
    };
  }
  d.customers.push(c);
  d.visitorsRemaining = Math.max(0, d.visitorsRemaining - 1);
}

function arrivalGap(d: GameState): number {
  const spreadEnd = d.dayEndClock * tune('arrivalSpreadRatio');
  return Math.max(500, (spreadEnd - d.clock) / Math.max(1, d.visitorsRemaining));
}

function scheduleNextArrival(d: GameState): void {
  d.nextArrivalClock = d.clock + arrivalGap(d) * (0.5 + rand(d));
}

function promote(d: GameState): void {
  if (d.customers.some((c) => c.status === 'ordering')) return;
  const next = d.customers.find((c) => c.status === 'queue');
  if (!next) return;
  next.status = 'ordering';
  next.orderingClock = d.clock;
  const line = next.order[0];
  if (line && selectors.isSoldOut(d, line.recipeId)) {
    notice(d, 'warn', `품절: ${recipeById(line.recipeId).displayName} — 대체 추천 또는 거절`);
  }
}

// ───────────────────────── 하루 흐름 ─────────────────────────
function rollEvents(d: GameState): void {
  for (const def of EVENTS) {
    if (d.events.some((e) => e.kind === def.kind)) continue;
    if (d.stage < def.minStage) continue;
    if (def.minAwareness != null && d.awareness < def.minAwareness) continue;
    if (rand(d) < def.chance) {
      d.events.push({ kind: def.kind, remainingDays: def.durationDays });
      notice(d, 'info', `${def.title}: ${def.description}`);
    }
  }
}

function startDay(s: GameState): GameState {
  if (s.phase !== 'management') return s;
  const d = draft(s);
  d.phase = 'service';
  d.clock = 0;
  d.dayEndClock = CONFIG.dayLengthMs;
  d.acceptingCustomers = true;
  d.customers = [];
  d.tray = [];
  d.pans = freshPans(d);
  d.selected = null;
  d.specialToday = 0;
  d.special = { status: 'none', dialogueId: null, customerId: null, step: 'intro', chosenId: null };
  d.notices = [];
  d.today = { ...emptyStats(d.day), ingredientCost: s.today.ingredientCost };
  rollEvents(d);
  const variance = tune('visitorVariance');
  d.visitorsRemaining = Math.max(1, Math.round(expectedVisitors(d) * (1 + variance * (rand(d) * 2 - 1))));
  d.nextArrivalClock = arrivalGap(d) * 0.3;
  return d;
}

/** 영업 종료 → 정산. 남은 트레이/금형은 폐기 처리(재료 복구 없음) */
function toSettlement(d: GameState): void {
  const leftovers = d.tray.length + d.pans.filter((p) => p.phase !== 'empty').length;
  d.today.discarded += leftovers;
  d.today.failed += leftovers;
  d.tray = [];
  d.pans = freshPans(d);
  d.selected = null;
  d.customers = [];
  d.acceptingCustomers = false;
  d.visitorsRemaining = 0;
  d.phase = 'settlement';
}

function finishSettlement(s: GameState): GameState {
  if (s.phase !== 'settlement') return s;
  const d = draft(s);
  d.history = [...s.history, { ...d.today }];
  d.events = d.events.map((e) => ({ ...e, remainingDays: e.remainingDays - 1 })).filter((e) => e.remainingDays > 0);
  d.day += 1;
  d.today = emptyStats(d.day);
  d.notices = [];
  d.clock = 0;
  d.phase = selectors.isBankrupt(d) ? 'closed' : 'management';
  return d;
}

function resumeAfterDialogue(d: GameState): void {
  const id = d.special.dialogueId;
  if (id && !d.seenDialogues.includes(id)) d.seenDialogues.push(id);
  if (id) d.today.specialTalks.push(id);
  d.special = { status: 'none', dialogueId: null, customerId: null, step: 'intro', chosenId: null };
  d.acceptingCustomers = !d.today.closedEarly && d.clock < d.dayEndClock;
  if (d.acceptingCustomers) d.nextArrivalClock = d.clock + arrivalGap(d) * 0.5;
}

// ───────────────────────── TICK ─────────────────────────
function ingLabel(ing: IngredientId): string {
  return ing === 'batter' ? '반죽' : recipeById(ing).name;
}

/**
 * 자동 투입 진행 (D026a). holding != null 인 금형에 pourRate/fillRate 로 실제 g 를 차감하며 채운다.
 *  - 필요량 도달 시 정확히 필요량으로 clamp 하고 정지. 뚜껑(cover) 완료 시 자동으로 뚜껑 덮고 side1 시작
 *    (side1StartClock = 이번 TICK 안에서 실제로 다 채운 시각 → 게이지 즉시).
 *  - 재고가 바닥나면 정지 + notice. 다시 탭하면 재개.
 */
function applyHolds(d: GameState, dt: number): void {
  const tickStart = d.clock - dt;
  for (const pan of d.pans) {
    if (!pan.holding || pan.holdStartClock == null) continue;
    if (pan.phase !== 'base' && pan.phase !== 'filling' && pan.phase !== 'cover') {
      pan.holding = null; pan.holdStartClock = null; continue;
    }
    const ing = pan.holding;
    const need = panNeeds(pan);
    const field = pan.phase === 'base' ? 'baseG' : pan.phase === 'filling' ? 'fillingG' : 'coverG';
    const target = pan.phase === 'base' ? need.base : pan.phase === 'filling' ? need.filling : need.cover;
    const rate = ing === 'batter' ? CONFIG.pourRateGPerSec : CONFIG.fillRateGPerSec;
    // 이번 TICK 안에서 투입을 시작한 경우(holdStartClock > tickStart) 그 시각부터 계산
    const from = Math.max(tickStart, pan.holdStartClock);
    const avail = Math.max(0, d.clock - from);
    const want = Math.max(0, target - pan[field]);
    const add = Math.max(0, Math.min(want, (rate * avail) / 1000, d.inventoryG[ing]));
    pan[field] += add;
    d.inventoryG[ing] = Math.max(0, d.inventoryG[ing] - add);
    if (isFull(pan[field], target)) {
      pan[field] = target; // 필요량에서 자동 중단(넘침 없음)
      pan.holding = null;
      pan.holdStartClock = null;
      if (pan.phase === 'cover') {
        // 뚜껑 반죽 완료 → 자동으로 뚜껑 덮고 1면 굽기 시작
        const doneAt = rate > 0 ? Math.min(d.clock, from + (want / rate) * 1000) : d.clock;
        pan.phase = 'side1';
        pan.side1StartClock = doneAt;
      }
    } else if (d.inventoryG[ing] <= EPS) {
      d.inventoryG[ing] = 0;
      pan.holding = null;
      pan.holdStartClock = null;
      notice(d, 'warn', `${ingLabel(ing)} 재고가 부족해 투입을 멈췄어요`);
    }
  }
}

function tick(s: GameState, dtMs: number): GameState {
  if (!inService(s) || s.special.status === 'dialogue') return s; // 특별 대화 중 시계 정지
  const dt = Math.max(0, Math.min(tune('maxTickMs'), dtMs || 0));
  const d = draft(s);
  d.clock += dt;

  applyHolds(d, dt);

  // 퇴장 연출 종료
  const leaveMs = tune('leaveAnimMs');
  for (const c of d.customers as Cust[]) {
    if (c.status === 'leaving' && d.clock - (c.leaveClock ?? 0) >= leaveMs) c.status = 'left';
  }
  // 개인별 대기 시간 초과
  for (const c of d.customers as Cust[]) {
    if (isActive(c) && d.clock - c.arrivedClock >= c.patienceMs) {
      leave(d, c, 'timeout', 'sad');
      d.today.timeouts += 1;
      sampleSatisfaction(d, tune('timeoutSatisfaction'));
      notice(d, 'warn', phrase(d, 'timeout') || '손님이 기다리다 돌아갔어요');
    }
  }
  // 영업 시간 종료 → 신규 유입 중지
  if (d.clock >= d.dayEndClock && (d.acceptingCustomers || d.visitorsRemaining > 0)) {
    d.acceptingCustomers = false;
    d.visitorsRemaining = 0;
    notice(d, 'info', '영업 시간이 끝났어요. 남은 손님을 마저 받아요');
  }
  // 특별 대화 pending → drain → dialogue
  if (d.special.status === 'pending') d.special.status = 'drain';
  if (d.special.status === 'drain' && !d.customers.some(isActive)) {
    d.special.status = 'dialogue';
    d.special.step = 'intro';
    d.special.chosenId = null;
    d.specialToday += 1;
    // 자동 투입 중인 금형은 그대로 둔다: 대화 중에는 시계가 멈추므로 투입도 멈추고, 대화 후 이어서 진행된다.
    return d;
  }
  // 도착
  if (d.acceptingCustomers && d.special.status === 'none' && d.visitorsRemaining > 0 && d.clock >= d.nextArrivalClock) {
    const queued = d.customers.filter((c) => c.status === 'queue').length;
    if (queued < stageDef(d.stage).queueCapacity) {
      spawnCustomer(d);
      scheduleNextArrival(d);
    } else {
      d.nextArrivalClock = d.clock + tune('arrivalRetryMs');
    }
  }
  promote(d);
  // 정산 조건: 시간 종료 또는 조기 마감 + 대기열 비움 + 특별 대화 없음
  if ((d.clock >= d.dayEndClock || d.today.closedEarly) && d.special.status === 'none' && !d.customers.some(isActive)) {
    toSettlement(d);
  }
  return d;
}

// ───────────────────────── 조리 (D026a / D104: 금형 탭 하나로 진행) ─────────────────────────
/** 자동 투입 시작/재개. 재고가 없으면 notice 만 남기고 시작하지 않는다. */
function startPour(d: GameState, panId: number, phase: 'base' | 'filling' | 'cover', ing: IngredientId): GameState {
  const pan = d.pans[panId];
  if (d.inventoryG[ing] <= EPS) {
    notice(d, 'warn', `${ingLabel(ing)} 재고가 없어요`);
    return d;
  }
  pan.phase = phase;
  pan.holding = ing;
  pan.holdStartClock = d.clock;
  return d;
}

/** 꺼내기: 두 면 중 나쁜 품질이 golden 이면 트레이, 덜익음/탐이면 자동 폐기(실패 집계) */
function takeOut(d: GameState, panId: number): GameState {
  const pan = d.pans[panId];
  if (pan.side2StartClock == null || !pan.recipeId) return d;
  const q2 = judge(d.clock - pan.side2StartClock, CONFIG.side2);
  const quality = worseQuality(pan.side1Quality ?? 'undercooked', q2);
  if (quality === 'golden') {
    d.tray.push({ uid: `t${d.day}-${Math.round(d.clock)}-${panId}-${Math.floor(rand(d) * 1e6)}`, recipeId: pan.recipeId, quality });
  } else {
    d.today.failed += 1;
    d.today.discarded += 1;
    notice(d, 'warn', quality === 'burnt' ? '타서 버렸어요' : '덜 익어서 버렸어요');
  }
  resetPan(d, panId);
  return d;
}

/**
 * TAP_PAN: 유일한 금형 조작.
 *  empty → 하판 반죽 자동 투입 / 하판 완료 + 속재료 선택 → 속재료 자동 투입 / 속재료 완료 → 뚜껑 반죽 자동 투입
 *  (뚜껑 완료 시 TICK 에서 자동으로 side1) / side1 → 뒤집기 / side2 → 꺼내기.
 *  자동 투입 중 탭은 무시(같은 참조 반환). 재고 부족으로 멈춘 단계는 다시 탭하면 재개.
 */
function tapPan(s: GameState, panId: number): GameState {
  if (cookLocked(s) || panId < 0 || panId >= maxPans(s)) return s;
  const pan0 = s.pans[panId];
  if (!pan0 || pan0.holding) return s; // 자동 투입 중 → 무시(멱등)
  const need = panNeeds(pan0);

  switch (pan0.phase) {
    case 'empty':
      return startPour(draft(s), panId, 'base', 'batter');
    case 'base': {
      if (!isFull(pan0.baseG, need.base)) return startPour(draft(s), panId, 'base', 'batter'); // 재개
      const sel = s.selected;
      const d = draft(s);
      if (!isRecipeId(sel) || !isUnlocked(d, sel)) {
        notice(d, 'info', '속재료를 먼저 골라 주세요');
        return d;
      }
      const r = recipeById(sel);
      if (d.inventoryG[sel] + EPS < r.fillingG) {
        notice(d, 'warn', `${r.name} 속재료가 부족해요 (품절)`);
        return d;
      }
      d.pans[panId].recipeId = sel;
      return startPour(d, panId, 'filling', sel);
    }
    case 'filling': {
      if (!pan0.recipeId) return s;
      if (!isFull(pan0.fillingG, need.filling)) return startPour(draft(s), panId, 'filling', pan0.recipeId); // 재개
      return startPour(draft(s), panId, 'cover', 'batter');
    }
    case 'cover': {
      if (!isFull(pan0.coverG, need.cover)) return startPour(draft(s), panId, 'cover', 'batter'); // 재개
      // 정상 흐름에서는 TICK 이 자동 전환하지만 안전하게 처리
      const d = draft(s);
      d.pans[panId].phase = 'side1';
      d.pans[panId].side1StartClock = d.clock;
      return d;
    }
    case 'side1': {
      if (pan0.side1StartClock == null) return s;
      const d = draft(s);
      const pan = d.pans[panId];
      pan.side1Quality = judge(d.clock - (pan.side1StartClock ?? d.clock), CONFIG.side1);
      pan.phase = 'side2'; // 뒤집기 (flip 연출은 UI가 side2StartClock 기준으로 처리)
      pan.side2StartClock = d.clock;
      return d;
    }
    case 'flip':
    case 'side2':
      return takeOut(draft(s), panId);
    default:
      return s;
  }
}

/** 호환용(UI 미사용): 투입 단계에서는 TAP_PAN 과 같다. */
function holdStart(s: GameState, panId: number): GameState {
  const p = s.pans[panId];
  if (!p || (p.phase !== 'empty' && p.phase !== 'base' && p.phase !== 'filling' && p.phase !== 'cover')) return s;
  return tapPan(s, panId);
}

/** 호환용(UI 미사용): 자동 투입은 손을 떼도 멈추지 않으므로 아무것도 하지 않는다. */
function holdEnd(s: GameState, _panId: number): GameState {
  return s;
}

function discardPan(s: GameState, panId: number): GameState {
  if (cookLocked(s)) return s;
  const pan = s.pans[panId];
  if (!pan || pan.phase === 'empty' && pan.baseG <= 0) return s;
  const d = draft(s);
  resetPan(d, panId); // 사용 재료 복구 없음
  d.today.discarded += 1;
  d.today.failed += 1;
  return d;
}

function discardTray(s: GameState, uid: string): GameState {
  if (!inService(s) || !s.tray.some((t) => t.uid === uid)) return s;
  const d = draft(s);
  d.tray = d.tray.filter((t) => t.uid !== uid);
  d.today.discarded += 1;
  d.today.failed += 1;
  return d;
}

// ───────────────────────── 주문 ─────────────────────────
function serve(s: GameState, uid: string): GameState {
  if (!inService(s) || s.special.status === 'dialogue') return s;
  const check = selectors.canServe(s, uid);
  const d = draft(s);
  if (!check.ok) {
    notice(d, 'warn', check.reason === 'no_bags' ? '봉투가 부족해 포장할 수 없어요' : '주문한 붕어빵이 트레이에 부족해요');
    return d;
  }
  const c = d.customers.find((x) => x.uid === uid) as Cust;
  // 포장+판매 원자적 처리: 품질 좋은 것부터 사용
  const order: Record<CookQuality, number> = { golden: 0, undercooked: 1, burnt: 2 };
  const used: CookQuality[] = [];
  let revenue = 0;
  for (const line of c.order) {
    const picks = d.tray.filter((t) => t.recipeId === line.recipeId).sort((a, b) => order[a.quality] - order[b.quality]).slice(0, line.qty);
    const ids = new Set(picks.map((p) => p.uid));
    d.tray = d.tray.filter((t) => !ids.has(t.uid));
    used.push(...picks.map((p) => p.quality));
    revenue += d.prices[line.recipeId] * line.qty;
  }
  d.bags -= CONFIG.bagsPerOrder;
  d.cash += revenue;
  d.today.revenue += revenue;
  const qty = used.length;
  d.today.sold += qty;
  d.today.failed += used.filter((q) => q !== 'golden').length;
  // 만족도: 품질 평균 × 가격 계수(추천가보다 비싸면 감소)
  const qualityAvg = used.reduce((a, q) => a + CONFIG.satisfactionByQuality[q], 0) / Math.max(1, qty);
  const priceRatio = c.order.reduce((a, l) => a + recipeById(l.recipeId).price / Math.max(1, d.prices[l.recipeId]), 0) / Math.max(1, c.order.length);
  sampleSatisfaction(d, qualityAvg * Math.min(1, priceRatio));
  d.today.served += 1;
  const allGolden = used.every((q) => q === 'golden');
  if (allGolden) d.awareness = Math.min(tune('maxAwareness'), d.awareness + CONFIG.awarenessPerSatisfiedSale);
  if (c.mainId) d.affinity[c.mainId] = Math.min(tune('maxAffinity'), d.affinity[c.mainId] + CONFIG.affinityPerPurchase);
  leave(d, c, 'sold', allGolden ? 'happy' : 'neutral');
  notice(d, 'success', phrase(d, 'thanks', { menu: recipeById(c.order[0].recipeId).displayName, qty }) || `판매 +${revenue}원`);
  // 특별 대화 요청 → 신규 유입 정지
  if (c.pendingSpecialId && c.mainId && d.special.status === 'none') {
    d.special = { status: 'pending', dialogueId: c.pendingSpecialId, customerId: c.mainId, step: 'intro', chosenId: null };
    d.acceptingCustomers = false;
    notice(d, 'info', phrase(d, 'requestTalk') || '잠깐 이야기 나눌 수 있을까요?');
  }
  promote(d);
  return d;
}

function offerSubstitute(s: GameState, uid: string, from: RecipeId, to: RecipeId): GameState {
  if (!inService(s) || from === to) return s;
  const c0 = s.customers.find((x) => x.uid === uid);
  if (!c0 || !isActive(c0) || !c0.order.some((l) => l.recipeId === from)) return s;
  const d = draft(s);
  if (!isUnlocked(d, to) || selectors.isSoldOut(d, to)) { notice(d, 'warn', '그 메뉴도 지금은 드릴 수 없어요'); return d; }
  const c = d.customers.find((x) => x.uid === uid)!;
  let accept: boolean;
  if (c.mainId) {
    const p = MAIN_CUSTOMERS.find((m) => m.id === c.mainId);
    if (p?.favorite.includes(to)) accept = true;
    else if (p?.dislikes.includes(to)) accept = false;
    else accept = rand(d) < tune('mainSubstituteAcceptRate');
  } else {
    const g = GENERAL_CUSTOMERS.find((x) => x.sprite === c.sprite);
    accept = !!g?.favorite.includes(to) || rand(d) < (g?.substituteAcceptRate ?? 0.5);
  }
  const menu = recipeById(to).displayName;
  if (accept) {
    const line = c.order.find((l) => l.recipeId === from)!;
    const same = c.order.find((l) => l.recipeId === to);
    if (same) { same.qty += line.qty; c.order = c.order.filter((l) => l !== line); } else line.recipeId = to;
    c.substitute = { from, to, state: 'accepted' };
    c.expression = 'happy';
    notice(d, 'success', phrase(d, 'acceptSub', { menu }) || `${menu}(으)로 할게요`);
  } else {
    c.substitute = { from, to, state: 'rejected' };
    c.expression = 'sad';
    notice(d, 'warn', phrase(d, 'rejectSub', { menu }) || '그건 괜찮아요…');
  }
  return d;
}

function refuseOrder(s: GameState, uid: string): GameState {
  if (!inService(s)) return s;
  const c0 = s.customers.find((x) => x.uid === uid);
  if (!c0 || !isActive(c0)) return s;
  const d = draft(s);
  const c = d.customers.find((x) => x.uid === uid) as Cust;
  leave(d, c, 'refused', 'sad');
  d.today.refused += 1;
  promote(d);
  return d;
}

function closeEarly(s: GameState): GameState {
  if (!inService(s) || s.today.closedEarly) return s;
  const d = draft(s);
  d.today.closedEarly = true;
  d.acceptingCustomers = false;
  d.visitorsRemaining = 0;
  notice(d, 'info', '오늘은 일찍 마감해요. 기다리는 손님만 받아요');
  return d;
}

// ───────────────────────── 관리 ─────────────────────────
function buy(s: GameState, itemId: IngredientId | 'bag', units: number): GameState {
  if (s.phase !== 'management') return s;
  const item = SHOP_ITEMS.find((i) => i.id === itemId);
  const n = Math.floor(units);
  if (!item || n <= 0) return s;
  if (isRecipeId(itemId) && !isUnlocked(s, itemId)) return s;
  const cost = item.unitPrice * n;
  const d = draft(s);
  if (d.cash < cost) { notice(d, 'error', '자금이 부족해요'); return d; }
  d.cash -= cost;
  d.today.ingredientCost += cost;
  if (itemId === 'bag') d.bags += item.unitAmount * n;
  else d.inventoryG[itemId] += item.unitAmount * n;
  return d;
}

function setPrice(s: GameState, id: RecipeId, price: number): GameState {
  if (s.phase !== 'management' || !Number.isFinite(price)) return s;
  const base = recipeById(id).price;
  const p = clampInt(price, base * tune('priceMinRatio'), base * tune('priceMaxRatio'));
  if (p === s.prices[id]) return s;
  const d = draft(s);
  d.prices[id] = p;
  return d;
}

function expand(s: GameState): GameState {
  const check = selectors.canExpand(s);
  if (s.phase !== 'management') return s;
  const d = draft(s);
  if (!check.ok) { notice(d, 'warn', check.reason ?? '확장할 수 없어요'); return d; }
  d.cash -= check.cost;
  d.stage = (d.stage + 1) as GameState['stage'];
  const def = stageDef(d.stage);
  const newMenus = RECIPES.filter((r) => r.unlockStage === d.stage).map((r) => r.name);
  notice(d, 'success', `${def.name}(으)로 확장했어요${newMenus.length ? ` · 새 메뉴: ${newMenus.join(', ')}` : ''}`);
  return d;
}

// ───────────────────────── 대화 ─────────────────────────
function dialogueAdvance(s: GameState): GameState {
  if (s.special.status !== 'dialogue') return s;
  const sd = SPECIAL_DIALOGUES.find((x) => x.id === s.special.dialogueId);
  const d = draft(s);
  if (!sd) { resumeAfterDialogue(d); return d; }
  if (d.special.step === 'intro') d.special.step = sd.choices.length ? 'choice' : 'end';
  else if (d.special.step === 'reply') d.special.step = 'end';
  else if (d.special.step === 'end') resumeAfterDialogue(d);
  else return s; // choice 단계는 DIALOGUE_CHOICE 필요
  return d;
}

function dialogueChoice(s: GameState, choiceId: string): GameState {
  if (s.special.status !== 'dialogue' || s.special.step !== 'choice') return s;
  const sd = SPECIAL_DIALOGUES.find((x) => x.id === s.special.dialogueId);
  const ch = sd?.choices.find((c) => c.id === choiceId);
  if (!sd || !ch) return s;
  const d = draft(s);
  const id = sd.customerId;
  d.affinity[id] = Math.max(0, Math.min(tune('maxAffinity'), d.affinity[id] + ch.affinityDelta));
  if (ch.setsFlag) d.flags[ch.setsFlag] = true;
  d.special.chosenId = ch.id;
  d.special.step = 'reply';
  return d;
}

// ───────────────────────── 저장 복원 정규화 ─────────────────────────
/**
 * 불러온 상태 정규화 (복원 정책):
 *  - 영업(service) 중간 상태는 저장하지 않는다. 혹시 service 상태가 들어오면 그날 영업은 무효로 보고
 *    같은 날 management(영업 시작 전)로 되돌린다(손님/트레이/금형 초기화). 자동 저장은 START_DAY 직전
 *    management 상태를 저장하므로 재료·자금은 영업 시작 전 값으로 복원된다.
 *  - 누락 필드는 새 게임 기본값으로 채운다.
 */
export function normalizeLoaded(input: GameState): GameState {
  const base = createNewGame(input.rngSeed);
  const s: GameState = {
    ...base, ...input,
    inventoryG: { ...base.inventoryG, ...input.inventoryG },
    prices: { ...base.prices, ...input.prices },
    affinity: { ...base.affinity, ...input.affinity },
    flags: { ...input.flags },
    special: { ...base.special, ...input.special },
    today: { ...base.today, ...input.today },
    shopName: sanitizeShopName(input.shopName),
    schemaVersion: SCHEMA_VERSION,
  };
  if (!Array.isArray(s.pans) || s.pans.length !== MAX_PANS) s.pans = base.pans;
  if (s.phase === 'service' || s.phase === 'title') {
    const d = draft(s);
    d.phase = 'management';
    d.clock = 0;
    d.customers = [];
    d.tray = [];
    d.pans = freshPans(d);
    d.selected = null;
    d.acceptingCustomers = false;
    d.visitorsRemaining = 0;
    d.special = { ...base.special };
    d.specialToday = 0;
    d.notices = [];
    d.today = { ...emptyStats(d.day), ingredientCost: s.today.ingredientCost };
    return d;
  }
  return s;
}

// ───────────────────────── reduce ─────────────────────────
export function reduce(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'NEW_GAME': {
      const seedSrc = draft(state);
      const seed = Math.floor(rand(seedSrc) * 0x7fffffff);
      return createNewGame(seed, action.shopName);
    }
    case 'LOAD_STATE': return normalizeLoaded(action.state);
    case 'TICK': return tick(state, action.dtMs);
    case 'BUY': return buy(state, action.itemId, action.units);
    case 'SET_PRICE': return setPrice(state, action.recipeId, action.price);
    case 'EXPAND': return expand(state);
    case 'START_DAY': return startDay(state);
    case 'SELECT': {
      if (cookLocked(state) || state.selected === action.ingredient) return state;
      if (isRecipeId(action.ingredient) && !isUnlocked(state, action.ingredient)) return state;
      return { ...state, selected: action.ingredient };
    }
    case 'HOLD_START': return holdStart(state, action.panId);
    case 'HOLD_END': return holdEnd(state, action.panId);
    case 'TAP_PAN': return tapPan(state, action.panId);
    case 'DISCARD_PAN': return discardPan(state, action.panId);
    case 'DISCARD_TRAY': return discardTray(state, action.uid);
    case 'SERVE': return serve(state, action.customerUid);
    case 'OFFER_SUBSTITUTE': return offerSubstitute(state, action.customerUid, action.from, action.to);
    case 'REFUSE_ORDER': return refuseOrder(state, action.customerUid);
    case 'CLOSE_EARLY': return closeEarly(state);
    case 'DIALOGUE_ADVANCE': return dialogueAdvance(state);
    case 'DIALOGUE_CHOICE': return dialogueChoice(state, action.choiceId);
    case 'FINISH_SETTLEMENT': return finishSettlement(state);
    case 'CONFIRM_CLOSE_SHOP': {
      if (state.phase !== 'closed') return state;
      // 게임 종료: 타이틀로. 자동 저장이 closed→title 전환을 감지해 저장을 삭제한다.
      return { ...createNewGame(state.rngSeed), phase: 'title' };
    }
    case 'DISMISS_NOTICE': {
      if (!state.notices.some((n) => n.id === action.id)) return state;
      return { ...state, notices: state.notices.filter((n) => n.id !== action.id) };
    }
    default: return state;
  }
}

/** 타이틀 화면용 초기 상태 */
export function createTitleState(seed?: number): GameState {
  return { ...createNewGame(seed), phase: 'title' };
}

