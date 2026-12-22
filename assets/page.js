/* 프로그램 페이지의 움직임. 스크롤을 내리면 물에 떠 있던 화면이 앞으로 다가와 똑바로 서고,
   화면 고르기를 누르면 물에 잠겼다가 다른 화면이 되어 솟아오른다. */
(() => {
const root = document.documentElement, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const film = $('.film'), stage = $('.stage'), canvas = $('canvas'), back = $('.back'), scene = $('.scene'), words = $('.words'), panel = $('.panel'), name = $('h1'), view = $('.view'), pic = $('.pic'), viewer = $('.viewer'), caption = $('.viewer p'), buttons = $$('.views button');

// 받기 전에 확인할 것을 다 읽은 자리에도 받기 버튼을 둔다
const check = $('.check'); if (check) check.append($('.gets').cloneNode(true));

// 화면 고르기. 버튼에 data-img(그림 주소), data-alt(그림 설명), data-text(함께 보여 줄 글)를 적는다
const load = b => b.pic || (b.pic = new Promise((ok, no) => { const m = new Image(); m.crossOrigin = 'anonymous'; m.onload = () => ok(m); m.onerror = no; m.src = b.dataset.img; }));
const put = b => { pic.src = b.dataset.img; pic.alt = b.dataset.alt; };
if (buttons.length) { caption.textContent = ''; for (const b of buttons) { b.say = document.createElement('span'); b.say.textContent = b.dataset.text; caption.append(b.say); } }
else viewer.classList.add('alone');
const mark = b => buttons.forEach(o => { o.setAttribute('aria-pressed', String(o === b)); o.say.hidden = o !== b; });
if (buttons.length) mark(buttons[0]);
let change = put;
buttons.forEach(b => { b.addEventListener('click', () => { if (b.getAttribute('aria-pressed') === 'true') return; mark(b); change(b); }); b.addEventListener('pointerenter', () => load(b).catch(() => {})); });

if (!window.Water || !window.Sea) { root.classList.remove('gl'); return; }
const { cl, rg, ss, mix, out, turn, proj, corner, lay } = Sea;
const hour = +root.dataset.hour, side = +scene.dataset.side, crop = (scene.dataset.crop || '.5 .5 1 1').split(' ').map(Number), ratio = pic.getAttribute('height') * crop[3] / (pic.getAttribute('width') * crop[2]), END = 1.5, stops = [0, 1, END];
let G = {}, cur = -1, g = 0, z = 0, mx = 0, my = 0, px = 0, py = 0, flow = 0, dev = null, rain = Sea.rain(), next = null, fresh = null, seen = false; const sheet = { view, pic };
// up: 물 밖으로 나온 정도(0 잠김, 1 다 나옴). way: 솟는 중이면 1, 잠기는 중이면 -1. 첫 화면에서 넘어왔으면 이미 떠 있는 채로 시작한다
let up = 0, way = 1, age = 0;
try { const r = new URL(document.referrer); if (r.origin === location.origin && r.href.split(/[?#]/)[0].replace(/index\.html$/, '') === new URL('../', location).href) { up = 1; age = 9; } } catch { /* 다른 곳에서 바로 들어왔다 */ }
const at = () => scrollY / Math.max(1, film.offsetHeight - stage.offsetHeight) * END;

function pose(t, still) {
  const b = ratio, r = still ? 1 : out(up), h = still ? 0 : 1, tw = G.tall ? side * .55 : side, yc = G.yc - (.625 - b) * .55, calm = h * (1 - g * .6);
  const d = mix(G.D * mix(1.35, 1, r), G.d2 * mix(1.25, 1, r), g), y = mix(mix(-b - .55, yc, r), mix(-b - .7, G.ch0 + (G.hz2 - G.sy2) / G.f * G.d2, r), g) + calm * Math.sin(t * .9) * .012;
  const yaw = -tw * mix(mix(1.15, .30, r), mix(.5, 0, r), g) + px * .10 * calm, pit = mix(-1.05, mix(-.05, 0, g), r) - py * .07 * calm, rol = tw * mix(.22, 0, r) * (1 - g) + calm * Math.sin(t * .7) * .006;
  return { i: 0, b, C: [(G.sx(G.tall ? 0 : side) - G.W / 2) / G.f * d * (1 - g), y, d], ...turn(yaw, pit, rol), w: crop, wet: way > 0 ? h * (1 - rg(up, .4, .95)) : 0, sweep: mix(-2.4, 2.6, cl(age / 1.5)), y };
}
function paint(still) {
  const a = 1 - rg(g, .02, .28), v = rg(g, .82, 1) * (1 - rg(z, 0, .3)), k = (1 - rg(z, 0, .3)) * (G.short ? 1 - rg(g, .1, .4) : 1);
  words.style.opacity = a; words.style.visibility = a ? '' : 'hidden'; if (!still) name.style.transform = G.tall ? '' : `translateY(${-rg(g, 0, .28) * 50}px)`;
  viewer.style.opacity = v; viewer.style.visibility = v ? 'visible' : ''; back.style.opacity = k; back.style.visibility = k ? '' : 'hidden';
  // 다 내려오면 바다가 둥근 틀에 담겨 위로 올라간다
  const ix = mix(0, G.W < 700 ? 8 : G.W * .03, z), iy = mix(0, G.H * .04, z); canvas.style.clipPath = z ? `inset(${iy.toFixed(1)}px ${ix.toFixed(1)}px round ${(z * (G.W < 700 ? 30 : 52)).toFixed(1)}px)` : 'none';
}

const water = Water({
  canvas, fixed: true, scene: Sea.scene(1), idle: () => stage.getBoundingClientRect().bottom < 0, glass: Sea.glass(),
  resize({ W, H, setTexture }) {
    G = Sea.camera(W, H); G.short = H < 520 && !G.tall;
    const o = stage.getBoundingClientRect(), box = e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top - o.top + r.height / 2, r.width / 2, r.height / 2, Math.min(parseFloat(getComputedStyle(e).borderTopLeftRadius), r.height / 2)]; };
    G.words = box(G.tall ? words : panel); G.viewer = box(viewer); G.back = box(back);
    // 처음 떠 있는 화면이 뒤로 가기 버튼에 닿으면 바다를 통째로 조금 내린다
    if (G.tall || side < 0) G.hz1 += Math.max(0, G.back[1] + G.back[3] + 12 - (G.hz1 - G.A * (.735 - G.ch0 - .55 * (.625 - ratio) + ratio * 1.12 + .05)));
    // 앞으로 다가온 화면은 뒤로 가기 버튼과 화면 고르기 사이에 꽉 차게 선다
    const top = G.short ? 12 : G.back[1] + G.back[3] + 14, low = G.viewer[1] - G.viewer[3] - (G.short ? 8 : 14);
    G.A2 = Math.max(60, Math.min(W * (G.tall ? .465 : .42), (low - top) / 2 / (ratio + .04))); G.sy2 = (top + low) / 2; G.d2 = G.f / G.A2; G.hz2 = G.sy2 + G.A2 * (ratio + .07 - G.ch0);
    if (!seen) { seen = true; setTexture('uP0', Sea.dark); const ok = () => { fresh = pic; }; pic.complete && pic.naturalWidth ? ok() : pic.addEventListener('load', ok, { once: true }); }
  },
  tick(t, dt, w) {
    let x = Math.min(at(), END); if (w.reduce) x = stops.reduce((a, b) => Math.abs(b - x) < Math.abs(a - x) ? b : a); else { if (cur < 0) cur = x; cur += (x - cur) * (1 - Math.exp(-dt * 6.5)); if (Math.abs(x - cur) < .0004) cur = x; x = cur; }
    cur = x; g = ss(rg(x, .08, .85)); z = ss(rg(x, 1.12, END));
    px += (mx - px) * Math.min(1, dt * 4); py += (my - py) * Math.min(1, dt * 4); flow += dt * .05;
    // 물에 다 잠기고 다음 그림이 준비되면 갈아 끼우고 다시 솟는다
    if (way < 0) { up -= dt / .5; if (up <= 0 || w.reduce) { up = 0; if (next && next.ready) { put(next); fresh = next.ready; next = null; way = 1; age = 0; } } }
    if (fresh) { w.setTexture('uP0', fresh); fresh = null; pic.dataset.up = 1; }
    if (way > 0 && pic.dataset.up) { up = w.reduce ? 1 : Math.min(1, up + dt / 1.15); age += dt; }
    G.hz = mix(G.hz1, G.hz2, g); G.ch = G.ch0 + Math.sin(t * .5) * .008 * (w.reduce ? 0 : 1);
    const d = pose(t, w.reduce), v = Sea.ripple(d, dev, dt, w.reduce); if (!w.reduce && way > 0 && d.wet > .02) rain.from(d, v, dt, G); rain.fall(dt, G, w); dev = d;
    lay(sheet, d, G, way > 0 ? w.reduce ? 1 : rg(up, .93, 1) : 0, Math.max(G.A * 1.25, G.A2));
    Sea.tint(this.glass, rg(hour, 3.35, 3.8)); paint(w.reduce);
  },
  uniforms(gl, u) {
    gl.uniform4f(u.uTitle, -1e6, -1e6, 1, 1); gl.uniform1f(u.uK, hour); gl.uniform1f(u.uF, G.f); gl.uniform1f(u.uCh, G.ch); gl.uniform1f(u.uHz, G.hz); gl.uniform1f(u.uCz, hour * 2.7 + cur * 1.15 + flow); gl.uniform1f(u.uZt, G.zt); gl.uniform1f(u.uDawn, .05); gl.uniform1f(u.uMoon, .4);
    Sea.slabs(gl, u, [dev]);
  },
  boxes(put, t, w) {
    // 설명이 담긴 유리판이 아래로 흘러가 화면 고르기가 된다
    if (!G.words) return; const a = G.words, b = G.viewer, m = ss(rg(g, .16, .86)), s = 1 - ss(rg(z, 0, .45)), c = i => mix(a[i], b[i], m);
    if (s > 0) put(c(0), c(1) + (1 - s) * 70, c(2) * s, c(3) * s, c(4) * s, Math.min(24, c(3) * s), .86, w.reduce ? 0 : Math.sin(Math.PI * m) * 8 + (1 - s) * 5);
    const q = G.back, e = s * (G.short ? 1 - ss(rg(g, .1, .45)) : 1); if (e > 0) put(q[0], q[1], q[2] * e, q[3] * e, q[4] * e, 14 * e, .8, 0);
  },
  bubbles: rain.bubbles,
  move(x, y, d, w) { const Y = y - scrollY; if (matchMedia('(hover: hover)').matches) { mx = x / innerWidth - .5; my = Y / innerHeight - .5; } if (d > 2 && Y > G.hz) w.splash(x, Y, 12, Math.min(.16, d * .006)); },
  down(x, y, w) { const Y = y - scrollY; if (Y > G.hz) w.splash(x, Y, 20, -1); },
});
if (!water) return;

change = b => { next = b; way = -1; load(b).then(m => m.decode().then(() => m, () => m)).then(m => { b.ready = m; }, () => { b.ready = pic; }).then(() => { if (water.reduce) dispatchEvent(new Event('resize')); }); };
// 나머지 화면은 첫 화면이 다 뜬 뒤에 미리 받아 둔다
addEventListener('load', () => setTimeout(() => { if (!(navigator.connection && navigator.connection.saveData)) buttons.slice(1).reduce((p, b) => p.then(() => load(b)).catch(() => {}), Promise.resolve()); }, 1500));

const see = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('on'); see.unobserve(e.target); } }), { rootMargin: '0px 0px -10% 0px' });
$$('.part > h2, .can > div, .know > div, .guides li, .check .gets').forEach(e => { e.classList.add('come'); see.observe(e); });
const sized = new ResizeObserver(() => dispatchEvent(new Event('resize'))); sized.observe(panel); sized.observe(viewer);
})();
