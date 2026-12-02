/**
 * 영업 화면 (1인칭, 한 화면 조리·판매, 작업대 전환 없음 D038–049).
 * service_provisional.png 는 배경으로만 쓰고, 목업에 그려진 UI/도구는 CSS 패널로 가린 뒤 실제 클릭 요소를 배치한다.
 */
import { useEffect, useState, type CSSProperties } from 'react';
import type { CustomerInstance, GameState, IngredientId, RecipeId, Stage } from '../contracts/types';
import { gameStore, selectors, useGame } from '../game';
import { CONFIG, EVENTS, MAIN_CUSTOMERS, ORDER_PHRASES, SMALL_TALKS, STAGES } from '../data';
import {
  SERVICE_BACKGROUND, bagImage, cookingImage, menuImage, orderingImage, queueImage, stockImage, toolImage,
} from '../assets/manifest';
import { SafeImg, PersonFallback, FishFallback } from './SafeImg';
import { Pan, QUALITY_LABEL } from './Pan';
import { ConfirmDialog, Icon, formatClock, grams, recipeName, recipeOf, won } from './common';
import { SERVICE_LAYOUT as L, SERVICE_THEME, PERSON_COLORS, PAN_GRID, PLANT_SPOTS, type Rect } from './layout';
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
  const [traySel, setTraySel] = useState<string | null>(null);
  const traySelItem = s.tray.find((t) => t.uid === traySel) ?? null;

  // window blur / 탭 숨김 시 길게 누르기 종료(D026 hold 안전 처리)
  useEffect(() => {
    const endAll = () => {
      const st = gameStore.getState();
      st.pans.forEach((p) => {
        if (p.holdStartClock != null || p.holding != null) gameStore.dispatch({ type: 'HOLD_END', panId: p.id });
      });
    };
    const onVis = () => {
      if (document.visibilityState !== 'visible') endAll();
    };
    window.addEventListener('blur', endAll);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('blur', endAll);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  const theme = SERVICE_THEME[s.stage];
  const inDialogue = s.special.status === 'dialogue';

  return (
    <div className={`screen service-screen stage-${s.stage}`}>
      <ServiceBackdrop stage={s.stage} />
      <Hud s={s} onCloseEarly={() => setConfirmClose(true)} />
      <ServiceStatusBadge s={s} />
      <QueueView s={s} />
      {/* 특별 대화 중엔 같은 자리에 대화 손님이 선다(1인칭 화면 유지) */}
      {!inDialogue && <OrderingView s={s} />}
      {!inDialogue && <OrderBubble s={s} />}
      <SpecialBanner />
      <div className={`counter ${inDialogue ? 'dimmed' : ''}`} style={{ ...box(L.counter), background: `linear-gradient(180deg, ${theme.counter}, ${theme.counterEdge})` }} aria-disabled={inDialogue}>
        <div className="counter-edge" />
      </div>
      <div className={`workbench ${inDialogue ? 'dimmed' : ''}`}>
        <BatterPot s={s} />
        <Tubs s={s} />
        <Pans s={s} />
        <Tray s={s} sel={traySel} setSel={setTraySel} />
        <BinButton
          selItem={traySelItem}
          onDiscard={() => {
            if (traySelItem) gameStore.dispatch({ type: 'DISCARD_TRAY', uid: traySelItem.uid });
            setTraySel(null);
          }}
        />
        <Bags s={s} />
        <LeftTools s={s} />
      </div>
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

/** 단계별 배경 레이어: 간판/벽/조명/장식 (목업 UI는 패널로 가림) */
function ServiceBackdrop({ stage }: { stage: Stage }) {
  const t = SERVICE_THEME[stage];
  return (
    <div className="service-backdrop" aria-hidden>
      <SafeImg src={SERVICE_BACKGROUND} alt="" className="service-bg-img" fit="cover" fallback={<div className="service-bg-fallback" />} />
      {/* 창밖 거리(목업의 상단 UI를 가리는 패널) */}
      <div className="window-panel" style={{ ...box(L.customerZone), ['--wall' as string]: t.wall }}>
        <div className="window-glass" style={{ opacity: 0.9 - t.light * 0.2 }}>
          <div className="snow" />
        </div>
        <div className="window-light" style={{ opacity: t.light }} />
        <div className="window-frame" />
      </div>
      {/* 차양 */}
      <div className="service-awning" style={{ background: `repeating-linear-gradient(90deg, ${t.awning[0]} 0 40px, ${t.awning[1]} 40px 80px)` }} />
      <div className="service-sign">
        <svg viewBox="0 0 120 80" width="26" height="18" aria-hidden><path d="M8 40 C8 22 26 8 52 8 C74 8 88 18 96 28 L114 12 C118 22 118 30 110 40 C118 50 118 58 114 68 L96 52 C88 62 74 72 52 72 C26 72 8 58 8 40 Z" fill="#E9B567" stroke="#5d3b2f" strokeWidth="8" /></svg>
        {t.signText}
      </div>
      {t.stringLights && (
        <div className="string-lights">
          {Array.from({ length: 24 }, (_, i) => (
            <span key={i} style={{ left: `${(i + 0.5) * (100 / 24)}%`, top: 4 + Math.sin((i / 23) * Math.PI) * 10 }} />
          ))}
        </div>
      )}
      {Array.from({ length: t.plants }, (_, i) => (
        <div key={i} className="deco-plant" style={{ left: PLANT_SPOTS[i].x, top: PLANT_SPOTS[i].y }}>
          <svg viewBox="0 0 40 60" width="40" height="60"><path d="M8 40 L32 40 L29 58 L11 58 Z" fill="#c9774f" stroke="#5d3b2f" strokeWidth="2" /><ellipse cx="14" cy="28" rx="8" ry="13" fill="#7f9a6f" stroke="#5d3b2f" strokeWidth="1.5" /><ellipse cx="26" cy="26" rx="8" ry="14" fill="#A4B39A" stroke="#5d3b2f" strokeWidth="1.5" /></svg>
        </div>
      ))}
    </div>
  );
}

/** 유입 정지 사유 배지: 실제 마감과 특별 대화 대기를 구분 (간판과 겹치지 않게 HUD 아래 좌측) */
function ServiceStatusBadge({ s }: { s: GameState }) {
  const closing = s.today.closedEarly || s.clock >= s.dayEndClock;
  const talk = s.special.status === 'pending' || s.special.status === 'drain' || s.special.status === 'dialogue';
  let text: string | null = null;
  if (closing) text = '마감 중 · 남은 손님만 응대';
  else if (s.special.status === 'dialogue') text = '대화 중 · 영업 잠시 멈춤';
  else if (talk) text = '대화 요청 · 줄 선 손님만 응대';
  const events = s.events.map((e) => EVENTS.find((d) => d.kind === e.kind)?.title).filter(Boolean) as string[];
  if (!text && !events.length) return null;
  return (
    <div className="sub-hud">
      {text && <span className={`chip status-badge ${closing ? 'chip-warn' : 'chip-talk'}`} role="status">{text}</span>}
      {events.map((t) => (
        <span key={t} className="chip chip-event small"><Icon name="star" size={16} /> {t}</span>
      ))}
    </div>
  );
}

function Hud({ s, onCloseEarly }: { s: GameState; onCloseEarly: () => void }) {
  const stageDef = STAGES.find((d) => d.stage === s.stage);
  const remaining = selectors.remainingMs(s);
  return (
    <div className="hud" style={box(L.hud)}>
      <span className="chip"><Icon name="calendar" /> {s.day}일차</span>
      <span className="chip chip-stage">{stageDef?.name ?? `LV.${s.stage}`}</span>
      <span className="hud-spacer" />
      <span className={`chip chip-time ${remaining < 15000 ? 'urgent' : ''}`}><Icon name="clock" /> {formatClock(remaining)}</span>
      <span className="chip"><Icon name="coin" /> {won(s.cash)}</span>
      <button className="btn btn-small" onClick={onCloseEarly} disabled={!s.acceptingCustomers}>조기 마감</button>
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
      <div className="queue-label">대기 {queue.length}명</div>
      <div className="queue-row">
        {shown.map((c, i) => {
          const p = patienceLeft(s, c);
          return (
            <div key={c.uid} className="queue-person" style={{ zIndex: 20 - i }}>
              <SafeImg src={queueImage(c.sprite)} alt={c.kind === 'main' ? mainName(c) : '손님'} className="queue-img" fallback={<PersonFallback color={personColor(c)} />} />
              <div className={`patience mini ${p < 0.3 ? 'low' : ''}`}><div style={{ width: `${p * 100}%` }} /></div>
            </div>
          );
        })}
        {queue.length > shown.length && <span className="queue-more">+{queue.length - shown.length}</span>}
      </div>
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
        <span className="muted-light">
          {s.today.closedEarly || s.clock >= s.dayEndClock ? '오늘 영업을 마무리하는 중…' : s.special.status !== 'none' ? '이야기를 기다리는 손님이 있어요…' : '손님을 기다리는 중…'}
        </span>
      </div>
    );
  }
  return (
    <div className={`ordering ${c.status === 'leaving' ? 'leaving' : ''}`} style={box(L.ordering)} key={c.uid}>
      <SafeImg src={orderingImage(c.sprite, c.expression)} alt={c.kind === 'main' ? mainName(c) : '주문 손님'} className="ordering-img" fallback={<PersonFallback color={personColor(c)} />} />
      {c.kind === 'main' && <span className="name-tag">{mainName(c)}</span>}
    </div>
  );
}

function OrderBubble({ s }: { s: GameState }) {
  const c = currentFront(s);
  const [subFor, setSubFor] = useState<RecipeId | null>(null);
  if (!c) return null;
  const leaving = c.status === 'leaving';
  const inDialogue = s.special.status === 'dialogue';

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
    <div className="bubble" style={box(L.bubble)}>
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
              return (
                <div key={l.recipeId} className={`order-line ${soldOut ? 'soldout' : ''}`}>
                  <SafeImg src={menuImage(l.recipeId)} alt={r?.displayName ?? l.recipeId} className="order-img" fallback={<FishFallback color={r?.color} />} />
                  <div>
                    <strong>{r?.name ?? l.recipeId} ×{l.qty}</strong>
                    <div className="muted">트레이 {Math.min(have, l.qty)}/{l.qty}</div>
                  </div>
                  {soldOut && <span className="badge badge-warn">품절</span>}
                  {soldOut && !c.substitute && (
                    <button className="btn btn-tiny" disabled={inDialogue} onClick={() => setSubFor(subFor === l.recipeId ? null : l.recipeId)}>대체 추천</button>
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
            <button className="btn btn-primary" disabled={!serve.ok || inDialogue} onClick={() => gameStore.dispatch({ type: 'SERVE', customerUid: c.uid })}>
              포장해서 건네기
            </button>
            <button className="btn btn-ghost" disabled={inDialogue} onClick={() => gameStore.dispatch({ type: 'REFUSE_ORDER', customerUid: c.uid })}>
              거절
            </button>
          </div>
          {!serve.ok && (
            <div className="serve-reason">
              {serve.reason === 'no_bags' ? '봉투가 부족해 포장할 수 없어요' : '트레이에 주문한 붕어빵이 부족해요'}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function selectIng(ing: IngredientId) {
  const cur = gameStore.getState().selected;
  gameStore.dispatch({ type: 'SELECT', ingredient: cur === ing ? null : ing });
}

function BatterPot({ s }: { s: GameState }) {
  const selected = s.selected === 'batter';
  const low = selectors.isLowStock(s, 'batter');
  const empty = s.inventoryG.batter <= 0;
  return (
    <button className={`tool batter ${selected ? 'selected' : ''} ${low ? 'low' : ''}`} style={box(L.batter)} onClick={() => selectIng('batter')} aria-pressed={selected}>
      <SafeImg src={toolImage('batter_pot')} alt="반죽통" className="tool-img" fallback={<div className="tub-fallback" style={{ ['--c' as string]: '#f2d7a0', ['--fill' as string]: '70%' }} />} />
      <span className="tool-name">반죽</span>
      {selected && <span className="tool-stock">{grams(s.inventoryG.batter)}</span>}
      {selected && <span className="tag tag-sel">선택됨</span>}
      {empty ? <span className="tag tag-out">없음</span> : low && <span className="tag tag-low">부족</span>}
    </button>
  );
}

function Tubs({ s }: { s: GameState }) {
  const recipes = selectors.unlockedRecipes(s);
  const w = Math.min(108, (L.tubs.w - 8 * (recipes.length - 1)) / Math.max(1, recipes.length));
  return (
    <div className="tubs" style={box(L.tubs)}>
      {recipes.map((r) => {
        const lvl = selectors.stockLevel(s, r.id);
        const sel = s.selected === r.id;
        const soldOut = selectors.isSoldOut(s, r.id);
        const low = selectors.isLowStock(s, r.id);
        const out = s.inventoryG[r.id] < r.fillingG;
        return (
          <button
            key={r.id}
            className={`tub ${sel ? 'selected' : ''} ${out ? 'out' : ''}`}
            style={{ width: w }}
            onClick={() => selectIng(r.id)}
            aria-pressed={sel}
            aria-label={`${r.name} 속재료${soldOut ? ' 품절' : ''}`}
          >
            <SafeImg
              src={stockImage(r.id, lvl)}
              alt=""
              className="tub-img"
              fallback={<div className="tub-fallback" style={{ ['--c' as string]: r.color, ['--fill' as string]: `${lvl * 20}%` }} />}
            />
            <span className="tub-name">{r.name}</span>
            {sel ? <span className="tub-stock">{grams(s.inventoryG[r.id])}</span> : <span className="tub-stock dim">{selectors.makeableCount(s, r.id)}개분</span>}
            {sel && <span className="tag tag-sel">선택됨</span>}
            {soldOut ? <span className="tag tag-out">품절</span> : out ? <span className="tag tag-out">재료 없음</span> : low && <span className="tag tag-low">부족</span>}
          </button>
        );
      })}
    </div>
  );
}

function Pans({ s }: { s: GameState }) {
  const max = Math.min(8, STAGES.find((d) => d.stage === s.stage)?.maxPans ?? s.pans.length, s.pans.length);
  const g = panGrid(max);
  return (
    <div className="pans" style={{ ...box(L.pans), gridTemplateColumns: `repeat(${g.cols}, ${g.cellW}px)`, gridAutoRows: `${g.cellH}px` }}>
      {s.pans.slice(0, max).map((p) => (
        <Pan key={p.id} id={p.id} />
      ))}
    </div>
  );
}

/** 금형 수에 따라 셀 크기 조정 (적을수록 크게) */
function panGrid(n: number) {
  const cols = n <= 4 ? Math.max(1, n) : n <= 6 ? 3 : PAN_GRID.cols;
  const rows = Math.ceil(n / cols);
  const cellW = Math.min(PAN_GRID.maxCellW, Math.floor((L.pans.w - (cols - 1) * PAN_GRID.gap) / cols));
  const cellH = rows === 1 ? Math.min(L.pans.h - 20, Math.round(cellW * 0.8)) : PAN_GRID.cellH;
  return { cols, cellW, cellH };
}

function Tray({ s, sel, setSel }: { s: GameState; sel: string | null; setSel: (v: string | null) => void }) {
  return (
    <div className="tray" style={box(L.tray)}>
      <SafeImg src={toolImage('tray')} alt="" className="tray-bg" fit="cover" fallback={<div className="tray-bg-fallback" />} />
      <div className="tray-title">트레이 {s.tray.length}개</div>
      <div className="tray-items">
        {s.tray.map((t) => (
          <button key={t.uid} className={`tray-item q-${t.quality} ${sel === t.uid ? 'selected' : ''}`} onClick={() => setSel(sel === t.uid ? null : t.uid)} aria-pressed={sel === t.uid}>
            <SafeImg src={cookingImage(t.quality)} alt="" className="tray-img" fallback={<FishFallback color={t.quality === 'burnt' ? '#7a4a2a' : t.quality === 'undercooked' ? '#f3e2b8' : '#E9B567'} />} />
            <span className="tray-name">{recipeName(t.recipeId)}</span>
            <span className={`tray-q q-${t.quality}`}>{QUALITY_LABEL[t.quality]}</span>
          </button>
        ))}
        {!s.tray.length && <span className="muted tray-empty">구운 붕어빵이 여기에 놓여요</span>}
      </div>
    </div>
  );
}

function BinButton({ selItem, onDiscard }: { selItem: { uid: string } | null; onDiscard: () => void }) {
  const r = L.bin;
  return (
    <button className="tool bin" style={box(r)} onClick={onDiscard} disabled={!selItem} aria-label="선택한 붕어빵 버리기">
      <SafeImg src={toolImage('bin')} alt="" className="tool-img" fallback={<div className="tub-fallback bin" />} />
      <span className="tool-name">{selItem ? '선택한 것 버리기' : '폐기통'}</span>
    </button>
  );
}

function Bags({ s }: { s: GameState }) {
  const lack = s.bags < CONFIG.bagsPerOrder;
  return (
    <div className={`tool bags ${lack ? 'low' : ''}`} style={box(L.bags)} aria-label={`봉투 ${s.bags}장`}>
      <SafeImg src={toolImage('bag_holder')} alt="봉투 꽂이" className="tool-img" fallback={<SafeImg src={bagImage(1)} alt="" className="tool-img" />} />
      <span className="tool-name">봉투 {s.bags}장</span>
      {lack && <span className="tag tag-out">봉투 부족</span>}
    </div>
  );
}

function LeftTools({ s }: { s: GameState }) {
  const sel = s.selected;
  return (
    <div className="left-tools" style={box(L.leftTools)}>
      <div className="sel-card">
        <span className="muted">선택한 재료</span>
        <strong>{sel == null ? '없음' : sel === 'batter' ? '반죽' : recipeName(sel)}</strong>
        {sel != null && <span className="muted">재고 {grams(s.inventoryG[sel])}</span>}
        {sel != null && (
          <button className="btn btn-tiny btn-ghost" onClick={() => gameStore.dispatch({ type: 'SELECT', ingredient: null })}>선택 해제</button>
        )}
      </div>
    </div>
  );
}
