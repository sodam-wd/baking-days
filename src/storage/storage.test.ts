import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import type { GameState } from '../contracts/types';
import { CONFIG } from '../data';
import { SCHEMA_VERSION, createNewGame, createStore, reduce, startAutosave } from '../game';
import { createTitleState } from '../game/reducer';
import { getLastLoadError, storage } from './index';

function rawPut(value: unknown): Promise<void> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('baking-days', 1);
    req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains('saves')) req.result.createObjectStore('saves'); };
    req.onsuccess = () => {
      const db = req.result;
      const tx = db.transaction('saves', 'readwrite');
      tx.objectStore('saves').put(value, 'slot1');
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = () => reject(tx.error);
    };
    req.onerror = () => reject(req.error);
  });
}
const flush = () => new Promise((r) => setTimeout(r, 30));

describe('storage (IndexedDB)', () => {
  beforeEach(async () => { await storage.deleteSave(); });

  it('저장 → 복원 → 삭제', async () => {
    expect(await storage.hasSave()).toBe(false);
    let s = createNewGame(5);
    s = reduce(s, { type: 'BUY', itemId: 'batter', units: 1 });
    const r = await storage.saveGame(s);
    expect(r).toEqual({ ok: true });
    expect(await storage.hasSave()).toBe(true);
    const loaded = await storage.loadGame();
    expect(loaded).toEqual(s);
    await storage.deleteSave();
    expect(await storage.hasSave()).toBe(false);
    expect(await storage.loadGame()).toBeNull();
  });

  it('손상된 데이터 → null + 오류 메시지', async () => {
    await rawPut({ schemaVersion: 1, savedAt: 0, state: { day: 'x' } });
    expect(await storage.loadGame()).toBeNull();
    expect(getLastLoadError()).toContain('손상');
    await rawPut('garbage');
    expect(await storage.loadGame()).toBeNull();
  });

  it('v1 저장 마이그레이션: 가게 이름 기본값 채움, 새 이름은 저장·복원', async () => {
    const { shopName: _x, ...old } = createNewGame(6);
    await rawPut({ schemaVersion: 1, savedAt: 0, state: { ...old, schemaVersion: 1 } });
    const loaded = (await storage.loadGame())!;
    expect(loaded).not.toBeNull();
    expect(loaded.shopName).toBe(CONFIG.defaultShopName ?? '우리 붕어빵');
    expect(loaded.schemaVersion).toBe(SCHEMA_VERSION);
    const named = reduce({ ...createNewGame(7), phase: 'title' }, { type: 'NEW_GAME', shopName: '소담' });
    await storage.saveGame(named);
    expect((await storage.loadGame())!.shopName).toBe('소담');
  });

  it('미래 버전 → null', async () => {
    const s = createNewGame(1);
    await rawPut({ schemaVersion: 999, savedAt: 0, state: { ...s, schemaVersion: 999 } });
    expect(await storage.loadGame()).toBeNull();
  });

  it('누락 필드 보정 + 영업 중 저장은 그날 관리 화면으로 복원', async () => {
    let s = reduce(createNewGame(2), { type: 'START_DAY' });
    s = reduce(s, { type: 'TICK', dtMs: 200 });
    const { notices: _n, ...partial } = s;
    await rawPut({ schemaVersion: 1, savedAt: 0, state: partial });
    const loaded = (await storage.loadGame())!;
    expect(loaded.phase).toBe('management');
    expect(loaded.notices).toEqual([]);
    expect(loaded.day).toBe(1);
  });

  it('저장 실패 시 오류 메시지 반환', async () => {
    const bad = { ...createNewGame(1), cyclic: undefined } as unknown as GameState & { self?: unknown };
    (bad as { self?: unknown }).self = bad; // JSON 직렬화 실패 유도
    const r = await storage.saveGame(bad);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/저장/);
  });

  it('자동 저장: START_DAY 직전 관리 상태 저장, 영업 중 미저장, 폐업 확정 시 삭제', async () => {
    const store = createStore({ ...createNewGame(3) });
    const stop = startAutosave(undefined, store, 5);
    store.dispatch({ type: 'BUY', itemId: 'batter', units: 1 });
    const mgmt = store.getState();
    store.dispatch({ type: 'START_DAY' });
    store.dispatch({ type: 'TICK', dtMs: 200 });
    await flush();
    const loaded = (await storage.loadGame())!;
    expect(loaded.phase).toBe('management');
    expect(loaded.inventoryG).toEqual(mgmt.inventoryG);
    expect(loaded.cash).toBe(mgmt.cash);
    // 정산 진입 시 저장
    store.dispatch({ type: 'CLOSE_EARLY' });
    store.dispatch({ type: 'TICK', dtMs: 50 });
    expect(store.getState().phase).toBe('settlement');
    await flush();
    expect((await storage.loadGame())!.phase).toBe('settlement');
    stop();

    // 폐업 → 타이틀 전환 시 삭제
    const zero = Object.fromEntries(Object.keys(mgmt.inventoryG).map((k) => [k, 0])) as GameState['inventoryG'];
    const closed = { ...createNewGame(4), phase: 'closed' as const, cash: 0, inventoryG: zero };
    const store2 = createStore(closed);
    await storage.saveGame(closed);
    const stop2 = startAutosave(undefined, store2, 5);
    store2.dispatch({ type: 'CONFIRM_CLOSE_SHOP' });
    expect(store2.getState().phase).toBe('title');
    await flush();
    expect(await storage.hasSave()).toBe(false);
    stop2();
    void createTitleState;
  });
});
