import type { GameConfig } from '../contracts/types';

/**
 * 전체 밸런스 설정 — 모든 수치는 사용자 미확정 임시값(provisional).
 * 플레이 가능성 기준으로 정했으며 사용자 확인 전 확정으로 취급하지 않는다.
 *
 * 1마리 기준(임시): 반죽 60g(하판 36g = 60%, 뚜껑 24g) + 속 25g(메뉴별 상이).
 * 하판 36g ÷ 24g/s ≈ 1.5초 길게 누름, 속 25g ÷ 20g/s ≈ 1.25초.
 */
export const CONFIG: GameConfig = {
  status: 'provisional',
  startingCash: 30000,
  // 1일차: 해금 메뉴(팥·슈크림)만 재고 보유 → 첫날 바로 판매 가능 (반죽 3kg ≈ 50마리)
  startingInventoryG: {
    batter: 3000,
    redbean: 750,
    custard: 750,
    chocolate: 0,
    cheese: 0,
    strawberry: 0,
    sweetpotato: 0,
    honey: 0,
    walnut: 0,
    corn: 0,
    matcha: 0,
  },
  startingBags: 40,
  dayLengthMs: 180000, // 영업 약 3분 (임시)
  batterBaseRatio: 0.6,
  pourRateGPerSec: 24,
  fillRateGPerSec: 20,
  // 1면/2면 판정 (굽기 시작 시점 기준 ms): 4초 전 덜익음, 4~7초 정상, 7초 후 탐
  side1: { greenStartMs: 4000, greenEndMs: 7000 },
  side2: { greenStartMs: 4000, greenEndMs: 7000 },
  /**
   * 재고 이미지 단계 경계 — stockFullG 대비 "비율"(0~1) 4개, 오름차순.
   *   g == 0                     → 0 (공통 빈 통 empty.png)
   *   0 < r < 0.2                → 1
   *   0.2 <= r < 0.4             → 2
   *   0.4 <= r < 0.6             → 3
   *   0.6 <= r < 0.8             → 4
   *   r >= 0.8 (가득 이상 포함)   → 5   (경계값은 다음 단계: game selectors 구현과 일치)
   * (r = g / stockFullG[ing]). 품목마다 통 크기가 달라 g 절대값 대신 비율을 사용한다.
   */
  stockLevels: [0.2, 0.4, 0.6, 0.8],
  stockFullG: {
    batter: 5000,
    redbean: 1500,
    custard: 1500,
    chocolate: 1500,
    cheese: 1500,
    strawberry: 1500,
    sweetpotato: 1500,
    honey: 1500,
    walnut: 1500,
    corn: 1500,
    matcha: 1500,
  },
  lowStockWarnServings: 5,
  minSpecialPerDay: 1, // 확정 범위 1~3 (D038–049)
  maxSpecialPerDay: 3,
  bagsPerOrder: 1,
  satisfactionByQuality: {
    golden: 100,
    undercooked: 40,
    burnt: 30,
  },
  affinityPerPurchase: 3, // 호감도 0~100 척도 (임시)
  awarenessPerSatisfiedSale: 1,
  bankruptcyCashThreshold: 2000, // 폐업 확인 조건 (임시): 현금이 이 값 미만이고 만들 수 있는 메뉴가 없을 때 (game은 봉투 부족+구매 불가도 포함)
  recommendedBuyFactor: 1.0,
  failureAllowance: 0.15,
  // ── 선택 튜닝 값 (전부 임시 provisional) ──
  awarenessVisitorBonus: 0.01,   // 인지도 1당 방문 +1%
  visitorVariance: 0.2,          // 일일 방문 ±20%
  maxOrderQty: 3,
  mainVisitChance: 0.25,
  mainSubstituteAcceptRate: 0.6,
  // 대사 호감도 단계(AFFINITY_TIERS familiar 12 / friendly 30)와 일치시켜 일상·개인 SmallTalk 이 실제로 나오게 함
  visitTypeAffinity: { daily: 12, personal: 30 },
  specialRequestChance: 0.5,
  leaveAnimMs: 1200,
  priceMinRatio: 0.5,
  priceMaxRatio: 2,
  arrivalSpreadRatio: 0.85,
};

/** 호감도 단계 기준(임시). 대사 minAffinity 에 사용. */
export const AFFINITY_TIERS = {
  stranger: 0,   // 첫 만남
  familiar: 12,  // 얼굴을 익힘 → 일상 이야기
  friendly: 30,  // 친해짐 → 개인 이야기
  close: 55,     // 단골 → 깊은 이야기
} as const;
