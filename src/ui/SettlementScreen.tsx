import { gameStore, useGame } from '../game';
import { MAIN_CUSTOMERS, SPECIAL_DIALOGUES } from '../data';
import { Icon, displayShopName, won } from './common';
import { ShopFront } from './ShopFront';

export function SettlementScreen() {
  const t = useGame((s) => s.today);
  const cash = useGame((s) => s.cash);
  const stage = useGame((s) => s.stage);
  const shopName = useGame((s) => s.shopName);
  const profit = t.revenue - t.ingredientCost;
  const talks = t.specialTalks.map((id) => {
    const d = SPECIAL_DIALOGUES.find((x) => x.id === id);
    const name = MAIN_CUSTOMERS.find((m) => m.id === d?.customerId)?.name;
    return name ? `${name}` : id;
  });
  const rows: [string, string][] = [
    ['매출', won(t.revenue)],
    ['판매한 붕어빵', `${t.sold}개 (손님 ${t.served}명)`],
    ['실패/폐기', `${t.failed}개 (폐기 ${t.discarded})`],
    ['놓친 손님', `시간 초과 ${t.timeouts}명 · 거절 ${t.refused}명`],
    ['오늘 재료비', won(t.ingredientCost)],
    ['손님 만족도', `${Math.round(t.satisfactionAvg)} / 100`],
    ['특별 대화', talks.length ? talks.join(', ') : '없음'],
  ];
  return (
    <div className="screen settlement-screen">
      <ShopFront stage={stage} className="settle-bg" name={shopName} />
      <div className="settle-card">
        <p className="settle-shop">{displayShopName(shopName)}</p>
        <h2><Icon name="coin" size={30} /> {t.day}일차 정산{t.closedEarly ? ' (조기 마감)' : ''}</h2>
        <table className="settle-table">
          <tbody>
            {rows.map(([k, v]) => (
              <tr key={k}><th>{k}</th><td>{v}</td></tr>
            ))}
            <tr className="settle-total"><th>오늘 수익(매출−재료비)</th><td className={profit < 0 ? 'neg' : 'pos'}>{won(profit)}</td></tr>
            <tr><th>보유 자금</th><td>{won(cash)}</td></tr>
          </tbody>
        </table>
        <button className="btn btn-primary btn-big" onClick={() => gameStore.dispatch({ type: 'FINISH_SETTLEMENT' })}>
          가게 관리로
        </button>
      </div>
    </div>
  );
}
