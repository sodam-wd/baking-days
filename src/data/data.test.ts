import { describe, expect, it } from 'vitest';
import { RECIPE_IDS } from '../contracts/types';
import type { MainCustomerId } from '../contracts/types';
import {
  CONFIG, RECIPES, STAGES, SHOP_ITEMS, MAIN_CUSTOMERS, GENERAL_CUSTOMERS,
  SMALL_TALKS, SPECIAL_DIALOGUES, EVENTS, ORDER_PHRASES, DATA,
} from './index';
import { SEOA_FORBIDDEN_WORDS } from './dialogues';

const MAIN_IDS: MainCustomerId[] = ['haeun', 'doyun', 'yujin', 'sunja', 'seoa', 'regular_other'];

describe('메뉴', () => {
  it('확정 10종이 RECIPE_IDS 순서와 일치', () => {
    expect(RECIPES.map((r) => r.id)).toEqual([...RECIPE_IDS]);
    expect(RECIPES.map((r) => r.name)).toEqual(['팥', '슈크림', '초코', '치즈', '딸기', '고구마', '꿀', '호두', '옥수수', '말차']);
  });
  it('수치가 양수이고 미확정 표시', () => {
    for (const r of RECIPES) {
      expect(r.batterG).toBeGreaterThan(0);
      expect(r.fillingG).toBeGreaterThan(0);
      expect(r.price).toBeGreaterThan(0);
      expect(r.status).toBe('provisional');
    }
  });
  it('1단계에 판매 가능한 메뉴가 있고 모든 단계 해금이 1..5 범위', () => {
    expect(RECIPES.some((r) => r.unlockStage === 1)).toBe(true);
    for (const r of RECIPES) expect([1, 2, 3, 4, 5]).toContain(r.unlockStage);
  });
});

describe('단계', () => {
  it('stage 1..5, maxPans ≤ 8, 단조 증가, 마지막 8', () => {
    expect(STAGES.map((s) => s.stage)).toEqual([1, 2, 3, 4, 5]);
    for (const s of STAGES) {
      expect(s.maxPans).toBeGreaterThanOrEqual(1);
      expect(s.maxPans).toBeLessThanOrEqual(8);
      expect(s.status).toBe('provisional');
    }
    for (let i = 1; i < STAGES.length; i++) {
      expect(STAGES[i].maxPans).toBeGreaterThanOrEqual(STAGES[i - 1].maxPans);
      expect(STAGES[i].expandCost).toBeGreaterThan(STAGES[i - 1].expandCost);
      expect(STAGES[i].baseVisitorsPerDay).toBeGreaterThanOrEqual(STAGES[i - 1].baseVisitorsPerDay);
    }
    expect(STAGES[0].expandCost).toBe(0);
    expect(STAGES[4].maxPans).toBe(8);
  });
  it('보드 기준 단계 이름', () => {
    expect(STAGES.map((s) => s.name)).toEqual([
      'LV.1 골목길 노점', 'LV.2 포장마차', 'LV.3 작은 붕어빵 가게', 'LV.4 붕어빵 전문점', 'LV.5 프리미엄 붕어빵 전문점',
    ]);
  });
});

describe('상점/설정', () => {
  it('반죽 + 10 속재료 + 봉투', () => {
    expect(SHOP_ITEMS.map((s) => s.id).sort()).toEqual(['bag', 'batter', ...RECIPE_IDS].sort());
    for (const s of SHOP_ITEMS) expect(s.status).toBe('provisional');
  });
  it('CONFIG 미확정 표시와 플레이 가능 범위', () => {
    expect(CONFIG.status).toBe('provisional');
    expect(CONFIG.minSpecialPerDay).toBeGreaterThanOrEqual(1);
    expect(CONFIG.maxSpecialPerDay).toBeLessThanOrEqual(3);
    expect(CONFIG.stockLevels).toHaveLength(4);
    for (let i = 1; i < 4; i++) expect(CONFIG.stockLevels[i]).toBeGreaterThan(CONFIG.stockLevels[i - 1]);
    for (const w of [CONFIG.side1, CONFIG.side2]) {
      expect(w.greenStartMs).toBeGreaterThan(0);
      expect(w.greenEndMs - w.greenStartMs).toBeGreaterThanOrEqual(2000);
    }
    expect(CONFIG.batterBaseRatio).toBeGreaterThan(0);
    expect(CONFIG.batterBaseRatio).toBeLessThan(1);
  });
  it('선택 튜닝 값 범위와 방문 목적 경계가 대사 minAffinity 와 일치', () => {
    expect(CONFIG.maxOrderQty).toBeGreaterThanOrEqual(1);
    for (const r of [CONFIG.mainVisitChance, CONFIG.mainSubstituteAcceptRate, CONFIG.specialRequestChance, CONFIG.arrivalSpreadRatio]) {
      expect(r).toBeGreaterThan(0);
      expect(r).toBeLessThanOrEqual(1);
    }
    expect(CONFIG.priceMinRatio!).toBeLessThan(1);
    expect(CONFIG.priceMaxRatio!).toBeGreaterThan(1);
    const th = CONFIG.visitTypeAffinity!;
    for (const id of MAIN_IDS) {
      for (const [vt, min] of [['daily', th.daily], ['personal', th.personal]] as const) {
        expect(SMALL_TALKS.some((t) => t.customerId === id && t.visitType === vt && t.minAffinity <= min && !t.requiresFlag), `${id} ${vt}`).toBe(true);
      }
    }
  });
  it('1일차 시작 재고로 해금 메뉴 판매 가능', () => {
    const stage1 = RECIPES.filter((r) => r.unlockStage === 1);
    const makeable = stage1.reduce((sum, r) => {
      return sum + Math.floor(CONFIG.startingInventoryG[r.id] / r.fillingG);
    }, 0);
    expect(makeable).toBeGreaterThanOrEqual(10);
    expect(Math.floor(CONFIG.startingInventoryG.batter / 60)).toBeGreaterThanOrEqual(10);
    expect(CONFIG.startingBags).toBeGreaterThanOrEqual(10);
  });
  it('자동 투입(D026a) 연출 시간: 하판 약 1초, 속 약 1초, 뚜껑 약 0.8초 이내', () => {
    for (const r of RECIPES) {
      const baseSec = (r.batterG * CONFIG.batterBaseRatio) / CONFIG.pourRateGPerSec;
      const lidSec = (r.batterG * (1 - CONFIG.batterBaseRatio)) / CONFIG.pourRateGPerSec;
      const fillSec = r.fillingG / CONFIG.fillRateGPerSec;
      expect(baseSec, r.id).toBeGreaterThanOrEqual(0.7);
      expect(baseSec, r.id).toBeLessThanOrEqual(1.3);
      expect(fillSec, r.id).toBeGreaterThanOrEqual(0.5);
      expect(fillSec, r.id).toBeLessThanOrEqual(1.3);
      expect(lidSec, r.id).toBeGreaterThanOrEqual(0.4);
      expect(lidSec, r.id).toBeLessThanOrEqual(0.9);
    }
  });
  it('시간 완화(R3): 영업 약 5분, 넓은 적당 구간, 넉넉한 대기 시간', () => {
    expect(CONFIG.dayLengthMs).toBeGreaterThanOrEqual(240000);
    expect(CONFIG.dayLengthMs).toBeLessThanOrEqual(360000);
    for (const w of [CONFIG.side1, CONFIG.side2]) {
      expect(w.greenStartMs).toBeGreaterThanOrEqual(2000); // 덜익음 구간 유지
      expect(w.greenEndMs - w.greenStartMs).toBeGreaterThanOrEqual(5000);
    }
    for (const p of [...MAIN_CUSTOMERS, ...GENERAL_CUSTOMERS].map((c) => c.patienceMs)) {
      expect(p).toBeGreaterThanOrEqual(40000);
      expect(p).toBeLessThan(CONFIG.dayLengthMs);
    }
  });
  it('기본 가게 이름(D108, 임시)', () => {
    expect(CONFIG.shopNameMaxLength).toBe(10);
    expect(CONFIG.defaultShopName).toBeTruthy();
    expect(CONFIG.defaultShopName!.trim().length).toBeGreaterThan(0);
    expect([...CONFIG.defaultShopName!].length).toBeLessThanOrEqual(CONFIG.shopNameMaxLength!);
  });
});

describe('손님', () => {
  it('주요 손님 6명 ID, regular_other 이름 미확정 표시', () => {
    expect(MAIN_CUSTOMERS.map((m) => m.id).sort()).toEqual([...MAIN_IDS].sort());
    const ro = MAIN_CUSTOMERS.find((m) => m.id === 'regular_other')!;
    expect(ro.nameStatus).toBe('provisional');
    for (const m of MAIN_CUSTOMERS) {
      expect(m.patienceMs).toBeGreaterThan(0);
      for (const f of [...m.favorite, ...m.dislikes]) expect(RECIPE_IDS).toContain(f);
    }
    expect(new Set(MAIN_CUSTOMERS.map((m) => m.patienceMs)).size).toBeGreaterThan(1); // 개인별 대기 시간
  });
  it('일반 손님 10종', () => {
    expect(GENERAL_CUSTOMERS).toHaveLength(10);
    for (const g of GENERAL_CUSTOMERS) {
      expect(g.substituteAcceptRate).toBeGreaterThanOrEqual(0);
      expect(g.substituteAcceptRate).toBeLessThanOrEqual(1);
    }
  });
});

describe('대사', () => {
  const allFlagsSet = new Set(SPECIAL_DIALOGUES.flatMap((d) => d.choices.map((ch) => ch.setsFlag).filter(Boolean) as string[]));

  it('모든 대사의 customerId 가 유효', () => {
    for (const t of SMALL_TALKS) expect(['general', ...MAIN_IDS]).toContain(t.customerId);
    for (const d of SPECIAL_DIALOGUES) expect(MAIN_IDS).toContain(d.customerId);
  });
  it('대사·선택지 id 전역 유일', () => {
    const ids = [...SMALL_TALKS.map((t) => t.id), ...SPECIAL_DIALOGUES.map((d) => d.id)];
    expect(new Set(ids).size).toBe(ids.length);
    const choiceIds = SPECIAL_DIALOGUES.flatMap((d) => d.choices.map((c) => c.id));
    expect(new Set(choiceIds).size).toBe(choiceIds.length);
  });
  it('주요 손님마다 구매/일상/개인 SmallTalk 과 특별 대화 2개 이상, 선택지 2~3개', () => {
    for (const id of MAIN_IDS) {
      for (const vt of ['purchase', 'daily', 'personal'] as const) {
        expect(SMALL_TALKS.some((t) => t.customerId === id && t.visitType === vt), `${id} ${vt}`).toBe(true);
      }
      expect(SPECIAL_DIALOGUES.filter((d) => d.customerId === id).length).toBeGreaterThanOrEqual(2);
    }
    for (const d of SPECIAL_DIALOGUES) {
      expect(d.choices.length).toBeGreaterThanOrEqual(2);
      expect(d.choices.length).toBeLessThanOrEqual(3);
      expect(d.intro.length).toBeGreaterThan(0);
    }
  });
  it('requiresFlag 는 실제로 어떤 선택지가 세팅하는 flag', () => {
    for (const t of SMALL_TALKS) if (t.requiresFlag) expect(allFlagsSet, t.id).toContain(t.requiresFlag);
    for (const d of SPECIAL_DIALOGUES) if (d.requiresFlag) expect(allFlagsSet, d.id).toContain(d.requiresFlag);
  });
  it('특별 대화 minStage 는 손님 등장 단계 이상', () => {
    for (const d of SPECIAL_DIALOGUES) {
      const prof = MAIN_CUSTOMERS.find((m) => m.id === d.customerId)!;
      expect(d.minStage).toBeGreaterThanOrEqual(prof.firstStage);
    }
  });
  it('서아 정체(온라인 활동) 노출 금지어 없음', () => {
    const texts: string[] = [];
    for (const t of SMALL_TALKS.filter((t) => t.customerId === 'seoa')) texts.push(...t.lines.map((l) => l.text));
    for (const d of SPECIAL_DIALOGUES.filter((d) => d.customerId === 'seoa')) {
      texts.push(...d.intro.map((l) => l.text));
      for (const ch of d.choices) texts.push(ch.text, ...ch.reply.map((l) => l.text));
    }
    const seoa = MAIN_CUSTOMERS.find((m) => m.id === 'seoa')!;
    texts.push(seoa.name, seoa.role);
    expect(texts.length).toBeGreaterThan(10);
    for (const text of texts) for (const w of SEOA_FORBIDDEN_WORDS) expect(text, text).not.toContain(w);
  });
});

describe('이벤트/문구', () => {
  it('sns_viral 방문 증가, 눈 증가, 비 감소', () => {
    const by = Object.fromEntries(EVENTS.map((e) => [e.kind, e]));
    expect(by.sns_viral.visitorMultiplier).toBeGreaterThan(1);
    expect(by.weather_snow.visitorMultiplier).toBeGreaterThan(1);
    expect(by.weather_rain.visitorMultiplier).toBeLessThan(1);
    for (const e of EVENTS) {
      expect(e.status).toBe('provisional');
      expect(e.chance).toBeGreaterThanOrEqual(0);
      expect(e.chance).toBeLessThanOrEqual(1);
    }
  });
  it('주문 문구 템플릿', () => {
    for (const k of Object.keys(ORDER_PHRASES) as (keyof typeof ORDER_PHRASES)[]) expect(ORDER_PHRASES[k].length).toBeGreaterThan(0);
    for (const s of ORDER_PHRASES.order) {
      expect(s).toContain('{menu}');
      expect(s).toContain('{qty}');
    }
  });
  it('DATA 객체가 모든 export 를 포함', () => {
    expect(Object.keys(DATA).sort()).toEqual([
      'CONFIG', 'EVENTS', 'GENERAL_CUSTOMERS', 'MAIN_CUSTOMERS', 'ORDER_PHRASES', 'RECIPES',
      'SHOP_ITEMS', 'SMALL_TALKS', 'SPECIAL_DIALOGUES', 'STAGES',
    ]);
  });
});
