/**
 * T0 공통 계약 (리더 소유). 팀원은 이 파일을 직접 수정하지 않는다.
 * 변경이 필요하면 리더에게 SendMessage로 이유·영향 범위를 보내 합의 후 리더가 수정한다.
 *
 * 모듈 경계
 *  - src/data    (content) : 정적 데이터/설정. 순수 상수만 export. 게임 로직 import 금지.
 *  - src/game    (game)    : 순수 게임 로직 + 스토어. data는 import 가능, ui import 금지.
 *  - src/storage (game)    : IndexedDB 저장/복원/삭제/마이그레이션.
 *  - src/ui, src/assets (visual): 화면. game 스토어와 data를 import. 게임 규칙을 UI에 구현하지 않는다.
 */

// ───────────────────────── 기본 ID ─────────────────────────
/** 10종 메뉴 (확정: 팥 슈크림 초코 치즈 딸기 고구마 꿀 호두 옥수수 말차). 파일명과 동일. */
export type RecipeId =
  | 'redbean'
  | 'custard'
  | 'chocolate'
  | 'cheese'
  | 'strawberry'
  | 'sweetpotato'
  | 'honey'
  | 'walnut'
  | 'corn'
  | 'matcha';

export const RECIPE_IDS: readonly RecipeId[] = [
  'redbean', 'custard', 'chocolate', 'cheese', 'strawberry',
  'sweetpotato', 'honey', 'walnut', 'corn', 'matcha',
];

/** 재고 품목: 반죽 + 10종 속재료(g 단위). 봉투는 개수로 별도 관리. */
export type IngredientId = 'batter' | RecipeId;

/** 성장 단계 1~5 (확정: 5단계) */
export type Stage = 1 | 2 | 3 | 4 | 5;

/** 주요 손님 ID. 파일명 기준. regular_other 는 임시 식별자(이름 미확정). */
export type MainCustomerId = 'haeun' | 'doyun' | 'yujin' | 'sunja' | 'seoa' | 'regular_other';

/** 일반 손님 스프라이트 ID (queue/ordering 폴더 파일명) */
export type GeneralSpriteId =
  | 'adult_1' | 'adult_2' | 'adult_3' | 'adult_4' | 'adult_5'
  | 'youth_1' | 'youth_2' | 'youth_3' | 'youth_4' | 'youth_5';

export type Expression = 'neutral' | 'happy' | 'sad' | 'surprised';

/** 확정/임시 여부 표기. 사용자 미확정 값은 반드시 'provisional'. */
export type ValueStatus = 'confirmed' | 'provisional';

// ───────────────────────── 데이터(content) 스키마 ─────────────────────────
export interface Recipe {
  id: RecipeId;
  name: string;            // 예: '팥'
  displayName: string;     // 예: '팥붕어빵'
  batterG: number;         // 1마리당 반죽 총량(하판+뚜껑 합). 하판:뚜껑 비율은 config.batterBaseRatio
  fillingG: number;        // 1마리당 속재료량
  price: number;           // 추천 판매가(원)
  unlockStage: Stage;
  color: string;           // 속재료 SVG/CSS fallback 색
  status: ValueStatus;
}

export interface StageDef {
  stage: Stage;
  name: string;            // 'LV.1 골목길 노점' 등 (보드 기준)
  maxPans: number;         // 금형 수 (최대 8, 확정)
  expandCost: number;      // 이 단계로 확장하는 비용 (stage 1은 0)
  baseVisitorsPerDay: number;
  queueCapacity: number;   // 좌측 대기열 최대 인원
  status: ValueStatus;
}

export interface ShopItem {
  id: IngredientId | 'bag';
  label: string;
  unitLabel: string;       // '1kg 포대', '500g 팩', '봉투 20장'
  unitAmount: number;      // g 또는 장
  unitPrice: number;
  status: ValueStatus;
}

export interface CustomerProfile {
  id: MainCustomerId;
  name: string;
  role: string;            // '초등학생' 등
  favorite: RecipeId[];    // 선호 메뉴(대체 수락 판단에 사용)
  dislikes: RecipeId[];
  patienceMs: number;      // 개인별 대기 시간(확정: 개인별)
  firstStage: Stage;       // 이 단계부터 등장
  nameStatus: ValueStatus; // regular_other 는 provisional
}

export interface GeneralCustomerType {
  sprite: GeneralSpriteId;
  patienceMs: number;
  favorite: RecipeId[];
  substituteAcceptRate: number; // 0~1, 대체 추천 수락 확률
}

/** 대사 한 줄 */
export interface DialogueLine {
  speaker: 'customer' | 'player' | 'narration';
  text: string;
  expression?: Expression;
}

export interface DialogueChoice {
  id: string;
  text: string;
  affinityDelta: number;
  /** 선택 시 이후 이야기 분기 플래그 */
  setsFlag?: string;
  reply: DialogueLine[];
}

/** 주문 중 짧은 대화(일반/구매/일상/개인 방문). 타이머 유지(확정). */
export interface SmallTalk {
  id: string;
  customerId: MainCustomerId | 'general';
  visitType: VisitType;
  minAffinity: number;
  requiresFlag?: string;
  lines: DialogueLine[];
}

/** 특별 대화: 판매 후 대화 요청 → 신규 유입 정지 → 대기열 처리 → 대화(확정) */
export interface SpecialDialogue {
  id: string;
  customerId: MainCustomerId;
  minAffinity: number;
  minStage: Stage;
  requiresFlag?: string;
  /** 한 번만 보는 이야기 */
  once: boolean;
  intro: DialogueLine[];
  choices: DialogueChoice[];
}

export type GameEventKind = 'sns_viral' | 'weather_snow' | 'weather_rain';
export interface GameEventDef {
  kind: GameEventKind;
  title: string;
  description: string;
  visitorMultiplier: number;
  durationDays: number;
  /** 하루 시작 시 발생 확률 (조건 충족 시) */
  chance: number;
  minStage: Stage;
  minAwareness?: number;
  status: ValueStatus;
}

/** 전체 밸런스 설정. 미확정 값은 status:'provisional' 로 표시 */
export interface GameConfig {
  status: ValueStatus;
  startingCash: number;
  startingInventoryG: Record<IngredientId, number>;
  startingBags: number;
  dayLengthMs: number;              // 영업 시간 (실시간)
  batterBaseRatio: number;          // 반죽 중 하판 비율 (나머지가 뚜껑)
  pourRateGPerSec: number;          // 금형 탭 후 반죽 자동 투입 속도
  fillRateGPerSec: number;          // 속재료 자동 투입 속도
  side1: BakeWindow;                // 1면 굽기 판정 (ms)
  side2: BakeWindow;                // 2면 굽기 판정
  stockLevels: number[];            // 재고/stockFullG 비율 → 이미지 단계 1..5 경계 (오름차순 4개 비율, 0이면 빈 통)
  stockFullG: Record<IngredientId, number>; // 통 가득 기준량 (높이 표시)
  lowStockWarnServings: number;     // N마리 미만 재고 시 부족 경고
  maxSpecialPerDay: number;         // 깊은 이야기 하루 1~3명 (확정 범위)
  minSpecialPerDay: number;
  bagsPerOrder: number;             // 주문 1건당 봉투 수
  satisfactionByQuality: Record<CookQuality, number>;
  affinityPerPurchase: number;
  awarenessPerSatisfiedSale: number;
  bankruptcyCashThreshold: number;  // 폐업 확인 조건(임시)
  recommendedBuyFactor: number;     // 추천 구매량 = 예상 판매 × 레시피량 × factor - 재고
  failureAllowance: number;         // 추천 구매 시 실패 여유분 비율
  // ── 선택 튜닝 값(T0 보완, 전부 미확정 provisional). 없으면 src/game/tuning.ts 임시 기본값 ──
  awarenessVisitorBonus?: number;   // 인지도 1당 방문 배율
  visitorVariance?: number;         // 일일 방문 ±비율
  maxOrderQty?: number;
  mainVisitChance?: number;         // 주요 손님 등장 확률
  mainSubstituteAcceptRate?: number;
  visitTypeAffinity?: { daily: number; personal: number }; // 방문 목적 변화 호감도 경계
  specialRequestChance?: number;
  leaveAnimMs?: number;
  priceMinRatio?: number;           // 추천가 대비 가격 조정 범위
  priceMaxRatio?: number;
  arrivalSpreadRatio?: number;      // 영업시간 중 도착 분포 비율
  defaultShopName?: string;         // 가게 이름 미입력 시 기본값 (D108)
  shopNameMaxLength?: number;
}

export interface BakeWindow {
  /** 이 시간 전 = 덜익음 */
  greenStartMs: number;
  /** 이 시간 후 = 탐 */
  greenEndMs: number;
}

// ───────────────────────── 런타임 상태(game) ─────────────────────────
export type Phase = 'title' | 'management' | 'service' | 'settlement' | 'closed';

export type CookQuality = 'undercooked' | 'golden' | 'burnt';

/**
 * 금형 FSM (TECH_SPEC + D026a/D104): empty→base→filling→cover→side1→flip→side2→(트레이|자동 폐기)
 * 조작은 금형 탭(TAP_PAN) 하나로 진행한다. 도구 선택·길게 누름 없음.
 *  - empty   : 탭 → 하판 반죽 자동 투입 시작(holding='batter', holdStartClock 설정). 필요량 도달 시 자동 정지 → filling 대기
 *  - filling : 속재료가 선택(selected=RecipeId)된 상태로 탭 → recipeId 결정, 속재료 자동 투입. 미선택이면 notice
 *  - (속재료 완료 후) 탭 → 뚜껑 반죽 자동 투입(phase cover). 필요량 도달 시 자동으로 뚜껑 덮고 side1 시작(게이지 즉시)
 *  - side1   : 탭 → 뒤집기, side1 품질 확정, side2 시작
 *  - side2   : 탭 → 꺼내기. 두 면 중 나쁜 품질이 golden이면 트레이, undercooked/burnt면 자동 폐기(failed/discarded 집계, notice)
 *  - 자동 투입 중 탭은 무시. 재고 부족 시 투입 정지 + notice, 재고가 생기면 다시 탭해서 재개
 *  - holding/holdStartClock 필드는 "자동 투입 진행 중" 표시로 재사용한다(UI 애니메이션용)
 *  - HOLD_START/HOLD_END 액션은 호환용으로 남지만 UI는 사용하지 않는다
 */
export type PanPhase = 'empty' | 'base' | 'filling' | 'cover' | 'side1' | 'flip' | 'side2' | 'done';

export interface PanState {
  id: number;                    // 0..7
  phase: PanPhase;
  recipeId: RecipeId | null;     // 속재료 선택 시 결정
  baseG: number;                 // 실제 투입된 하판 반죽 g
  fillingG: number;              // 실제 투입된 속재료 g
  coverG: number;                // 실제 투입된 뚜껑 반죽 g
  /** 현재 길게 누르는 중이면 시작 clock(ms), 아니면 null */
  holdStartClock: number | null;
  /** 현재 투입 중인 재료 */
  holding: IngredientId | null;
  side1StartClock: number | null;
  side1Quality: CookQuality | null;
  side2StartClock: number | null;
  /** 반죽 퍼짐 모양 시드(불규칙 액체 표현용, UI가 사용) */
  shapeSeed: number;
}

export interface TrayItem {
  uid: string;
  recipeId: RecipeId;
  quality: CookQuality;          // 두 면 중 나쁜 쪽
}

export type VisitType = 'purchase' | 'daily' | 'personal' | 'special';

export interface OrderLine {
  recipeId: RecipeId;
  qty: number;
}

export type CustomerStatus = 'queue' | 'ordering' | 'leaving' | 'left';

export interface CustomerInstance {
  uid: string;
  kind: 'general' | 'main';
  mainId: MainCustomerId | null;
  sprite: GeneralSpriteId | MainCustomerId;
  order: OrderLine[];
  /** 대체 추천 상태 */
  substitute: { from: RecipeId; to: RecipeId; state: 'offered' | 'accepted' | 'rejected' } | null;
  patienceMs: number;
  arrivedClock: number;
  /** 주문 카운터에 선 시각(대기 시간 측정은 도착부터) */
  orderingClock: number | null;
  status: CustomerStatus;
  visitType: VisitType;
  smallTalkId: string | null;
  expression: Expression;
  /** 판매 후 특별 대화를 요청할 예정이면 dialogue id */
  pendingSpecialId: string | null;
  result: 'sold' | 'refused' | 'timeout' | null;
  /** leaving 상태로 퇴장 표정 연출 후 left 로 바뀌는 clock (T0 보완 승인) */
  leaveClock?: number | null;
}

/** 특별 대화 진행 (확정 D050–058) */
export interface SpecialState {
  status: 'none' | 'pending' | 'drain' | 'dialogue';
  dialogueId: string | null;
  customerId: MainCustomerId | null;
  /** dialogue 상태에서 선택 결과 표시 단계 */
  step: 'intro' | 'choice' | 'reply' | 'end';
  chosenId: string | null;
}

export interface DayStats {
  day: number;
  revenue: number;
  sold: number;
  served: number;
  timeouts: number;
  refused: number;
  failed: number;              // 덜익음/탐 판매 또는 폐기
  discarded: number;
  ingredientCost: number;
  satisfactionAvg: number;
  closedEarly: boolean;
  specialTalks: string[];
}

export interface ActiveEvent {
  kind: GameEventKind;
  remainingDays: number;
}

export interface GameState {
  schemaVersion: number;
  /** 플레이어가 새 게임에서 정한 가게 이름 (D108) */
  shopName: string;
  day: number;
  phase: Phase;
  cash: number;
  stage: Stage;
  inventoryG: Record<IngredientId, number>;
  bags: number;
  prices: Record<RecipeId, number>;
  /** 영업 시계(ms). TICK 의 dt 누적. 모든 타이머는 이 시계 기준 → 저장/일시정지에 안전 */
  clock: number;
  dayEndClock: number;
  /** 영업 중 신규 유입 허용 여부 (조기 마감/특별 대화 drain 시 false) */
  acceptingCustomers: boolean;
  customers: CustomerInstance[];
  /** 오늘 남은 방문 예정 수 */
  visitorsRemaining: number;
  nextArrivalClock: number;
  affinity: Record<MainCustomerId, number>;
  flags: Record<string, boolean>;
  seenDialogues: string[];
  awareness: number;
  satisfaction: number;          // 누적 평균(0~100)
  events: ActiveEvent[];
  special: SpecialState;
  specialToday: number;
  /** 현재 선택된 도구(재료 선택 후 불판 길게 누름, 확정 D026) */
  selected: IngredientId | null;
  pans: PanState[];
  tray: TrayItem[];
  today: DayStats;
  history: DayStats[];
  /** 마지막 알림(품절, 봉투 부족, 재고 부족 등). UI가 토스트로 표시 */
  notices: Notice[];
  rngSeed: number;
}

export interface Notice {
  id: number;
  kind: 'info' | 'warn' | 'error' | 'success';
  text: string;
  clock: number;
}
