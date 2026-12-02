/**
 * 가게 외관 5단계 (정면 단면) — 디자인 보드의 'LV.1 골목길 노점 → LV.5 프리미엄 붕어빵 전문점'을 참고한 SVG.
 * 신규 이미지 대신 코드로 그린 임시 그래픽(추후 PNG로 교체 가능).
 */
import type { Stage } from '../contracts/types';
import { FISH_PATH } from './SafeImg';
import { CONFIG } from '../data';

const INK = '#5d3b2f';

function Awning({ x, y, w, h, colors, stripes }: { x: number; y: number; w: number; h: number; colors: [string, string]; stripes: number }) {
  const sw = w / stripes;
  const scallop = Array.from({ length: stripes }, (_, i) => {
    const sx = x + i * sw;
    return `Q${sx + sw / 2} ${y + h + sw * 0.45} ${sx + sw} ${y + h}`;
  }).join(' ');
  return (
    <g>
      {Array.from({ length: stripes }, (_, i) => (
        <rect key={i} x={x + i * sw} y={y} width={sw + 0.5} height={h} fill={colors[i % 2]} />
      ))}
      <path d={`M${x} ${y + h} ${scallop} L${x + w} ${y + h} Z`} fill={colors[0]} opacity="0.95" />
      <path d={`M${x} ${y + h} ${scallop}`} fill="none" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <rect x={x} y={y} width={w} height={h} fill="none" stroke={INK} strokeWidth="3" rx="3" />
    </g>
  );
}

/** 가게 이름 간판 (D108). 긴 이름은 폭에 맞춰 글자 간격/폭을 줄인다. */
function NamePlate({ cx, cy, name, maxW, dark, size = 15 }: { cx: number; cy: number; name: string; maxW: number; dark?: boolean; size?: number }) {
  const est = Array.from(name).length * size * 0.95 + 20;
  const w = Math.min(maxW, Math.max(70, est));
  const fit = est > maxW;
  const h = size + 11;
  return (
    <g>
      <rect x={cx - w / 2} y={cy - h / 2} width={w} height={h} rx="5" fill={dark ? '#6b4433' : '#FFF3DF'} stroke={INK} strokeWidth="2.5" />
      <text
        x={cx}
        y={cy + size * 0.36}
        textAnchor="middle"
        fontSize={size}
        fontWeight="800"
        fill={dark ? '#ffe9bf' : INK}
        {...(fit ? { textLength: w - 16, lengthAdjust: 'spacingAndGlyphs' } : {})}
      >
        {name}
      </text>
    </g>
  );
}

function FishSign({ cx, cy, s, gold }: { cx: number; cy: number; s: number; gold?: boolean }) {
  return (
    <g transform={`translate(${cx - 60 * s} ${cy - 40 * s}) scale(${s})`}>
      <path d={FISH_PATH} fill={gold ? '#f2c66d' : '#E9B567'} stroke={INK} strokeWidth={4 / Math.max(s, 0.5)} />
      <circle cx="30" cy="34" r="5" fill={INK} />
      <path d="M56 22 Q66 40 56 58 M70 22 Q80 40 70 58 M84 27 Q91 40 84 53" stroke={INK} strokeWidth="3" fill="none" opacity="0.55" />
      {gold && <path d="M20 20 l4 -8 l4 8 l8 1 l-6 6 l2 8 l-8 -4 l-8 4 l2 -8 l-6 -6 z" fill="#fff6d8" opacity="0.9" transform="translate(70 -18) scale(0.6)" />}
    </g>
  );
}

function Plant({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-14 0 L14 0 L10 24 L-10 24 Z" fill="#c9774f" stroke={INK} strokeWidth="2.5" />
      <ellipse cx="-8" cy="-10" rx="10" ry="14" fill="#7f9a6f" stroke={INK} strokeWidth="2" />
      <ellipse cx="8" cy="-12" rx="10" ry="15" fill="#A4B39A" stroke={INK} strokeWidth="2" />
      <ellipse cx="0" cy="-22" rx="9" ry="13" fill="#8faa7f" stroke={INK} strokeWidth="2" />
    </g>
  );
}

function Lantern({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <line x1={x} y1={y - 16} x2={x} y2={y} stroke={INK} strokeWidth="2" />
      <circle cx={x} cy={y + 12} r="22" fill="#ffd27a" opacity="0.25" />
      <ellipse cx={x} cy={y + 12} rx="10" ry="13" fill="#ffcf6b" stroke={INK} strokeWidth="2.5" />
    </g>
  );
}

function StringLights({ x1, x2, y }: { x1: number; x2: number; y: number }) {
  const n = Math.floor((x2 - x1) / 26);
  return (
    <g>
      <path d={`M${x1} ${y} Q${(x1 + x2) / 2} ${y + 22} ${x2} ${y}`} stroke={INK} strokeWidth="1.8" fill="none" />
      {Array.from({ length: n + 1 }, (_, i) => {
        const t = i / n;
        const px = x1 + (x2 - x1) * t;
        const py = y + 2 * t * (1 - t) * 22 + 4;
        return <circle key={i} cx={px} cy={py} r="4" fill={i % 2 ? '#ffe39a' : '#ffd0a0'} stroke={INK} strokeWidth="1" />;
      })}
    </g>
  );
}

/** 단면 내부: 뒷벽 선반, 카운터, 붕어빵 틀, 따뜻한 조명 */
function Interior({ x, y, w, h, rich }: { x: number; y: number; w: number; h: number; rich: number }) {
  const shelves = Math.min(3, rich);
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill="#f7d9a5" />
      <rect x={x} y={y} width={w} height={h} fill="url(#warmGlow)" />
      {Array.from({ length: shelves }, (_, i) => (
        <g key={i}>
          <rect x={x + 12} y={y + 18 + i * 26} width={w * 0.38} height="5" fill="#a87652" stroke={INK} strokeWidth="1.5" />
          {Array.from({ length: 4 }, (_, j) => (
            <rect key={j} x={x + 16 + j * (w * 0.09)} y={y + 6 + i * 26} width={w * 0.06} height="12" rx="2"
              fill={['#e8c27a', '#a85a4a', '#f2e6c8', '#9cae84'][(i + j) % 4]} stroke={INK} strokeWidth="1.2" />
          ))}
        </g>
      ))}
      {rich >= 2 && (
        <g>
          <rect x={x + w * 0.62} y={y + 14} width={w * 0.28} height={h * 0.38} fill="#fff3df" stroke={INK} strokeWidth="2" rx="3" />
          <text x={x + w * 0.76} y={y + 14 + h * 0.22} textAnchor="middle" fontSize="11" fill={INK} fontWeight="700">메뉴</text>
        </g>
      )}
      {/* 카운터 */}
      <rect x={x - 4} y={y + h * 0.62} width={w + 8} height={h * 0.38} fill="#b07a4f" stroke={INK} strokeWidth="3" />
      <rect x={x - 8} y={y + h * 0.58} width={w + 16} height={h * 0.07} fill="#d29c68" stroke={INK} strokeWidth="3" rx="2" />
      {/* 금형 */}
      <rect x={x + w * 0.12} y={y + h * 0.5} width={w * 0.32} height={h * 0.09} rx="4" fill="#3d3330" stroke={INK} strokeWidth="2" />
      {Array.from({ length: Math.min(4, 1 + rich) }, (_, i) => (
        <ellipse key={i} cx={x + w * 0.16 + i * (w * 0.07)} cy={y + h * 0.545} rx={w * 0.025} ry={h * 0.022} fill="#E9B567" />
      ))}
      {/* 금전등록기 */}
      {rich >= 2 && <rect x={x + w * 0.66} y={y + h * 0.46} width={w * 0.14} height={h * 0.12} rx="3" fill="#6f625c" stroke={INK} strokeWidth="2" />}
      {/* 김 */}
      <path d={`M${x + w * 0.2} ${y + h * 0.45} q-6 -10 0 -20 q6 -10 0 -20`} stroke="#fff" strokeWidth="3" fill="none" opacity="0.7" strokeLinecap="round" />
      <path d={`M${x + w * 0.32} ${y + h * 0.45} q-6 -10 0 -20 q6 -10 0 -20`} stroke="#fff" strokeWidth="3" fill="none" opacity="0.6" strokeLinecap="round" />
    </g>
  );
}

function Window({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill="#ffe0a3" stroke={INK} strokeWidth="3" rx="3" />
      <rect x={x} y={y} width={w} height={h} fill="url(#warmGlow)" />
      <line x1={x + w / 2} y1={y} x2={x + w / 2} y2={y + h} stroke={INK} strokeWidth="2.5" />
      <line x1={x} y1={y + h / 2} x2={x + w} y2={y + h / 2} stroke={INK} strokeWidth="2.5" />
    </g>
  );
}

function Door({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill="#8a5a3c" stroke={INK} strokeWidth="3" rx="3" />
      <rect x={x + 6} y={y + 8} width={w - 12} height={h * 0.45} fill="#ffe0a3" stroke={INK} strokeWidth="2" />
      <circle cx={x + w - 9} cy={y + h * 0.62} r="3" fill="#E9B567" stroke={INK} strokeWidth="1.5" />
    </g>
  );
}

function Roof({ x, y, w, h, color }: { x: number; y: number; w: number; h: number; color: string }) {
  return (
    <g>
      <path d={`M${x - 14} ${y + h} L${x + 18} ${y} L${x + w - 18} ${y} L${x + w + 14} ${y + h} Z`} fill={color} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      {Array.from({ length: 3 }, (_, i) => (
        <line key={i} x1={x - 6 + i * 2} y1={y + ((i + 1) * h) / 4} x2={x + w + 6 - i * 2} y2={y + ((i + 1) * h) / 4} stroke={INK} strokeWidth="1.5" opacity="0.5" />
      ))}
    </g>
  );
}

function Sky() {
  return (
    <g>
      <rect width="600" height="420" fill="url(#sky)" />
      {[[40, 200, 70, 180], [110, 230, 50, 150], [480, 210, 60, 170], [530, 180, 70, 200]].map(([x, y, w, h], i) => (
        <rect key={i} x={x} y={y} width={w} height={h} fill="#8c6f73" opacity="0.35" />
      ))}
      {Array.from({ length: 30 }, (_, i) => (
        <circle key={i} cx={(i * 197 + 31) % 600} cy={(i * i * 37 + i * 61) % 330} r={1.5 + (i % 3)} fill="#fff" opacity="0.7" />
      ))}
      <path d="M0 380 Q150 368 300 378 T600 374 L600 420 L0 420 Z" fill="#f6f1ea" stroke="#d9cfc4" strokeWidth="2" />
    </g>
  );
}

function Lv1({ name }: { name: string }) {
  return (
    <g>
      <line x1="200" y1="190" x2="200" y2="300" stroke={INK} strokeWidth="5" />
      <line x1="400" y1="190" x2="400" y2="300" stroke={INK} strokeWidth="5" />
      <Awning x={180} y={172} w={240} h={34} colors={['#d9644f', '#FFF3DF']} stripes={8} />
      <Interior x={205} y={222} w={190} h={110} rich={0} />
      <rect x="195" y="300" width="210" height="62" fill="#a8744c" stroke={INK} strokeWidth="3" rx="3" />
      <line x1="195" y1="330" x2="405" y2="330" stroke={INK} strokeWidth="1.5" opacity="0.5" />
      <circle cx="225" cy="368" r="14" fill="#6f625c" stroke={INK} strokeWidth="3" />
      <circle cx="375" cy="368" r="14" fill="#6f625c" stroke={INK} strokeWidth="3" />
      <NamePlate cx={300} cy={320} name={name} maxW={196} size={14} />
      <Lantern x={208} y={212} />
    </g>
  );
}

function Lv2({ name }: { name: string }) {
  return (
    <g>
      <line x1="150" y1="200" x2="150" y2="370" stroke={INK} strokeWidth="6" />
      <line x1="450" y1="200" x2="450" y2="370" stroke={INK} strokeWidth="6" />
      <path d="M120 210 L300 120 L480 210 Z" fill="#d0533f" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      {Array.from({ length: 6 }, (_, i) => (
        <path key={i} d={`M${120 + i * 60} 210 L300 120 L${150 + i * 60} 210 Z`} fill="#FFF3DF" opacity={i % 2 ? 0 : 1} />
      ))}
      <path d="M120 210 L300 120 L480 210 Z" fill="none" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <Awning x={120} y={206} w={360} h={26} colors={['#d0533f', '#FFF3DF']} stripes={12} />
      <Interior x={170} y={240} w={260} h={110} rich={1} />
      <rect x="152" y="240" width="40" height="125" fill="#cfe3ef" opacity="0.45" stroke={INK} strokeWidth="1.5" />
      <rect x="408" y="240" width="40" height="125" fill="#cfe3ef" opacity="0.45" stroke={INK} strokeWidth="1.5" />
      <rect x="160" y="318" width="280" height="50" fill="#a8744c" stroke={INK} strokeWidth="3" rx="3" />
      <NamePlate cx={300} cy={343} name={name} maxW={262} dark size={16} />
      <Lantern x={170} y={232} />
      <Lantern x={430} y={232} />
    </g>
  );
}

function Lv3({ name }: { name: string }) {
  return (
    <g>
      <rect x="150" y="140" width="300" height="236" fill="#c99872" stroke={INK} strokeWidth="3" />
      <Roof x={150} y={96} w={300} h={48} color="#5b4a48" />
      <FishSign cx={300} cy={80} s={0.55} />
      <NamePlate cx={300} cy={157} name={name} maxW={270} />
      <Awning x={150} y={170} w={300} h={30} colors={['#c9573f', '#F7E3C3']} stripes={10} />
      <Interior x={166} y={214} w={190} h={150} rich={2} />
      <Door x={372} y={240} w={62} h={134} />
      <Plant x={140} y={352} s={0.9} />
    </g>
  );
}

function Lv4({ name }: { name: string }) {
  return (
    <g>
      <rect x="110" y="130" width="380" height="246" fill="#d2a27a" stroke={INK} strokeWidth="3" />
      <Roof x={110} y={84} w={380} h={50} color="#5e4a46" />
      <FishSign cx={300} cy={64} s={0.75} />
      <NamePlate cx={300} cy={147} name={name} maxW={340} dark size={16} />
      <Awning x={110} y={160} w={380} h={32} colors={['#e0894a', '#FFF3DF']} stripes={12} />
      <StringLights x1={110} x2={490} y={198} />
      <Window x={124} y={222} w={70} h={80} />
      <Interior x={206} y={214} w={190} h={150} rich={3} />
      <Door x={410} y={236} w={64} h={138} />
      <Plant x={128} y={352} />
      <Plant x={190} y={354} s={0.8} />
      <Lantern x={404} y={210} />
    </g>
  );
}

function Lv5({ name }: { name: string }) {
  return (
    <g>
      <rect x="80" y="150" width="440" height="226" fill="#ddb086" stroke={INK} strokeWidth="3" />
      <rect x="110" y="86" width="380" height="70" fill="#cf9f78" stroke={INK} strokeWidth="3" />
      <Window x={130} y={100} w={60} h={46} />
      <Window x={410} y={100} w={60} h={46} />
      <Roof x={110} y={50} w={380} h={40} color="#5a4643" />
      <FishSign cx={300} cy={112} s={0.95} gold />
      <NamePlate cx={300} cy={160} name={name} maxW={210} dark size={15} />
      <Awning x={80} y={168} w={440} h={34} colors={['#E9B567', '#FFF3DF']} stripes={14} />
      <StringLights x1={80} x2={520} y={208} />
      <Window x={94} y={232} w={76} h={84} />
      <Interior x={182} y={224} w={236} h={142} rich={4} />
      <Door x={430} y={236} w={74} h={138} />
      <Plant x={92} y={352} />
      <Plant x={150} y={354} s={0.85} />
      <Plant x={530} y={352} />
      <Lantern x={176} y={220} />
      <Lantern x={424} y={220} />
    </g>
  );
}

export function ShopFront({ stage, className, name }: { stage: Stage; className?: string; name?: string }) {
  const shopName = (name ?? '').trim() || CONFIG.defaultShopName || '우리 붕어빵';
  const Body = [Lv1, Lv2, Lv3, Lv4, Lv5][stage - 1] ?? Lv1;
  return (
    <svg viewBox="0 0 600 420" preserveAspectRatio="xMidYMid slice" className={className} role="img" aria-label={`가게 외관 ${stage}단계`}>
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6d5a7a" />
          <stop offset="0.6" stopColor="#d9a08a" />
          <stop offset="1" stopColor="#f5d6b0" />
        </linearGradient>
        <radialGradient id="warmGlow" cx="0.5" cy="0.4" r="0.7">
          <stop offset="0" stopColor="#fff2c4" stopOpacity="0.8" />
          <stop offset="1" stopColor="#e8a85c" stopOpacity="0.15" />
        </radialGradient>
      </defs>
      <Sky />
      <Body name={shopName} />
    </svg>
  );
}
