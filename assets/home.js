/* 첫 화면의 움직임. 스크롤 위치 하나(cur)가 하늘, 물, 프로그램 화면, 글을 모두 정한다.
   장면 하나의 길이는 3이고, i번째 프로그램은 B(i)에서 솟아오르기 시작한다. */
(() => {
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
const cl = v => Math.max(0, Math.min(1, v)), rg = (x, a, b) => cl((x - a) / (b - a)), ss = t => t * t * (3 - 2 * t), mix = (a, b, t) => a + (b - a) * t, out = t => 1 - (1 - t) ** 3, rnd = (a, b) => a + Math.random() * (b - a);
let G = {}, cur = -1, k = 0, mx = 0, my = 0, px = 0, py = 0, flow = 0, dev = [], drops = [], cuts = new Float32Array(9), sink = new Float32Array(8), rect = [0, 0, 1, 1], active = -1, inks = null;
const at = () => scrollY / Math.max(1, film.offsetHeight - stage.offsetHeight) * END;
const jump = i => scrollTo({ top: (i ? B(i - 1) + .95 : 0) / END * (film.offsetHeight - stage.offsetHeight), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
tabs.forEach((t, i) => t.addEventListener('click', () => jump(i)));

const pose = (i, x, t, still) => {
  const q = x - B(i); if (q < -.36 || q > 3.02) return null; const s = CUT[i][2], b = 1 / s, side = G.tall ? 0 : i % 2 ? -1 : 1, turn = G.tall ? (i % 2 ? -1 : 1) * .55 : side;
  const r = still ? 1 : out(rg(q, -.35, .8)), z = ss(rg(q, 1.15, 1.8)), e = still ? 0 : rg(q, 2.35, 3) ** 2, yc = G.yc - (.625 - b) * .55, h = still ? 0 : 1;
  const y = mix(mix(-b - .55, yc, r), -b - .7, e) + h * Math.sin(t * .9 + i) * .012, d = G.D * mix(mix(1.35, 1, r), .93, z) * mix(1, 1.12, e);
  const yaw = -turn * mix(mix(1.15, .30, r), .09, z) + turn * e * .5 + px * .10 * h, pit = mix(mix(-1.05, -.05, r), 0, z) + e * 1.0 - py * .07 * h, rol = turn * (mix(.22, 0, r) - e * .16) + h * Math.sin(t * .7 + i * 2) * .006;
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pit), sp = Math.sin(pit), cr = Math.cos(rol), sr = Math.sin(rol);
  const X0 = [cy, 0, sy], N0 = [sy, 0, -cy], Y1 = [N0[0] * sp, cp, N0[2] * sp], N = [N0[0] * cp, -sp, N0[2] * cp], X = X0.map((v, j) => v * cr + Y1[j] * sr), Y = Y1.map((v, j) => v * cr - X0[j] * sr);
  const [f, c] = CUT[i], w = f[2] / mix(1, c[2], z), v = f[3] / mix(1, c[2], z);
  return { i, q, b, side, C: [(G.sx(side) - G.W / 2) / G.f * d, y, d], X, Y, N, w: [mix(f[0], c[0], z), mix(f[1], c[1], z), w, v], wet: h * (1 - rg(q, .1, .9)), sweep: mix(-2.4, 2.6, rg(q, .2, 1.6)), y };
};
const proj = P => [G.W / 2 + G.f * P[0] / P[2], G.hz - G.f * (P[1] - G.ch) / P[2]];
const corner = (d, u, v) => d.C.map((c, j) => c + d.X[j] * u + d.Y[j] * v);

// 물 밖으로 나온 화면은 원본 그림을 같은 자리에 같은 기울기로 겹쳐 또렷하게 보여 준다
function lay(s, d) {
  const o = d ? rg(d.q, .74, .92) * (1 - rg(d.q, 2.28, 2.36)) : 0; if (o !== s.o) { s.o = o; s.view.style.opacity = o; } if (!o) return;
  const a = G.A * 1.25, z = d.C[2], P = d.C.map((c, j) => c - d.X[j] + d.b * d.Y[j]), at = (v, k) => [(G.W / 2 * v[2] + G.f * v[0]) / z, (G.hz * v[2] - G.f * (v[1] - k)) / z, 0, v[2] / z];
  if (s.a !== a) { s.a = a; s.view.style.width = 2 * a + 'px'; s.view.style.height = 2 * a * d.b + 'px'; s.view.style.borderRadius = a * .06 + 'px'; }
  s.view.style.transform = `matrix3d(${[...at(d.X.map(v => v / a), 0), ...at(d.Y.map(v => -v / a), 0), 0, 0, 1, 0, ...at(P, G.ch)].map(v => +v.toFixed(7)).join()})`;
  const [cx, cy, w, h] = d.w; s.pic.style.transform = `scale(${1 / w}) translate(${(w / 2 - cx) * 100}%, ${(h / 2 - cy) * 100}%)`;
}
function paint(x, still) {
  // 글과 단추
  const f = still ? 0 : 1; hello.style.opacity = 1 - rg(x, .06, .2); hello.style.visibility = x > .2 ? 'hidden' : '';
  scenes.forEach((s, i) => { lay(s, dev.find(d => d.i === i)); const q = x - B(i), on = q > .2 && q < 2.75; if (on !== s.shown) { s.shown = on; s.el.style.visibility = on ? 'visible' : ''; } if (!on) return;
    const o = rg(q, G.tall ? 2.18 : 2.24, G.tall ? 2.32 : 2.5), T = G.tall ? .5 : .3, sw = rg(q, 1.28, 1.62);
    s.ups.forEach((u, n) => { const a = still ? 1 : out(rg(q, T, T + (G.tall ? .2 : .42))); u.style.opacity = a * (1 - o); u.style.transform = f && `translateY(${mix(46, 0, a) - o * 60}px)`; });
    const p = still ? 1 : G.tall ? rg(q, .54, .74) : rg(q, .66, .86); for (const c of s.panel.children) c.style.opacity = p * (1 - rg(q, 2.18, 2.32)); s.panel.style.pointerEvents = p < .5 || o > .3 ? 'none' : '';
    s.twos.forEach(w => { const [a, b] = w.children, u = cl(sw * 2.2), v = cl(sw * 2.2 - 1.2); a.style.opacity = 1 - u; b.style.opacity = v; a.style.transform = f && `translateY(${-u * 18}px)`; b.style.transform = f && `translateY(${(1 - v) * 18}px)`; a.style.visibility = u >= 1 ? 'hidden' : ''; b.style.visibility = v <= 0 ? 'hidden' : ''; }); });
  const l = rg(x, LAST + .75, LAST + 1.2); last.style.opacity = l; last.style.visibility = l > 0 ? 'visible' : ''; last.style.transform = f && `translateY(${(1 - out(l)) * 50}px)`;
  const gone = rg(x, LAST + .4, LAST + .7); bar.style.opacity = 1 - gone; bar.style.visibility = gone >= 1 ? 'hidden' : '';
  let n = 0; for (let i = 0; i < N; i++) if (x > B(i) - .1) n = i + 1; if (n !== active) { active = n; tabs.forEach((t, i) => i === n ? t.setAttribute('aria-current', 'true') : t.removeAttribute('aria-current')); }
  const late = k > 3.55; if (late !== inks) { inks = late; document.documentElement.style.setProperty('--fg', late ? '#ffffff' : '#0d2036'); }
  // 둥근 틀: 처음에는 화면 가득 커지고, 끝에서는 카드로 줄어든다
  const a = still ? 1 : ss(rg(x, .02, .55)), z = ss(rg(x, LAST + .55, LAST + 1.6)), m = G.W < 700 ? 8 : 14, ix = mix(m * (1 - a), G.W * (G.tall ? .05 : .13), z), iy = mix(m * (1 - a), G.H * .15, z), r = mix(mix(G.W < 700 ? 30 : 44, 0, a), G.W < 700 ? 30 : 52, z);
  canvas.style.clipPath = ix + iy < .3 ? 'none' : `inset(${iy.toFixed(1)}px ${ix.toFixed(1)}px round ${r.toFixed(1)}px)`;
}

// 하늘과 물, 물에서 솟는 프로그램 화면을 그리는 셰이더
const SCENE = `uniform sampler2D uText,${scenes.map((_, i) => "uP" + i)}; uniform vec4 uTitle; uniform float uCut[9],uSink[8];
uniform float uK,uF,uCh,uHz,uCz,uZt,uDawn,uMoon; uniform vec3 uC[2],uX[2],uY[2],uNm[2]; uniform vec4 uSz[2],uRg[2],uFx[2];
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y); }
vec2 nd(vec2 p){ vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.),du=30.*f*f*(f*(f-2.)+1.); float a=hash(i),b=hash(i+vec2(1.,0.)),c=hash(i+vec2(0.,1.)),d=hash(i+vec2(1.,1.)); return du*(vec2(b-a,c-a)+(a-b-c+d)*u.yx); }
const vec3 Z[6]=vec3[6](vec3(.31,.36,.66),vec3(.33,.64,.88),vec3(.08,.45,.83),vec3(.28,.42,.74),vec3(.30,.15,.42),vec3(.015,.025,.09));
const vec3 R[6]=vec3[6](vec3(.95,.60,.54),vec3(.83,.94,.95),vec3(.66,.89,.97),vec3(1.,.83,.56),vec3(1.,.42,.25),vec3(.10,.14,.33));
vec3 zen,hor,sunc,amb; vec2 sun; float hz,ngt;
vec3 sky(vec2 p){
  float h=clamp((hz-p.y)/max(hz,uView*.5),0.,1.); vec3 c=mix(hor,zen,pow(h,.62)); float d=length(p-sun)/uView;
  vec2 q=vec2(p.x/uView*1.5+uT*.006+uCz*.03,h*7.); float cl=n2(q*vec2(1.,1.4)+3.)*.6+n2(q*vec2(2.7,3.3))*.4; cl=smoothstep(.52,.86,cl)*smoothstep(0.,.12,h)*smoothstep(1.,.45,h);
  c=mix(c,mix(hor*1.06,vec3(1.),.35*(1.-ngt)),cl*(.62-.45*ngt)); c+=sunc*(exp(-d*5.5)*.42+exp(-d*16.)*.35); c=mix(c,mix(sunc*1.25+.12,vec3(.95,.95,.9),ngt),smoothstep(.056,.053,d));
  if(ngt>.01){ vec2 s=p/uView*46.,i=floor(s); float k=hash(i); c+=ngt*step(.93,k)*smoothstep(.11,0.,length(fract(s)-.5-(k-.96)*4.))*(.5+.5*sin(uT*1.5+k*300.))*smoothstep(.04,.3,h); }
  return c; }
float titleA(vec2 p){ vec2 t=(p-uTitle.xy)/uTitle.zw; if(t.x<=0.||t.x>=1.)return 0.; float s=0.; for(int i=0;i<8;i++) if(t.x>=uCut[i]&&t.x<uCut[i+1]) s=uSink[i]; t.y-=s; return t.y<0.||t.y>1.?0.:textureLod(uText,t,0.).a; }
vec3 pic(float k,vec2 u,float l){ u=clamp(u,vec2(.001),vec2(.999)); return ${scenes.map((_, i) => (i < N - 1 ? `k<${i}.5?` : "") + `textureLod(uP${i},u,l).rgb`).join(":")}; }
float box(vec2 p,vec2 b,float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
// 유리판 한 장. 앞면에 프로그램 화면이 있고 뒤로 두께가 있다
void slab(int i,vec3 ro,vec3 rd,float far,float sf,inout vec3 acc,inout float A){
  if(uSz[i].w<0.)return; vec3 N=uNm[i]; float dn=dot(rd,N); if(dn>-.03)return; vec3 oc=uC[i]-ro; float tc=dot(oc,rd); vec2 ab=uSz[i].xy; if(length(oc-rd*tc)>length(ab)+.15)return;
  for(int k=0;k<6;k++){ vec3 c=uC[i]-N*float(k)*.016; float t=dot(c-ro,N)/dn; if(t<=0.||t>far)continue; vec3 p=ro+rd*t; vec2 l=vec2(dot(p-c,uX[i]),dot(p-c,uY[i])); float w=t*max(.8/uF,sf),d=box(l,ab+.032,uSz[i].z+.032),a=smoothstep(w,-w,d); if(a<=0.)continue; vec3 s;
    if(k==0){ float in_=smoothstep(w,-w,box(l,ab,uSz[i].z)); vec2 u=l/ab*.5; u.y=-u.y; float wet=uFx[i].x; if(wet>.01){ vec2 f=nd(vec2(l.x*5.,l.y*2.2+uT*1.6))+nd(vec2(l.x*13.,l.y*5.+uT*2.9))*.5; u+=f*wet*.022; }
      vec2 q=uRg[i].xy+u*uRg[i].zw; float lod=log2(max(uRg[i].z*1600.*t*max(1./uF,sf*.6)/(2.*ab.x),.5))-.45; vec3 im=pic(uSz[i].w,q,max(lod,0.)); vec3 rr=reflect(rd,N); float fr=.03+.75*pow(1.+dn,4.);
      vec3 sk=mix(hor,zen,clamp(rr.y*1.4+.35,0.,1.)); im=mix(im*(.97-.12*ngt),sk+.10,fr); float sw=dot(l,vec2(.62,1.))-uFx[i].z; im+=(.10*smoothstep(.34,.0,abs(sw))*step(0.,sw)+.05*smoothstep(.10,.0,abs(sw+.22)))*(1.-.5*ngt);
      vec3 gl=mix(amb*1.05+.12,vec3(1.),.22); gl+=.55*exp(-pow((d+.006)/.006,2.))*(.35+.65*max(dot(normalize(l/ab+1e-4),vec2(-.5,.86)),0.)); s=mix(gl,im,in_); }
    else { float e=dot(normalize(l/ab+1e-4),vec2(-.35,.9)); s=mix(zen*.55+vec3(.02,.10,.12),amb+.25,.35+.5*max(e,0.)+.06*float(k)); }
    acc+=(1.-A)*a*s; A+=(1.-A)*a; if(A>.995)return; } }
void main(){
  vec2 px=PX(); hz=uHz; float k=clamp(uK,0.,5.),f=floor(min(k,4.)); int i=int(f); float m=smoothstep(0.,1.,k-f);
  zen=mix(Z[i],Z[i+1],m); hor=mix(R[i],R[i+1],m); ngt=smoothstep(4.25,5.,k); amb=mix(hor,zen,.45);
  float a=clamp(k/4.3,0.,1.); sun=vec2(uRes.x*mix(.16,.84,a),hz-uView*(mix(uDawn,.05,min(k,1.))+.42*sin(a*3.14159))+uView*.13*smoothstep(.8,1.,a)); if(k>4.45)sun=vec2(uRes.x*.5,hz-uView*mix(-.1,uMoon,smoothstep(4.45,5.,k)));
  sunc=mix(mix(vec3(1.,.72,.50),vec3(1.,.97,.86),smoothstep(0.,1.8,k)),vec3(1.,.55,.26),smoothstep(2.4,4.,k)); sunc=mix(sunc,vec3(.55,.62,.85),ngt);
  vec2 g=simGrad(px); vec3 ro=vec3(0.,uCh,0.),rd=normalize(vec3((px.x-uRes.x*.5)/uF,(hz-px.y)/uF,1.)); float tw=rd.y<-1e-4?-uCh/rd.y:1e5;
  vec3 acc=vec3(0.); float A=0.; slab(0,ro,rd,tw,0.,acc,A); slab(1,ro,rd,tw,0.,acc,A); vec3 col=vec3(0.);
  if(A<.995){
    if(px.y<hz){ col=sky(px); }
    else {
      vec3 pw=ro+rd*tw; vec2 w=pw.xz+vec2(0.,uCz); float fp=tw*tw/(uF*uCh); mat2 r=mat2(.80,.60,-.60,.80); vec2 n=vec2(0.),q=w*vec2(.8,1.);
      n+=.105*nd(q*1.25+vec2(uT*.16,uT*.24))/(1.+fp*fp*1.2); q=r*q; n+=.090*nd(q*2.9+vec2(-uT*.34,uT*.30))/(1.+fp*fp*6.); q=r*q; n+=.062*nd(q*6.7+vec2(uT*.55,uT*.42))/(1.+fp*fp*30.); q=r*q; n+=.036*nd(q*15.+vec2(-uT*.9,uT*.8))/(1.+fp*fp*140.);
      n+=g*3.2;
      // 솟거나 잠기는 유리판 둘레로 퍼지는 물결
      for(int j=0;j<2;j++){ float s=uFx[j].y; if(s<.004||uSz[j].w<0.)continue; vec2 X=normalize(uX[j].xz),v=pw.xz-uC[j].xz; float al=clamp(dot(v,X),-uSz[j].x,uSz[j].x); v-=X*al; float d=length(v)+1e-4; n+=v/d*s*(.30*cos(d*15.-uT*8.)*exp(-d*1.7)+.5*n2(w*9.+uT*3.)*exp(-d*7.)); }
      vec3 N=normalize(vec3(-n.x,1.,-n.y)),rr=reflect(rd,N); rr.y=abs(rr.y)+.003; rr.z=max(rr.z,.08); rr=normalize(rr);
      vec3 rc=sky(vec2(uRes.x*.5+uF*rr.x/rr.z,hz-uF*rr.y/rr.z));
      if(pw.z<uZt){ vec3 h=pw+rr*((uZt-pw.z)/rr.z); rc=mix(rc,vec3(1.),titleA(vec2(uRes.x*.5+uF*h.x/uZt,hz-uF*(h.y-uCh)/uZt))*.8*smoothstep(.20,.03,(px.y-hz)/uView)); }
      vec3 a2=vec3(0.); float A2=0.; slab(0,pw,rr,1e5,.042,a2,A2); slab(1,pw,rr,1e5,.042,a2,A2); rc=a2+rc*(1.-A2);
      float dy=(px.y-hz)/uView,cs=clamp(dot(-rd,N),0.,1.); vec3 deep=mix(zen*.44+vec3(0.,.08,.10),zen*.17+vec3(0.,.055,.085),smoothstep(0.,.5,dy));
      col=mix(deep,rc,clamp(.24+.74*pow(1.-cs,3.2),0.,1.)); vec3 sd=normalize(vec3((sun.x-uRes.x*.5)/uF,(hz-sun.y)/uF,1.)); float sp=max(dot(rr,sd),0.); col+=sunc*(pow(sp,420.)*1.5+pow(sp,50.)*.16)*(1.-.35*ngt)*(1.-A2); col+=hor*.10*max(-n.y,0.)*2.;
    }
    if(tw*rd.z>uZt) col=mix(col,vec3(1.),titleA(px));
  }
  o=vec4(acc+(1.-A)*col,1.);
}
`;

const imgs = $$('.pic'), dark = document.createElement('canvas'); dark.width = dark.height = 2; dark.getContext('2d').fillRect(0, 0, 2, 2);
const water = Water({
  canvas, fixed: true, scene: SCENE, idle: () => stage.getBoundingClientRect().bottom < 0,
  glass: { disp: 1.45, rim: .85, glint: .5, blur: 4.6, merge: 18, split: .06, shadow: [0, 22, 52, .34], shadowCol: [.55, .62, .74], tint: [.97, .985, 1] },
  resize({ W, H, dpr, setTexture }) {
    const tall = W / H < 1.05, A = tall ? Math.min(W * .43, H * .205 / .625) : Math.min(W * .236, H * .30 / .625), ch = tall ? .22 : .395, sy = tall ? Math.max(A * .77 + 26, H * .235) : H * .455, hz = sy + A * (.735 - ch);
    G = { W, H, tall, A, ch0: ch, ch, D: 3.2, f: A * 3.2, hz1: hz, hz, yc: ch + (hz - sy) / A, sx: s => W * (.5 + s * .2), zt: 11 };
    G.hz0 = H * (tall ? .46 : .545); const wl = G.hz0 + G.f * ch / G.zt; title.style.top = '0'; const h = title.offsetHeight; title.style.top = wl - h * .97 + 'px';
    const T = Water.text(title, dpr), c = document.createElement('canvas').getContext('2d'), s = getComputedStyle(title), w = title.offsetWidth; setTexture('uText', T.canvas); rect = [title.offsetLeft - w / 2, wl - h * .97, w, h];
    c.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; for (let i = 0; i <= 8; i++) cuts[i] = c.measureText('TOOL-BOX'.slice(0, i)).width / w; cuts[8] = 1.01;
    imgs.forEach((m, i) => { if (m.dataset.up) return; if (!m.dataset.wait) { m.dataset.wait = 1; setTexture('uP' + i, dark); const up = () => { m.dataset.up = Math.round(performance.now()); setTexture('uP' + i, m); }; m.complete && m.naturalWidth ? up() : m.addEventListener('load', up, { once: true }); } });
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
    for (const d of dev) { const p = old.find(o => o.i === d.i), v = p && dt ? (d.y - p.y) / dt : 0, cross = d.y - d.b < .05 && d.y + d.b > -.12; d.rip = p ? p.rip : 0; d.rip += ((cross ? Math.min(1, Math.abs(v) * .55 + .1) : 0) - d.rip) * Math.min(1, dt * (cross ? 6 : 1.6)); if (w.reduce) d.rip = 0;
      // 솟아오르는 화면 아래에서 물방울이 떨어진다
      if (!w.reduce && d.q < 1.3 && d.wet > .02 && Math.random() < dt * (3 + Math.min(20, Math.max(0, v) * 26)) * Math.min(1, d.wet * 1.6) && drops.length < 26) { const P = corner(d, rnd(-.95, .95), -d.b - .03); if (P[1] > .03) { const [a, b] = proj(P); drops.push({ x: a, y: b, vy: 0, r: rnd(2.5, 7) * G.A / 380 + 1.5, g: 0, end: G.hz + G.f * G.ch / P[2] }); } } }
    for (let i = drops.length; i--;) { const b = drops[i]; b.g = Math.min(1, b.g + dt * 5); if (b.g >= 1) { b.vy += G.H * 2.3 * dt; b.y += b.vy * dt; } if (b.y > b.end) { w.splash(b.x, b.end, 7, -.35); drops.splice(i, 1); } }
    const n = rg(k, 3.35, 3.8); this.glass.tint = [mix(.97, .07, n), mix(.985, .045, n), mix(1, .15, n)]; this.glass.rim = mix(.85, .6, n); paint(x, w.reduce);
  },
  uniforms(gl, u) {
    gl.uniform4fv(u.uTitle, rect); gl.uniform1fv(u.uCut, cuts); gl.uniform1fv(u.uSink, sink); gl.uniform1f(u.uK, k); gl.uniform1f(u.uF, G.f); gl.uniform1f(u.uCh, G.ch); gl.uniform1f(u.uHz, G.hz); gl.uniform1f(u.uCz, cur * 1.15 + flow); gl.uniform1f(u.uZt, G.zt); gl.uniform1f(u.uDawn, G.tall ? .17 : .05); gl.uniform1f(u.uMoon, mix(.4, G.hz0 / G.H * .52, ss(rg(cur, LAST + .2, LAST + 1.4))));
    const v = n => new Float32Array(n), C = v(6), X = v(6), Y = v(6), N = v(6), S = v(8), W = v(8), F = v(8); S[3] = S[7] = -1;
    dev.forEach((d, j) => { C.set(d.C, j * 3); X.set(d.X, j * 3); Y.set(d.Y, j * 3); N.set(d.N, j * 3); S.set([1, d.b, .06, d.i], j * 4); W.set(d.w, j * 4); F.set([d.wet, d.rip, d.sweep, 0], j * 4); });
    gl.uniform3fv(u.uC, C); gl.uniform3fv(u.uX, X); gl.uniform3fv(u.uY, Y); gl.uniform3fv(u.uNm, N); gl.uniform4fv(u.uSz, S); gl.uniform4fv(u.uRg, W); gl.uniform4fv(u.uFx, F);
  },
  boxes(put, t, w) {
    if (!G.bar) return; const x = cur;
    for (const d of dev) { const s = scenes[d.i], b = s.box, g = w.reduce ? 1 : G.tall ? rg(d.q, .16, .64) : rg(d.q, .42, .9), e = rg(d.q, 2.32, 2.7); if (g <= 0 || e >= 1) continue; const u = out(g) * (1 - ss(e)), a = out(cl(g * 1.5 - .5)) * (1 - ss(cl(e * 1.4)));
      // 화면 모서리에서 떨어진 물방울이 유리판으로 자란다
      const [cx, cy] = proj(corner(d, G.tall ? 0 : -d.side * .9, -d.b)), R = Math.min(24, G.A * .07), hw = mix(R, b[2], u), hh = mix(R, b[3], a), ey = e > 0 ? G.H * .86 : cy; put(mix(cx, b[0], u), mix(ey, b[1], e > 0 ? 1 - ss(e) : out(g)), hw, hh, Math.min(hw, hh, mix(R, b[4], a)), Math.min(24, hh, hw), .86, w.reduce ? 0 : Math.sin(Math.PI * Math.min(u, 1)) * 7); }
    if (x < LAST + .7) { const b = G.bar, s = 1 - rg(x, LAST + .4, LAST + .7); put(b[0], b[1] + (1 - s) * 80, b[2] * s, b[3], b[3], 14, .78, 0); }
    const h = G.lead, u = 1 - ss(rg(x, .16, .46)); if (u > 0) put(h[0], h[1] + (1 - u) * 60, h[2] * u, h[3] * u, h[4] * u, Math.min(24, h[3] * u), .82, w.reduce ? 0 : (1 - u) * 8);
  },
  bubbles(put) { for (const b of drops) { const l = 1 + Math.min(.6, b.vy * .0007); put(b.x, b.y, b.r * b.g / Math.sqrt(l), b.r * b.g * l, 99, b.r, 0, 0); } },
  move(x, y, d, w) { const Y = y - scrollY; if (matchMedia('(hover: hover)').matches) { mx = x / innerWidth - .5; my = Y / innerHeight - .5; } if (d > 2 && Y > G.hz) w.splash(x, Y, 12, Math.min(.16, d * .006)); },
  down(x, y, w) { const Y = y - scrollY; if (Y > G.hz) w.splash(x, Y, 20, -1); },
});
const see = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('on'); see.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px' }); $$('.come').forEach(e => see.observe(e));
// 받기 버튼의 글자가 새 판으로 바뀌어 유리판 크기가 달라지면 다시 잰다
const sized = new ResizeObserver(() => dispatchEvent(new Event('resize'))); scenes.forEach(s => sized.observe(s.panel)); sized.observe(bar);
})();
