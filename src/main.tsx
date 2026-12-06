import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import {notifyServiceWorkerUpdateAvailable} from './hooks/usePWAInstall';
import './index.css';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  let hadControllerOnLoad = !!navigator.serviceWorker.controller;
  let refreshing = false;

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadControllerOnLoad) {
      hadControllerOnLoad = true;
      return;
    }
    if (refreshing) return;

    // Avoid cutting off active audio playback mid-song; offer a one-click refresh banner
    const activeAudio = document.querySelector('audio');
    if (activeAudio && !activeAudio.paused && !activeAudio.ended) {
      notifyServiceWorkerUpdateAvailable(() => {
        window.location.reload();
      });
      return;
    }

    refreshing = true;
    window.location.reload();
  });

  const updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      notifyServiceWorkerUpdateAvailable(() => updateSW(true));
    },
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;

      const checkForUpdate = () => {
        if (navigator.onLine) {
          void registration.update().catch(() => {});
        }
      };

      window.setInterval(checkForUpdate, 30 * 60 * 1000);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          checkForUpdate();
        }
      });
    },
  });
}

createRoot(document.getElementById('root')!).render(<App />);
