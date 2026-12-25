// director.js : turns "beats" (one framed moment each) into engine states, and blends any two of them.
// Everything is described in screen terms (how much of the frame a figure fills, where the moon hangs), so one description serves a phone and a 4K wall.
import { hex } from './stage.js';
export const lerp = (a, b, t) => a + (b - a) * t, sat = x => Math.min(1, Math.max(0, x)), sm = x => { x = sat(x); return x * x * (3 - 2 * x); };
const mixv = (a, b, t) => a.map((x, i) => lerp(x, b[i], t)), PAL = new Map(), pal = p => { const k = p.join(); if (!PAL.has(k)) PAL.set(k, p.map(hex)); return PAL.get(k); };
export const ENV = { day: 0, aur: .7, mw: 1, cloud: -.02, star: 1, sky: 0, ridge: 0, amp: 1, glint: 1, refl: 1, dust: 1, bloom: 1, expo: 1, vig: .8, moon: [-.55, .5, .24, 1], tint: [1, 1, 1], mtint: [1, 1, 1], grade: [1, 1, 1], footC: [.25, .65, .9], dustC: [.55, .78, 1], sun: [.55, .1, -1] };

export class Director {
  constructor(looks) { this.looks = looks; }
  has(id) { return !!this.looks[id]; }
  /** one beat -> camera, light and cast, for this aspect ratio */
  frame(b, asp) {
    const tall = asp < .85, fov = b.fov || 30, ty = Math.tan(fov * Math.PI / 360), tx = ty * asp, cast = (b.cast || []).filter(c => this.has(c.id)), pair = cast.length > 1, own = [], tops = []; let d = 0, high = 0;
    for (const c of cast) {
      const L = this.looks[c.id], top = L.y + L.scale * (L.lo[1] + L.size[1]), yw = L.yaw + (c.yaw || 0), wide = L.scale * (c.turned ? Math.abs(Math.cos(yw)) * L.size[0] + Math.abs(Math.sin(yw)) * L.size[2] : L.size[0]); const fill = (c.fill || L.fill || .78) * (tall ? (pair ? .56 : .63) : 1), room = c.room || (tall ? (pair ? .52 : 1.04) : (pair ? .40 : .56));
      own.push(Math.max(top / (2 * fill * ty), wide / (2 * room * tx))); tops.push(top);
    }
    own.forEach(q => { d = Math.max(d, q); }); const grow = own.map(q => Math.min(1.7, d / q)); tops.forEach((q, i) => { high = Math.max(high, q * grow[i]); }); // two figures facing each other stand equally tall in the frame
    d = d || b.d || 22; const cy = b.cy ?? Math.max(1.5, high * .34 || 3.2), yH = tall ? (b.yHt ?? (cast.length ? .26 : .1)) : (b.yH ?? -.12); const e = { ...ENV, ...(b.env || {}), ...((tall && b.envTall) || {}) };
    const [mx, my, mr, mg] = e.moon; const az = Math.atan(mx * tx); let el = Math.atan((my - yH) * ty * Math.cos(az)), r = mr * ty * (tall ? .62 : 1);
    if (b.film) { const k = Math.max(1, asp / (tall ? 9 / 16 : 16 / 9)); el = Math.atan(((tall ? .06 : -.037) * k - yH) * ty); r = (tall ? .81 * 9 / 16 : .704) * k * ty; } // the moon exactly where the short film's first frame has it, for a film that covers the screen
    return { b, tall, asp, fov, d, cy, yH, e, moon: { az, el, r, gain: mg, disc: e.disc ?? .95, tint: e.mtint }, veil: tall ? 0 : (b.side || 0), vs: b.veil ?? .55, cast: cast.map((c, i) => { const g = grow[i]; const L = this.looks[c.id], z = c.z || 0, half = L.scale * g * L.size[0] / (2 * d * tx), nx = tall ? (c.tx ?? (pair ? Math.sign(c.nx) * .47 : 0)) : pair ? Math.sign(c.nx) * Math.min(Math.abs(c.nx), .95 - half) : c.nx || 0; return { id: c.id, pos: [nx * (d - z) * tx, c.bottom != null ? cy + (c.bottom - yH) * (d - z) * ty - L.scale * g * L.lo[1] : L.y * g + (c.dy || 0), z], yaw: L.yaw + (c.yaw || 0), scale: L.scale * g * (c.k || 1), L }; }), glints: b.glints || null };
  }
  /** blend two frames; u: 0..1; o: {T, px, py (pointer -1..1), turn (extra yaw)} */
  state(A, B, u, o) {
    const T = o.T, w = sm(u), L = (f) => lerp(f(A), f(B), w), ea = A.e, eb = B.e, n = k => lerp(ea[k], eb[k], w), v = k => mixv(ea[k], eb[k], w); const sway = L(k => k.b.sway ?? 1), px = (o.px || 0) * sway, py = (o.py || 0) * sway, still = o.still ? 0 : sway;
    const fov = L(k => k.fov), ty = Math.tan(fov * Math.PI / 360), d = L(k => k.d) * (1 + still * .022 * Math.sin(T * .11)) * (o.zoom || 1), cy = L(k => k.cy) + still * .10 * Math.sin(T * .17) + py * .35, yH = L(k => k.yH), cx = still * .45 * Math.sin(T * .07) + px * .9;
    const day = n('day'), ink = sm((day - .52) / .34);
    const S = { fov, cam: [cx, Math.max(.8, cy), d], look: [cx * .15, Math.max(.8, cy), 0], shift: [0, -yH], day, aur: n('aur'), mw: n('mw'), cloud: n('cloud'), star: n('star'), skyRot: n('sky') + T * .0006, ridge: n('ridge'), ridgeEx: 2.1, amp: n('amp'), glint: n('glint'), refl: n('refl'), dust: n('dust') * (1 - ink), bloom: n('bloom'), expo: n('expo'), vig: n('vig'), tint: v('tint'), grade: v('grade'), footC: v('footC'), dustC: v('dustC'), sun: v('sun'), focus: d, aper: .0028, ink, key: [-.55, .55, .75],
      moon: { az: L(k => k.moon.az), el: L(k => k.moon.el), r: L(k => k.moon.r), flat: L(k => k.b.film ? 1 : 0), gain: L(k => k.moon.gain), disc: L(k => k.moon.disc), tint: mixv(A.moon.tint, B.moon.tint, w) } };
    // the shade behind the copy changes sides only through zero
    const side = A.veil === B.veil ? A.veil : (u < .5 ? A.veil : B.veil), sv = A.veil === B.veil ? L(k => k.vs) : (u < .5 ? A.vs * (1 - 2 * w) : B.vs * (2 * w - 1)); S.veil = [side * sv || .0001, .56, L(k => k.b.film ? 0 : k.tall ? .80 : (k.b.floor ?? .22)), L(k => k.tall ? .66 : .42)];
    const draws = [], look = c => c.L, one = (c, k) => ({ a: c.id, A: { pos: c.pos, yaw: c.yaw + (o.turn || 0), scale: c.scale }, palA: pal(look(c).pal), form: k, gain: look(c).gain ?? 1, dustGain: look(c).dustGain ?? .6, bodyGain: look(c).bodyGain ?? 1, loose: ink > .5 ? .02 : .04 });
    if (A === B || u <= 0 || u >= 1) { const K = u >= 1 ? B : A; K.cast.forEach(c => draws.push(one(c, (o.form ?? 1)))); }
    else {
      const from = A.cast.slice(), to = B.cast.slice();
      for (const a of A.cast) { const i = to.findIndex(b => b.id === a.id); if (i < 0) continue; const b = to[i]; to.splice(i, 1); from.splice(from.indexOf(a), 1); draws.push(one({ ...a, pos: mixv(a.pos, b.pos, w), yaw: lerp(a.yaw, b.yaw, w), scale: lerp(a.scale, b.scale, w) }, 1)); }
      while (from.length && to.length) { // grains of one become the other; the nearest pair travels
        let bi = 0, bj = 0, bd = 1e9; from.forEach((a, i) => to.forEach((b, j) => { const q = Math.abs(a.pos[0] - b.pos[0]); if (q < bd) { bd = q; bi = i; bj = j; } })); const a = from.splice(bi, 1)[0], b = to.splice(bj, 1)[0], q = one(a, 1);
        Object.assign(q, { b: b.id, B: { pos: b.pos, yaw: b.yaw + (o.turn || 0), scale: b.scale }, palB: pal(b.L.pal), mix: u, gain: lerp(q.gain, b.L.gain ?? 1, w), dustGain: lerp(q.dustGain, b.L.dustGain ?? .6, w), bodyGain: lerp(q.bodyGain, b.L.bodyGain ?? 1, w), home: [lerp(a.pos[0], b.pos[0], .5), 0, 0] }); draws.push(q);
      }
      from.forEach(a => { const k = 1 - sat(u / .62); if (k > .01) draws.push(one(a, k)); }); to.forEach(b => { const k = sat((u - .30) / .70); if (k > .01) draws.push(one(b, k)); });
    }
    S.draws = draws; const f0 = A.cast[0], f1 = B.cast[0], at = f0 && f1 ? mixv(f0.pos, f1.pos, w) : (f0 || f1 || { pos: [0, 0, 0] }).pos; S.foot = [at[0], at[2], 2.2, .8 * ((f0 ? 1 - w : 0) + (f1 ? w : 0)) * (1 - ink)];
    S.glints = []; for (const [K, g] of [[A, A === B ? 1 : 1 - sm(u * 1.6)], [B, A === B ? 0 : sm((u - .4) * 1.7)]]) if (K.glints && (g > .01 || (K === A && B.glints && A.glints.key === B.glints.key))) { const c = K.cast.find(x => x.id === K.glints.on) || K.cast[0]; if (!c) continue; const same = A.glints && B.glints && A.glints.key === B.glints.key; if (same && K === B && A !== B) continue; const c2 = same && B.cast.find(x => x.id === B.glints.on); const at = K.glints.at || {}; const pl = (q, a) => ({ pos: [q.pos[0] + (a.dx || 0) + q.scale * (a.sx || 0), q.pos[1] + (a.dy || 0) + q.scale * (a.sy || 0), q.pos[2] + (a.dz ?? 0)], scale: q.scale * (a.k || 1), yaw: 0 }); let P = pl(c, at); if (c2) { const Q = pl(c2, B.glints.at || {}); P = { pos: mixv(P.pos, Q.pos, w), scale: lerp(P.scale, Q.scale, w), yaw: 0 }; } S.glints.push({ key: K.glints.key, data: K.glints.data, gain: (same ? 1 : g) * (K.glints.gain || 1), at: P }); }
    return S;
  }
}
/** keeps the canvas as sharp as the machine can afford, up to 4K */
export class Quality {
  constructor(stage, canvas, tall) { this.st = stage; this.cv = canvas; this.k = 1; this.acc = 0; this.n = 0; this.locked = false; this.mob = tall || matchMedia('(pointer:coarse)').matches; this.good = 0; this.fit(); }
  fit() { const w = this.cv.clientWidth, h = this.cv.clientHeight, r = Math.min(devicePixelRatio || 1, this.mob ? 2 : 3); let s = r * this.k; s = Math.min(s, 3840 / w, 2160 / Math.min(h, w * 1.2), Math.sqrt((this.mob ? 2.2e6 : 8.3e6) / (w * h))); this.st.bgScale = this.mob ? .6 : (this.k < .75 ? .6 : (w * h * s * s > 4e6 ? .6 : .8)); this.st.density = this.k < .6 ? .7 : 1; this.st.size(w * s, h * s); }
  tick(ms) { if (ms > 250) return; this.acc += ms; if (++this.n < 45) return; const a = this.acc / this.n; this.acc = this.n = 0; if (a < (this.cap || 0)) return;
    if (this.from && this.k < .55) { const f = this.from; this.from = null; if (a > f.a * .9) { this.k = f.k; this.cap = a * 1.2; this.fit(); return; } } // far fewer pixels and no faster: the browser itself holds the rate, so give the sharpness back
    if (a > 24 && this.k > .36) { if (this.k === 1) this.from = { a, k: 1 }; this.k *= a > 40 ? .66 : .8; this.good = 0; this.fell = (this.fell || 0) + 1; this.fit(); } else if (a < 17.5 && this.k < 1 && (this.fell || 0) < 3 && ++this.good > 6) { this.k = Math.min(1, this.k * 1.2); this.good = 0; this.fit(); } }
}
