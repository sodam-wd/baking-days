// 리더(T4) 소유: 서비스 워커 등록. 개발 서버에서는 등록하지 않는다.
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((err) => {
      console.warn('서비스 워커 등록 실패', err);
    });
  });
}
