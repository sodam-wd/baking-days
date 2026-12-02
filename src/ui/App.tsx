// visual 소유. 풀블리드 스테이지 스케일(D105), 화면 라우팅, 영업 TICK 루프.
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

/**
 * 풀블리드 스테이지(D105): 레터박스 없이 뷰포트를 정확히 채운다.
 * scale = min(vw/1280, vh/720), 논리 크기 = (vw/scale)×(vh/scale) ≥ 1280×720.
 */
function useStageScale() {
  const [view, setView] = useState({ scale: 1, w: STAGE_W, h: STAGE_H, portrait: false });
  useLayoutEffect(() => {
    const update = () => {
      const vv = window.visualViewport;
      const vw = window.innerWidth;
      // 모바일 키보드가 올라오면 보이는 영역(visualViewport)에 맞춰 입력창이 가려지지 않게 한다
      const vh = vv ? Math.min(window.innerHeight, vv.height) : window.innerHeight;
      const scale = Math.max(0.01, Math.min(vw / STAGE_W, vh / STAGE_H));
      setView({ scale, w: vw / scale, h: vh / scale, portrait: vh > vw * 1.05 });
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    window.visualViewport?.addEventListener('resize', update);
    document.addEventListener('fullscreenchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      window.visualViewport?.removeEventListener('resize', update);
      document.removeEventListener('fullscreenchange', update);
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
  const { scale, w, h, portrait } = useStageScale();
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
        style={{
          width: w,
          height: h,
          transform: `scale(${scale})`,
          ['--scale' as string]: scale,
          ['--sw' as string]: `${w}px`,
          ['--sh' as string]: `${h}px`,
          // 가운데 1280×720 설계 박스의 스테이지 내 위치(가로 가운데, 아래 정렬)
          ['--dx' as string]: `${(w - STAGE_W) / 2}px`,
          ['--dy' as string]: `${h - STAGE_H}px`,
        }}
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
