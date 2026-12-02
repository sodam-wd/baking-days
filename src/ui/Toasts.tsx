import { useEffect, useRef } from 'react';
import type { Notice } from '../contracts/types';
import { gameStore, useGame } from '../game';
import { TOAST_MS } from './layout';

const KIND_LABEL = { info: '알림', warn: '주의', error: '오류', success: '완료' } as const;

function ToastItem({ n }: { n: Notice }) {
  useEffect(() => {
    const t = window.setTimeout(() => gameStore.dispatch({ type: 'DISMISS_NOTICE', id: n.id }), TOAST_MS);
    return () => clearTimeout(t);
  }, [n.id]);
  return (
    <button className={`toast toast-${n.kind}`} onClick={() => gameStore.dispatch({ type: 'DISMISS_NOTICE', id: n.id })}>
      <b>{KIND_LABEL[n.kind]}</b> {n.text}
    </button>
  );
}

/** 알림 토스트 (notices → 자동/클릭 시 DISMISS_NOTICE) */
export function Toasts() {
  const notices = useGame((s) => s.notices);
  // 특별 대화 중에는 손님 얼굴/대화 상자를 가리지 않도록 우측 상단으로 옮긴다
  const inDialogue = useGame((s) => s.phase === 'service' && s.special.status === 'dialogue');
  const phase = useGame((s) => s.phase);
  // 화면(phase) 전환 시 이전 화면의 알림은 정리한다(정산 카드 위 겹침 방지)
  // (전환과 동시에 새로 생긴 알림은 남긴다: 이전 화면에서 보이던 id만 닫음)
  const prevPhase = useRef(phase);
  const shownIds = useRef<number[]>([]);
  useEffect(() => {
    if (prevPhase.current !== phase) {
      prevPhase.current = phase;
      const old = new Set(shownIds.current);
      gameStore.getState().notices.forEach((n) => {
        if (old.has(n.id)) gameStore.dispatch({ type: 'DISMISS_NOTICE', id: n.id });
      });
    }
  }, [phase]);
  useEffect(() => {
    if (prevPhase.current === phase) shownIds.current = notices.map((n) => n.id);
  }, [notices, phase]);
  if (!notices.length) return null;
  return (
    <div className={`toasts ${inDialogue ? 'in-dialogue' : ''}`} aria-live="polite">
      {notices.map((n) => (
        <ToastItem key={`${n.id}-${n.clock}`} n={n} />
      ))}
    </div>
  );
}
