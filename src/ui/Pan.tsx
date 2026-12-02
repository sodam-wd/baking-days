/**
 * 금형 1개 (한 마리씩, 확정). SVG로 그린 금형:
 *  - 하판 손잡이 없음, 가스레인지 숨김, 뚜껑은 옆(오른쪽 경첩)으로 열리고 닫힌다.
 *  - 반죽: 금형 clipPath 안에서 중앙부터 불규칙 액체처럼 퍼짐(blob.ts). 채우기 퍼센트/게이지 표시 없음(D029).
 *  - 속재료: 좌→우 reveal.
 *  - 굽기 시작 즉시 굽기 게이지(초록 구간) 표시, 상태는 텍스트로도 표시.
 */
import { memo, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import type { CookQuality, PanState } from '../contracts/types';
import { gameStore, selectors, useGame } from '../game';
import { FISH_PATH } from './SafeImg';
import { batterBlobPaths } from './blob';
import { recipeOf, recipeName } from './common';

/** 색 밝기 조정 (#rrggbb, amt -1~1) */
function shade(hex: string, amt: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  const ch = (v: number) => Math.round(amt >= 0 ? v + (255 - v) * amt : v * (1 + amt));
  const r = ch((n >> 16) & 255), g = ch((n >> 8) & 255), b = ch(n & 255);
  return `rgb(${r},${g},${b})`;
}

/** 속재료 알갱이 점 텍스처 (shapeSeed 기반 고정 배치) */
const dotCache = new Map<number, [number, number, number, boolean][]>();
function fillingDots(seed: number): [number, number, number, boolean][] {
  const hit = dotCache.get(seed);
  if (hit) return hit;
  let a = (seed * 2654435761) >>> 0;
  const rnd = () => ((a = (a * 1664525 + 1013904223) >>> 0) / 4294967296);
  const dots: [number, number, number, boolean][] = [];
  for (let i = 0; i < 14; i++) {
    const th = rnd() * Math.PI * 2;
    const rr = Math.sqrt(rnd());
    dots.push([Math.cos(th) * rr * 30, Math.sin(th) * rr * 12, 1.4 + rnd() * 2, rnd() > 0.6]);
  }
  dotCache.set(seed, dots);
  return dots;
}

export const QUALITY_LABEL: Record<CookQuality, string> = { undercooked: '덜 익음', golden: '적당', burnt: '탐' };

/** 금형 SVG 좌표: viewBox 0 0 160 108, 붕어빵 공동은 FISH_PATH(120×80)를 (14,14)에 배치 */
const FX = 14;
const FY = 14;
const FCX = FX + 62;
const FCY = FY + 40;

function panStatus(pan: PanState, fill: { base: number; filling: number; cover: number }, hasSel: boolean): { text: string; action: string | null } {
  switch (pan.phase) {
    case 'empty':
      return { text: hasSel ? '비어 있음 · 길게 눌러 붓기' : '비어 있음', action: null };
    case 'base':
      return fill.base >= 1 ? { text: '하판 완료 · 속재료', action: null } : { text: '하판 붓는 중', action: null };
    case 'filling':
      return fill.filling >= 1 ? { text: '속재료 완료 · 반죽', action: null } : { text: `${pan.recipeId ? recipeName(pan.recipeId) : '속재료'} 넣는 중`, action: null };
    case 'cover':
      return fill.cover >= 1 ? { text: '뚜껑 덮을 준비', action: '뚜껑 덮기' } : { text: '뚜껑 반죽 붓는 중', action: null };
    case 'side1':
      return { text: '1면 굽는 중', action: '뒤집기' };
    case 'flip':
    case 'side2':
      return { text: '2면 굽는 중', action: '꺼내기' };
    case 'done':
      return { text: '완성', action: '꺼내기' };
  }
}

function canHold(pan: PanState, fill: { cover: number }, selected: unknown): boolean {
  if (selected == null) return false;
  if (pan.phase === 'empty' || pan.phase === 'base' || pan.phase === 'filling') return true;
  if (pan.phase === 'cover') return fill.cover < 1;
  return false;
}

export const Pan = memo(function Pan({ id }: { id: number }) {
  // 셀렉터가 새 객체를 반환하므로 상태 전체를 구독하고 렌더 중 계산한다(스냅샷 캐시 문제 방지).
  const s = useGame((st) => st);
  const pan = s.pans[id];
  const selected = s.selected;
  const fill = selectors.panFill(s, id);
  const bake = selectors.panBake(s, id);
  const disabled = s.special.status === 'dialogue';
  const holdingPointer = useRef<number | null>(null);
  const tapCandidate = useRef(false);

  if (!pan) return null;
  const recipe = pan.recipeId ? recipeOf(pan.recipeId) : null;
  const status = panStatus(pan, fill, selected != null);
  const lidClosed = pan.phase === 'side1' || pan.phase === 'side2' || pan.phase === 'flip' || pan.phase === 'done';
  const isHolding = pan.holdStartClock != null;

  const endHold = () => {
    if (holdingPointer.current != null) {
      holdingPointer.current = null;
      gameStore.dispatch({ type: 'HOLD_END', panId: id });
    }
  };

  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (disabled || e.button > 0) return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* 일부 환경에서 캡처 실패 무시 */
    }
    const cur = gameStore.getState();
    const p = cur.pans[id];
    const f = selectors.panFill(cur, id);
    if (p && canHold(p, f, cur.selected)) {
      holdingPointer.current = e.pointerId;
      tapCandidate.current = false;
      gameStore.dispatch({ type: 'HOLD_START', panId: id });
    } else {
      tapCandidate.current = true;
    }
  };
  const onUp = () => {
    if (holdingPointer.current != null) endHold();
    else if (tapCandidate.current) {
      tapCandidate.current = false;
      gameStore.dispatch({ type: 'TAP_PAN', panId: id });
    }
  };
  const onCancel = () => {
    tapCandidate.current = false;
    endHold();
  };

  const maxR = 60;
  const basePaths = batterBlobPaths(pan.shapeSeed, fill.base, FCX, FCY, maxR);
  const coverPaths = batterBlobPaths(pan.shapeSeed + 101, fill.cover, FCX + 2, FCY, maxR);
  const clipId = `pan-clip-${id}`;
  const fillClipId = `pan-fill-${id}`;
  const fillW = 96 * fill.filling;

  return (
    <div className={`pan ${isHolding ? 'holding' : ''} ${lidClosed ? 'baking' : ''} ${disabled ? 'disabled' : ''}`}>
      <div
        className="pan-hit"
        role="button"
        aria-label={`금형 ${id + 1}: ${status.text}`}
        onPointerDown={onDown}
        onPointerUp={onUp}
        onPointerCancel={onCancel}
        onLostPointerCapture={onCancel}
        onPointerLeave={(e) => {
          // 캡처가 없을 때만(캡처 중엔 up에서 처리)
          if (!e.currentTarget.hasPointerCapture?.(e.pointerId)) onCancel();
        }}
        onContextMenu={(e) => e.preventDefault()}
      >
        <svg viewBox="0 0 160 108" className="pan-svg" aria-hidden>
          <defs>
            <clipPath id={clipId}>
              <path d={FISH_PATH} transform={`translate(${FX} ${FY})`} />
            </clipPath>
            <clipPath id={fillClipId}>
              <rect x={FCX - 48} y={FCY - 24} width={fillW} height={48} />
            </clipPath>
          </defs>
          {/* 금형 하판 (손잡이 없음) */}
          <rect x="4" y="6" width="140" height="96" rx="16" fill="#3e3532" stroke="#241d1b" strokeWidth="3" />
          <rect x="8" y="10" width="132" height="88" rx="13" fill="none" stroke="#5a4e4a" strokeWidth="2" />
          <path d={FISH_PATH} transform={`translate(${FX} ${FY})`} fill="#2a2321" stroke="#1b1514" strokeWidth="2" />
          <g clipPath={`url(#${clipId})`}>
            {basePaths.map((d, i) => (
              <path key={`b${i}`} d={d} fill="#f2d7a0" stroke="#e2bd7c" strokeWidth="1.2" />
            ))}
            {fill.filling > 0 && recipe && (
              <g clipPath={`url(#${fillClipId})`}>
                {/* 속재료: 금형 중앙부 반죽 위 불규칙 덩어리(SVG). PNG 미사용 */}
                {batterBlobPaths(pan.shapeSeed + 53, 1, FCX + 2, FCY, 24, 0.55).slice(0, 3).map((d, i) => (
                  <path key={`f${i}`} d={d} fill={recipe.color} stroke={shade(recipe.color, -0.25)} strokeWidth="1.2" />
                ))}
                {fillingDots(pan.shapeSeed).map(([x, y, r, light], i) => (
                  <circle key={`d${i}`} cx={FCX + x} cy={FCY + y} r={r} fill={shade(recipe.color, light ? 0.25 : -0.3)} opacity="0.85" />
                ))}
              </g>
            )}
            {coverPaths.map((d, i) => (
              <path key={`c${i}`} d={d} fill="#f6e2b4" opacity={0.8 + 0.18 * fill.cover} stroke="#e7c78c" strokeWidth="1" />
            ))}
          </g>
          {/* 뚜껑: 오른쪽 경첩, 옆으로 열림/닫힘 */}
          <g className={`pan-lid ${lidClosed ? 'closed' : 'open'} ${pan.phase === 'side2' || pan.phase === 'flip' ? 'flipped' : ''}`}>
            <rect x="4" y="6" width="140" height="96" rx="16" fill="#4a403c" stroke="#241d1b" strokeWidth="3" />
            <path d={FISH_PATH} transform={`translate(${FX} ${FY})`} fill="#3a312e" stroke="#2a2220" strokeWidth="2" />
            <path d="M70 34 Q78 54 70 74 M82 34 Q90 54 82 74 M94 38 Q100 54 94 70" stroke="#5c514c" strokeWidth="2.5" fill="none" />
          </g>
          {/* 경첩 */}
          <rect x="143" y="30" width="10" height="48" rx="4" fill="#2c2422" />
        </svg>
        {bake && (
          <div className="bake-gauge" aria-label={`굽기 ${QUALITY_LABEL[bake.quality]}`}>
            <div className="bake-zone" style={{ left: `${bake.greenStart * 100}%`, width: `${(bake.greenEnd - bake.greenStart) * 100}%` }} />
            <div className="bake-marker" style={{ left: `${bake.progress * 100}%` }} />
          </div>
        )}
        {bake && <span className={`bake-label q-${bake.quality}`}>{QUALITY_LABEL[bake.quality]}</span>}
        {recipe && <span className="pan-recipe">{recipe.name}</span>}
        <span className="pan-status">{status.text}</span>
      </div>
      <div className="pan-foot">
        <div className="pan-actions">
          {status.action && (
            <button className="btn btn-tiny btn-primary" disabled={disabled} onClick={() => gameStore.dispatch({ type: 'TAP_PAN', panId: id })}>
              {status.action}
            </button>
          )}
          {(pan.phase !== 'empty' || pan.baseG > 0) && (
            <button className="btn btn-tiny btn-ghost" disabled={disabled || isHolding} onClick={() => gameStore.dispatch({ type: 'DISCARD_PAN', panId: id })}>
              버리기
            </button>
          )}
        </div>
      </div>
    </div>
  );
});
