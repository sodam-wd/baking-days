import { useEffect } from 'react';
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
  if (!notices.length) return null;
  return (
    <div className={`toasts ${inDialogue ? 'in-dialogue' : ''}`} aria-live="polite">
      {notices.map((n) => (
        <ToastItem key={`${n.id}-${n.clock}`} n={n} />
      ))}
    </div>
  );
}
