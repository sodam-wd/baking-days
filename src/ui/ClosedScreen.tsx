import { useState } from 'react';
import { gameStore, useGame } from '../game';
import { ConfirmDialog, displayShopName, won } from './common';
import { ShopFront } from './ShopFront';

/** 폐업 확인 화면 (phase 'closed'). CONFIRM_CLOSE_SHOP → 타이틀로, 저장 삭제(game 처리) */
export function ClosedScreen() {
  const day = useGame((s) => s.day);
  const stage = useGame((s) => s.stage);
  const history = useGame((s) => s.history);
  const shopName = useGame((s) => s.shopName);
  const [confirm, setConfirm] = useState(false);
  const total = history.reduce((a, d) => a + d.revenue, 0);
  const sold = history.reduce((a, d) => a + d.sold, 0);
  return (
    <div className="screen closed-screen">
      <ShopFront stage={stage} className="closed-bg" name={shopName} />
      <div className="settle-card">
        <h2>{displayShopName(shopName)}, 더 이상 이어가기 어려워요</h2>
        <p>{day}일 동안 하루를 구웠어요. 함께해 준 손님들에게 고마운 마음을 전합니다.</p>
        <table className="settle-table">
          <tbody>
            <tr><th>영업한 날</th><td>{history.length}일</td></tr>
            <tr><th>총 매출</th><td>{won(total)}</td></tr>
            <tr><th>판매한 붕어빵</th><td>{sold}개</td></tr>
            <tr><th>마지막 단계</th><td>LV.{stage}</td></tr>
          </tbody>
        </table>
        <button className="btn btn-danger btn-big" onClick={() => setConfirm(true)}>폐업 확인</button>
      </div>
      {confirm && (
        <ConfirmDialog
          title="정말 폐업할까요?"
          confirmText="폐업하고 타이틀로"
          danger
          onCancel={() => setConfirm(false)}
          onConfirm={() => {
            setConfirm(false);
            gameStore.dispatch({ type: 'CONFIRM_CLOSE_SHOP' });
          }}
        >
          이번 가게 이야기가 끝나고 저장 데이터가 삭제됩니다. 타이틀에서 새 게임을 시작할 수 있어요.
        </ConfirmDialog>
      )}
    </div>
  );
}
