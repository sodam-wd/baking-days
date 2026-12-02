import { useState, type CSSProperties, type ReactNode } from 'react';

/** 이미지 로드 실패 시 fallback(SVG/CSS)을 그린다. 에셋 교체/누락에 대비. */
export function SafeImg(props: {
  src: string;
  alt: string;
  className?: string;
  style?: CSSProperties;
  fallback?: ReactNode;
  fit?: 'contain' | 'cover';
}) {
  const [failed, setFailed] = useState<string | null>(null);
  if (failed === props.src) {
    return (
      <div className={`safeimg-fallback ${props.className ?? ''}`} style={props.style} role="img" aria-label={props.alt}>
        {props.fallback ?? <span className="safeimg-fallback-text">{props.alt}</span>}
      </div>
    );
  }
  return (
    <img
      src={props.src}
      alt={props.alt}
      draggable={false}
      className={props.className}
      style={{ objectFit: props.fit ?? 'contain', ...props.style }}
      onError={() => setFailed(props.src)}
    />
  );
}

/** 기본 손님 실루엣 fallback */
export function PersonFallback({ color = '#C9A78F' }: { color?: string }) {
  return (
    <svg viewBox="0 0 100 130" width="100%" height="100%" aria-hidden>
      <circle cx="50" cy="38" r="24" fill="#F6D9C1" stroke="#795047" strokeWidth="3" />
      <path d="M14 128 Q16 72 50 70 Q84 72 86 128 Z" fill={color} stroke="#795047" strokeWidth="3" />
      <circle cx="42" cy="38" r="3" fill="#5a3a30" />
      <circle cx="58" cy="38" r="3" fill="#5a3a30" />
      <path d="M43 49 Q50 54 57 49" stroke="#5a3a30" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    </svg>
  );
}

/** 붕어빵 실루엣 SVG path (가로 120 × 세로 80 기준). 금형/완성품 fallback 공용 */
export const FISH_PATH =
  'M8 40 C8 22 26 8 52 8 C74 8 88 18 96 28 L114 12 C118 22 118 30 110 40 C118 50 118 58 114 68 L96 52 C88 62 74 72 52 72 C26 72 8 58 8 40 Z';

export function FishFallback({ color = '#E9B567' }: { color?: string }) {
  return (
    <svg viewBox="0 0 120 80" width="100%" height="100%" aria-hidden>
      <path d={FISH_PATH} fill={color} stroke="#795047" strokeWidth="3" />
      <circle cx="30" cy="34" r="4" fill="#795047" />
      <path d="M56 24 Q64 40 56 56 M68 24 Q76 40 68 56 M80 28 Q86 40 80 52" stroke="#795047" strokeWidth="2" fill="none" opacity="0.6" />
    </svg>
  );
}
