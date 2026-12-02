import { useEffect, useState } from 'react';
import { gameStore } from '../game';
import * as storage from '../storage';
import { uiImage } from '../assets/manifest';
import { SafeImg } from './SafeImg';
import { ConfirmDialog } from './common';

type Confirm = null | 'new' | 'delete';

export function TitleScreen() {
  const [hasSave, setHasSave] = useState<boolean | null>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = () => {
    storage
      .hasSave()
      .then(setHasSave)
      .catch(() => setHasSave(false));
  };
  useEffect(refresh, []);

  const startNew = async () => {
    setBusy(true);
    try {
      if (hasSave) await storage.deleteSave();
    } catch {
      /* 삭제 실패해도 새 게임은 진행(자동 저장이 덮어씀) */
    }
    gameStore.dispatch({ type: 'NEW_GAME' });
    setBusy(false);
  };

  const onNew = () => {
    if (hasSave) setConfirm('new');
    else void startNew();
  };

  const onContinue = async () => {
    setBusy(true);
    try {
      const state = await storage.loadGame();
      if (state) {
        gameStore.dispatch({ type: 'LOAD_STATE', state });
      } else {
        setMessage(`저장 데이터를 불러오지 못했습니다. ${storage.getLastLoadError() ?? '데이터가 손상되었을 수 있어요.'} 새 게임을 시작해 주세요.`);
        refresh();
      }
    } catch {
      setMessage('저장 데이터를 불러오는 중 오류가 발생했습니다.');
    }
    setBusy(false);
  };

  const onDelete = async () => {
    setConfirm(null);
    try {
      await storage.deleteSave();
      setMessage('저장 데이터를 삭제했습니다.');
    } catch {
      setMessage('저장 데이터 삭제에 실패했습니다.');
    }
    refresh();
  };

  return (
    <div className="screen title-screen">
      <SafeImg src={uiImage('title_background')} alt="" className="title-bg" fit="cover" fallback={<div className="title-bg-fallback" />} />
      <div className="title-content">
        <SafeImg
          src={uiImage('logo')}
          alt="하루를 굽는 가게"
          className="title-logo"
          fallback={<h1 className="title-logo-text">하루를 굽는 가게</h1>}
        />
        <p className="title-tagline">붕어빵을 굽고, 사람을 만나고, 우리만의 하루를 만들어갑니다.</p>
        <div className="title-buttons">
          <button className="btn btn-primary btn-big" onClick={onNew} disabled={busy}>새 게임</button>
          <button className="btn btn-big" onClick={onContinue} disabled={busy || !hasSave}>
            이어하기{hasSave === false ? ' (저장 없음)' : ''}
          </button>
          <button className="btn btn-small btn-ghost" onClick={() => setConfirm('delete')} disabled={busy || !hasSave}>
            저장 삭제
          </button>
        </div>
        <p className="title-note">진행 상황은 이 기기의 브라우저에만 자동 저장됩니다.</p>
      </div>
      {message && (
        <div className="modal-backdrop" role="alertdialog">
          <div className="modal">
            <p>{message}</p>
            <div className="modal-actions">
              <button className="btn btn-primary" onClick={() => setMessage(null)}>확인</button>
            </div>
          </div>
        </div>
      )}
      {confirm === 'new' && (
        <ConfirmDialog
          title="새 게임을 시작할까요?"
          confirmText="새로 시작"
          danger
          onCancel={() => setConfirm(null)}
          onConfirm={() => {
            setConfirm(null);
            void startNew();
          }}
        >
          기존 저장 데이터는 삭제되고 되돌릴 수 없습니다.
        </ConfirmDialog>
      )}
      {confirm === 'delete' && (
        <ConfirmDialog title="저장 데이터를 삭제할까요?" confirmText="삭제" danger onCancel={() => setConfirm(null)} onConfirm={onDelete}>
          이 기기에 저장된 가게 진행 상황이 모두 삭제되며 되돌릴 수 없습니다.
        </ConfirmDialog>
      )}
    </div>
  );
}
