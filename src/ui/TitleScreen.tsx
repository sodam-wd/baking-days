import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { gameStore } from '../game';
import * as storage from '../storage';
import { CONFIG } from '../data';
import { uiImage } from '../assets/manifest';
import {
  dismissInstallThisSession, enterFullscreen, installDismissedThisSession, installMode, isFullscreen, promptInstall, subscribeInstall,
} from '../pwa';
import { SafeImg } from './SafeImg';
import { ConfirmDialog } from './common';

type Confirm = null | 'new' | 'delete';

/** 사용자 탭 안에서 전체 화면 요청 (D107) */
function goFullscreen() {
  if (!isFullscreen()) void enterFullscreen();
}

export function TitleScreen() {
  const [hasSave, setHasSave] = useState<boolean | null>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [naming, setNaming] = useState(false);
  const mode = useSyncExternalStore(subscribeInstall, installMode, () => 'none' as const);
  const [installHidden, setInstallHidden] = useState(() => installDismissedThisSession());

  const refresh = () => {
    storage
      .hasSave()
      .then(setHasSave)
      .catch(() => setHasSave(false));
  };
  useEffect(refresh, []);

  /** 가게 이름 입력 후 새 게임 시작 (D108) */
  const startNew = async (shopName: string) => {
    setBusy(true);
    try {
      if (hasSave) await storage.deleteSave();
    } catch {
      /* 삭제 실패해도 새 게임은 진행(자동 저장이 덮어씀) */
    }
    gameStore.dispatch({ type: 'NEW_GAME', shopName: shopName.trim() || undefined });
    setBusy(false);
  };

  const onNew = () => {
    goFullscreen();
    if (hasSave) setConfirm('new');
    else setNaming(true);
  };

  const onContinue = async () => {
    goFullscreen();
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
            이어하기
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
            setNaming(true);
          }}
        >
          기존 저장 데이터는 삭제되고 되돌릴 수 없습니다.
        </ConfirmDialog>
      )}
      {naming && (
        <ShopNameDialog
          onCancel={() => setNaming(false)}
          onConfirm={(name) => {
            setNaming(false);
            void startNew(name);
          }}
        />
      )}
      {!installHidden && mode !== 'none' && !naming && !confirm && !message && (
        <InstallDialog
          mode={mode}
          onClose={() => setInstallHidden(true)}
        />
      )}
      {confirm === 'delete' && (
        <ConfirmDialog title="저장 데이터를 삭제할까요?" confirmText="삭제" danger onCancel={() => setConfirm(null)} onConfirm={onDelete}>
          이 기기에 저장된 가게 진행 상황이 모두 삭제되며 되돌릴 수 없습니다.
        </ConfirmDialog>
      )}
    </div>
  );
}

/** PWA 설치 안내 팝업 (D107). 'prompt' → 설치 창, 'ios' → 공유 → 홈 화면에 추가, 'manual' → 브라우저 메뉴 안내 */
function InstallDialog({ mode, onClose }: { mode: 'prompt' | 'ios' | 'manual'; onClose: () => void }) {
  const [installing, setInstalling] = useState(false);
  const continueInBrowser = () => {
    dismissInstallThisSession();
    goFullscreen();
    onClose();
  };
  const install = async () => {
    setInstalling(true);
    try {
      const ok = await promptInstall();
      if (ok) {
        dismissInstallThisSession();
        onClose();
      }
    } finally {
      setInstalling(false);
    }
  };
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="앱으로 설치 안내">
      <div className="modal install-modal">
        <h2>
          <SafeImg src={uiImage('icon')} alt="" className="install-icon" fit="cover" />
          앱으로 설치하면 화면이 꽉 차요
        </h2>
        {mode === 'prompt' && <p>앱으로 설치하면 브라우저 주소창 없이 전체 화면으로 열리고, 인터넷이 없어도 이어서 할 수 있어요.</p>}
        {mode === 'ios' && (
          <>
            <p>iPhone·iPad에서는 Safari에서 이렇게 설치할 수 있어요.</p>
            <ol className="install-steps">
              <li>
                화면 아래의 공유 버튼{' '}
                <svg className="install-share" width="22" height="22" viewBox="0 0 24 24" aria-label="공유"><path d="M12 3v12M7 8l5-5 5 5" stroke="#3b7bd6" strokeWidth="2" fill="none" strokeLinecap="round" /><rect x="4" y="10" width="16" height="11" rx="2" stroke="#3b7bd6" strokeWidth="2" fill="none" /></svg>{' '}
                을 누르고
              </li>
              <li>&lsquo;홈 화면에 추가&rsquo;를 선택하세요.</li>
            </ol>
          </>
        )}
        {mode === 'manual' && (
          <>
            <p>브라우저 메뉴에서 설치할 수 있어요.</p>
            <ol className="install-steps">
              <li>브라우저 오른쪽 위(또는 아래) 메뉴 ⋮ 를 열고</li>
              <li>&lsquo;앱 설치&rsquo; 또는 &lsquo;홈 화면에 추가&rsquo;를 선택하세요.</li>
            </ol>
          </>
        )}
        <div className="modal-actions">
          <button className="btn" onClick={continueInBrowser}>브라우저에서 계속</button>
          {mode === 'prompt' && (
            <button className="btn btn-primary" onClick={() => void install()} disabled={installing}>앱으로 설치</button>
          )}
        </div>
      </div>
    </div>
  );
}

/** 새 게임: 가게 이름 정하기 (D108). 빈 값이면 기본 이름. */
function ShopNameDialog({ onCancel, onConfirm }: { onCancel: () => void; onConfirm: (name: string) => void }) {
  const max = CONFIG.shopNameMaxLength ?? 10;
  const placeholder = CONFIG.defaultShopName ?? '우리 붕어빵';
  const [name, setName] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    // 전체 화면 전환 직후에도 포커스가 들어가도록 다음 프레임에 포커스
    const t = window.setTimeout(() => inputRef.current?.focus(), 60);
    return () => clearTimeout(t);
  }, []);
  const chars = Array.from(name);
  const submit = () => onConfirm(chars.slice(0, max).join('').trim());
  return (
    <div className="modal-backdrop top" role="dialog" aria-modal="true" aria-label="가게 이름 정하기">
      <form
        className="modal name-modal"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <h2>가게 이름을 정해 주세요</h2>
        <label className="name-field">
          <span className="muted">간판과 화면 위쪽에 표시돼요. 비워 두면 &lsquo;{placeholder}&rsquo;로 시작해요.</span>
          <input
            ref={inputRef}
            className="name-input"
            type="text"
            inputMode="text"
            enterKeyHint="done"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            value={name}
            placeholder={placeholder}
            aria-label="가게 이름"
            onChange={(e) => {
              const v = e.target.value;
              // 한글 조합 중에도 잘리지 않도록 글자 수 초과분만 정리
              setName(Array.from(v).length > max ? Array.from(v).slice(0, max).join('') : v);
            }}
          />
          <span className="name-count">{Math.min(chars.length, max)} / {max}자</span>
        </label>
        <div className="name-preview" aria-hidden>
          <div className="service-sign">
            <span className="sign-name">{name.trim() || placeholder}</span>
          </div>
        </div>
        <div className="modal-actions">
          <button type="button" className="btn" onClick={onCancel}>취소</button>
          <button type="submit" className="btn btn-primary">이 이름으로 시작</button>
        </div>
      </form>
    </div>
  );
}
