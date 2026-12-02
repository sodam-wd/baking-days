/**
 * 리더(T4) 소유: PWA 설치 안내와 전체 화면 API (D107).
 * UI(visual)는 아래 함수만 사용한다.
 */

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as BeforeInstallPromptEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    try { localStorage.setItem('bd-installed', '1'); } catch { /* 무시 */ }
    notify();
  });
}

/** 홈 화면 앱(설치된 PWA)으로 실행 중인지 */
export function isStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: fullscreen)').matches ||
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

export function isIOS(): boolean {
  const ua = navigator.userAgent;
  return /iPad|iPhone|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1);
}

/**
 * 설치 안내 방식
 *  - 'prompt'  : 브라우저 설치 창을 띄울 수 있음 (Chrome/Edge/Android) → promptInstall()
 *  - 'ios'     : Safari 공유 버튼 → '홈 화면에 추가' 안내 문구 표시
 *  - 'manual'  : 자동 설치 창 불가. 브라우저 메뉴의 '앱 설치/홈 화면에 추가' 안내
 *  - 'none'    : 이미 앱으로 실행 중 → 안내 불필요
 */
export type InstallMode = 'prompt' | 'ios' | 'manual' | 'none';
export function installMode(): InstallMode {
  if (isStandalone()) return 'none';
  if (deferred) return 'prompt';
  if (isIOS()) return 'ios';
  return 'manual';
}

export async function promptInstall(): Promise<boolean> {
  if (!deferred) return false;
  const ev = deferred;
  deferred = null;
  await ev.prompt();
  const { outcome } = await ev.userChoice;
  notify();
  return outcome === 'accepted';
}

/** 설치 가능 상태 변화 구독 (React useSyncExternalStore 등에서 사용) */
export function subscribeInstall(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** '나중에' 선택 기억 (이번 접속 동안만 다시 안 띄움) */
export function dismissInstallThisSession(): void {
  try { sessionStorage.setItem('bd-install-dismissed', '1'); } catch { /* 무시 */ }
}
export function installDismissedThisSession(): boolean {
  try { return sessionStorage.getItem('bd-install-dismissed') === '1'; } catch { return false; }
}

/** 브라우저에서도 화면을 꽉 채우기 위한 전체 화면 요청. 사용자 탭 이벤트 안에서 호출해야 한다. */
export async function enterFullscreen(): Promise<void> {
  const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> };
  try {
    if (!document.fullscreenElement) {
      if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' });
      else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen();
    }
    const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
    await o.lock?.('landscape').catch(() => undefined);
  } catch {
    /* iOS Safari 등 미지원: 무시 */
  }
}

export function isFullscreen(): boolean {
  return !!document.fullscreenElement || isStandalone();
}

export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((err) => {
      console.warn('서비스 워커 등록 실패', err);
    });
  });
}
