import { useRef, useSyncExternalStore } from 'react';
import type { GameAction, GameStore } from '../contracts/api';
import type { GameState } from '../contracts/types';
import { storage } from '../storage';
import { createTitleState, reduce } from './reducer';

export function createStore(initial: GameState): GameStore {
  let state = initial;
  const listeners = new Set<() => void>();
  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    dispatch(action: GameAction) {
      const next = reduce(state, action);
      if (next === state) return;
      state = next;
      for (const l of [...listeners]) l();
    },
  };
}

export const gameStore: GameStore = createStore(createTitleState());

/** 얕은 비교: 원시값/같은 참조, 배열 원소, 일반 객체 1단계 키 */
export function shallowEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((v, i) => Object.is(v, b[i]));
  }
  const ka = Object.keys(a as object);
  const kb = Object.keys(b as object);
  if (ka.length !== kb.length) return false;
  return ka.every((k) => Object.is((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
}

/**
 * React 훅. 셀렉터가 매번 새 객체/배열을 만들어도 얕은 비교로 같으면 이전 참조를 돌려주므로
 * useSyncExternalStore 무한 렌더가 생기지 않는다. 필요 시 isEqual 을 넘겨 비교 방식을 바꿀 수 있다.
 */
export function useGame<T>(selector: (s: GameState) => T, isEqual: (a: T, b: T) => boolean = shallowEqual): T {
  const cache = useRef<{ state: GameState; selector: (s: GameState) => T; value: T } | null>(null);
  const getSnapshot = (): T => {
    const s = gameStore.getState();
    const c = cache.current;
    if (c && c.state === s && c.selector === selector) return c.value;
    const v = selector(s);
    if (c && isEqual(c.value, v)) {
      cache.current = { state: s, selector, value: c.value };
      return c.value;
    }
    cache.current = { state: s, selector, value: v };
    return v;
  };
  return useSyncExternalStore(gameStore.subscribe, getSnapshot, getSnapshot);
}

/** 최근 자동 저장 결과(UI 저장 오류 안내용). null = 아직 없음 */
let lastSaveError: string | null = null;
export function getLastSaveError(): string | null {
  return lastSaveError;
}

let autosaveStop: (() => void) | null = null;

/**
 * 자동 저장 정책
 *  - management / settlement / closed 상태가 바뀌면 저장(짧은 디바운스).
 *  - phase 변경 시 즉시 저장. 단, 영업(service) 중간 상태는 저장하지 않는다:
 *    management → service 전환 순간에는 직전 management 상태(영업 시작 전)를 즉시 저장한다.
 *    따라서 영업 중 앱이 종료되면 그날 영업 시작 전 관리 화면으로 복원된다(normalizeLoaded 도 동일 처리).
 *  - closed → title (CONFIRM_CLOSE_SHOP, 폐업 확정) 시 저장을 삭제한다.
 *  - title 상태는 저장하지 않는다.
 * 저장 실패 시 lastSaveError 에 메시지를 남기고 onError 콜백을 호출한다.
 */
export function startAutosave(onError?: (msg: string) => void, store: GameStore = gameStore, debounceMs = 300): () => void {
  if (autosaveStop && store === gameStore) return autosaveStop;
  let prev = store.getState();
  let timer: ReturnType<typeof setTimeout> | null = null;
  const save = (s: GameState) => {
    void storage.saveGame(s).then((r) => {
      if (r.ok) lastSaveError = null;
      else { lastSaveError = r.error; onError?.(r.error); }
    });
  };
  const unsub = store.subscribe(() => {
    const s = store.getState();
    const p = prev;
    prev = s;
    if (p.phase === 'closed' && s.phase === 'title') {
      if (timer) { clearTimeout(timer); timer = null; }
      void storage.deleteSave();
      return;
    }
    if (s.phase === 'service') {
      if (p.phase === 'management') {
        if (timer) { clearTimeout(timer); timer = null; }
        save(p);
      }
      return;
    }
    if (s.phase === 'title') return;
    if (timer) clearTimeout(timer);
    if (p.phase !== s.phase) { timer = null; save(s); return; }
    timer = setTimeout(() => { timer = null; save(store.getState()); }, debounceMs);
  });
  const stop = () => {
    unsub();
    if (timer) clearTimeout(timer);
    if (store === gameStore) autosaveStop = null;
  };
  if (store === gameStore) autosaveStop = stop;
  return stop;
}
