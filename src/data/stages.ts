import type { StageDef } from '../contracts/types';

/**
 * 5단계 성장 (확정: 5단계, 최대 금형 8개). 단계 이름은 디자인 보드 기준.
 * 금형 수 배분·확장 비용·방문 수·대기열 크기는 미확정 → provisional.
 */
export const STAGES: StageDef[] = [
  { stage: 1, name: 'LV.1 골목길 노점',            maxPans: 2, expandCost: 0,       baseVisitorsPerDay: 12, queueCapacity: 3, status: 'provisional' },
  { stage: 2, name: 'LV.2 포장마차',              maxPans: 3, expandCost: 60000,   baseVisitorsPerDay: 16, queueCapacity: 4, status: 'provisional' },
  { stage: 3, name: 'LV.3 작은 붕어빵 가게',       maxPans: 4, expandCost: 150000,  baseVisitorsPerDay: 20, queueCapacity: 4, status: 'provisional' },
  { stage: 4, name: 'LV.4 붕어빵 전문점',          maxPans: 6, expandCost: 350000,  baseVisitorsPerDay: 26, queueCapacity: 5, status: 'provisional' },
  { stage: 5, name: 'LV.5 프리미엄 붕어빵 전문점', maxPans: 8, expandCost: 800000,  baseVisitorsPerDay: 32, queueCapacity: 5, status: 'provisional' },
];
