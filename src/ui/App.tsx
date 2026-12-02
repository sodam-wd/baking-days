// visual(T2) 소유. 16:9 스테이지 스케일, 화면 라우팅, 영업 TICK 루프.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { gameStore, useGame, startAutosave } from '../game';
import { STAGE_W, STAGE_H, MAX_TICK_DT_MS } from './layout';
import { TitleScreen } from './TitleScreen';
import { ManagementScreen } from './ManagementScreen';
import { ServiceScreen } from './ServiceScreen';
import { SettlementScreen } from './SettlementScreen';
import { ClosedScreen } from './ClosedScreen';
import { Toasts } from './Toasts';
import './styles.css';

function useStageScale() {
  const [view, setView] = useState({ scale: 1, portrait: false });
  useLayoutEffect(() => {
    const update = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      setView({ scale: Math.min(w / STAGE_W, h / STAGE_H), portrait: h > w * 1.05 });
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);
  return view;
}

/** 영업 중 + 화면 보일 때만 시계 진행. 큰 dt는 clamp. 특별 대화 중에도 TICK 유지(게임이 처리). */
function useServiceTicker(paused: boolean) {
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = now - last;
      last = now;
      const s = gameStore.getState();
      if (s.phase === 'service' && document.visibilityState === 'visible' && !pausedRef.current && dt > 0) {
        gameStore.dispatch({ type: 'TICK', dtMs: Math.min(dt, MAX_TICK_DT_MS) });
      }
      raf = requestAnimationFrame(loop);
    };
    const onVis = () => {
      last = performance.now();
    };
    document.addEventListener('visibilitychange', onVis);
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);
}

let autosaveStarted = false;

export function App() {
  const { scale, portrait } = useStageScale();
  const phase = useGame((s) => s.phase);
  // 세로 회전 안내 중에는 영업 시계를 멈춘다
  useServiceTicker(portrait);
  const [saveError, setSaveError] = useState<string | null>(null);
  useEffect(() => {
    if (!autosaveStarted) {
      autosaveStarted = true;
      startAutosave((msg) => setSaveError(msg));
    }
  }, []);

  let screen;
  switch (phase) {
    case 'management':
      screen = <ManagementScreen />;
      break;
    case 'service':
      screen = <ServiceScreen />;
      break;
    case 'settlement':
      screen = <SettlementScreen />;
      break;
    case 'closed':
      screen = <ClosedScreen />;
      break;
    case 'title':
    default:
      screen = <TitleScreen />;
  }

  return (
    <div className="viewport">
      <div
        className="stage"
        style={{ width: STAGE_W, height: STAGE_H, transform: `translate(-50%, -50%) scale(${scale})` }}
      >
        {screen}
        <Toasts />
        {saveError && (
          <button className="toast toast-error save-error" onClick={() => setSaveError(null)}>
            <b>저장 오류</b> {saveError} (이 기기의 저장 공간/브라우저 설정을 확인해 주세요)
          </button>
        )}
      </div>
      {portrait && (
        <div className="rotate-overlay" role="alert">
          <svg viewBox="0 0 120 120" width="120" height="120" aria-hidden>
            <rect x="38" y="20" width="44" height="76" rx="8" fill="none" stroke="#FFF3DF" strokeWidth="5" />
            <path d="M20 92 Q20 108 40 108" stroke="#E9B567" strokeWidth="5" fill="none" strokeLinecap="round" />
            <path d="M34 101 L41 108 L34 115" stroke="#E9B567" strokeWidth="5" fill="none" strokeLinecap="round" />
          </svg>
          <p>기기를 가로로 돌려 주세요</p>
          <p className="small">하루를 굽는 가게는 가로 화면에서 플레이합니다.</p>
        </div>
      )}
    </div>
  );
}
