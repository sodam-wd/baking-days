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
  if (!notices.length) return null;
  return (
    <div className="toasts" aria-live="polite">
      {notices.map((n) => (
        <ToastItem key={n.id} n={n} />
      ))}
    </div>
  );
}
