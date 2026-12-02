import type { Recipe, ShopItem } from '../contracts/types';

/**
 * 10종 메뉴 (확정: 팥 슈크림 초코 치즈 딸기 고구마 꿀 호두 옥수수 말차).
 * 순서는 contracts RECIPE_IDS 와 동일.
 * 가격·g량·해금 단계(단계별 메뉴 배분)는 미확정 → status:'provisional'.
 * 임시 배분: 1 팥·슈크림 / 2 초코·고구마 / 3 치즈·말차 / 4 꿀·호두 / 5 딸기·옥수수
 */
export const RECIPES: Recipe[] = [
  { id: 'redbean',     name: '팥',     displayName: '팥붕어빵',     batterG: 60, fillingG: 25, price: 1000, unlockStage: 1, color: '#6B2E2A', status: 'provisional' },
  { id: 'custard',     name: '슈크림', displayName: '슈크림붕어빵', batterG: 60, fillingG: 25, price: 1000, unlockStage: 1, color: '#F3D27A', status: 'provisional' },
  { id: 'chocolate',   name: '초코',   displayName: '초코붕어빵',   batterG: 60, fillingG: 22, price: 1200, unlockStage: 2, color: '#4A2C21', status: 'provisional' },
  { id: 'cheese',      name: '치즈',   displayName: '치즈붕어빵',   batterG: 60, fillingG: 20, price: 1500, unlockStage: 3, color: '#F6C945', status: 'provisional' },
  { id: 'strawberry',  name: '딸기',   displayName: '딸기붕어빵',   batterG: 60, fillingG: 25, price: 2000, unlockStage: 5, color: '#E5566B', status: 'provisional' },
  { id: 'sweetpotato', name: '고구마', displayName: '고구마붕어빵', batterG: 60, fillingG: 28, price: 1200, unlockStage: 2, color: '#E8A445', status: 'provisional' },
  { id: 'honey',       name: '꿀',     displayName: '꿀붕어빵',     batterG: 60, fillingG: 18, price: 1500, unlockStage: 4, color: '#E9B04A', status: 'provisional' },
  { id: 'walnut',      name: '호두',   displayName: '호두붕어빵',   batterG: 60, fillingG: 22, price: 1800, unlockStage: 4, color: '#8A5A3B', status: 'provisional' },
  { id: 'corn',        name: '옥수수', displayName: '옥수수붕어빵', batterG: 60, fillingG: 25, price: 1500, unlockStage: 5, color: '#F2D04B', status: 'provisional' },
  { id: 'matcha',      name: '말차',   displayName: '말차붕어빵',   batterG: 60, fillingG: 22, price: 1500, unlockStage: 3, color: '#7D9B4E', status: 'provisional' },
];

/** 재료 상점 (batter + 10 속재료 + bag). 포장 단위·가격 임시. */
export const SHOP_ITEMS: ShopItem[] = [
  { id: 'batter',      label: '붕어빵 반죽', unitLabel: '1kg 포대',  unitAmount: 1000, unitPrice: 2000, status: 'provisional' },
  { id: 'redbean',     label: '팥앙금',      unitLabel: '500g 팩',   unitAmount: 500,  unitPrice: 2500, status: 'provisional' },
  { id: 'custard',     label: '슈크림',      unitLabel: '500g 팩',   unitAmount: 500,  unitPrice: 2500, status: 'provisional' },
  { id: 'chocolate',   label: '초코 크림',   unitLabel: '500g 팩',   unitAmount: 500,  unitPrice: 3500, status: 'provisional' },
  { id: 'cheese',      label: '모차렐라 치즈', unitLabel: '500g 팩', unitAmount: 500,  unitPrice: 5000, status: 'provisional' },
  { id: 'strawberry',  label: '딸기 잼',     unitLabel: '500g 팩',   unitAmount: 500,  unitPrice: 6000, status: 'provisional' },
  { id: 'sweetpotato', label: '고구마 무스', unitLabel: '500g 팩',   unitAmount: 500,  unitPrice: 3000, status: 'provisional' },
  { id: 'honey',       label: '꿀',          unitLabel: '500g 병',   unitAmount: 500,  unitPrice: 6000, status: 'provisional' },
  { id: 'walnut',      label: '호두 앙금',   unitLabel: '500g 팩',   unitAmount: 500,  unitPrice: 6000, status: 'provisional' },
  { id: 'corn',        label: '옥수수 크림', unitLabel: '500g 팩',   unitAmount: 500,  unitPrice: 4000, status: 'provisional' },
  { id: 'matcha',      label: '말차 크림',   unitLabel: '500g 팩',   unitAmount: 500,  unitPrice: 4500, status: 'provisional' },
  { id: 'bag',         label: '종이 봉투',   unitLabel: '봉투 20장', unitAmount: 20,   unitPrice: 1000, status: 'provisional' },
];
