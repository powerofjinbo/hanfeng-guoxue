// home.js : the moon rises out of the sea, turns into the first frame of the short film, and the film plays; then dawn, the school, the teacher. The pages for teacher, courses and contact use the same script with one scene each.
// The scroll position drives a live, film-like stage behind the page.
import { hush, sounding } from './ui.js'; import { Stage } from './stage.js'; import { Director, Quality, sat, sm } from './director.js';
const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)], root = document.documentElement; const cv = $('#stage'), still = $('#still'), els = $$('[data-beat]'), scenes = JSON.parse($('#scenes').textContent), calm = matchMedia('(prefers-reduced-motion: reduce)');
const beats = els.map(e => ({ ...scenes.beats[e.dataset.beat], key: e.dataset.beat })), day = els.map(e => !!e.closest('.day')), at = k => els.findIndex(e => e.dataset.beat === k), HERO = at('hero'), FILM = at('rise');

// ───── where are we: a number like 1.35 = 35% of the way from beat 1 to beat 2, resting on whole numbers while a panel is being read
let spans = [], vh = innerHeight, tall = false;
function measure() {
  vh = innerHeight; tall = innerWidth / vh < .85; for (const e of els) { const b = $('.panel', e); if (b) e.style.setProperty('--over', (tall ? 0 : Math.max(0, b.offsetHeight - vh)) + 'px'); }
  els[0].getBoundingClientRect(); const y0 = scrollY; // read only after the heights are set: the browser may move the page to keep its place
  spans = els.map((e, i) => { const r = e.getBoundingClientRect(), t = r.top + y0, pin = Math.max(0, r.height - vh); if (i === HERO) return [t, t + vh * .02]; if (i === FILM) return [t - 2, t + pin]; return tall ? [t - vh * .12, t + Math.max(pin, r.height - vh * .92)] : [t - vh * .06, t + pin + vh * .04]; });
}
function where(y) { if (y <= spans[0][1]) return 0; for (let i = 0; i < spans.length; i++) { if (y <= spans[i][1]) return y >= spans[i][0] ? i : i - 1 + sat((y - spans[i - 1][1]) / Math.max(1, spans[i][0] - spans[i - 1][1])); } return spans.length - 1; }
let near = -1;
function paper() { // copy fades by scroll alone, so reading never waits for the picture
  const y = scrollY; els.forEach((e, i) => { if ((tall && i !== HERO && !beats[i].freeze) || day[i] || calm.matches) { e.style.removeProperty('--v'); e.classList.remove('off'); return; } const r = spans[i]; const v = y < r[0] ? 1 - (r[0] - y) / (vh * .42) : y > r[1] ? 1 - (y - r[1]) / (vh * .36) : 1; const s = sat(v); e.style.setProperty('--v', s.toFixed(3)); e.classList.toggle('off', s < .02); });
  const n = Math.round(where(y)); if (n !== near) { near = n; posters(n); }
  const bar = innerHeight * .06, probe = els.findIndex(e => { const r = e.getBoundingClientRect(); return r.top <= bar && r.bottom > bar; }); root.classList.toggle('on-day', probe >= 0 && day[probe] && !(probe + 1 < els.length && !day[probe + 1] && where(y) > probe + .66)); // the bar turns dark together with the sky
  const box = probe >= 0 && $('.panel,.sheet,.went', els[probe]), rs = box ? [...box.children].map(e => e.getBoundingClientRect()).filter(r => r.height) : []; root.classList.toggle('on-text', rs.some(r => r.top < 60) && rs.some(r => r.bottom > 0));
}
// ───── 4K stills: shown for good where the live picture cannot run. The very first one is the sea before the moon has risen, which is also how the live picture opens
let live = false, off = false; const name = n => n === HERO ? (off ? 'hero' : 'under') : n === FILM ? 'moon' : beats[n].key;
function posters(n) { if (live) return; const k = name(n); if (still.dataset.k === k) return; still.dataset.k = k; const im = new Image(); im.onload = () => { if (still.dataset.k !== k || live) return; im.className = 'in'; still.append(im); setTimeout(() => { while (still.children.length > 1) still.firstChild.remove(); }, 1500); }; im.src = `img/poster/${k + (tall ? '-tall' : '')}.webp`; im.alt = ''; }

// ───── the stage
let st, dir, q, p = 0, last = 0, T0 = 0, cut = 0, dark = 0, wait = 0, form = 0, intro = 1; const frames = new Map(); let wake = () => {};
const frame = b => { if (!frames.has(b.key)) { const c = { ...b }; if (tall && b.castTall) c.cast = b.castTall; frames.set(b.key, dir.frame(c, cv.clientWidth / cv.clientHeight)); } return frames.get(b.key); }, under = { ...scenes.beats.under, key: 'under' };
const names = b => ((tall && b.castTall) || b.cast || []).map(c => c.id).filter(id => dir.has(id)), cast = i => i < 0 || i >= beats.length ? [] : names(beats[i]), ready = i => cast(i).every(id => st.figs.get(id)?.on);
let later = 0; const again = () => { clearTimeout(later); later = setTimeout(() => fetchAround(Math.round(p)), 1500); };
function fetchAround(i) { // on a slow line the film comes first: other figures wait until eight seconds of it are in hand
  if (on && (!rv.paused || fill) && !rv.error && ahead() < Math.min(8, (rv.duration || 99) - rv.currentTime - .2)) return again();
  const want = new Set(); for (const k of [i, i + 1, i - 1, i + 2]) cast(k).forEach(id => want.add(id)); for (const id of want) st.load(id).catch(() => {}); }
const ptr = { x: 0, y: 0, tx: 0, ty: 0 }; addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { ptr.tx = e.clientX / innerWidth * 2 - 1; ptr.ty = 1 - e.clientY / innerHeight * 2; } }, { passive: true });
function step(dt) {
  const goal = where(scrollY); if (intro < 1) { intro = Math.min(1, intro + dt / (goal > .02 ? 1.1 : 4.6)); if (intro < 1) return; form = 1; }
  let to = goal; const far = Math.abs(goal - p);
  if (far > 1.7 && !cut) cut = 1; // a long jump is a cut through black, not a scramble through every scene
  if (cut === 1) { dark = Math.min(1, dark + dt / .32); if (dark >= 1) { p = Math.abs(goal - Math.round(goal)) < .02 ? Math.round(goal) : goal; fetchAround(Math.round(p)); if (ready(Math.floor(p)) || (wait += dt) > 5) { cut = 2; wait = 0; form = 0; } } return; }
  if (cut === 2) { dark = Math.max(0, dark - dt / .6); if (!dark) cut = 0; }
  form = Math.min(1, form + dt / 2.6); const i = Math.floor(p + 1e-6), lim = dt * (p < 1 ? .62 : .78); if (to > p && !ready(Math.min(beats.length - 1, i + 1)) && (wait += dt) < 6) to = Math.min(to, i + .001 > p ? i : p); else if (to > p) wait = 0;
  let v = (to - p) * (1 - Math.exp(-dt * 5.5)); v = Math.max(-lim, Math.min(lim, v)); p += v; if (Math.abs(to - p) < .0004) p = to;
}
function draw(T) {
  const o = { T, px: ptr.x, py: ptr.y, still: calm.matches }; let S;
  if (intro < 1) S = dir.state(frame(under), frame(beats[HERO]), 1 - (1 - intro) ** 1.6, o);
  else { const i = Math.min(beats.length - 1, Math.max(0, Math.floor(p + 1e-6))), j = Math.min(beats.length - 1, i + 1), u = p - i, A = frame(beats[i]), B = u > 1e-4 ? frame(beats[j]) : A; S = dir.state(A, B, u > 1e-4 ? u : 0, { ...o, form: ready(i) ? form : 0 }); if (u <= 1e-4 && form < 1) S.draws.forEach(d => d.form = Math.min(d.form, form)); }
  S.fade = 1 - sm(dark); st.render(T, S);
}
const size = () => innerWidth + 'x' + ($('.pin')?.offsetHeight || 0); let rz = 0, wide = size(), spot = [0, 0], dirty = false; measure(); paper(); addEventListener('scroll', () => { if (!rz) spot = mark(); paper(); wake(); }, { passive: true });
// a change of size (a turned phone, a resized window, full screen) keeps the reader at the same moment; a phone hiding its address bar moves nothing
function mark() { const w = where(scrollY), i = Math.floor(w), s = spans[i]; return [w, w === i ? sat((scrollY - s[0]) / Math.max(1, s[1] - s[0])) : 0]; }
function place([w, f]) { const i = Math.floor(w), s = spans[i]; return w === i ? s[0] + f * (s[1] - s[0]) : s[1] + (w - i) * (spans[i + 1][0] - s[1]); }
const re = () => { clearTimeout(rz); rz = setTimeout(() => { const was = tall; measure(); frames.clear(); q?.fit(); calmAt = 0; if (was !== tall && live) { fetchAround(Math.round(p)); form = 0; intro = 1; } if (was !== tall && reel) { if (!rv.dataset.k) first(); else if (on) { if (held) { reelSrc(); reelMark(); } else roll(); } } if (size() !== wide) { wide = size(); if (scrollY > 0) scrollTo({ top: Math.max(0, place(spot)), behavior: 'instant' }); } rz = 0; paper(); reelTick(); dirty = true; wake(); }, 120); }; addEventListener('resize', re); addEventListener('langchange', () => requestAnimationFrame(() => { measure(); paper(); dirty = true; wake(); })); document.fonts?.ready.then(() => { measure(); paper(); }); addEventListener('load', () => { measure(); paper(); });
const stills = () => { live = false; off = true; root.classList.remove('live'); root.classList.add('stills'); near = -1; paper(); };
async function start() {
  const url = new URLSearchParams(location.search); if (url.has('still')) throw new Error('stills asked for'); const looks = await fetch('data/looks.json').then(r => r.json()); dir = new Director(looks); const phone = matchMedia('(pointer:coarse)').matches || innerWidth < 720; st = new Stage(cv, { base: './', hi: !phone && !url.has('lite') }); await st.init(); let stop = false; cv.addEventListener('webglcontextlost', e => { e.preventDefault(); stop = true; wake = () => {}; stills(); }, { once: true }); cv.addEventListener('webglcontextrestored', () => { dark = cut = wait = 0; form = 1; frames.clear(); start().catch(stills); }, { once: true });
  q = new Quality(st, cv, phone); p = Math.round(where(scrollY)); await Promise.race([Promise.all(cast(p).map(id => st.load(id))).catch(() => {}), new Promise(r => setTimeout(r, 7000))]); fetchAround(p);
  if (calm.matches) { let busy = false, k = Math.round(p); const now = () => Math.round(where(scrollY)); wake = async () => { if (busy) return; busy = true; while (now() !== k || dirty) { k = now(); dirty = false; p = Math.round(where(scrollY)); form = 1; for (const all of [0, 1]) { await Promise.all(cast(p).map(id => st.load(id).then(f => all && f.full).catch(() => {}))); if (stop) return; draw(40); if (now() !== k) break; } fetchAround(p); } busy = false; }; form = 1; dirty = true; setTimeout(() => wake(), 0); draw(40); live = true; root.classList.add('live'); return; }
  if (p === HERO && scrollY < vh * .1) intro = 0; T0 = performance.now(); last = T0;
  const loop = now => { if (stop) return; requestAnimationFrame(loop); if (document.hidden || covered()) { if (on && p !== FILM) { p = FILM; intro = form = 1; cut = dark = wait = 0; } last = now; return; } const ms = now - last; last = now; const dt = Math.min(.05, ms / 1000); ptr.x += (ptr.tx - ptr.x) * dt * 2; ptr.y += (ptr.ty - ptr.y) * dt * 2; const b = Math.round(p); step(dt); if (Math.round(p) !== b) fetchAround(Math.round(p)); q.tick(ms); draw(30 + (now - T0) / 1000); if (p > .9 && p < 1.2) reelTick(); if (!live) { live = true; root.classList.add('live'); } };
  requestAnimationFrame(loop); window.__site = { st, dir, q, get p() { return p; }, get intro() { return intro; }, where, spans: () => spans };
}
start().catch(e => { console.info('live picture off:', e.message); stills(); });

// ───── the short film. It takes over from the live moon, which by then stands exactly where the film's first frame has it
const reel = $('.reel'), pin = reel && $('.pin', reel), rv = reel && $('video', reel), hold = reel && $('.hold', reel), loudB = reel && $('.loud', reel); let on = false, since = 0, fade = -1, loud = false, toFilm = false, held = calm.matches || !!navigator.connection?.saveData;
let calmAt = 0; function covered() { const b = beats[Math.round(p)], set = b?.freeze && Math.abs(p - Math.round(p)) < 5e-4 && Math.abs(where(scrollY) - p) < 5e-4 && !cut && form >= 1; if (!set) calmAt = 0; else if (!calmAt) calmAt = performance.now(); return (on && fade > .995 && performance.now() - since > 1100) || (set && performance.now() - calmAt > 900); } // nothing to redraw behind the film, or behind the globe once the night has settled
// Which file: the sharpest one the line can carry. Rates in Mbit/s, sharpest first; if the picture ever stands still, the next lighter file takes over at the same moment
const RATE = { big: 8.7, small: 6.4, lite: 1.7, tall: 4.5, tallLite: 1.6 }, ladder = () => tall ? ['tall', 'tallLite'] : innerWidth * devicePixelRatio > 2100 && !matchMedia('(pointer: coarse)').matches ? ['big', 'small', 'lite'] : ['small', 'lite'];
function speed() { // what this page's own files have shown of the line; the figure is kept for the next visit, when they come from the cache
  let n = 0, busy = 0, end = 0; for (const e of performance.getEntriesByType('resource').filter(e => e.transferSize > 6e4 && !e.name.endsWith('.mp4')).sort((a, b) => a.startTime - b.startTime)) { n += e.transferSize; busy += Math.max(0, e.responseEnd - Math.max(e.requestStart || e.startTime, end)); end = Math.max(end, e.responseEnd); }
  try { if (n > 5e5 && busy) { const v = n * 8 / 1000 / busy; localStorage.setItem('mbps', v.toFixed(1)); return v; } return +localStorage.getItem('mbps') || navigator.connection?.downlink || 9; } catch (e) { return 9; }
}
let from = 0; const first = () => { rv.poster = tall ? rv.dataset.tallPoster : rv.dataset.widePoster; }; // from: the moment at which another file goes on
function put(k) { from = rv.currentTime || from; rv.dataset.k = k; rv.preload = 'auto'; rv.src = rv.dataset[k]; }
function reelSrc() { const l = ladder(); if (l.includes(rv.dataset.k)) return; first(); const v = speed(); put(l.find(k => v > RATE[k] * 1.3) || l[l.length - 1]); }
function lighter() { // the frame on screen stays there as a still until the lighter file has reached the same moment
  const l = ladder(), k = l[l.indexOf(rv.dataset.k) + 1], t = rv.currentTime; lag = 0; stuck = k ? 0 : stuck; if (!k) return false; if (rv.readyState > 1 && t > .1) try { const c = document.createElement('canvas'); c.width = Math.min(1920, rv.videoWidth); c.height = c.width * rv.videoHeight / rv.videoWidth; c.getContext('2d').drawImage(rv, 0, 0, c.width, c.height); rv.poster = c.toDataURL('image/jpeg', .85); } catch (e) {}
  put(k); roll(); return true;
}
let came = 0, quiet = false; const SLIP = 30; // a finger's slip upwards, in px, does not end the film
let watch = 0, lag = 0, lastT = 0, stuck = 0, fill = 0, denied = false; const ahead = () => { const b = rv.buffered; for (let i = 0; i < b.length; i++) if (b.start(i) <= rv.currentTime + .1 && b.end(i) > rv.currentTime) return b.end(i) - rv.currentTime; return 0; };
function guard() { // four times a second while the film is on
  if (held || denied || document.hidden) { stuck = 0; pin.classList.remove('wait'); return; }
  if (fill) { if (rv.error || ahead() > Math.min(5, rv.duration - rv.currentTime - .2) || ++fill > 40) { fill = 0; stuck = 0; roll(); } return; }
  if (rv.paused && !rv.error) { stuck = 0; if (loud) { held = true; hush(quiet); reelMark(); } else roll(); return; } // stopped from outside: a media key, a pulled-out headphone, a call
  const t = rv.currentTime; lag = t < lastT ? lag : Math.max(0, lag + .225 - (t - lastT)); stuck = t === lastT ? stuck + 1 : 0; lastT = t; if (lag > 1.8) { lag = 0; if (lighter()) return; } // it runs, but slower than the clock: too heavy for this machine
  pin.classList.toggle('wait', stuck > 2); if (stuck > 2 && st?.drop()) again(); // the film stands still: whatever the opening is still fetching gives way
  if (stuck < (rv.error ? 1 : 7) || lighter()) return;
  if (rv.error) { if (stuck % 12 === 0) { rv.load(); roll(); } } else if (rv.readyState < 3) { fill = 1; rv.pause(); } else roll(); // the lightest file, and the line still cannot follow: one wait for five seconds of film is easier on the eye than many short ones
}
function reelMark() { const go = !rv.paused || fill > 0; hold.classList.toggle('on', go); hold.setAttribute('aria-label', go ? hold.dataset.pause : hold.dataset.play); loudB.classList.toggle('on', loud); pin.classList.toggle('tap', on && rv.paused && (denied || held) && !rv.played.length); } // never started, because the visitor or the browser wants no motion unasked: the play button stands in the middle
function roll() { reelSrc(); fill = 0; denied = false; rv.muted = !loud; const no = e => { if (e.name !== 'NotAllowedError') return; if (!rv.muted) { rv.muted = true; loud = false; hush(quiet); reelMark(); rv.play().catch(no); } else { denied = true; reelMark(); } }; rv.play()?.catch(no); }
function reelTick() {
  if (!reel || rz) return; const r = reel.getBoundingClientRect(), h = pin.offsetHeight, here = r.top <= (on ? SLIP : 3) && r.bottom > h; if (!here) came = 0; else if (!came) { came = performance.now(); setTimeout(reelTick, 2650); }
  const there = here && (on || !live || calm.matches || p > .985 || performance.now() - came > 2600), f = sat((r.bottom - h) / (h * .45));
  if (f !== fade) { fade = f; pin.style.setProperty('--r', f.toFixed(3)); try { rv.volume = f; } catch (e) {} }
  const now = there && f > .02; if (now === on) return; on = now; since = performance.now(); pin.classList.toggle('on', on); root.classList.toggle('on-film', on);
  if (on) { from = 0; if (!loud && !quiet && sounding()) loud = true; if (!held) { rv.currentTime = 0; roll(); } else if (!rv.dataset.k) first(); hush(quiet || loud && !held); reelMark(); clearInterval(watch); stuck = fill = lag = 0; watch = setInterval(guard, 250); if (toFilm) hold.focus({ preventScroll: true }); toFilm = false; } else { loud = false; hush(false); clearInterval(watch); fill = 0; pin.classList.remove('wait'); setTimeout(() => { if (!on) rv.pause(); }, 500); }
}
if (reel) {
  hold.addEventListener('click', () => { held = !rv.paused || fill > 0; if (held) { fill = 0; rv.pause(); reelMark(); } else roll(); hush(quiet || loud && !held); }); for (const k of ['play', 'pause']) rv.addEventListener(k, reelMark);
  const voice = v => { loud = v; quiet = !v; rv.muted = !v; if (v && rv.paused && !fill) { held = false; roll(); } hush(true); reelMark(); }; loudB.addEventListener('click', () => voice(!loud));
  $('.sound')?.addEventListener('click', () => { if (!on) { quiet = false; return; } if (!held) return voice(sounding()); loud = sounding(); quiet = !loud; rv.muted = !loud; hush(false); reelMark(); }); // the loudspeaker in the bar means the film while the film runs
  rv.addEventListener('loadedmetadata', () => { if (from > .1) rv.currentTime = from; from = 0; });
  if (location.hash === '#film' && navigator.userActivation?.hasBeenActive) loud = true; // "watch the film" was pressed before this script was there
  for (const k of ['visibilitychange', 'pageshow']) addEventListener(k, () => { if (document.hidden) { if (loud && !rv.paused) rv.pause(); } else if (on && !held && rv.paused) roll(); }); // a tab nobody sees makes no sound; some browsers also stop a silent film there and leave it stopped
  addEventListener('scroll', reelTick, { passive: true }); addEventListener('resize', reelTick); reelTick();
  const early = () => { if (!held) reelSrc(); }; addEventListener('scroll', early, { once: true, passive: true }); addEventListener('load', () => setTimeout(early, 2500));
  // "watch the film": the click is what lets a browser play sound, so the film is woken here and starts when the moon arrives
  $$('[data-film]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); toFilm = e.detail === 0; loud = true; quiet = held = false; reelSrc(); rv.muted = false; try { rv.volume = 0; } catch (x) {} rv.play()?.catch(() => {}).then(() => { if (!on) rv.pause(); try { rv.volume = Math.max(0, fade); } catch (x) {} }); scrollTo({ top: reel.offsetTop, behavior: calm.matches ? 'instant' : 'smooth' }); }));
  // between the opening and the film there is nothing to read, so a scroll that stops there is carried on
  let ly = scrollY, way = 1, idle, touch = false; const glide = () => { if (calm.matches || touch) return; const y = scrollY, top = reel.offsetTop; if (y > vh * .03 && y < top - 2) scrollTo({ top: way < 0 && top - y > SLIP ? 0 : top, behavior: 'smooth' }); }, soon = () => { clearTimeout(idle); idle = setTimeout(glide, 160); };
  addEventListener('scroll', () => { way = Math.sign(scrollY - ly) || way; ly = scrollY; soon(); }, { passive: true }); addEventListener('touchstart', () => { touch = true; }, { passive: true }); for (const k of ['touchend', 'touchcancel']) addEventListener(k, () => { touch = false; soon(); }, { passive: true });
}
