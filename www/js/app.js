'use strict';
/* ========== Start-up ========== */
(async function start() {
  await loadState();
  seed(); migrate3();
  if (isDemo() && !S.settings.demoBuilt) buildDemo();
  window.addEventListener('hashchange', render);
  render();
  setTimeout(() => cloudSync(), 2500); setTimeout(setupReminder, 6000); setInterval(localNotify, 10 * 60 * 1000);
  window.addEventListener('online', () => cloudSync());
  setInterval(() => cloudSync(), 5 * 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') cloudSync(); else flush(); });
  const C = window.Capacitor;
  if (C && C.Plugins && C.Plugins.App && isNative()) {
    C.Plugins.App.addListener('backButton', () => {
      if ($('#modal').classList.contains('show')) { closeModal(); return; }
      if (parseHash()[0] === 'home') C.Plugins.App.exitApp(); else history.back();
    });
  }
  if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !isNative()) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
