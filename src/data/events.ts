import type { GameEventDef } from '../contracts/types';

/** 특별 이벤트. SNS 바이럴 이벤트는 확정, 수치·날씨 이벤트는 임시. */
export const EVENTS: GameEventDef[] = [
  {
    kind: 'sns_viral',
    title: '가게 소문이 퍼졌어요!',
    description: '누군가 올린 붕어빵 사진이 화제가 되어 손님이 몰려들고 있어요. 재료를 넉넉히 준비하세요.',
    visitorMultiplier: 1.6,
    durationDays: 2,
    chance: 0.25,
    minStage: 2,
    minAwareness: 40,
    status: 'provisional',
  },
  {
    kind: 'weather_snow',
    title: '첫눈 오는 날',
    description: '하얀 눈이 내려요. 따끈한 붕어빵을 찾는 손님이 늘어납니다.',
    visitorMultiplier: 1.3,
    durationDays: 1,
    chance: 0.12,
    minStage: 1,
    status: 'provisional',
  },
  {
    kind: 'weather_rain',
    title: '비 오는 날',
    description: '추적추적 비가 내려 골목이 한산해요. 오늘은 손님이 조금 적을 거예요.',
    visitorMultiplier: 0.7,
    durationDays: 1,
    chance: 0.12,
    minStage: 1,
    status: 'provisional',
  },
];
