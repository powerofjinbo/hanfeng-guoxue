// home.js : the moon rises out of the sea, turns into the first frame of the short film, and the film plays; then the figures, dawn, the teacher and the courses.
// The scroll position drives a live, film-like stage behind the page.
import { hush, sounding } from './ui.js'; import { Stage } from './stage.js'; import { Director, Quality, sat, sm } from './director.js';
const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)], root = document.documentElement; const cv = $('#stage'), still = $('#still'), els = $$('[data-beat]'), scenes = JSON.parse($('#scenes').textContent), calm = matchMedia('(prefers-reduced-motion: reduce)');
const beats = els.map(e => ({ ...scenes.beats[e.dataset.beat], key: e.dataset.beat })), day = els.map(e => !!e.closest('.day')), at = k => els.findIndex(e => e.dataset.beat === k), HERO = at('hero'), FILM = at('rise'), PAIR = at('figures'), pairs = PAIR < 0 ? [] : beats[PAIR].pairs.map(q => ({ ...scenes.beats[q.scene], key: q.scene }));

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
  const y = scrollY; els.forEach((e, i) => { if ((tall && i !== HERO) || day[i] || calm.matches) { e.style.removeProperty('--v'); e.classList.remove('off'); return; } const r = spans[i]; const v = y < r[0] ? 1 - (r[0] - y) / (vh * .42) : y > r[1] ? 1 - (y - r[1]) / (vh * .36) : 1; const s = sat(v); e.style.setProperty('--v', s.toFixed(3)); e.classList.toggle('off', s < .02); });
  const n = Math.round(where(y)); if (n !== near) { near = n; posters(n); }
  const bar = innerHeight * .06, probe = els.findIndex(e => { const r = e.getBoundingClientRect(); return r.top <= bar && r.bottom > bar; }); root.classList.toggle('on-day', probe >= 0 && day[probe]); const box = probe >= 0 && $('.panel,.sheet', els[probe]), a = box && box.firstElementChild.getBoundingClientRect(), z = box && box.lastElementChild.getBoundingClientRect(); root.classList.toggle('on-text', !!box && a.top < 60 && z.bottom > 0);
}
// ───── 4K stills: shown for good where the live picture cannot run. The very first one is the sea before the moon has risen, which is also how the live picture opens
let live = false, off = false; const name = n => n === HERO ? (off ? 'hero' : 'under') : n === FILM ? 'moon' : n === PAIR ? pairs[vi].key : beats[n].key;
function posters(n) { if (live) return; const k = name(n); if (still.dataset.k === k) return; still.dataset.k = k; const im = new Image(); im.onload = () => { if (still.dataset.k !== k || live) return; im.className = 'in'; still.append(im); setTimeout(() => { while (still.children.length > 1) still.firstChild.remove(); }, 1500); }; im.src = `img/poster/${k + (tall ? '-tall' : '')}.webp`; im.alt = ''; }

// ───── the pairs of figures: every few seconds the grains of one pair become the next, until someone takes over
let vi = 0, vu = 0, vt = 0, auto = !calm.matches, turn = false, rest = false; const duos = $$('.gate .duo'), nv = () => (vi + 1) % pairs.length, caption = i => duos.forEach((d, k) => d.classList.toggle('on', k === i));
$('.gate .next')?.addEventListener('click', () => { auto = false; if (live && !calm.matches) { turn = true; return; } vi = nv(); caption(vi); near = -1; if (live) wake(); else paper(); });
for (const e of $$('.gate a')) for (const [a, b] of [['pointerenter', true], ['pointerleave', false], ['focus', true], ['blur', false]]) e.addEventListener(a, () => { rest = b; });
function pairTick(dt) {
  if (Math.abs(p - PAIR) > .002) { if (vu) { vu = 0; caption(vi); } vt = 0; return; }
  if (vu > 0) { const was = vu; vu = Math.min(1, vu + dt / 2.8); if (was < .45 && vu >= .45) caption(nv()); if (vu >= 1) { vi = nv(); vu = vt = 0; for (const id of names(pairs[nv()])) st.load(id).catch(() => {}); } return; }
  if (!rest) vt += dt; if ((turn || (auto && vt > 5.5)) && names(pairs[nv()]).every(id => st.figs.get(id)?.on)) { turn = false; vu = 1e-3; }
}

// ───── the stage
let st, dir, q, p = 0, last = 0, T0 = 0, cut = 0, dark = 0, wait = 0, form = 0, intro = 1; const frames = new Map(); let wake = () => {};
const frame = b => { if (!frames.has(b.key)) { const c = { ...b }; if (tall && b.castTall) c.cast = b.castTall; frames.set(b.key, dir.frame(c, cv.clientWidth / cv.clientHeight)); } return frames.get(b.key); }, beat = i => i === PAIR ? pairs[vi] : beats[i], under = { ...scenes.beats.under, key: 'under' };
const names = b => ((tall && b.castTall) || b.cast || []).map(c => c.id).filter(id => dir.has(id)), cast = i => i < 0 || i >= beats.length ? [] : names(beat(i)), ready = i => cast(i).every(id => st.figs.get(id)?.on);
function fetchAround(i) { const want = new Set(); for (const k of [i, i + 1, i - 1, i + 2]) cast(k).forEach(id => want.add(id)); if (PAIR >= 0 && Math.abs(i - PAIR) < 2) names(pairs[nv()]).forEach(id => want.add(id)); for (const id of want) st.load(id).catch(() => {}); }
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
  else { const i = Math.min(beats.length - 1, Math.max(0, Math.floor(p + 1e-6))), j = Math.min(beats.length - 1, i + 1), u = p - i, A = frame(beat(i)), turning = i === PAIR && u < 1e-3 && vu > 0, B = turning ? frame(pairs[nv()]) : u > 1e-4 ? frame(beat(j)) : A; S = dir.state(A, B, turning ? vu : u > 1e-4 ? u : 0, { ...o, form: ready(i) ? form : 0 }); if (u <= 1e-4 && form < 1) S.draws.forEach(d => d.form = Math.min(d.form, form)); }
  S.fade = 1 - sm(dark); st.render(T, S);
}
let rz = 0, wide = innerWidth, spot = [0, 0], dirty = false; measure(); paper(); addEventListener('scroll', () => { if (!rz) spot = mark(); paper(); wake(); }, { passive: true });
// a change of width (a turned phone, a resized window) keeps the reader at the same moment; a phone hiding its address bar moves nothing
function mark() { const w = where(scrollY), i = Math.floor(w), s = spans[i]; return [w, w === i ? sat((scrollY - s[0]) / Math.max(1, s[1] - s[0])) : 0]; }
function place([w, f]) { const i = Math.floor(w), s = spans[i]; return w === i ? s[0] + f * (s[1] - s[0]) : s[1] + (w - i) * (spans[i + 1][0] - s[1]); }
const re = () => { clearTimeout(rz); rz = setTimeout(() => { const was = tall; measure(); frames.clear(); q?.fit(); if (was !== tall && live) { fetchAround(Math.round(p)); form = 0; intro = 1; if (reel && !rv.paused) roll(); } if (innerWidth !== wide) { wide = innerWidth; if (scrollY > 0) scrollTo({ top: Math.max(0, place(spot)), behavior: 'instant' }); } rz = 0; paper(); dirty = true; wake(); }, 120); }; addEventListener('resize', re); addEventListener('langchange', () => requestAnimationFrame(() => { measure(); paper(); dirty = true; wake(); })); document.fonts?.ready.then(() => { measure(); paper(); }); addEventListener('load', () => { measure(); paper(); });
const stills = () => { live = false; off = true; root.classList.remove('live'); root.classList.add('stills'); near = -1; paper(); };
async function start() {
  const url = new URLSearchParams(location.search); if (url.has('still')) throw new Error('stills asked for'); const looks = await fetch('data/looks.json').then(r => r.json()); dir = new Director(looks); const phone = matchMedia('(pointer:coarse)').matches || innerWidth < 720; st = new Stage(cv, { base: './', hi: !phone && !url.has('lite') }); await st.init(); let stop = false; cv.addEventListener('webglcontextlost', e => { e.preventDefault(); stop = true; wake = () => {}; stills(); }, { once: true }); cv.addEventListener('webglcontextrestored', () => { dark = cut = wait = 0; form = 1; frames.clear(); start().catch(stills); }, { once: true });
  q = new Quality(st, cv, phone); p = Math.round(where(scrollY)); await Promise.race([Promise.all(cast(p).map(id => st.load(id))).catch(() => {}), new Promise(r => setTimeout(r, 7000))]); fetchAround(p);
  if (calm.matches) { let busy = false, k = Math.round(p) + '/' + vi; const now = () => Math.round(where(scrollY)) + '/' + vi; wake = async () => { if (busy) return; busy = true; while (now() !== k || dirty) { k = now(); dirty = false; p = Math.round(where(scrollY)); form = 1; for (const all of [0, 1]) { await Promise.all(cast(p).map(id => st.load(id).then(f => all && f.full).catch(() => {}))); if (stop) return; draw(40); if (now() !== k) break; } fetchAround(p); } busy = false; }; form = 1; dirty = true; setTimeout(() => wake(), 0); draw(40); live = true; root.classList.add('live'); return; }
  if (p === HERO && scrollY < vh * .1) intro = 0; T0 = performance.now(); last = T0;
  const loop = now => { if (stop) return; requestAnimationFrame(loop); if (document.hidden || covered()) { last = now; return; } const ms = now - last; last = now; const dt = Math.min(.05, ms / 1000); ptr.x += (ptr.tx - ptr.x) * dt * 2; ptr.y += (ptr.ty - ptr.y) * dt * 2; const b = Math.round(p); step(dt); if (PAIR >= 0) pairTick(dt); if (Math.round(p) !== b) fetchAround(Math.round(p)); draw(30 + (now - T0) / 1000); q.tick(ms); if (p > .9 && p < 1.2) reelTick(); if (!live) { live = true; root.classList.add('live'); } };
  requestAnimationFrame(loop); window.__site = { st, dir, q, get p() { return p; }, get intro() { return intro; }, get vi() { return vi; }, where, spans: () => spans };
}
start().catch(e => { console.info('live picture off:', e.message); stills(); });

// ───── the short film. It takes over from the live moon, which by then stands exactly where the film's first frame has it
const reel = $('.reel'), pin = reel && $('.pin', reel), rv = reel && $('video', reel), hold = reel && $('.hold', reel), loudB = reel && $('.loud', reel); let on = false, since = 0, fade = -1, loud = false, held = calm.matches || !!navigator.connection?.saveData;
function covered() { return on && fade > .995 && performance.now() - since > 1100; }
function reelSrc() { const w = innerWidth * devicePixelRatio, k = tall ? 'tall' : w > 2100 && !matchMedia('(pointer: coarse)').matches ? 'big' : 'small'; if (rv.dataset.k === k) return; rv.dataset.k = k; if (tall) rv.poster = rv.dataset.tallPoster; rv.preload = 'auto'; rv.src = rv.dataset[k]; } // a phone or tablet held sideways gets the 1080p file
function reelMark() { const go = !rv.paused; hold.classList.toggle('on', go); hold.setAttribute('aria-label', go ? hold.dataset.pause : hold.dataset.play); loudB.setAttribute('aria-pressed', String(loud)); }
function roll() { reelSrc(); rv.muted = !loud; rv.play()?.catch(() => { if (!rv.muted) { rv.muted = true; loud = false; reelMark(); rv.play().catch(() => {}); } }); }
function reelTick() {
  if (!reel) return; const r = reel.getBoundingClientRect(), h = pin.offsetHeight, there = r.top <= 3 && r.bottom > h && (!live || calm.matches || p > .985), f = sat((r.bottom - h) / (h * .45));
  if (f !== fade) { fade = f; pin.style.setProperty('--r', f.toFixed(3)); try { rv.volume = f; } catch (e) {} }
  const now = there && f > .02; if (now === on) return; on = now; since = performance.now(); pin.classList.toggle('on', on); root.classList.toggle('on-film', on);
  if (on) { if (!loud && sounding()) loud = true; if (!held) { rv.currentTime = 0; roll(); } hush(loud && !held); reelMark(); } else { hush(false); setTimeout(() => { if (!on) rv.pause(); }, 500); }
}
if (reel) {
  hold.addEventListener('click', () => { held = !rv.paused; if (held) rv.pause(); else roll(); hush(loud && !held); }); for (const k of ['play', 'pause']) rv.addEventListener(k, reelMark);
  loudB.addEventListener('click', () => { loud = !loud; rv.muted = !loud; if (loud && rv.paused) { held = false; roll(); } hush(loud); reelMark(); });
  addEventListener('scroll', reelTick, { passive: true }); addEventListener('resize', reelTick); reelTick();
  const early = () => { if (!held) reelSrc(); }; addEventListener('scroll', early, { once: true, passive: true }); addEventListener('load', () => setTimeout(early, 2500));
  // "watch the film": the click is what lets a browser play sound, so the film is woken here and starts when the moon arrives
  $$('[data-film]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); loud = true; held = false; reelSrc(); rv.muted = false; try { rv.volume = 0; } catch (x) {} rv.play()?.then(() => { if (!on) rv.pause(); try { rv.volume = 1; } catch (x) {} }).catch(() => {}); scrollTo({ top: reel.offsetTop, behavior: calm.matches ? 'instant' : 'smooth' }); }));
  // between the opening and the film there is nothing to read, so a scroll that stops there is carried on
  let ly = scrollY, way = 1, idle, touch = false; const glide = () => { if (calm.matches || touch) return; const y = scrollY, top = reel.offsetTop; if (y > vh * .03 && y < top - 2) scrollTo({ top: way < 0 ? 0 : top, behavior: 'smooth' }); }, soon = () => { clearTimeout(idle); idle = setTimeout(glide, 160); };
  addEventListener('scroll', () => { way = Math.sign(scrollY - ly) || way; ly = scrollY; soon(); }, { passive: true }); addEventListener('touchstart', () => { touch = true; }, { passive: true }); for (const k of ['touchend', 'touchcancel']) addEventListener(k, () => { touch = false; soon(); }, { passive: true });
}
