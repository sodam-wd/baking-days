import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';

/** 이미지 로드 실패 시 fallback(SVG/CSS)을 그린다. 에셋 교체/누락에 대비. */
export function SafeImg(props: {
  src: string;
  alt: string;
  className?: string;
  style?: CSSProperties;
  fallback?: ReactNode;
  fit?: 'contain' | 'cover' | 'fill';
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

/** 투명 여백 bbox 캐시 (src → 0~1 비율) */
type Box = { x: number; y: number; w: number; h: number };
const trimCache = new Map<string, Box | null>();

function measureTrim(img: HTMLImageElement): Box | null {
  try {
    const W = Math.min(256, img.naturalWidth);
    const H = Math.max(1, Math.round((img.naturalHeight / img.naturalWidth) * W));
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, W, H);
    const d = ctx.getImageData(0, 0, W, H).data;
    const cols = new Array<number>(W).fill(0);
    const rows = new Array<number>(H).fill(0);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (d[(y * W + x) * 4 + 3] > 140) {
          cols[x]++;
          rows[y]++;
        }
      }
    }
    // 셀 경계 잔여물(얇은 선/점)은 무시: 열/행의 불투명 픽셀이 일정 비율 이상인 범위만 사용
    const colMin = H * 0.06;
    const rowMin = W * 0.06;
    let x0 = cols.findIndex((v) => v > colMin);
    let x1 = W - 1 - [...cols].reverse().findIndex((v) => v > colMin);
    let y0 = rows.findIndex((v) => v > rowMin);
    let y1 = H - 1 - [...rows].reverse().findIndex((v) => v > rowMin);
    if (x0 < 0 || y0 < 0 || x1 <= x0 || y1 <= y0) return null;
    x0 = Math.max(0, x0 - 1);
    y0 = Math.max(0, y0 - 1);
    x1 = Math.min(W - 1, x1 + 1);
    y1 = Math.min(H - 1, y1 + 1);
    return { x: x0 / W, y: y0 / H, w: (x1 - x0 + 1) / W, h: (y1 - y0 + 1) / H };
  } catch {
    return null;
  }
}

/**
 * 투명 여백을 잘라 칸을 채우는 이미지 (임시 분리본의 여백/비율 불균일 보정, 표시 전용).
 * 같은 이름의 정식 PNG로 교체되면 그대로 칸을 채운다.
 */
export function TrimmedImg({ src, className, fallback }: { src: string; className?: string; fallback?: ReactNode }) {
  const [box, setBox] = useState<Box | null | undefined>(() => trimCache.get(src));
  const [failed, setFailed] = useState<string | null>(null);
  useEffect(() => {
    setBox(trimCache.get(src));
  }, [src]);
  if (failed === src) return <div className={`safeimg-fallback ${className ?? ''}`}>{fallback}</div>;
  const style: CSSProperties = box
    ? {
        position: 'absolute',
        objectFit: 'fill',
        width: `${100 / box.w}%`,
        height: `${100 / box.h}%`,
        left: `${(-box.x / box.w) * 100}%`,
        top: `${(-box.y / box.h) * 100}%`,
        maxWidth: 'none',
      }
    : { objectFit: 'contain', visibility: box === undefined ? 'hidden' : 'visible' };
  return (
    <img
      src={src}
      alt=""
      draggable={false}
      className={className}
      style={style}
      onLoad={(e) => {
        if (!trimCache.has(src)) trimCache.set(src, measureTrim(e.currentTarget));
        setBox(trimCache.get(src) ?? null);
      }}
      onError={() => setFailed(src)}
    />
  );
}
