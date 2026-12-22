/* 첫 화면의 움직임. 스크롤 위치 하나(cur)가 하늘, 물, 프로그램 화면, 글을 모두 정한다.
   장면 하나의 길이는 3이고, i번째 프로그램은 B(i)에서 솟아오르기 시작한다. */
(() => {
if (!window.Sea) { document.documentElement.classList.remove('gl'); return; }
const { cl, rg, ss, mix, out, turn, proj, corner, lay } = Sea;
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const film = $('.film'), stage = $('.stage'), canvas = $('canvas'), title = $('h1'), hello = $('.hello p'), last = $('.last'), bar = $('.tabs');
const scenes = $$('.scene').map(el => ({ el, words: el.querySelector('.words'), view: el.querySelector('.view'), pic: el.querySelector('.pic'), panel: el.querySelector('.panel'), ups: [...el.querySelectorAll('.up')], twos: [...el.querySelectorAll('.two')], shown: null })); 
const N = scenes.length, END = 2.8 + 3 * N, LAST = END - 1.8;
document.querySelector('.film').style.setProperty('--n', N);

// 프로그램 칸(section.scene)에서 아래 메뉴와 맨 아래 목록을 만든다
const list = $('.all ul');
bar.innerHTML = '<button type="button"><span>처음</span></button>';
for (const { el } of scenes) {
  const b = document.createElement('button'), li = document.createElement('li'), h = document.createElement('h3'), p = document.createElement('p');
  b.type = 'button'; b.innerHTML = '<span></span>'; b.firstChild.textContent = el.querySelector('h2').textContent; bar.append(b);
  h.append(el.querySelector('h2 a').cloneNode(true)); p.textContent = el.dataset.about; li.className = 'come'; li.append(h, p, el.querySelector('.gets').cloneNode(true)); list.append(li);
}
const tabs = $$('.tabs button');
// 해가 지고 난 뒤의 장면은 글자를 희게 한다
scenes.forEach((s, i) => s.el.classList.toggle('late', (i + 1) * 5 / N > 3.55));

// 화면 그림에서 보여 줄 부분(data-crop: 가운데 x, y, 너비, 높이)과 가까이 비출 곳(data-zoom: x, y, 배율)
const nums = (s, d) => (s || d).split(' ').map(Number);
const CUT = scenes.map(({ el, pic }) => { const c = nums(el.dataset.crop, '.5 .5 1 1'); return [c, nums(el.dataset.zoom, '.5 .5 1.6'), c[2] * pic.getAttribute('width') / (c[3] * pic.getAttribute('height'))]; });
const B = i => 1.5 + 3 * i, stops = [0, ...scenes.flatMap((_, i) => [B(i) + .95, B(i) + 2.05]), END];
let G = {}, cur = -1, k = 0, mx = 0, my = 0, px = 0, py = 0, flow = 0, dev = [], rain = Sea.rain(), cuts = new Float32Array(9), sink = new Float32Array(8), rect = [0, 0, 1, 1], active = -1, inks = null;
const at = () => scrollY / Math.max(1, film.offsetHeight - stage.offsetHeight) * END;
const jump = i => scrollTo({ top: (i ? B(i - 1) + .95 : 0) / END * (film.offsetHeight - stage.offsetHeight), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
tabs.forEach((t, i) => t.addEventListener('click', () => jump(i)));

const pose = (i, x, t, still) => {
  const q = x - B(i); if (q < -.36 || q > 3.02) return null; const s = CUT[i][2], b = 1 / s, side = G.tall ? 0 : i % 2 ? -1 : 1, tw = G.tall ? (i % 2 ? -1 : 1) * .55 : side;
  const r = still ? 1 : out(rg(q, -.35, .8)), z = ss(rg(q, 1.15, 1.8)), e = still ? 0 : rg(q, 2.35, 3) ** 2, yc = G.yc - (.625 - b) * .55, h = still ? 0 : 1;
  const y = mix(mix(-b - .55, yc, r), -b - .7, e) + h * Math.sin(t * .9 + i) * .012, d = G.D * mix(mix(1.35, 1, r), .93, z) * mix(1, 1.12, e);
  const yaw = -tw * mix(mix(1.15, .30, r), .09, z) + tw * e * .5 + px * .10 * h, pit = mix(mix(-1.05, -.05, r), 0, z) + e * 1.0 - py * .07 * h, rol = tw * (mix(.22, 0, r) - e * .16) + h * Math.sin(t * .7 + i * 2) * .006;
  const [f, c] = CUT[i], w = f[2] / mix(1, c[2], z), v = f[3] / mix(1, c[2], z);
  return { i, q, b, side, C: [(G.sx(side) - G.W / 2) / G.f * d, y, d], ...turn(yaw, pit, rol), w: [mix(f[0], c[0], z), mix(f[1], c[1], z), w, v], wet: h * (1 - rg(q, .1, .9)), sweep: mix(-2.4, 2.6, rg(q, .2, 1.6)), y };
};
function paint(x, still) {
  // 글과 단추
  const f = still ? 0 : 1; hello.style.opacity = 1 - rg(x, .06, .2); hello.style.visibility = x > .2 ? 'hidden' : '';
  scenes.forEach((s, i) => { const d = dev.find(d => d.i === i); lay(s, d, G, d ? rg(d.q, .74, .92) * (1 - rg(d.q, 2.28, 2.36)) : 0, G.A * 1.25); const q = x - B(i), on = q > .2 && q < 2.75; if (on !== s.shown) { s.shown = on; s.el.style.visibility = on ? 'visible' : ''; } if (!on) return;
    const o = rg(q, G.tall ? 2.18 : 2.24, G.tall ? 2.32 : 2.5), T = G.tall ? .5 : .3, sw = rg(q, 1.28, 1.62);
    s.ups.forEach((u, n) => { const a = still ? 1 : out(rg(q, T, T + (G.tall ? .2 : .42))); u.style.opacity = a * (1 - o); u.style.transform = f && `translateY(${mix(46, 0, a) - o * 60}px)`; });
    const p = still ? 1 : G.tall ? rg(q, .54, .74) : rg(q, .66, .86); const see = p * (1 - rg(q, 2.18, 2.32)); s.panel.style.setProperty('--on', see); for (const c of s.panel.children) c.style.opacity = see; s.panel.style.pointerEvents = p < .5 || o > .3 ? 'none' : '';
    s.twos.forEach(w => { const [a, b] = w.children, u = cl(sw * 2.2), v = cl(sw * 2.2 - 1.2); a.style.opacity = 1 - u; b.style.opacity = v; a.style.transform = f && `translateY(${-u * 18}px)`; b.style.transform = f && `translateY(${(1 - v) * 18}px)`; a.style.visibility = u >= 1 ? 'hidden' : ''; b.style.visibility = v <= 0 ? 'hidden' : ''; }); });
  const l = rg(x, LAST + .75, LAST + 1.2); last.style.opacity = l; last.style.visibility = l > 0 ? 'visible' : ''; last.style.transform = f && `translateY(${(1 - out(l)) * 50}px)`;
  const gone = rg(x, LAST + .4, LAST + .7); bar.style.opacity = 1 - gone; bar.style.visibility = gone >= 1 ? 'hidden' : '';
  let n = 0; for (let i = 0; i < N; i++) if (x > B(i) - .1) n = i + 1; if (n !== active) { active = n; tabs.forEach((t, i) => i === n ? t.setAttribute('aria-current', 'true') : t.removeAttribute('aria-current')); }
  const late = k > 3.55; if (late !== inks) { inks = late; document.documentElement.style.setProperty('--fg', late ? '#ffffff' : '#0d2036'); document.documentElement.style.setProperty('--pane', late ? '#150e2a' : '#f4f9fd'); }
  // 둥근 틀: 처음에는 화면 가득 커지고, 끝에서는 카드로 줄어든다
  const a = still ? 1 : ss(rg(x, .02, .55)), z = ss(rg(x, LAST + .55, LAST + 1.6)), m = G.W < 700 ? 8 : 14, ix = mix(m * (1 - a), G.W * (G.tall ? .05 : .13), z), iy = mix(m * (1 - a), G.H * .15, z), r = mix(mix(G.W < 700 ? 30 : 44, 0, a), G.W < 700 ? 30 : 52, z);
  canvas.style.clipPath = ix + iy < .3 ? 'none' : `inset(${iy.toFixed(1)}px ${ix.toFixed(1)}px round ${r.toFixed(1)}px)`;
}

const imgs = $$('.pic');
const water = Water({
  canvas, fixed: true, scene: Sea.scene(N), idle: () => stage.getBoundingClientRect().bottom < 0,
  glass: Sea.glass(),
  resize({ W, H, dpr, setTexture }) {
    G = Sea.camera(W, H); const { tall, hz, ch } = G;
    G.hz0 = H * (tall ? .46 : .545); const wl = G.hz0 + G.f * ch / G.zt; title.style.top = '0'; const h = title.offsetHeight; title.style.top = wl - h * .97 + 'px';
    const T = Water.text(title, dpr), c = document.createElement('canvas').getContext('2d'), s = getComputedStyle(title), w = title.offsetWidth; setTexture('uText', T.canvas); rect = [title.offsetLeft - w / 2, wl - h * .97, w, h];
    c.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; for (let i = 0; i <= 8; i++) cuts[i] = c.measureText('TOOL-BOX'.slice(0, i)).width / w; cuts[8] = 1.01;
    imgs.forEach((m, i) => { if (m.dataset.up) return; if (!m.dataset.wait) { m.dataset.wait = 1; setTexture('uP' + i, Sea.dark); const up = () => { m.dataset.up = Math.round(performance.now()); setTexture('uP' + i, m); }; m.complete && m.naturalWidth ? up() : m.addEventListener('load', up, { once: true }); } });
    const o = stage.getBoundingClientRect(), box = e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top - o.top + r.height / 2, r.width / 2, r.height / 2, parseFloat(getComputedStyle(e).borderTopLeftRadius)]; };
    scenes.forEach(s => s.box = box(tall ? s.words : s.panel)); G.bar = box(bar); G.lead = box(hello);
  },
  tick(t, dt, w) {
    let x = Math.min(at(), END); if (w.reduce) { cur = stops.reduce((a, b) => Math.abs(b - x) < Math.abs(a - x) ? b : a); } else { if (cur < 0) cur = x; cur += (x - cur) * (1 - Math.exp(-dt * 6.5)); if (Math.abs(x - cur) < .0004) cur = x; } x = cur;
    px += (mx - px) * Math.min(1, dt * 4); py += (my - py) * Math.min(1, dt * 4); flow += dt * .05;
    k = 0; for (let i = 0; i < N; i++) k += ss(rg(x, i ? B(i) - .75 : .25, B(i) + .55)) * 5 / N; const c = ss(rg(x, .35, 1.6)), z = ss(rg(x, LAST + .4, LAST + 1.6));
    G.hz = mix(mix(G.hz0, G.hz1, c), G.hz0, z); G.ch = G.ch0 + Math.sin(t * .5) * .008 * (w.reduce ? 0 : 1);
    for (let i = 0; i < 8; i++) { const u = rg(x, .28 + i * .07, .82 + i * .07); sink[i] = u >= 1 ? 9 : u * u * (1 + .25 * u) * 1.05 + (w.reduce ? 0 : Math.sin(t * 1.1 + i * .9) * .006 + .006); }
    const old = dev; dev = []; for (let i = 0; i < N && dev.length < 2; i++) { const d = pose(i, x, t, w.reduce); if (d) dev.push(d); } dev.sort((a, b) => a.C[2] - b.C[2]);
    for (const d of dev) { const v = Sea.ripple(d, old.find(o => o.i === d.i), dt, w.reduce); if (!w.reduce && d.q < 1.3 && d.wet > .02) rain.from(d, v, dt, G); }
    rain.fall(dt, G, w);
    Sea.tint(this.glass, rg(k, 3.35, 3.8)); paint(x, w.reduce);
  },
  uniforms(gl, u) {
    gl.uniform4fv(u.uTitle, rect); gl.uniform1fv(u.uCut, cuts); gl.uniform1fv(u.uSink, sink); gl.uniform1f(u.uK, k); gl.uniform1f(u.uF, G.f); gl.uniform1f(u.uCh, G.ch); gl.uniform1f(u.uHz, G.hz); gl.uniform1f(u.uCz, cur * 1.15 + flow); gl.uniform1f(u.uZt, G.zt); gl.uniform1f(u.uDawn, G.tall ? .17 : .05); gl.uniform1f(u.uMoon, mix(.4, G.hz0 / G.H * .52, ss(rg(cur, LAST + .2, LAST + 1.4))));
    Sea.slabs(gl, u, dev);
  },
  boxes(put, t, w) {
    if (!G.bar) return; const x = cur;
    for (const d of dev) { const s = scenes[d.i], b = s.box, g = w.reduce ? 1 : G.tall ? rg(d.q, .16, .64) : rg(d.q, .42, .9), e = rg(d.q, 2.32, 2.7); if (g <= 0 || e >= 1) continue; const u = out(g) * (1 - ss(e)), a = out(cl(g * 1.5 - .5)) * (1 - ss(cl(e * 1.4)));
      // 화면 모서리에서 떨어진 물방울이 유리판으로 자란다
      const [cx, cy] = proj(G, corner(d, G.tall ? 0 : -d.side * .9, -d.b)), R = Math.min(24, G.A * .07), hw = mix(R, b[2], u), hh = mix(R, b[3], a), ey = e > 0 ? G.H * .86 : cy; put(mix(cx, b[0], u), mix(ey, b[1], e > 0 ? 1 - ss(e) : out(g)), hw, hh, Math.min(hw, hh, mix(R, b[4], a)), Math.min(24, hh, hw), .86, w.reduce ? 0 : Math.sin(Math.PI * Math.min(u, 1)) * 7); }
    if (x < LAST + .7) { const b = G.bar, s = 1 - rg(x, LAST + .4, LAST + .7); put(b[0], b[1] + (1 - s) * 80, b[2] * s, b[3], b[3], 14, .78, 0); }
    const h = G.lead, u = 1 - ss(rg(x, .16, .46)); if (u > 0) put(h[0], h[1] + (1 - u) * 60, h[2] * u, h[3] * u, h[4] * u, Math.min(24, h[3] * u), .82, w.reduce ? 0 : (1 - u) * 8);
  },
  bubbles: rain.bubbles,
  move(x, y, d, w) { const Y = y - scrollY; if (matchMedia('(hover: hover)').matches) { mx = x / innerWidth - .5; my = Y / innerHeight - .5; } if (d > 2 && Y > G.hz) w.splash(x, Y, 12, Math.min(.16, d * .006)); },
  down(x, y, w) { const Y = y - scrollY; if (Y > G.hz) w.splash(x, Y, 20, -1); },
});
const see = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('on'); see.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px' }); $$('.come').forEach(e => see.observe(e));
// 받기 버튼의 글자가 새 판으로 바뀌어 유리판 크기가 달라지면 다시 잰다
const sized = new ResizeObserver(() => dispatchEvent(new Event('resize'))); scenes.forEach(s => sized.observe(s.panel)); sized.observe(bar);
})();
