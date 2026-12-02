import type { CustomerProfile, GeneralCustomerType } from '../contracts/types';

/**
 * 주요 손님 6명. 개인별 대기 시간(확정). 등장 단계·선호·대기 시간 수치는 임시.
 * 대기 시간은 R3 '시간 촉박' 피드백으로 1차 값의 1.6배(임시).
 * - yujin / regular_other 의 스프라이트 매핑은 ASSETS.md 상 임시.
 * - regular_other 는 임시 식별자: 이름 미확정 → nameStatus:'provisional'.
 */
export const MAIN_CUSTOMERS: CustomerProfile[] = [
  { id: 'haeun',         name: '하은', role: '초등학생',     favorite: ['custard', 'chocolate', 'strawberry'], dislikes: ['matcha'],    patienceMs: 56000, firstStage: 1, nameStatus: 'confirmed' },
  { id: 'sunja',         name: '순자', role: '동네 할머니',  favorite: ['redbean', 'sweetpotato', 'walnut'],   dislikes: ['chocolate'], patienceMs: 96000, firstStage: 1, nameStatus: 'confirmed' },
  { id: 'doyun',         name: '도윤', role: '고등학생',     favorite: ['redbean', 'cheese', 'corn'],          dislikes: [],            patienceMs: 48000, firstStage: 1, nameStatus: 'confirmed' },
  { id: 'seoa',          name: '서아', role: '단골 손님',    favorite: ['custard', 'matcha', 'strawberry'],    dislikes: ['redbean'],   patienceMs: 72000, firstStage: 2, nameStatus: 'confirmed' },
  { id: 'yujin',         name: '유진', role: '대학생',       favorite: ['chocolate', 'matcha', 'honey'],       dislikes: [],            patienceMs: 64000, firstStage: 2, nameStatus: 'confirmed' },
  { id: 'regular_other', name: '단골 회사원(이름 미정)', role: '직장인', favorite: ['redbean', 'custard', 'walnut'], dislikes: ['strawberry'], patienceMs: 40000, firstStage: 3, nameStatus: 'provisional' },
];

/** 일반 손님 10종 (queue/ordering 스프라이트). 수치 임시. 대기 시간은 1차 값의 1.6배. */
export const GENERAL_CUSTOMERS: GeneralCustomerType[] = [
  { sprite: 'adult_1', patienceMs: 56000, favorite: ['redbean', 'walnut'],          substituteAcceptRate: 0.6 },
  { sprite: 'adult_2', patienceMs: 48000, favorite: ['custard', 'cheese'],          substituteAcceptRate: 0.5 },
  { sprite: 'adult_3', patienceMs: 64000, favorite: ['redbean', 'sweetpotato'],     substituteAcceptRate: 0.7 },
  { sprite: 'adult_4', patienceMs: 44800, favorite: ['matcha', 'honey'],            substituteAcceptRate: 0.4 },
  { sprite: 'adult_5', patienceMs: 72000, favorite: ['walnut', 'corn'],             substituteAcceptRate: 0.65 },
  { sprite: 'youth_1', patienceMs: 48000, favorite: ['chocolate', 'custard'],       substituteAcceptRate: 0.55 },
  { sprite: 'youth_2', patienceMs: 40000, favorite: ['strawberry', 'chocolate'],    substituteAcceptRate: 0.45 },
  { sprite: 'youth_3', patienceMs: 51200, favorite: ['cheese', 'corn'],             substituteAcceptRate: 0.6 },
  { sprite: 'youth_4', patienceMs: 56000, favorite: ['custard', 'strawberry'],      substituteAcceptRate: 0.5 },
  { sprite: 'youth_5', patienceMs: 44800, favorite: ['sweetpotato', 'matcha'],      substituteAcceptRate: 0.55 },
];
