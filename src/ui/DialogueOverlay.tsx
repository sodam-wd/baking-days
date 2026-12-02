/**
 * 특별 대화 (D050–058): 1인칭 영업 화면 유지, 조리대 어둡게 비활성, 손님 표정, 대사/선택지.
 */
import { useEffect, useState } from 'react';
import type { DialogueLine, Expression } from '../contracts/types';
import { gameStore, selectors, useGame } from '../game';
import { MAIN_CUSTOMERS } from '../data';
import { characterImage } from '../assets/manifest';
import { SafeImg, PersonFallback } from './SafeImg';
import { CUSTOMER_CLIP_H, SERVICE_LAYOUT } from './layout';

export function SpecialBanner() {
  const status = useGame((s) => s.special.status);
  const customerId = useGame((s) => s.special.customerId);
  if (status !== 'pending' && status !== 'drain') return null;
  const name = MAIN_CUSTOMERS.find((m) => m.id === customerId)?.name ?? '손님';
  return (
    <div className="special-banner" role="status">
      <strong>{name}</strong> 손님이 이야기를 기다려요 · 줄 선 손님까지만 응대 중
    </div>
  );
}

export function DialogueOverlay() {
  const special = useGame((s) => s.special);
  const dialogue = useGame((s) => selectors.currentDialogue(s));
  const [idx, setIdx] = useState(0);

  // 단계가 바뀌면 줄 번호 초기화
  useEffect(() => setIdx(0), [special.step, special.dialogueId]);

  if (!dialogue) return null;
  const profile = MAIN_CUSTOMERS.find((m) => m.id === dialogue.customerId);
  const name = profile?.name ?? '손님';
  const chosen = dialogue.choices.find((c) => c.id === special.chosenId);

  let lines: DialogueLine[] = [];
  if (special.step === 'intro') lines = dialogue.intro;
  else if (special.step === 'reply') lines = chosen?.reply ?? [];
  const line: DialogueLine | undefined = lines[Math.min(idx, lines.length - 1)];

  // 표정: 현재 줄 → 직전 줄들 중 마지막 지정 → neutral
  let expr: Expression = 'neutral';
  for (let i = Math.min(idx, lines.length - 1); i >= 0; i--) {
    if (lines[i]?.expression) {
      expr = lines[i].expression!;
      break;
    }
  }
  if (special.step === 'end') expr = 'happy';

  const next = () => {
    if (idx < lines.length - 1) setIdx(idx + 1);
    else gameStore.dispatch({ type: 'DIALOGUE_ADVANCE' });
  };

  return (
    <div className="dialogue-overlay" role="dialog" aria-modal="true" aria-label={`${name}와의 대화`}>
      <div className="dialogue-portrait" style={{
          // 가운데 설계 박스 기준 좌표 → 풀블리드 스테이지 좌표 (--dx/--dy, App 참고)
          left: `calc(var(--dx) + ${SERVICE_LAYOUT.ordering.x}px)`,
          top: `calc(var(--dy) + ${SERVICE_LAYOUT.ordering.y}px)`,
          width: SERVICE_LAYOUT.ordering.w,
          // 카운터선에서 잘라 카운터 뒤에 선 것처럼 (주문 중과 같은 기준선)
          height: CUSTOMER_CLIP_H,
        }}>
        <SafeImg src={characterImage(dialogue.customerId, expr)} alt={`${name} (${expr})`} className="dialogue-img" style={{ height: SERVICE_LAYOUT.ordering.h }} fallback={<PersonFallback />} />
      </div>
      <div className="dialogue-box">
        <div className="dialogue-name">{line?.speaker === 'player' ? '나' : line?.speaker === 'narration' ? '' : name}</div>
        {special.step === 'choice' ? (
          <div className="dialogue-choices">
            <p className="dialogue-text">{dialogue.intro[dialogue.intro.length - 1]?.text ?? ''}</p>
            {dialogue.choices.map((c) => (
              <button key={c.id} className="btn choice-btn" onClick={() => gameStore.dispatch({ type: 'DIALOGUE_CHOICE', choiceId: c.id })}>
                {c.text}
              </button>
            ))}
          </div>
        ) : special.step === 'end' ? (
          <>
            <p className="dialogue-text narration">{name} 손님이 웃으며 인사하고 떠났다.</p>
            <div className="dialogue-actions">
              <button className="btn btn-primary" onClick={() => gameStore.dispatch({ type: 'DIALOGUE_ADVANCE' })}>영업 재개</button>
            </div>
          </>
        ) : (
          <>
            <p className={`dialogue-text ${line?.speaker === 'narration' ? 'narration' : ''}`}>{line?.text ?? ''}</p>
            <div className="dialogue-actions">
              <span className="muted">{lines.length ? `${Math.min(idx + 1, lines.length)}/${lines.length}` : ''}</span>
              <button className="btn btn-primary" onClick={next}>다음</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
