// home.js : ties the scroll position to the film-like stage behind the page
import { hush } from './ui.js'; import { Stage } from './stage.js'; import { Director, Quality, sat, sm } from './director.js';
const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)], root = document.documentElement; const cv = $('#stage'), still = $('#still'), els = $$('[data-beat]'), scenes = JSON.parse($('#scenes').textContent), calm = matchMedia('(prefers-reduced-motion: reduce)');
const beats = els.map(e => { const b = { ...scenes.beats[e.dataset.beat], key: e.dataset.beat }; if (b.glints && scenes.glints) b.glints = { ...b.glints, data: scenes.glints }; else delete b.glints; return b; }); const day = els.map(e => !!e.closest('.day'));

// ───── where are we: a number like 7.35 = 35% of the way from beat 7 to beat 8, resting on whole numbers while a panel is being read
let spans = [], vh = innerHeight, tall = false; function measure() { vh = innerHeight; tall = innerWidth / vh < .85; const y0 = scrollY; for (const e of els) { const b = $('.panel', e); if (b) e.style.setProperty('--over', (tall ? 0 : Math.max(0, b.offsetHeight - vh)) + 'px'); } spans = els.map(e => { const r = e.getBoundingClientRect(), t = r.top + y0, pin = Math.max(0, r.height - vh); return tall ? [t - vh * .12, t + Math.max(pin, r.height - vh * .92)] : [t - vh * .06, t + pin + vh * .04]; }); }
function where(y) { if (y <= spans[0][1]) return 0; for (let i = 0; i < spans.length; i++) { if (y <= spans[i][1]) return y >= spans[i][0] ? i : i - 1 + sat((y - spans[i - 1][1]) / Math.max(1, spans[i][0] - spans[i - 1][1])); } return spans.length - 1; }
const marks = $$('.index a'); let near = -1;
function paper() { // copy fades by scroll alone, so reading never waits for the picture
  const y = scrollY; els.forEach((e, i) => { if (tall || day[i] || calm.matches) { e.style.removeProperty('--v'); return; } const r = spans[i]; const v = y < r[0] ? 1 - (r[0] - y) / (vh * .42) : y > r[1] ? 1 - (y - r[1]) / (vh * .36) : 1; const s = sat(v); e.style.setProperty('--v', s.toFixed(3)); e.classList.toggle('off', s < .02); });
  const n = Math.round(where(y)); if (n !== near) { near = n; const id = els[n].dataset.beat.split('-')[0]; marks.forEach(m => m.toggleAttribute('data-now', m.dataset.ch === id)); $('.index').classList.toggle('show', marks.some(m => m.dataset.ch === id)); marks.forEach(m => m.dataset.ch === id ? m.setAttribute('aria-current', 'true') : m.removeAttribute('aria-current')); posters(n); }
  const bar = innerHeight * .06, probe = els.findIndex(e => { const r = e.getBoundingClientRect(); return r.top <= bar && r.bottom > bar; }); root.classList.toggle('on-day', probe >= 0 && day[probe]);
}
// ───── 4K stills: shown while the live picture loads, or for good where it cannot run
let live = false; const img = k => `img/poster/${k}.webp`; function posters(n) { if (live) return; const k = beats[n].key; if (still.dataset.k === k) return; still.dataset.k = k; const im = new Image(); im.onload = () => { if (still.dataset.k !== k || live) return; im.className = 'in'; still.append(im); setTimeout(() => { while (still.children.length > 1) still.firstChild.remove(); }, 900); }; im.src = img(k + (tall ? '-tall' : '')); im.alt = ''; }

measure(); paper(); addEventListener('scroll', () => { paper(); wake(); }, { passive: true }); let rz; const re = () => { clearTimeout(rz); rz = setTimeout(() => { measure(); frames.clear(); q?.fit(); paper(); wake(); }, 120); }; addEventListener('resize', re); addEventListener('langchange', () => requestAnimationFrame(() => { measure(); paper(); })); document.fonts?.ready.then(() => { measure(); paper(); }); addEventListener('load', () => { measure(); paper(); });

// ───── the stage
let st, dir, q, p = 0, last = 0, T0 = 0, cut = 0, dark = 0, wait = 0, form = 0; const frames = new Map(); let wake = () => {};
const frame = i => { const k = i; if (!frames.has(k)) { const b = { ...beats[i] }; if (tall && b.castTall) b.cast = b.castTall; frames.set(k, dir.frame(b, cv.clientWidth / cv.clientHeight)); } return frames.get(k); };
const cast = i => i < 0 || i >= beats.length ? [] : ((tall && beats[i].castTall) || beats[i].cast || []).map(c => c.id).filter(id => dir.has(id)); const ready = i => cast(i).every(id => st.figs.get(id)?.on);
function fetchAround(i) { const want = new Set(); for (const k of [i, i + 1, i - 1, i + 2, i + 3]) cast(k).forEach(id => want.add(id)); for (const id of want) st.load(id).catch(() => {}); if (st.figs.size > 14) for (const id of [...st.figs.keys()]) { let far = true; for (let k = i - 4; k <= i + 5; k++) if (cast(k).includes(id)) far = false; if (far) st.unload(id); } }
const ptr = { x: 0, y: 0, tx: 0, ty: 0 }; addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { ptr.tx = e.clientX / innerWidth * 2 - 1; ptr.ty = 1 - e.clientY / innerHeight * 2; } }, { passive: true });
function step(dt) {
  const goal = where(scrollY); let to = goal; const far = Math.abs(goal - p);
  if (far > 1.7 && !cut) cut = 1; // a long jump is a cut through black, not a scramble through every scene
  if (cut === 1) { dark = Math.min(1, dark + dt / .32); if (dark >= 1) { p = Math.abs(goal - Math.round(goal)) < .02 ? Math.round(goal) : goal; fetchAround(Math.round(p)); if (ready(Math.floor(p)) || (wait += dt) > 5) { cut = 2; wait = 0; form = 0; } } return; }
  if (cut === 2) { dark = Math.max(0, dark - dt / .6); if (!dark) cut = 0; }
  form = Math.min(1, form + dt / 2.6); const i = Math.floor(p + 1e-6), lim = dt * .78; if (to > p && !ready(Math.min(beats.length - 1, i + 1)) && (wait += dt) < 6) to = Math.min(to, i + .001 > p ? i : p); else if (to > p) wait = 0;
  let v = (to - p) * (1 - Math.exp(-dt * 5.5)); v = Math.max(-lim, Math.min(lim, v)); p += v; if (Math.abs(to - p) < .0004) p = to;
}
function draw(T) { const i = Math.min(beats.length - 1, Math.max(0, Math.floor(p + 1e-6))), j = Math.min(beats.length - 1, i + 1), u = p - i, A = frame(i), B = u > 1e-4 ? frame(j) : A; const S = dir.state(A, B, u > 1e-4 ? u : 0, { T, px: ptr.x, py: ptr.y, form: ready(i) ? form : 0, still: calm.matches }); if (u <= 1e-4 && form < 1) S.draws.forEach(d => d.form = Math.min(d.form, form)); S.fade = 1 - sm(dark); st.render(T, S); }
async function start() {
  const url = new URLSearchParams(location.search); if (url.has('still')) throw new Error('stills asked for'); const looks = await fetch('data/looks.json').then(r => r.json()); dir = new Director(looks); const phone = matchMedia('(pointer:coarse)').matches || innerWidth < 720; st = new Stage(cv, { base: './', hi: !phone && !url.has('lite') }); await st.init(); cv.addEventListener('webglcontextlost', e => { e.preventDefault(); live = false; root.classList.remove('live'); wake = () => {}; stop = true; near = -1; paper(); });
  let stop = false; q = new Quality(st, cv, phone); p = Math.round(where(scrollY)); fetchAround(p); await Promise.race([Promise.all(cast(p).map(id => st.load(id))), new Promise(r => setTimeout(r, 7000))]);
  if (calm.matches) { let busy = false; wake = async () => { if (busy) return; busy = true; const n = Math.round(where(scrollY)); if (n !== Math.round(p) || !live) { p = n; form = 1; fetchAround(n); await Promise.all(cast(n).map(id => st.load(id).then(f => f.full).catch(() => {}))); draw(40); } busy = false; }; form = 1; draw(40); live = true; root.classList.add('live'); return; }
  T0 = performance.now(); last = T0; const loop = now => { if (stop) return; requestAnimationFrame(loop); if (document.hidden || $('#film').open || rop > .995) { last = now; return; } const ms = now - last; last = now; const dt = Math.min(.05, ms / 1000); ptr.x += (ptr.tx - ptr.x) * dt * 2; ptr.y += (ptr.ty - ptr.y) * dt * 2; const b = Math.round(p); step(dt); if (Math.round(p) !== b) fetchAround(Math.round(p)); draw(30 + (now - T0) / 1000); q.tick(ms); if (!live) { live = true; root.classList.add('live'); } }; requestAnimationFrame(loop); window.__site = { st, dir, q, get p() { return p; }, where, spans: () => spans };
}
start().catch(e => { console.info('live picture off:', e.message); root.classList.add('stills'); });

// ───── the short film between the last chapter and the dawn: a silent loop that fades in over the live sea
const reel = $('.reel'), pin = reel && $('.pin', reel), rv = reel && $('video', reel), hold = reel && $('.hold', reel); let rop = -1, held = calm.matches || !!navigator.connection?.saveData;
function reelSrc() { const w = innerWidth * devicePixelRatio, k = tall ? 'tall' : w > 2100 ? 'big' : 'small'; if (rv.dataset.k === k) return; rv.dataset.k = k; if (tall) rv.poster = rv.dataset.tallPoster; rv.src = rv.dataset[k]; }
function reelMark() { const on = !rv.paused; hold.classList.toggle('on', on); hold.setAttribute('aria-label', on ? hold.dataset.pause : hold.dataset.play); }
function reelTick() {
  if (!reel) return; const r = reel.getBoundingClientRect(), a = sat(-r.top / (innerHeight * .5)) * sat((r.bottom - innerHeight) / (innerHeight * .45)); if (r.top < innerHeight * 2.5 && r.bottom > -innerHeight && !held) reelSrc();
  if (a === rop) return; rop = a; pin.style.setProperty('--r', a.toFixed(3)); pin.classList.toggle('shown', a > .5); pin.classList.toggle('gone', a <= 0); root.classList.toggle('on-reel', a > .9);
  if (a > .35 && rv.paused && !held && !dlg.open) { rv.currentTime = 0; rv.play().catch(() => {}); } if (a < .05 && !rv.paused) rv.pause();
}
hold?.addEventListener('click', () => { held = !rv.paused; reelSrc(); if (held) rv.pause(); else rv.play().catch(() => {}); }); if (rv) for (const k of ['play', 'pause']) rv.addEventListener(k, reelMark);

// ───── films, full screen and with sound
const dlg = $('#film'), vid = $('video', dlg);
function show(k) { const d = vid.dataset, src = k === 'short' ? (tall ? d.shortTall : d.short) : d.long; if (vid.getAttribute('src') !== src) { vid.poster = k === 'short' ? d.shortPoster : d.longPoster; vid.src = src; } vid.loop = k === 'short'; rv?.pause(); dlg.showModal(); hush(true); vid.currentTime = 0; vid.play().catch(() => {}); }
$$('[data-film]').forEach(b => b.addEventListener('click', () => show(b.dataset.film))); const shut = () => dlg.close(); $('[data-shut]', dlg).addEventListener('click', shut); dlg.addEventListener('click', e => e.target === dlg && shut());
dlg.addEventListener('close', () => { vid.pause(); hush(false); if (rop > .35 && !held) rv?.play().catch(() => {}); });
addEventListener('scroll', reelTick, { passive: true }); addEventListener('resize', reelTick); reelTick();
