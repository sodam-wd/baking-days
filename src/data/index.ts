/**
 * src/data — 정적 데이터/설정 (content 소유). contracts DataModule 이름 그대로 export.
 * 게임 로직 import 금지. 미확정 값은 status/nameStatus:'provisional'.
 */
import type { DataModule } from '../contracts/api';
import { CONFIG, AFFINITY_TIERS } from './config';
import { RECIPES, SHOP_ITEMS } from './recipes';
import { STAGES } from './stages';
import { MAIN_CUSTOMERS, GENERAL_CUSTOMERS } from './customers';
import { SMALL_TALKS, SPECIAL_DIALOGUES, SEOA_FORBIDDEN_WORDS } from './dialogues';
import { EVENTS } from './events';
import { ORDER_PHRASES } from './phrases';

export {
  CONFIG, AFFINITY_TIERS, RECIPES, SHOP_ITEMS, STAGES, MAIN_CUSTOMERS, GENERAL_CUSTOMERS,
  SMALL_TALKS, SPECIAL_DIALOGUES, EVENTS, ORDER_PHRASES, SEOA_FORBIDDEN_WORDS,
};

/** DataModule 전체를 한 객체로 (타입 검사 겸용) */
export const DATA: DataModule = {
  CONFIG, RECIPES, STAGES, SHOP_ITEMS, MAIN_CUSTOMERS, GENERAL_CUSTOMERS,
  SMALL_TALKS, SPECIAL_DIALOGUES, EVENTS, ORDER_PHRASES,
};
