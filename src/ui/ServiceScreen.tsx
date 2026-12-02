/**
 * 영업 화면 (1인칭, 한 화면 조리·판매, 작업대 전환 없음 D038–049).
 * D105/D106: 풀블리드. 네모 패널 없이 나무 카운터 위에 속재료 통 2줄×5, 큰 불판(금형 2줄×4), 우측 트레이, 좌측 봉투.
 * 최대 구성(금형 8, 속재료 10) 기준 고정 크기. 잠긴 칸도 채워서 작업대가 항상 꽉 차 보인다.
 * 상단 손님 영역은 D041(좌측 대기열 / 가운데 정면 손님 / 우측 주문 말풍선) 유지.
 */
import { useState, type CSSProperties } from 'react';
import type { CustomerInstance, GameState, RecipeId, Stage } from '../contracts/types';
import { RECIPE_IDS } from '../contracts/types';
import { gameStore, selectors, useGame } from '../game';
import { CONFIG, EVENTS, MAIN_CUSTOMERS, ORDER_PHRASES, RECIPES, SMALL_TALKS, STAGES } from '../data';
import {
  SERVICE_BACKGROUND, bagImage, cookingImage, menuImage, orderingImage, queueImage, stockImage, toolImage,
} from '../assets/manifest';
import { SafeImg, PersonFallback, FishFallback, TrimmedImg } from './SafeImg';
import { LockedPan, Pan, panWaitsFilling } from './Pan';
import { ConfirmDialog, Icon, displayShopName, formatClock, grams, recipeName, recipeOf, won } from './common';
import { SERVICE_LAYOUT as L, SERVICE_THEME, PERSON_COLORS, PLANT_SPOTS, CUSTOMER_CLIP_H, type Rect } from './layout';
import { DialogueOverlay, SpecialBanner } from './DialogueOverlay';

const box = (r: Rect): CSSProperties => ({ left: r.x, top: r.y, width: r.w, height: r.h });

function hashStr(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function pick(list: string[], key: string): string {
  return list.length ? list[hashStr(key) % list.length] : '';
}

function fillTemplate(t: string, menu: string, qty: number | string = ''): string {
  return t.replace(/\{menu\}/g, menu).replace(/\{qty\}/g, String(qty));
}

export function ServiceScreen() {
  const s = useGame((st) => st);
  const [confirmClose, setConfirmClose] = useState(false);
  const inDialogue = s.special.status === 'dialogue';
  const dim = inDialogue ? 'dimmed' : '';

  return (
    <div className={`screen service-screen stage-${s.stage}`}>
      <ServiceBackdrop stage={s.stage} shopName={s.shopName} />
      {/* 나무 카운터: 손님(대기열/정면) 아랫부분을 가리고 그 위에 작업대 물건이 바로 놓인다 */}
      <div
        className="counter-top"
        aria-hidden
        style={{
          ['--counter' as string]: SERVICE_THEME[s.stage].counter,
          ['--counter-edge' as string]: SERVICE_THEME[s.stage].counterEdge,
          ['--counter-y' as string]: `${L.counterTop}px`,
        }}
      />
      {/* 좌측 가장자리 그룹 */}
      <div className="edge-left">
        <QueueView s={s} />
        <div className={`bench-part ${dim}`}>
          <Bags s={s} />
          <BatterPot s={s} />
        </div>
      </div>
      {/* 가운데 1280×720 설계 박스 (아래 정렬) */}
      <div className="design-box">
        {!inDialogue && <OrderingView s={s} />}
        <div className={`bench-part ${dim}`}>
          <Tubs s={s} />
          <Griddle s={s} />
        </div>
      </div>
      {/* 우측 가장자리 그룹 */}
      <div className="edge-right">
        {!inDialogue && <OrderBubble s={s} />}
        <div className={`bench-part ${dim}`}>
          <MenuBoard s={s} />
          <Tray s={s} />
        </div>
      </div>
      <Hud s={s} onCloseEarly={() => setConfirmClose(true)} />
      <SubHud s={s} />
      {inDialogue && <DialogueOverlay />}
      {confirmClose && (
        <ConfirmDialog
          title="오늘 영업을 일찍 마칠까요?"
          confirmText="조기 마감"
          onCancel={() => setConfirmClose(false)}
          onConfirm={() => {
            setConfirmClose(false);
            gameStore.dispatch({ type: 'CLOSE_EARLY' });
          }}
        >
          새 손님은 더 이상 받지 않고, 지금 기다리는 손님까지만 응대한 뒤 정산합니다.
        </ConfirmDialog>
      )}
    </div>
  );
}

/** 단계별 배경 레이어: 창밖 거리/벽/차양/간판(가게 이름)/조명/장식 + 나무 카운터. 스테이지 전체를 덮는다. */
function ServiceBackdrop({ stage, shopName }: { stage: Stage; shopName: string }) {
  const t = SERVICE_THEME[stage];
  return (
    <div className="service-backdrop" aria-hidden>
      {/* 기존 불완전 배경(목업)은 맨 뒤 바탕으로만 두고, 창/카운터 레이어가 그 위를 덮는다 */}
      <SafeImg src={SERVICE_BACKGROUND} alt="" className="service-bg-img" fit="cover" fallback={<div className="service-bg-fallback" />} />
      <div className="window-panel" style={{ ['--wall' as string]: t.wall }}>
        <div className="window-glass" style={{ opacity: 0.9 - t.light * 0.2 }}>
          <div className="street-far" />
          <div className="snow" />
        </div>
        <div className="window-light" style={{ opacity: t.light }} />
        <div className="window-frame" />
      </div>
      <div className="service-awning" style={{ background: `repeating-linear-gradient(90deg, ${t.awning[0]} 0 44px, ${t.awning[1]} 44px 88px)` }} />
      {t.stringLights && (
        <div className="string-lights">
          {Array.from({ length: 32 }, (_, i) => (
            <span key={i} style={{ left: `${(i + 0.5) * (100 / 32)}%`, top: 4 + Math.sin((i / 31) * Math.PI) * 10 }} />
          ))}
        </div>
      )}
      <div className="plants-box">
        {Array.from({ length: t.plants }, (_, i) => (
          <div key={i} className="deco-plant" style={{ left: PLANT_SPOTS[i].x, top: PLANT_SPOTS[i].y }}>
            <svg viewBox="0 0 40 60" width="40" height="60"><path d="M8 40 L32 40 L29 58 L11 58 Z" fill="#c9774f" stroke="#5d3b2f" strokeWidth="2" /><ellipse cx="14" cy="28" rx="8" ry="13" fill="#7f9a6f" stroke="#5d3b2f" strokeWidth="1.5" /><ellipse cx="26" cy="26" rx="8" ry="14" fill="#A4B39A" stroke="#5d3b2f" strokeWidth="1.5" /></svg>
          </div>
        ))}
      </div>
      <div className="service-sign">
        <svg viewBox="0 0 120 80" width="28" height="19" aria-hidden><path d="M8 40 C8 22 26 8 52 8 C74 8 88 18 96 28 L114 12 C118 22 118 30 110 40 C118 50 118 58 114 68 L96 52 C88 62 74 72 52 72 C26 72 8 58 8 40 Z" fill="#E9B567" stroke="#5d3b2f" strokeWidth="8" /></svg>
        <span className="sign-name">{displayShopName(shopName)}</span>
        <span className="sign-sub">{t.signText}</span>
      </div>
    </div>
  );
}

/** HUD: 가장자리 칩 (일차·단계 / 시간·돈·조기 마감). 가게 이름은 가운데 간판. */
function Hud({ s, onCloseEarly }: { s: GameState; onCloseEarly: () => void }) {
  const stageDef = STAGES.find((d) => d.stage === s.stage);
  const remaining = selectors.remainingMs(s);
  return (
    <>
      <div className="hud hud-left">
        <span className="chip"><Icon name="calendar" /> {s.day}일차</span>
        <span className="chip chip-stage">{stageDef?.name ?? `LV.${s.stage}`}</span>
      </div>
      <div className="hud hud-right">
        <span className={`chip chip-time ${remaining < 15000 ? 'urgent' : ''}`} aria-label="남은 영업 시간"><Icon name="clock" /> {formatClock(remaining)}</span>
        <span className="chip" aria-label="보유 자금"><Icon name="coin" /> {won(s.cash)}</span>
        <button className="btn btn-small" onClick={onCloseEarly} disabled={!s.acceptingCustomers}>조기 마감</button>
      </div>
    </>
  );
}

/** HUD 아래: 대기 인원, 유입 정지 사유(마감/대화 대기 구분), 이벤트 */
function SubHud({ s }: { s: GameState }) {
  const queue = selectors.queueCustomers(s);
  const closing = s.today.closedEarly || s.clock >= s.dayEndClock;
  let text: string | null = null;
  if (closing) text = '마감 중 · 남은 손님만 응대';
  else if (s.special.status === 'dialogue') text = '대화 중 · 영업 잠시 멈춤';
  const events = s.events.map((e) => EVENTS.find((d) => d.kind === e.kind)?.title).filter(Boolean) as string[];
  return (
    <div className="sub-hud">
      <span className="chip chip-queue">대기 {queue.length}명</span>
      {text && <span className={`chip status-badge ${closing ? 'chip-warn' : 'chip-talk'}`} role="status">{text}</span>}
      {!closing && <SpecialBanner />}
      {events.map((t) => (
        <span key={t} className="chip chip-event"><Icon name="star" size={16} /> {t}</span>
      ))}
    </div>
  );
}

function patienceLeft(s: GameState, c: CustomerInstance): number {
  return Math.max(0, Math.min(1, 1 - (s.clock - c.arrivedClock) / Math.max(1, c.patienceMs)));
}

function personColor(c: CustomerInstance) {
  return PERSON_COLORS[hashStr(c.uid) % PERSON_COLORS.length];
}

function QueueView({ s }: { s: GameState }) {
  const queue = selectors.queueCustomers(s);
  const cap = STAGES.find((d) => d.stage === s.stage)?.queueCapacity ?? 6;
  const shown = queue.slice(0, Math.max(cap, 1));
  return (
    <div className="queue" style={box(L.queue)} aria-label={`대기 손님 ${queue.length}명`}>
      {shown.map((c, i) => {
        const p = patienceLeft(s, c);
        return (
          <div key={c.uid} className="queue-person" style={{ zIndex: 20 - i }}>
            <div className={`patience mini ${p < 0.3 ? 'low' : ''}`}><div style={{ width: `${p * 100}%` }} /></div>
            <SafeImg src={queueImage(c.sprite)} alt={c.kind === 'main' ? mainName(c) : '손님'} className="queue-img" fallback={<PersonFallback color={personColor(c)} />} />
          </div>
        );
      })}
      {queue.length > shown.length && <span className="queue-more">+{queue.length - shown.length}</span>}
    </div>
  );
}

function mainName(c: CustomerInstance): string {
  if (!c.mainId) return '손님';
  return MAIN_CUSTOMERS.find((m) => m.id === c.mainId)?.name ?? '단골 손님';
}

/** 중앙 큰 정면 주문 손님. 주문 중 손님이 없으면 방금 떠나는 손님을 잠시 보여준다. */
function currentFront(s: GameState): CustomerInstance | null {
  const o = selectors.orderingCustomer(s);
  if (o) return o;
  const leaving = s.customers.filter((c) => c.status === 'leaving');
  return leaving.length ? leaving[leaving.length - 1] : null;
}

function OrderingView({ s }: { s: GameState }) {
  const c = currentFront(s);
  if (!c) {
    return (
      <div className="ordering empty" style={box(L.ordering)}>
        <span className="waiting-note">
          {s.today.closedEarly || s.clock >= s.dayEndClock ? '오늘 영업을 마무리하는 중…' : s.special.status !== 'none' ? '이야기를 기다리는 손님이 있어요…' : '손님을 기다리는 중…'}
        </span>
      </div>
    );
  }
  return (
    <div className={`ordering ${c.status === 'leaving' ? 'leaving' : ''}`} style={{ ...box(L.ordering), height: CUSTOMER_CLIP_H }} key={c.uid}>
      <SafeImg src={orderingImage(c.sprite, c.expression)} alt={c.kind === 'main' ? mainName(c) : '주문 손님'} className="ordering-img" style={{ height: L.ordering.h }} fallback={<PersonFallback color={personColor(c)} />} />
      {c.kind === 'main' && <span className="name-tag">{mainName(c)}</span>}
    </div>
  );
}

/** 우측 주문 말풍선 (박스 대신 말풍선 모양): 대사, 주문 메모, 포장해서 건네기·대체 추천·거절 */
function OrderBubble({ s }: { s: GameState }) {
  const c = currentFront(s);
  const [subFor, setSubFor] = useState<RecipeId | null>(null);
  const style: CSSProperties = { right: L.bubble.right, top: L.bubble.y, width: L.bubble.w, minHeight: L.bubble.h };
  if (!c) return null;
  const leaving = c.status === 'leaving';

  let speech: string;
  if (leaving) {
    if (c.result === 'sold') speech = c.pendingSpecialId ? pick(ORDER_PHRASES.requestTalk, c.uid) : pick(ORDER_PHRASES.thanks, c.uid);
    else if (c.result === 'timeout') speech = pick(ORDER_PHRASES.timeout, c.uid);
    else speech = pick(ORDER_PHRASES.rejectSub, c.uid);
  } else if (c.substitute?.state === 'accepted') {
    speech = fillTemplate(pick(ORDER_PHRASES.acceptSub, c.uid), recipeName(c.substitute.to));
  } else {
    const first = c.order[0];
    speech = first ? fillTemplate(pick(ORDER_PHRASES.order, c.uid), recipeName(first.recipeId), first.qty) : '';
    if (c.order.length > 1) speech = c.order.map((l) => `${recipeName(l.recipeId)} ${l.qty}개`).join(', ') + ' 주세요.';
  }
  const talk = !leaving && c.smallTalkId ? SMALL_TALKS.find((t) => t.id === c.smallTalkId) : null;
  const serve = selectors.canServe(s, c.uid);
  const p = patienceLeft(s, c);
  const unlocked = selectors.unlockedRecipes(s);

  return (
    <div className={`bubble ${leaving ? 'leaving' : ''}`} style={style}>
      <div className="bubble-speech">
        <p className="speech-main">{speech}</p>
        {talk && (
          <div className="smalltalk">
            {talk.lines.map((ln, i) => (
              <p key={i} className={`talk-${ln.speaker}`}>{ln.speaker === 'player' ? '나: ' : ''}{ln.text}</p>
            ))}
          </div>
        )}
      </div>
      {!leaving && (
        <>
          <div className="order-lines">
            {c.order.map((l) => {
              const soldOut = selectors.isSoldOut(s, l.recipeId);
              const have = s.tray.filter((t) => t.recipeId === l.recipeId).length;
              const r = recipeOf(l.recipeId);
              const ready = have >= l.qty;
              return (
                <div key={l.recipeId} className={`order-line ${soldOut ? 'soldout' : ''} ${ready ? 'ready' : ''}`}>
                  <SafeImg src={menuImage(l.recipeId)} alt={r?.displayName ?? l.recipeId} className="order-img" fallback={<FishFallback color={r?.color} />} />
                  <div className="order-text">
                    <strong>{r?.name ?? l.recipeId} ×{l.qty}</strong>
                    <span className="order-have">{ready ? '준비됨' : `트레이 ${Math.min(have, l.qty)}/${l.qty}`}</span>
                  </div>
                  {soldOut && <span className="badge badge-warn">품절</span>}
                  {soldOut && !c.substitute && (
                    <button className="btn btn-tiny" onClick={() => setSubFor(subFor === l.recipeId ? null : l.recipeId)}>대체 추천</button>
                  )}
                </div>
              );
            })}
          </div>
          {subFor && !c.substitute && (
            <div className="sub-picker" role="group" aria-label="대체 메뉴 선택">
              {unlocked
                .filter((r) => r.id !== subFor && !selectors.isSoldOut(s, r.id))
                .map((r) => (
                  <button
                    key={r.id}
                    className="btn btn-tiny"
                    onClick={() => {
                      gameStore.dispatch({ type: 'OFFER_SUBSTITUTE', customerUid: c.uid, from: subFor, to: r.id });
                      setSubFor(null);
                    }}
                  >
                    {r.name}
                  </button>
                ))}
              <button className="btn btn-tiny btn-ghost" onClick={() => setSubFor(null)}>닫기</button>
            </div>
          )}
          {c.substitute && (
            <div className="sub-state">
              {recipeName(c.substitute.from)} 대신 {recipeName(c.substitute.to)}:{' '}
              <b>{c.substitute.state === 'offered' ? '고민 중…' : c.substitute.state === 'accepted' ? '수락' : '거절'}</b>
            </div>
          )}
          <div className="bubble-actions">
            <div className={`patience ${p < 0.3 ? 'low' : ''}`} aria-label="손님 기다림"><div style={{ width: `${p * 100}%` }} /></div>
            <button className="btn btn-primary" disabled={!serve.ok} onClick={() => gameStore.dispatch({ type: 'SERVE', customerUid: c.uid })}>
              포장해서 건네기
            </button>
            <button className="btn btn-ghost" onClick={() => gameStore.dispatch({ type: 'REFUSE_ORDER', customerUid: c.uid })}>
              거절
            </button>
          </div>
          {!serve.ok && (
            <div className="serve-reason">
              {serve.reason === 'no_bags' ? '봉투가 부족해 포장할 수 없어요' : '트레이에 주문한 붕어빵이 아직 부족해요'}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function selectRecipe(id: RecipeId) {
  const cur = gameStore.getState().selected;
  gameStore.dispatch({ type: 'SELECT', ingredient: cur === id ? null : id });
}

/** 반죽 단지 장식 + 남은 양 (도구 선택 없음, D026a) */
function BatterPot({ s }: { s: GameState }) {
  const low = selectors.isLowStock(s, 'batter');
  const empty = s.inventoryG.batter <= 0;
  return (
    <div className={`batter-pot ${low ? 'low' : ''}`} style={box(L.batter)} aria-label={`반죽 남은 양 ${grams(s.inventoryG.batter)}`}>
      <SafeImg src={toolImage('batter_pot')} alt="" className="batter-img" fallback={<div className="tub-fallback" style={{ ['--c' as string]: '#f2d7a0', ['--fill' as string]: '70%' }} />} />
      <span className="bench-label">반죽 {grams(s.inventoryG.batter)}</span>
      {empty ? <span className="tag tag-out">반죽 없음</span> : low && <span className="tag tag-low">부족</span>}
    </div>
  );
}

/** 속재료 통 2줄×5: 10종 전부 같은 자리에. 잠긴 메뉴는 뚜껑 덮인 통 + 자물쇠 + 'LV.n 해금'. */
function Tubs({ s }: { s: GameState }) {
  const unlockedIds = new Set(selectors.unlockedRecipes(s).map((r) => r.id));
  // 하판이 끝나 속재료를 기다리는 금형이 있고 아직 속재료를 고르지 않았으면 통들을 살짝 강조
  const sel = s.selected && s.selected !== 'batter' ? s.selected : null;
  const waits = !sel && s.pans.some((p, i) => panWaitsFilling(p, selectors.panFill(s, i)));
  const T = L.tubs;
  return (
    <div className={`tubs ${waits ? 'beckon' : ''}`} style={{ left: T.x, top: T.y, width: T.cols * T.cellW + (T.cols - 1) * T.gap, gridTemplateColumns: `repeat(${T.cols}, ${T.cellW}px)`, gridAutoRows: `${T.cellH}px`, gap: T.gap }}>
      {RECIPE_IDS.map((id) => {
        const r = RECIPES.find((x) => x.id === id);
        if (!r) return <div key={id} />;
        if (!unlockedIds.has(id)) {
          return (
            <div key={id} className="tub locked" aria-label={`${r.name} 속재료 잠김, LV.${r.unlockStage} 해금`}>
              <span className="tub-body" aria-hidden><span className="tub-inner" /></span>
              <span className="tub-lid" aria-hidden />
              <span className="tub-lock"><Icon name="lock" size={18} /> LV.{r.unlockStage} 해금</span>
            </div>
          );
        }
        const lvl = selectors.stockLevel(s, id);
        const isSel = s.selected === id;
        const soldOut = selectors.isSoldOut(s, id);
        const low = selectors.isLowStock(s, id);
        const out = s.inventoryG[id] < r.fillingG;
        return (
          <button
            key={id}
            className={`tub ${isSel ? 'selected' : ''} ${out ? 'out' : ''}`}
            onClick={() => selectRecipe(id)}
            aria-pressed={isSel}
            aria-label={`${r.name} 속재료${isSel ? ' 선택됨' : ''}${soldOut ? ' 품절' : ''}`}
          >
            {/* 재고 단계 이미지(D066). 임시 분리본은 여백/비율이 제각각이라 투명 여백을 잘라 고정 칸에 맞춘다 */}
            <span className="tub-frame" aria-hidden>
              <TrimmedImg
                src={stockImage(id, lvl)}
                className="tub-img"
                fallback={<div className="tub-fallback" style={{ ['--c' as string]: r.color, ['--fill' as string]: `${lvl * 20}%` }} />}
              />
            </span>
            <span className="tub-label">
              <b>{r.name}</b> {isSel ? grams(s.inventoryG[id]) : `${selectors.makeableCount(s, id)}개분`}
            </span>
            {isSel && <span className="tag tag-sel">선택됨</span>}
            {soldOut ? <span className="tag tag-out">품절</span> : out ? <span className="tag tag-out">재료 없음</span> : low && <span className="tag tag-low">부족</span>}
          </button>
        );
      })}
    </div>
  );
}

/** 큰 불판 하나에 금형 2줄×4 (최대 8). 현재 단계에서 못 쓰는 칸은 '확장 시 사용'. */
function Griddle({ s }: { s: GameState }) {
  const max = Math.min(8, STAGES.find((d) => d.stage === s.stage)?.maxPans ?? s.pans.length, s.pans.length);
  const G = L.panGrid;
  return (
    <div className="griddle" style={box(L.griddle)}>
      <span className="griddle-handle left" aria-hidden />
      <span className="griddle-handle right" aria-hidden />
      <div
        className="pans"
        style={{
          inset: `${G.padY}px ${G.padX}px`,
          gridTemplateColumns: `repeat(${G.cols}, 1fr)`,
          gridTemplateRows: `repeat(${G.rows}, 1fr)`,
          gap: G.gap,
        }}
      >
        {Array.from({ length: G.cols * G.rows }, (_, i) => (i < max ? <Pan key={i} id={i} /> : <LockedPan key={i} />))}
      </div>
      <div className="griddle-fire" aria-hidden />
    </div>
  );
}

/** 우측 메뉴판(칠판): 오늘 팔 수 있는 메뉴와 가격, 품절 표시 */
function MenuBoard({ s }: { s: GameState }) {
  const list = selectors.unlockedRecipes(s);
  return (
    <div className="menu-board" style={{ right: L.menuBoard.right, top: L.menuBoard.y, width: L.menuBoard.w, height: L.menuBoard.h }} aria-label="메뉴판">
      <div className="menu-board-title">메뉴</div>
      <ul>
        {list.map((r) => {
          const out = selectors.isSoldOut(s, r.id);
          return (
            <li key={r.id} className={out ? 'out' : ''}>
              <span>{r.name}</span>
              <span>{out ? '품절' : won(s.prices[r.id] ?? r.price)}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** 우측 트레이: tools/tray.png 위에 완성 붕어빵(cooking/golden.png)이 쌓인다 */
function Tray({ s }: { s: GameState }) {
  const MAX_SHOWN = 10;
  const shown = s.tray.slice(0, MAX_SHOWN);
  const counts = new Map<RecipeId, number>();
  s.tray.forEach((t) => counts.set(t.recipeId, (counts.get(t.recipeId) ?? 0) + 1));
  return (
    <div className="tray" style={{ right: L.tray.right, top: L.tray.y, width: L.tray.w, height: L.tray.h }} aria-label={`트레이 ${s.tray.length}개`}>
      <SafeImg src={toolImage('tray')} alt="" className="tray-bg" fallback={<div className="tray-bg-fallback" />} />
      <div className="tray-items">
        {shown.map((t, i) => (
          <div key={t.uid} className={`tray-item q-${t.quality}`} style={{ zIndex: i }} title={`${recipeName(t.recipeId)} (${t.quality})`}>
            <SafeImg src={cookingImage(t.quality)} alt="" className="tray-img" fallback={<FishFallback color={t.quality === 'burnt' ? '#7a4a2a' : t.quality === 'undercooked' ? '#f3e2b8' : '#E9B567'} />} />
          </div>
        ))}
        {s.tray.length > MAX_SHOWN && <span className="tray-more">+{s.tray.length - MAX_SHOWN}</span>}
      </div>
      <span className="bench-label tray-label">
        트레이 {s.tray.length}개
        {counts.size > 0 && <small> · {[...counts].map(([id, n]) => `${recipeName(id)} ${n}`).join(' · ')}</small>}
      </span>
      {!s.tray.length && <span className="tray-empty">꺼낸 붕어빵이 여기 놓여요</span>}
    </div>
  );
}

/** 좌측 봉투 꽂이 */
function Bags({ s }: { s: GameState }) {
  const lack = s.bags < CONFIG.bagsPerOrder;
  return (
    <div className={`bags ${lack ? 'low' : ''}`} style={box(L.bags)} aria-label={`봉투 ${s.bags}장`}>
      <SafeImg src={toolImage('bag_holder')} alt="" className="bags-img" fallback={<SafeImg src={bagImage(1)} alt="" className="bags-img" />} />
      <span className="bench-label">봉투 {s.bags}장</span>
      {lack && <span className="tag tag-out">봉투 부족</span>}
    </div>
  );
}
