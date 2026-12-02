import { useState } from 'react';
import { gameStore, useGame } from '../game';
import * as storage from '../storage';
import { ConfirmDialog, won } from './common';
import { ShopFront } from './ShopFront';

/** 폐업 후 종료 화면 */
export function ClosedScreen() {
  const day = useGame((s) => s.day);
  const stage = useGame((s) => s.stage);
  const history = useGame((s) => s.history);
  const [confirm, setConfirm] = useState(false);
  const total = history.reduce((a, d) => a + d.revenue, 0);
  const sold = history.reduce((a, d) => a + d.sold, 0);
  return (
    <div className="screen closed-screen">
      <ShopFront stage={stage} className="closed-bg" />
      <div className="settle-card">
        <h2>가게 문을 닫았습니다</h2>
        <p>{day}일 동안 하루를 구웠어요. 함께해 준 손님들에게 고마운 마음을 전합니다.</p>
        <table className="settle-table">
          <tbody>
            <tr><th>영업한 날</th><td>{history.length}일</td></tr>
            <tr><th>총 매출</th><td>{won(total)}</td></tr>
            <tr><th>판매한 붕어빵</th><td>{sold}개</td></tr>
            <tr><th>마지막 단계</th><td>LV.{stage}</td></tr>
          </tbody>
        </table>
        <button className="btn btn-primary btn-big" onClick={() => setConfirm(true)}>새 가게 시작</button>
      </div>
      {confirm && (
        <ConfirmDialog
          title="새 가게를 시작할까요?"
          confirmText="새로 시작"
          danger
          onCancel={() => setConfirm(false)}
          onConfirm={async () => {
            setConfirm(false);
            try {
              await storage.deleteSave();
            } catch {
              /* 무시: 새 게임 저장이 덮어씀 */
            }
            gameStore.dispatch({ type: 'NEW_GAME' });
          }}
        >
          이전 가게 기록은 삭제됩니다.
        </ConfirmDialog>
      )}
    </div>
  );
}
