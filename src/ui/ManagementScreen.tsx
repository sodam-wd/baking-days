import { useState } from 'react';
import type { GameState, IngredientId, RecipeId, ShopItem } from '../contracts/types';
import { gameStore, selectors, useGame } from '../game';
import { RECIPES, SHOP_ITEMS, STAGES } from '../data';
import { stockImage, toolImage, bagImage, menuImage } from '../assets/manifest';
import { SafeImg, FishFallback } from './SafeImg';
import { ShopFront } from './ShopFront';
import { Icon, displayShopName, grams, won } from './common';

type Tab = 'buy' | 'price' | 'expand' | 'history';

const TABS: { id: Tab; label: string }[] = [
  { id: 'buy', label: '재료 구매' },
  { id: 'price', label: '가격 설정' },
  { id: 'expand', label: '가게 확장' },
  { id: 'history', label: '영업 기록' },
];

export function ManagementScreen() {
  const day = useGame((s) => s.day);
  const cash = useGame((s) => s.cash);
  const stage = useGame((s) => s.stage);
  const shopName = useGame((s) => s.shopName);
  const bankrupt = useGame((s) => selectors.isBankrupt(s));
  const [tab, setTab] = useState<Tab>('buy');
  const [dismissBankrupt, setDismissBankrupt] = useState(false);
  const stageDef = STAGES.find((d) => d.stage === stage);

  return (
    <div className="screen management-screen">
      <div className="mgmt-left">
        <div className="mgmt-header">
          <span className="chip chip-shop">{displayShopName(shopName)}</span>
          <span className="chip"><Icon name="calendar" /> {day}일차</span>
          <span className="chip"><Icon name="coin" /> {won(cash)}</span>
          <span className="chip chip-stage">{stageDef?.name ?? `LV.${stage}`}</span>
        </div>
        <div className="mgmt-shop">
          <ShopFront stage={stage} className="shopfront" name={shopName} />
          <div className="stage-steps" aria-label="성장 단계">
            {STAGES.map((d) => (
              <span key={d.stage} className={`stage-dot ${d.stage <= stage ? 'on' : ''}`} title={d.name}>
                {d.stage}
              </span>
            ))}
          </div>
        </div>
        <button className="btn btn-primary btn-start" onClick={() => gameStore.dispatch({ type: 'START_DAY' })}>
          영업 시작
        </button>
      </div>
      <div className="mgmt-right">
        <div className="tabs" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              className={`tab ${tab === t.id ? 'active' : ''}`}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="tab-panel">
          {tab === 'buy' && <BuyTab />}
          {tab === 'price' && <PriceTab />}
          {tab === 'expand' && <ExpandTab />}
          {tab === 'history' && <HistoryTab />}
        </div>
      </div>
      {bankrupt && !dismissBankrupt && (
        <div className="modal-backdrop" role="alertdialog" aria-label="운영 위기 경고">
          <div className="modal">
            <h2>가게 운영이 어려워졌어요</h2>
            <p>남은 돈과 재료로는 장사를 이어가기 어렵습니다. 오늘 영업 후에도 회복하지 못하면 폐업 확인 화면으로 넘어갑니다.</p>
            <div className="modal-actions">
              <button className="btn btn-primary" onClick={() => setDismissBankrupt(true)}>확인</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function itemUnlocked(s: GameState, id: IngredientId | 'bag'): boolean {
  if (id === 'batter' || id === 'bag') return true;
  const r = RECIPES.find((x) => x.id === id);
  return !!r && r.unlockStage <= s.stage;
}

function BuyTab() {
  const s = useGame((st) => st);
  const items = SHOP_ITEMS.filter((i) => itemUnlocked(s, i.id));
  const locked = SHOP_ITEMS.filter((i) => !itemUnlocked(s, i.id));
  return (
    <div className="buy-list">
      <p className="hint">영업 중에는 재료를 살 수 없어요. 남은 재고는 다음 날로 이월됩니다.</p>
      {items.map((item) => (
        <BuyRow key={item.id} item={item} s={s} />
      ))}
      {locked.length > 0 && (
        <p className="hint locked-note">
          <Icon name="lock" size={16} /> 확장 후 해금: {locked.map((i) => i.label).join(', ')}
        </p>
      )}
    </div>
  );
}

function BuyRow({ item, s }: { item: ShopItem; s: GameState }) {
  const isBag = item.id === 'bag';
  const stockAmount = isBag ? s.bags : s.inventoryG[item.id as IngredientId];
  const recommendAmount = Math.max(0, selectors.recommendedBuy(s, item.id));
  const recommendUnits = Math.ceil(recommendAmount / item.unitAmount);
  const [units, setUnits] = useState<number>(recommendUnits);
  const low = !isBag && selectors.isLowStock(s, item.id as IngredientId);
  const cost = units * item.unitPrice;
  const affordable = cost <= s.cash;

  let makeable: string;
  if (isBag) makeable = `${s.bags}장 보유`;
  else if (item.id === 'batter') {
    const counts = selectors.unlockedRecipes(s).map((r) => selectors.makeableCount(s, r.id));
    makeable = `제작 가능 최대 ${counts.length ? Math.max(...counts) : 0}마리`;
  } else makeable = `제작 가능 ${selectors.makeableCount(s, item.id as RecipeId)}마리`;

  let visual;
  if (isBag) visual = <SafeImg src={bagImage(1)} alt="봉투" className="buy-img" fallback={<div className="tub-fallback bag" />} />;
  else if (item.id === 'batter') visual = <SafeImg src={toolImage('batter_pot')} alt="반죽통" className="buy-img" fallback={<div className="tub-fallback" />} />;
  else {
    const lvl = selectors.stockLevel(s, item.id as IngredientId);
    const color = RECIPES.find((r) => r.id === item.id)?.color ?? '#ccc';
    visual = (
      <SafeImg
        src={stockImage(item.id as RecipeId, lvl)}
        alt={`${item.label} 재고 통`}
        className="buy-img"
        fallback={<div className="tub-fallback" style={{ ['--fill' as string]: `${lvl * 20}%`, ['--c' as string]: color }} />}
      />
    );
  }

  return (
    <div className={`buy-row ${low ? 'low' : ''}`}>
      <div className="buy-visual">{visual}</div>
      <div className="buy-info">
        <div className="buy-title">
          <strong>{item.label}</strong>
          {low && <span className="badge badge-warn">재고 부족</span>}
          {item.status === 'provisional' && <span className="badge badge-temp" title="임시 가격(미확정)">임시</span>}
        </div>
        <div className="buy-meta">
          재고 <b>{isBag ? `${stockAmount}장` : grams(stockAmount)}</b> · {makeable}
        </div>
        <div className="buy-meta">
          {item.unitLabel} {won(item.unitPrice)} · 추천 {recommendUnits}개
          {recommendAmount > 0 ? ` (${isBag ? `${recommendAmount}장` : grams(recommendAmount)})` : ''}
        </div>
      </div>
      <div className="buy-controls">
        <div className="stepper">
          <button className="btn btn-icon" aria-label="줄이기" onClick={() => setUnits(Math.max(0, units - 1))}>−</button>
          <span className="stepper-val" aria-live="polite">{units}</span>
          <button className="btn btn-icon" aria-label="늘리기" onClick={() => setUnits(units + 1)}>+</button>
        </div>
        <button className="btn btn-small btn-ghost" onClick={() => setUnits(recommendUnits)}>추천</button>
        <button
          className="btn btn-primary btn-small"
          disabled={units <= 0 || !affordable}
          onClick={() => {
            gameStore.dispatch({ type: 'BUY', itemId: item.id, units });
            setUnits(0);
          }}
        >
          {units > 0 ? `${won(cost)} 구매` : '구매'}
        </button>
        {!affordable && units > 0 && <span className="badge badge-warn">돈 부족</span>}
      </div>
    </div>
  );
}

function PriceTab() {
  const s = useGame((st) => st);
  const recipes = selectors.unlockedRecipes(s);
  return (
    <div className="price-list">
      <p className="hint">추천가를 기준으로 가격을 조정할 수 있어요. (가격 규칙은 임시 설정)</p>
      {recipes.map((r) => {
        const price = s.prices[r.id] ?? r.price;
        return (
          <div className="price-row" key={r.id}>
            <SafeImg src={menuImage(r.id)} alt={r.displayName} className="price-img" fallback={<FishFallback color={r.color} />} />
            <div className="price-name">
              <strong>{r.displayName}</strong>
              <span className="muted">추천가 {won(r.price)}</span>
            </div>
            <div className="stepper">
              <button className="btn btn-icon" aria-label="가격 내리기" onClick={() => gameStore.dispatch({ type: 'SET_PRICE', recipeId: r.id, price: price - 100 })}>−</button>
              <span className="stepper-val wide">{won(price)}</span>
              <button className="btn btn-icon" aria-label="가격 올리기" onClick={() => gameStore.dispatch({ type: 'SET_PRICE', recipeId: r.id, price: price + 100 })}>+</button>
            </div>
            <button className="btn btn-small btn-ghost" onClick={() => gameStore.dispatch({ type: 'SET_PRICE', recipeId: r.id, price: r.price })}>추천가</button>
          </div>
        );
      })}
    </div>
  );
}

function ExpandTab() {
  const s = useGame((st) => st);
  const exp = selectors.canExpand(s);
  return (
    <div className="expand-list">
      {STAGES.map((d) => {
        const unlocks = RECIPES.filter((r) => r.unlockStage === d.stage);
        const isCurrent = d.stage === s.stage;
        const isNext = d.stage === s.stage + 1;
        return (
          <div key={d.stage} className={`expand-row ${isCurrent ? 'current' : ''} ${d.stage < s.stage ? 'done' : ''}`}>
            <ShopFront stage={d.stage} className="expand-thumb" name={s.shopName} />
            <div className="expand-info">
              <strong>{d.name}</strong>
              <div className="muted">
                금형 {d.maxPans}개 · 대기열 {d.queueCapacity}명{d.stage > 1 ? ` · 확장 비용 ${won(d.expandCost)}` : ''}
                {d.status === 'provisional' ? ' (임시)' : ''}
              </div>
              <div className="muted">해금 메뉴: {unlocks.length ? unlocks.map((r) => r.name).join(', ') : '-'}</div>
            </div>
            <div className="expand-action">
              {isCurrent && <span className="badge badge-ok">현재 단계</span>}
              {d.stage < s.stage && <span className="badge">완료</span>}
              {isNext && (
                <>
                  <button className="btn btn-primary" disabled={!exp.ok} onClick={() => gameStore.dispatch({ type: 'EXPAND' })}>
                    {won(exp.cost)} 확장
                  </button>
                  {!exp.ok && exp.reason && <span className="badge badge-warn">{exp.reason}</span>}
                </>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function HistoryTab() {
  const history = useGame((s) => s.history);
  if (!history.length) return <p className="hint">아직 영업 기록이 없어요. 첫 영업을 시작해 보세요!</p>;
  return (
    <table className="history-table">
      <thead>
        <tr>
          <th>일차</th><th>매출</th><th>판매</th><th>실패</th><th>놓친 손님</th><th>재료비</th><th>만족도</th><th>특별 대화</th>
        </tr>
      </thead>
      <tbody>
        {[...history].reverse().map((d) => (
          <tr key={d.day}>
            <td>{d.day}{d.closedEarly ? ' (조기)' : ''}</td>
            <td>{won(d.revenue)}</td>
            <td>{d.sold}</td>
            <td>{d.failed}</td>
            <td>{d.timeouts + d.refused}</td>
            <td>{won(d.ingredientCost)}</td>
            <td>{Math.round(d.satisfactionAvg)}</td>
            <td>{d.specialTalks.length}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
