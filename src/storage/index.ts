/**
 * 로컬 저장 (IndexedDB 직접 구현). 서버/외부 DB/로그인/세이브 파일 없음 (D009–017).
 *  - DB 'baking-days', store 'saves', key 'slot1' 단일 슬롯.
 *  - 레코드: { schemaVersion, savedAt, state }
 *  - loadGame: 버전 마이그레이션 → 정규화(영업 중 상태는 그날 관리 화면으로). 손상/미래 버전이면 null + lastLoadError.
 *  - saveGame: 트랜잭션 완료(oncomplete)까지 기다린 뒤 결과 반환. 실패 시 { ok:false, error } (한국어 안내).
 */
import type { SaveResult, StorageApi } from '../contracts/api';
import type { GameState } from '../contracts/types';
import { SCHEMA_VERSION, normalizeLoaded, sanitizeShopName } from '../game/reducer';

const DB_NAME = 'baking-days';
const DB_VERSION = 1;
const STORE = 'saves';
const KEY = 'slot1';

interface SaveRecord {
  schemaVersion: number;
  savedAt: number;
  state: GameState;
}

/** schemaVersion n → n+1 변환. 스키마를 바꾸면 여기에 추가하고 SCHEMA_VERSION 을 올린다. */
const MIGRATIONS: Record<number, (s: Record<string, unknown>) => Record<string, unknown>> = {
  // v1 → v2: 가게 이름(D108) 추가. 옛 저장에는 기본 이름을 채운다.
  1: (s) => ({ ...s, shopName: sanitizeShopName(typeof s.shopName === 'string' ? s.shopName : undefined), schemaVersion: 2 }),
};

let lastLoadError: string | null = null;
export function getLastLoadError(): string | null {
  return lastLoadError;
}

function idb(): IDBFactory | null {
  try {
    return typeof indexedDB !== 'undefined' ? indexedDB : null;
  } catch {
    return null;
  }
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const f = idb();
    if (!f) { reject(new Error('이 브라우저에서는 로컬 저장소(IndexedDB)를 사용할 수 없어요')); return; }
    const req = f.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('저장소를 열 수 없어요'));
    req.onblocked = () => reject(new Error('다른 탭에서 저장소를 사용 중이에요'));
  });
}

function run<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest | void): Promise<T | undefined> {
  return openDb().then((db) => new Promise<T | undefined>((resolve, reject) => {
    let result: T | undefined;
    let tx: IDBTransaction;
    try {
      tx = db.transaction(STORE, mode);
    } catch (e) {
      db.close();
      reject(e);
      return;
    }
    const req = fn(tx.objectStore(STORE));
    if (req) req.onsuccess = () => { result = req.result as T; };
    tx.oncomplete = () => { db.close(); resolve(result); };
    tx.onerror = () => { db.close(); reject(tx.error ?? new Error('저장소 트랜잭션 오류')); };
    tx.onabort = () => { db.close(); reject(tx.error ?? new Error('저장소 트랜잭션이 취소됐어요')); };
  }));
}

function errorText(e: unknown): string {
  const name = (e as { name?: string })?.name;
  if (name === 'QuotaExceededError') return '저장 공간이 부족해 저장하지 못했어요. 브라우저 저장 공간을 확인해 주세요.';
  const msg = e instanceof Error ? e.message : String(e);
  return `저장하지 못했어요: ${msg}`;
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** 최소 구조 검증. 실패하면 손상으로 본다. */
function looksLikeState(s: unknown): s is GameState {
  if (!isPlainObject(s)) return false;
  return typeof s.day === 'number' && typeof s.phase === 'string' && typeof s.cash === 'number' &&
    typeof s.stage === 'number' && isPlainObject(s.inventoryG) && Array.isArray(s.history);
}

export function migrate(raw: Record<string, unknown>): GameState | null {
  let s = raw;
  let v = typeof s.schemaVersion === 'number' ? s.schemaVersion : 1;
  if (v > SCHEMA_VERSION) return null; // 더 새로운 버전의 저장 → 읽지 않음
  while (v < SCHEMA_VERSION) {
    const m = MIGRATIONS[v];
    if (!m) return null;
    s = m(s);
    v += 1;
  }
  return looksLikeState(s) ? (s as unknown as GameState) : null;
}

export const storage: StorageApi = {
  async saveGame(state: GameState): Promise<SaveResult> {
    try {
      const record: SaveRecord = { schemaVersion: SCHEMA_VERSION, savedAt: Date.now(), state: JSON.parse(JSON.stringify(state)) };
      await run('readwrite', (st) => st.put(record, KEY));
      return { ok: true };
    } catch (e) {
      return { ok: false, error: errorText(e) };
    }
  },

  async loadGame(): Promise<GameState | null> {
    lastLoadError = null;
    let rec: unknown;
    try {
      rec = await run<unknown>('readonly', (st) => st.get(KEY));
    } catch (e) {
      lastLoadError = `저장을 불러오지 못했어요: ${e instanceof Error ? e.message : String(e)}`;
      return null;
    }
    if (rec === undefined) return null;
    try {
      if (!isPlainObject(rec) || !isPlainObject(rec.state)) throw new Error('형식 오류');
      const st = { ...rec.state, schemaVersion: rec.state.schemaVersion ?? rec.schemaVersion };
      const migrated = migrate(st);
      if (!migrated) throw new Error('지원하지 않는 버전이거나 손상된 데이터');
      return normalizeLoaded(migrated);
    } catch (e) {
      lastLoadError = `저장 데이터가 손상되어 불러올 수 없어요 (${e instanceof Error ? e.message : String(e)})`;
      return null;
    }
  },

  async deleteSave(): Promise<void> {
    await run('readwrite', (st) => st.delete(KEY));
  },

  async hasSave(): Promise<boolean> {
    try {
      const n = await run<number>('readonly', (st) => st.count(KEY));
      return (n ?? 0) > 0;
    } catch {
      return false;
    }
  },
};

export const { saveGame, loadGame, deleteSave, hasSave } = storage;
