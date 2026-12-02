/**
 * 금형 1개 (한 마리씩, 확정). SVG로 그린 금형:
 *  - 하판 손잡이 없음, 가스레인지 숨김, 뚜껑은 옆(오른쪽 경첩)으로 열리고 닫힌다.
 *  - 조작은 금형 탭 하나(D026a/D104): 버튼 없음. pointerup 기준 탭 → TAP_PAN. pointercancel/이동 시 취소.
 *  - 반죽: 금형 clipPath 안에서 중앙부터 불규칙 액체처럼 퍼짐(blob.ts). 채우기 퍼센트/게이지 표시 없음(D029).
 *  - 속재료: 좌→우 reveal(D037).
 *  - 굽기 시작 즉시 굽기 게이지(초록 구간) 표시, 상태는 텍스트로도 표시.
 */
import { memo, useRef, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import type { CookQuality, PanState } from '../contracts/types';
import { gameStore, selectors, useGame } from '../game';
import { FISH_PATH } from './SafeImg';
import { batterBlobPaths } from './blob';
import { recipeOf, recipeName } from './common';
import { TAP_SLOP_PX } from './layout';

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

type Fill = { base: number; filling: number; cover: number };

/** 탭 다음 동작을 알려주는 상태 텍스트 (색 외 텍스트 전달) */
export function panStatus(pan: PanState, fill: Fill, selectedRecipe: string | null): { text: string; tone: 'idle' | 'busy' | 'need' | 'bake' | 'ready' } {
  const pouring = pan.holding != null;
  const recipeLabel = pan.recipeId ? recipeName(pan.recipeId) : null;
  switch (pan.phase) {
    case 'empty':
      if (pouring) return { text: '반죽 붓는 중', tone: 'busy' };
      return { text: '눌러서 반죽', tone: 'idle' };
    case 'base':
      if (pouring) return { text: '반죽 붓는 중', tone: 'busy' };
      if (fill.base < 1) return { text: '눌러서 반죽 이어 붓기', tone: 'need' };
      return selectedRecipe ? { text: `눌러서 ${selectedRecipe} 넣기`, tone: 'need' } : { text: '속재료 고르고 누르기', tone: 'need' };
    case 'filling':
      if (pouring) return { text: `${recipeLabel ?? '속재료'} 넣는 중`, tone: 'busy' };
      if (pan.fillingG <= 0 && fill.filling <= 0) {
        return selectedRecipe ? { text: `눌러서 ${selectedRecipe} 넣기`, tone: 'need' } : { text: '속재료 고르고 누르기', tone: 'need' };
      }
      if (fill.filling < 1) return { text: '눌러서 속재료 이어 넣기', tone: 'need' };
      return { text: '눌러서 뚜껑 반죽', tone: 'need' };
    case 'cover':
      if (pouring) return { text: '뚜껑 반죽 붓는 중', tone: 'busy' };
      if (fill.cover < 1) return { text: '눌러서 뚜껑 반죽', tone: 'need' };
      return { text: '뚜껑 덮는 중', tone: 'busy' };
    case 'side1':
      return { text: '굽는 중 · 눌러서 뒤집기', tone: 'bake' };
    case 'flip':
    case 'side2':
      return { text: '2면 굽는 중 · 눌러서 꺼내기', tone: 'bake' };
    case 'done':
      return { text: '눌러서 꺼내기', tone: 'ready' };
  }
}

/** 하판이 끝났고 속재료를 기다리는 금형인지 (속재료 통 강조용) */
export function panWaitsFilling(pan: PanState, fill: Fill): boolean {
  if (pan.holding != null) return false;
  if (pan.phase === 'filling') return pan.fillingG <= 0 && fill.filling <= 0;
  if (pan.phase === 'base') return fill.base >= 1;
  return false;
}

/** 금형 판 + 공동 (하판, 손잡이 없음) */
function MoldPlate() {
  return (
    <>
      <rect x="4" y="6" width="140" height="96" rx="16" fill="#3e3532" stroke="#241d1b" strokeWidth="3" />
      <rect x="8" y="10" width="132" height="88" rx="13" fill="none" stroke="#5a4e4a" strokeWidth="2" />
      <path d={FISH_PATH} transform={`translate(${FX} ${FY})`} fill="#2a2321" stroke="#1b1514" strokeWidth="2" />
    </>
  );
}

/** 현재 단계에서 쓸 수 없는 금형 칸 (확장 시 사용) — 작업대가 비어 보이지 않게 채운다 */
export function LockedPan() {
  return (
    <div className="pan locked" aria-label="확장 시 사용할 금형 자리">
      <svg viewBox="0 0 160 108" className="pan-svg" aria-hidden>
        <MoldPlate />
        <rect x="4" y="6" width="140" height="96" rx="16" fill="#4a403c" stroke="#241d1b" strokeWidth="3" />
        <path d={FISH_PATH} transform={`translate(${FX} ${FY})`} fill="#3a312e" stroke="#2a2220" strokeWidth="2" />
        <rect x="143" y="30" width="10" height="48" rx="4" fill="#2c2422" />
      </svg>
      <span className="pan-locked-label">확장 시 사용</span>
    </div>
  );
}

export const Pan = memo(function Pan({ id }: { id: number }) {
  // 셀렉터가 새 객체를 반환하므로 상태 전체를 구독하고 렌더 중 계산한다(스냅샷 캐시 문제 방지).
  const s = useGame((st) => st);
  const pan = s.pans[id];
  const fill = selectors.panFill(s, id);
  const bake = selectors.panBake(s, id);
  const disabled = s.special.status === 'dialogue';
  const down = useRef<{ id: number; x: number; y: number } | null>(null);

  if (!pan) return null;
  const recipe = pan.recipeId ? recipeOf(pan.recipeId) : null;
  const selRecipe = s.selected && s.selected !== 'batter' ? recipeName(s.selected) : null;
  const status = panStatus(pan, fill, selRecipe);
  const lidClosed = pan.phase === 'side1' || pan.phase === 'side2' || pan.phase === 'flip' || pan.phase === 'done';
  const pouring = pan.holding != null;

  const tap = () => {
    if (disabled) return;
    gameStore.dispatch({ type: 'TAP_PAN', panId: id });
  };

  // 탭 판정: pointerdown 위치 기록 → 같은 포인터의 pointerup 이 허용 범위 안이면 탭. cancel/이탈 시 취소.
  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (disabled || e.button > 0) return;
    down.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* 일부 환경에서 캡처 실패 무시 */
    }
  };
  const onUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = down.current;
    down.current = null;
    if (!d || d.id !== e.pointerId) return;
    const r = e.currentTarget.getBoundingClientRect();
    // 화면 px → 논리 px (스테이지 scale 보정)
    const scale = r.width / Math.max(1, e.currentTarget.offsetWidth);
    const moved = Math.hypot(e.clientX - d.x, e.clientY - d.y) / Math.max(0.01, scale);
    const inside = e.clientX >= r.left - 8 && e.clientX <= r.right + 8 && e.clientY >= r.top - 8 && e.clientY <= r.bottom + 8;
    if (moved <= TAP_SLOP_PX && inside) tap();
  };
  const onCancel = () => {
    down.current = null;
  };
  const onKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (!e.repeat) tap();
    }
  };

  const maxR = 60;
  const basePaths = batterBlobPaths(pan.shapeSeed, fill.base, FCX, FCY, maxR);
  const coverPaths = batterBlobPaths(pan.shapeSeed + 101, fill.cover, FCX + 2, FCY, maxR);
  const clipId = `pan-clip-${id}`;
  const fillClipId = `pan-fill-${id}`;
  const fillW = 96 * fill.filling;

  return (
    <div className={`pan tone-${status.tone} ${pouring ? 'pouring' : ''} ${lidClosed ? 'baking' : ''} ${disabled ? 'disabled' : ''}`}>
      <div
        className="pan-hit"
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-disabled={disabled}
        aria-label={`금형 ${id + 1}: ${status.text}`}
        onPointerDown={onDown}
        onPointerUp={onUp}
        onPointerCancel={onCancel}
        onLostPointerCapture={onCancel}
        onKeyDown={onKey}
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
          <MoldPlate />
          <g clipPath={`url(#${clipId})`}>
            {basePaths.map((d, i) => (
              <path key={`b${i}`} d={d} fill="#f2d7a0" stroke="#e2bd7c" strokeWidth="1.2" />
            ))}
            {fill.filling > 0 && recipe && (
              <g clipPath={`url(#${fillClipId})`}>
                {/* 속재료: 금형 중앙부 반죽 위 불규칙 덩어리(SVG), 좌→우 reveal */}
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
            <div className="bake-marker" style={{ left: `${Math.min(1, bake.progress) * 100}%` }} />
          </div>
        )}
        {bake && <span className={`bake-label q-${bake.quality}`}>{QUALITY_LABEL[bake.quality]}</span>}
        {recipe && <span className="pan-recipe">{recipe.name}</span>}
        <span className={`pan-status tone-${status.tone}`}>{status.text}</span>
      </div>
    </div>
  );
});
