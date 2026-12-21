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


;(()=>{if(window.top!==window.self)return;let overlay=null,previous=null;
function close(){if(!overlay)return;overlay.remove();overlay=null;if(previous&&previous.isConnected)previous.focus();}
window.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('a[href]');if(!a)return;const u=new URL(a.href,location.href);if(u.origin!==location.origin||u.pathname!=='/member-login')return;e.preventDefault();e.stopImmediatePropagation();if(overlay)return;previous=a;overlay=document.createElement('iframe');overlay.title='ZDIA account login';overlay.src='/member-login?embed=1';Object.assign(overlay.style,{position:'fixed',inset:'0',width:'100%',height:'100%',border:'0',zIndex:'2147483647',background:'#0b0a08'});document.body.append(overlay);overlay.focus();},true);
window.addEventListener('message',e=>{if(!overlay||e.origin!==location.origin||e.source!==overlay.contentWindow)return;if(e.data?.type==='zdia-login-close')close();if(e.data?.type==='zdia-login-navigate'&&['#home','#solutions','#contact','#about'].includes(e.data.hash)){const hash=e.data.hash;close();location.hash=hash;}});
})();
