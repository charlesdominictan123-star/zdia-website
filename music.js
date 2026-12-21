(() => {
  // The studio preview is embedded. Only the top-level page plays music.
  if (window.self !== window.top) return;

  const key = 'zdia-music-position-v1';
  const audio = new Audio('/media/zdia-background.mp3');
  audio.loop = true;
  audio.preload = 'auto';
  audio.volume = 0.35;
  let saved;
  try { saved = JSON.parse(sessionStorage.getItem(key)); } catch {}
  let restored = false;

  function save() {
    if (!restored || !Number.isFinite(audio.currentTime)) return;
    try {
      sessionStorage.setItem(key, JSON.stringify({
        position: audio.currentTime, time: Date.now(), playing: !audio.paused
      }));
    } catch {}
  }

  function play() {
    if (restored && audio.paused) audio.play().catch(() => {});
  }

  audio.addEventListener('loadedmetadata', () => {
    if (saved && Number.isFinite(saved.position) && audio.duration > 0) {
      const elapsed = saved.playing && Number.isFinite(saved.time)
        ? Math.max(0, (Date.now() - saved.time) / 1000) : 0;
      audio.currentTime = (saved.position + elapsed) % audio.duration;
    }
    restored = true;
    play();
  }, { once: true });
  audio.addEventListener('timeupdate', save);
  audio.addEventListener('play', save);
  window.addEventListener('pagehide', save);
  document.addEventListener('pointerdown', play, { passive: true });
  document.addEventListener('keydown', play);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) save();
    else play();
  });
})();
