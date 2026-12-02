/**
 * 게임 로직 보조 튜닝값 — 전부 임시(provisional). 사용자 미확정.
 *
 * GameConfig(계약)에 해당 필드가 없어서 둔 기본값이다. content(src/data CONFIG)가 같은 이름의
 * 필드를 제공하면 그 값을 우선 사용한다(`tune('key')`). 확정값으로 취급하지 말 것.
 */
import { CONFIG } from '../data';

export const TUNING_STATUS = 'provisional' as const;

export const TUNING = {
  /** 인지도 1당 방문 수 배율 (visitors × (1 + awareness × k)) */
  awarenessVisitorBonus: 0.01,
  /** 일일 방문 수 변동 ±비율 */
  visitorVariance: 0.2,
  /** 손님 1명 최대 주문 수량 */
  maxOrderQty: 3,
  /** 도착 시 주요 손님일 확률 (아직 오늘 안 온 등장 가능 주요 손님이 있을 때) */
  mainVisitChance: 0.25,
  /** 주요 손님의 일반 대체 수락 확률 (선호=수락, 비선호=거절 외) */
  mainSubstituteAcceptRate: 0.6,
  /** 단골 방문 목적 변화: 호감도 경계 (미만 purchase / daily 이상 daily / personal 이상 personal) */
  visitTypeAffinity: { daily: 20, personal: 50 },
  /** 일반 손님이 일상 방문(daily)일 확률 */
  generalDailyChance: 0.3,
  /** 일반 손님이 선호 메뉴를 주문할 확률 */
  favoriteOrderChance: 0.6,
  /** 하루 최소 특별 대화 수 충족 후 추가 특별 대화 요청 확률 */
  specialRequestChance: 0.5,
  /** 판매/거절/시간초과 후 퇴장 연출 시간(ms, clock 기준) */
  leaveAnimMs: 1200,
  /** 추천가 대비 가격 조정 범위 */
  priceMinRatio: 0.5,
  priceMaxRatio: 2,
  /** 영업 시간 중 손님 도착이 분포하는 앞부분 비율 */
  arrivalSpreadRatio: 0.85,
  /** 대기열이 가득 찼을 때 도착 재시도 간격(ms) */
  arrivalRetryMs: 1000,
  /** 누적 만족도 초기값 / 지수 이동평균 계수 */
  initialSatisfaction: 50,
  satisfactionEmaAlpha: 0.1,
  /** 시간초과 시 만족도 표본 값 */
  timeoutSatisfaction: 0,
  /** 호감도/인지도 상한 */
  maxAffinity: 100,
  maxAwareness: 100,
  /** 한 번의 TICK 에서 처리할 최대 dt(ms) — 탭 복귀 시 급진행 방지 */
  maxTickMs: 250,
  /** 화면에 유지할 최대 알림 수 */
  maxNotices: 6,
};

export type TuningKey = keyof typeof TUNING;

/** CONFIG 에 같은 이름 필드가 있으면 우선, 없으면 임시 기본값 */
export function tune<K extends TuningKey>(key: K): (typeof TUNING)[K] {
  const v = (CONFIG as unknown as Record<string, unknown>)[key];
  return (v === undefined || v === null ? TUNING[key] : v) as (typeof TUNING)[K];
}
