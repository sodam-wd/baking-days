/**
 * T0 공통 계약 (리더 소유): 모듈 간 함수/액션/모듈 경로 계약.
 */
import type {
  CookQuality, CustomerProfile, GameConfig, GameEventDef, GameState, GeneralCustomerType,
  IngredientId, MainCustomerId, Recipe, RecipeId, ShopItem, SmallTalk, SpecialDialogue, Stage, StageDef,
} from './types';

// ───────────────────────── 게임 액션 (ui → game) ─────────────────────────
export type GameAction =
  | { type: 'NEW_GAME'; shopName?: string }   // 빈 값/누락 시 기본 이름
  | { type: 'LOAD_STATE'; state: GameState }
  /** 시계 진행. dt = performance.now() 차이(ms). 탭 비활성/일시정지 시 UI는 호출 중지 */
  | { type: 'TICK'; dtMs: number }
  // 관리 화면
  | { type: 'BUY'; itemId: IngredientId | 'bag'; units: number }
  | { type: 'SET_PRICE'; recipeId: RecipeId; price: number }
  | { type: 'EXPAND' }
  | { type: 'START_DAY' }
  // 영업 - 조리
  | { type: 'SELECT'; ingredient: IngredientId | null } // UI는 속재료(RecipeId)만 선택. 선택은 유지되어 여러 금형에 연속 사용
  | { type: 'HOLD_START'; panId: number }
  | { type: 'HOLD_END'; panId: number }          // pointerup / pointercancel / blur 모두
  | { type: 'TAP_PAN'; panId: number }           // 유일한 금형 조작: 반죽/속재료/뚜껑 반죽 자동 투입 시작, 뒤집기, 꺼내기(실패 시 자동 폐기)
  | { type: 'DISCARD_PAN'; panId: number }       // 호환용(UI 미사용). 실패 재료 복구 없음
  | { type: 'DISCARD_TRAY'; uid: string }
  // 영업 - 주문
  | { type: 'SERVE'; customerUid: string }       // 포장+판매 원자적 처리
  | { type: 'OFFER_SUBSTITUTE'; customerUid: string; from: RecipeId; to: RecipeId }
  | { type: 'REFUSE_ORDER'; customerUid: string } // 품절 등으로 판매 거절
  | { type: 'CLOSE_EARLY' }
  // 특별 대화
  | { type: 'DIALOGUE_ADVANCE' }
  | { type: 'DIALOGUE_CHOICE'; choiceId: string }
  // 정산 → 다음날
  | { type: 'FINISH_SETTLEMENT' }
  // 폐업
  | { type: 'CONFIRM_CLOSE_SHOP' }
  | { type: 'DISMISS_NOTICE'; id: number };

// ───────────────────────── 게임 스토어 (src/game/store.ts) ─────────────────────────
export interface GameStore {
  getState(): GameState;
  subscribe(listener: () => void): () => void;
  dispatch(action: GameAction): void;
}

/**
 * src/game/index.ts 가 export 해야 하는 것 (game 담당)
 *  - export const gameStore: GameStore
 *  - export function reduce(state: GameState, action: GameAction): GameState   // 순수 함수
 *  - export function createNewGame(seed?: number): GameState
 *  - export const selectors: GameSelectors
 *  - export function useGame<T>(selector: (s: GameState) => T): T   // React 훅 (useSyncExternalStore)
 *  - export function startAutosave(): void  // phase 변경/정산 시 storage.saveGame 호출
 */
export interface GameSelectors {
  /** 현재 단계에서 판매 가능한(해금된) 메뉴 */
  unlockedRecipes(s: GameState): Recipe[];
  /** 재고 기준 제작 가능 수량 (반죽/속재료 중 최소) */
  makeableCount(s: GameState, recipeId: RecipeId): number;
  /** 속재료 부족 → 품절 */
  isSoldOut(s: GameState, recipeId: RecipeId): boolean;
  /** 재고 g → 이미지 단계 0(빈 통)~5 */
  stockLevel(s: GameState, ing: IngredientId): 0 | 1 | 2 | 3 | 4 | 5;
  /** 재고 부족 경고 */
  isLowStock(s: GameState, ing: IngredientId): boolean;
  /** 추천 구매량 (g 또는 장). 미확정 공식은 config 사용 */
  recommendedBuy(s: GameState, item: IngredientId | 'bag'): number;
  /** 금형 단계별 필요량 대비 진행률 0~1 (UI 시각화용; 퍼센트/게이지 표시 금지 D029) */
  panFill(s: GameState, panId: number): { base: number; filling: number; cover: number };
  /** 굽는 중 게이지: 0~1 진행, 초록 구간 범위, 현재 예상 품질 */
  panBake(s: GameState, panId: number): { progress: number; greenStart: number; greenEnd: number; quality: CookQuality } | null;
  /** 현재 주문 카운터 손님 */
  orderingCustomer(s: GameState): import('./types').CustomerInstance | null;
  queueCustomers(s: GameState): import('./types').CustomerInstance[];
  /** 주문을 트레이로 충족 가능한지 */
  canServe(s: GameState, customerUid: string): { ok: boolean; reason?: 'missing_items' | 'no_bags' };
  /** 확장 가능 여부 */
  canExpand(s: GameState): { ok: boolean; cost: number; reason?: string };
  /** 폐업 확인 조건 */
  isBankrupt(s: GameState): boolean;
  /** 남은 영업 시간(ms) */
  remainingMs(s: GameState): number;
  /** 특별 대화 화면 데이터 */
  currentDialogue(s: GameState): SpecialDialogue | null;
}

// ───────────────────────── 저장 (src/storage/index.ts, game 담당) ─────────────────────────
export interface StorageApi {
  saveGame(state: GameState): Promise<SaveResult>;
  loadGame(): Promise<GameState | null>;   // 버전 마이그레이션 포함, 손상 시 null + 오류 보고
  deleteSave(): Promise<void>;
  hasSave(): Promise<boolean>;
}
export type SaveResult = { ok: true } | { ok: false; error: string };

// ───────────────────────── 데이터 (src/data/index.ts, content 담당) ─────────────────────────
/**
 * src/data/index.ts 가 아래 이름으로 export 해야 한다.
 */
export interface DataModule {
  CONFIG: GameConfig;
  RECIPES: Recipe[];                         // 10종, RECIPE_IDS 순서
  STAGES: StageDef[];                        // stage 1..5
  SHOP_ITEMS: ShopItem[];                    // batter + 10 속재료 + bag
  MAIN_CUSTOMERS: CustomerProfile[];
  GENERAL_CUSTOMERS: GeneralCustomerType[];
  SMALL_TALKS: SmallTalk[];
  SPECIAL_DIALOGUES: SpecialDialogue[];
  EVENTS: GameEventDef[];
  /** 일반 손님 주문/반응 대사 템플릿. {menu} {qty} 치환 */
  ORDER_PHRASES: { order: string[]; thanks: string[]; timeout: string[]; soldOut: string[]; acceptSub: string[]; rejectSub: string[]; requestTalk: string[] };
}

// ───────────────────────── 에셋 매니페스트 (src/assets/manifest.ts, visual 담당) ─────────────────────────
export type AssetStatus = 'provisional' | 'final' | 'fallback-only';
export interface AssetEntry {
  id: string;                // 'characters/haeun_happy'
  path: string;              // 'assets/characters/haeun_happy.png' (public 기준 상대경로, base './')
  width: number;             // 표시 기준 크기(px, 1280×720 스테이지 기준)
  height: number;
  anchor: { x: number; y: number }; // 0~1
  fallback: 'svg' | 'css' | 'none';
  status: AssetStatus;
}

export type { CustomerProfile, MainCustomerId, Stage };
