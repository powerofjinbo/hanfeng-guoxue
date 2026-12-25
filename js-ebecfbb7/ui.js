// ui.js : language, sound, menu. Shared by every page.
const root = document.documentElement, $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
export function setLang(l, save = true) { root.dataset.lang = l; root.lang = l === 'en' ? 'en' : 'zh-Hans'; const d = root.dataset; if (d.tzh) document.title = l === 'zh' ? d.tzh : l === 'en' ? d.ten : `${d.tzh} ${d.ten}`; $$('[data-set-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.setLang === l)); if (save) try { localStorage.setItem('lang', l); } catch (e) {} dispatchEvent(new Event('langchange')); }
$$('[data-set-lang]').forEach(b => b.addEventListener('click', () => { const y = anchor(); setLang(b.dataset.setLang); y(); })); setLang(root.dataset.lang, false);
/** keep the reader where they were when the page grows or shrinks */
function anchor() { const e = $$('.beat, .reel, .sheet').find(x => { const r = x.getBoundingClientRect(); return r.bottom > innerHeight * .4; }); if (!e) return () => {}; const t = e.getBoundingClientRect(), k = Math.max(0, (innerHeight * .4 - t.top) / t.height); return () => { const n = e.getBoundingClientRect(); scrollBy({ top: n.top + k * n.height - innerHeight * .4, behavior: 'instant' }); }; }
// menu on small screens
const mb = $('.menu'), links = $('#links'); const openMenu = v => { root.classList.toggle('menu-open', v); mb.setAttribute('aria-expanded', v); $$('main,.foot').forEach(e => { e.inert = v; }); if (v) $('a', links).focus(); }; matchMedia('(max-aspect-ratio:85/100),(max-width:760px)').addEventListener('change', e => { if (!e.matches && root.classList.contains('menu-open')) openMenu(false); }); mb?.addEventListener('click', () => openMenu(!root.classList.contains('menu-open'))); links?.addEventListener('click', e => e.target.closest('a') && openMenu(false)); addEventListener('keydown', e => { if (e.key === 'Escape' && root.classList.contains('menu-open')) { openMenu(false); mb.focus(); } });
// sound: off until asked for
let ac, gain, on = false, low = false, loading = null; const sb = $('.sound');
async function sound(v) {
  on = v; sb.setAttribute('aria-pressed', v); sb.setAttribute('aria-label', v ? sb.dataset.on : sb.dataset.off); try { sessionStorage.setItem('sound', v ? 1 : 0); } catch (e) {}
  if (v && !ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); gain = ac.createGain(); gain.gain.value = 0; gain.connect(ac.destination); loading = fetch('media/ambient.m4a').then(r => r.arrayBuffer()).then(b => ac.decodeAudioData(b)).then(b => { const s = ac.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = 0; s.loopEnd = Math.min(60, b.duration); s.connect(gain); s.start(); }).catch(() => { sb.hidden = true; }); }
  if (ac) { if (v) ac.resume(); const n = ac.currentTime; gain.gain.cancelScheduledValues(n); gain.gain.setTargetAtTime(v && !low ? .55 : 0, n, v ? 1.2 : .25); if (!v) setTimeout(() => !on && ac.suspend(), 1500); }
}
sb?.addEventListener('click', () => sound(!on)); document.addEventListener('visibilitychange', () => { if (ac) document.hidden ? ac.suspend() : on && ac.resume(); });
export const hush = v => { low = v; if (ac && on) gain.gain.setTargetAtTime(v ? 0 : .55, ac.currentTime, .3); };

export const sounding = () => on;
// a visitor who asked for sound keeps it on the next page, except on the home page, where the film starts muted; browsers may wait for the first touch there
try { if (sb && !document.body.classList.contains('home') && sessionStorage.getItem('sound') === '1') { sound(true); const go = () => { if (on) ac.resume(); }; for (const k of ['pointerdown', 'keydown']) addEventListener(k, go, { once: true }); } } catch (e) {}
const yr = $('#yr'); if (yr) yr.textContent = Math.max(+yr.textContent, new Date().getFullYear());
