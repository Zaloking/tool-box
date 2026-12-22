/* 물결과 유리 굴절 효과 (WebGL2). 첫 화면의 home.js와 프로그램 페이지의 page.js가 쓴다.
   물결 높이를 계산하고, 배경을 그린 다음, 유리판 자리에서 배경을 굴절시킨다. */
(() => {
  const VERT = `#version 300 es
in vec2 a; out vec2 v; void main(){ v=a*.5+.5; gl_Position=vec4(a,0.,1.); }`;

  const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
in vec2 v; out vec4 o;
uniform vec2 uRes, uOrigin, uPage; uniform float uT, uView, uPx;
uniform sampler2D uS, uCau;
vec2 PX(){ return vec2(v.x,1.-v.y)*uRes; }
// 정수로만 계산한다. 소수로 계산하면 폰의 그래픽 칩에서 칸의 경계마다 값이 어긋나 물에 금이 간다
float hash(vec2 p){ uvec2 q=uvec2(ivec2(p))*uvec2(1597334673u,3812015801u); return float((q.x^q.y)*1597334673u)*(1./4294967296.); }
float vnoise(float x,float s){ float i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(hash(vec2(i,s)),hash(vec2(i+1.,s)),f); }
vec2 simGrad(vec2 px){
  vec2 u=vec2(px.x,uRes.y-px.y)/uRes, e=1./vec2(textureSize(uS,0));
  return vec2(texture(uS,u+vec2(e.x,0.)).r-texture(uS,u-vec2(e.x,0.)).r,
              texture(uS,u-vec2(0.,e.y)).r-texture(uS,u+vec2(0.,e.y)).r);
}
`;

  const SIM = `#version 300 es
precision highp float; in vec2 v; out vec4 o;
uniform sampler2D uS; uniform vec2 uShift, uCells; uniform vec4 uDrop[12]; uniform int uN;
void main(){
  vec2 p=v+uShift, e=1./uCells;
  vec2 c=texture(uS,p).rg;
  float avg=(texture(uS,p+vec2(e.x,0.)).r+texture(uS,p-vec2(e.x,0.)).r+texture(uS,p+vec2(0.,e.y)).r+texture(uS,p-vec2(0.,e.y)).r)*.25;
  float vel=(c.g+(avg-c.r)*1.7)*.985;
  float h=(c.r+vel)*.998;
  for(int i=0;i<12;i++){ if(i>=uN)break; vec2 q=(v-uDrop[i].xy)*uCells/uDrop[i].z; h+=uDrop[i].w*exp(-dot(q,q)); }
  vec2 b=smoothstep(vec2(0.),vec2(.03),p)*smoothstep(vec2(0.),vec2(.03),1.-p);
  o=vec4(vec2(h,vel)*b.x*b.y,0.,1.);
}`;

  // 이어 붙여도 티가 나지 않는 물빛 무늬
  const CAUSTIC = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform float uT;
vec2 h2(vec2 p){ p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))); return fract(sin(p)*43758.5453); }
float web(vec2 p,float n,float t,float s){
  p+=.16*sin(6.28318*(p.yx/n)*2.+vec2(t*.7,t*.9)+s);
  vec2 i=floor(p),f=fract(p); float a=9.,b=9.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    vec2 g=vec2(x,y), r=g+.5+.42*sin(t+6.28318*h2(mod(i+g,n)+s))-f; float d=dot(r,r);
    if(d<a){b=a;a=d;}else if(d<b)b=d;
  }
  return exp(-5.6*(sqrt(b)-sqrt(a)));
}
void main(){
  float a=web(v*6.,6.,uT*.75,0.), b=web(v*9.+.37,9.,-uT*.6,7.);
  o=vec4(a*a*.75+a*b*.7, b, a, 1.);
}`;

  const GLASS = HEAD + `
#define N 48
uniform sampler2D uBg; uniform vec4 uBox[N], uProp[N]; uniform int uN;
uniform float uMerge,uDisp,uRim,uGlint,uBlur,uFocus,uSplit; uniform vec4 uShadow; uniform vec3 uShadowCol,uTint; uniform vec2 uLight;
vec3 bg(vec2 q,float l){ return textureLod(uBg,vec2(q.x,uRes.y-q.y)/uRes,l).rgb; }
vec3 soft(vec2 q,float l){ float r=exp2(l)*uPx*.85; l=max(l-.7,0.); return (bg(q,l)*2.+bg(q+vec2(r,r*.4),l)+bg(q+vec2(-r*.4,r),l)+bg(q+vec2(-r,-r*.4),l)+bg(q+vec2(r*.4,-r),l))/6.; }
void shape(int i,vec2 q,out float d,out vec2 g){
  vec2 w=q-uBox[i].xy,b=uBox[i].zw; float r=min(uProp[i].x,min(b.x,b.y));
  vec2 s=vec2(w.x<0.?-1.:1.,w.y<0.?-1.:1.),a=abs(w)-(b-r),m=max(a,0.); float k=max(a.x,a.y),l=length(m);
  if(k>0.){ d=l-r; g=s*m/max(l,1e-4); } else { d=k-r; g=s*(a.x>a.y?vec2(1.,0.):vec2(0.,1.)); }
  if(uProp[i].w>.01){ float n=atan(w.y/b.y,w.x/b.x); d+=uProp[i].w*(sin(n*3.+uT*7.)*.6+sin(n*2.-uT*5.)*.4); }
}
void main(){
  vec2 q=PX(); float D=1e5; vec2 G=vec2(0.,1.); vec4 P=vec4(20.,20.,0.,0.);
  for(int i=0;i<N;i++){
    if(i>=uN)break; float d; vec2 g; shape(i,q,d,g);
    if(i==0){D=d;G=g;P=uProp[0];continue;}
    float k=max(uMerge,.001),h=clamp(.5+.5*(D-d)/k,0.,1.);
    D=mix(D,d,h)-k*h*(1.-h); G=mix(G,g,h); P=mix(P,uProp[i],h);
  }
  vec3 col=bg(q,0.);
  float ds=D-dot(G,uShadow.xy), sh=uShadow.w*smoothstep(uShadow.z,-uShadow.z*.5,ds);
  col=mix(col,col*uShadowCol,sh);
  if(uFocus>0.) col+=uFocus*vec3(1.,.93,.7)*exp(-pow((ds+uShadow.z*.15)/(uShadow.z*.22),2.))*smoothstep(-.2,.9,dot(G,-uLight));
  float ins=smoothstep(uPx,-uPx,D);
  if(ins>0.){
    float t=clamp(-D/P.y,0.,1.),e=1.-t,pr=e*e*(.35+.65*e); vec2 off=-G*pr*P.y*uDisp;
    float l=uBlur*min(P.z*1.6,1.)*smoothstep(.1,.9,t);
    float ls=min(l,1.6); vec3 c=vec3(bg(q+off,ls).r,bg(q+off*(1.+uSplit),ls).g,bg(q+off*(1.+2.*uSplit),ls).b); if(l>1.) c=mix(c,soft(q+off,l),smoothstep(1.,1.8,l));
    c=mix(c,uTint,P.z*smoothstep(0.,.8,t));
    float f=dot(G,uLight);
    c*=1.-.22*pow(e,5.)*(1.-.6*max(f,0.));
    c+=uGlint*pow(max(f,0.),3.)*pow(e,3.)*vec3(1.);
    c+=uGlint*.55*pow(max(-f,0.),4.)*pow(e,2.)*vec3(1.);
    float ln=exp(-pow((D+1.3)/1.2,2.)); c+=uRim*ln*(.18+.82*pow(abs(f),1.4));
    col=mix(col,c,ins);
  }
  o=vec4(col,1.);
}`;

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  window.Water = function (opt) {
    const canvas = opt.canvas, root = document.documentElement;
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance' });
    if (!gl) { root.classList.remove('gl'); root.classList.add('no-gl'); return null; }
    const canFloat = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
    const simOn = opt.sim !== false && !!canFloat && !reduce;

    const shader = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const program = src => { const p = gl.createProgram(); gl.attachShader(p, shader(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, src));
      gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const k = gl.getActiveUniform(p, i).name; u[k.replace('[0]', '')] = gl.getUniformLocation(p, k); }
      return { p, u }; };
    let sim, cau, scene, glass;
    try { sim = simOn && program(opt.simCode || SIM); cau = program(CAUSTIC); scene = program(HEAD + opt.scene); glass = program(GLASS); }
    catch (err) { console.error(err); root.classList.remove('gl'); root.classList.add('no-gl'); return null; }
    root.classList.add('gl');

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const target = (w, h, float, wrap, mip) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, float === 4 ? gl.RGBA16F : float ? gl.RG16F : gl.RGBA8, w, h, 0, float && float !== 4 ? gl.RG : gl.RGBA, float ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); return { t, f, w, h }; };
    const drop = r => { if (r) { gl.deleteTexture(r.t); gl.deleteFramebuffer(r.f); } };

    const CA = 512, cauT = target(CA, CA, false, gl.REPEAT, true);
    let still = simOn ? null : target(1, 1, false, gl.CLAMP_TO_EDGE), A, B, back;
    let W = 0, H = 0, V = 0, over = 0, page = 1, scale = opt.scale || 1, dpr = 1, lod = 0, top = 0, lastTop = null;
    let els = [], texts = {};

    const textures = {};
    function setTexture(name, src, nearest) {
      const t = textures[name] || (textures[name] = gl.createTexture());
      gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (nearest) { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); }
      else { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); }
    }

    const kit = { gl, program: s => program(HEAD + s), target, drop, textures, canFloat: !!canFloat, bind: (...a) => bind(...a), draw: (...a) => draw(...a) };
    function size() {
      const w = root.clientWidth, vh = innerHeight; dpr = Math.min(devicePixelRatio || 1, 1.5);
      over = opt.fixed ? 0 : Math.round(vh * .1); V = vh;
      const h = vh + over * 2, cw = Math.round(w * dpr * scale), ch = Math.round(h * dpr * scale);
      page = Math.max(document.body.offsetHeight, vh);
      const changed = w !== W || h !== H; W = w; H = h;
      canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
      if (canvas.width !== cw || canvas.height !== ch || !back) { canvas.width = cw; canvas.height = ch; drop(back); back = target(cw, ch, false, gl.CLAMP_TO_EDGE, true); }
      lod = Math.log2(dpr * scale);
      if (changed && simOn) { drop(A); drop(B); const c = Math.max(4.5, Math.sqrt(W * H / 70000)); A = target(Math.round(W / c), Math.round(H / c), true, gl.CLAMP_TO_EDGE); B = target(A.w, A.h, true, gl.CLAMP_TO_EDGE); }
      els = [...document.querySelectorAll('[data-glass]')].map(el => { const d = el.dataset; return { el, r: parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, bevel: +d.bevel || 0, tint: d.tint === undefined ? .5 : +d.tint }; });
      if (opt.resize) opt.resize({ W, H, V, over, page, dpr, setTexture, kit });
    }

    const drops = [];
    const api = { reduce, splash(x, y, r, s) { if (simOn && drops.length < 12) drops.push([x, y, r, s]); }, setTexture, size, get scrollTop() { return top; } };

    const boxA = new Float32Array(48 * 4), propA = new Float32Array(48 * 4), colA = new Float32Array(48 * 3);
    function collect(now) {
      let n = 0; const put = (x, y, w, h, r, b, t, k) => { if (n >= 48 || y + h < -60 || y - h > H + 60 || w <= 0) return; const i = n * 4;
        boxA[i] = x; boxA[i + 1] = y; boxA[i + 2] = w; boxA[i + 3] = h; propA[i] = r; propA[i + 1] = b; propA[i + 2] = t; propA[i + 3] = k || 0; n++; };
      if (opt.boxes) opt.boxes(put, now, api);
      for (const g of els) { const b = g.el.getBoundingClientRect(); if (!b.width) continue; const m = Math.min(b.width, b.height) / 2, r = Math.min(g.r, m);
        put(b.left + b.width / 2, b.top + over + b.height / 2, b.width / 2, b.height / 2, r, Math.min(g.bevel || r, m), g.tint); }
      if (opt.bubbles) opt.bubbles(put, now, api, over);
      return n;
    }

    const bind = (unit, t, loc) => { if (!loc) return; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(loc, unit); };
    const common = (u, t) => { gl.uniform2f(u.uRes, W, H); gl.uniform2f(u.uOrigin, 0, top); gl.uniform2f(u.uPage, W, page); gl.uniform1f(u.uT, t); gl.uniform1f(u.uView, V); gl.uniform1f(u.uPx, .75 / (dpr * scale)); bind(0, simOn ? A.t : still.t, u.uS); bind(1, cauT.t, u.uCau); };
    const draw = (f, w, h) => { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, w, h); gl.drawArrays(gl.TRIANGLES, 0, 3); };

    function step(shift, list) {
      gl.useProgram(sim.p); gl.uniform2f(sim.u.uCells, A.w, A.h); gl.uniform2f(sim.u.uShift, 0, shift);
      const c = W / A.w, a = new Float32Array(48); list.forEach((d, i) => a.set([d[0] / W, 1 - (d[1] - top) / H, d[2] / c, d[3]], i * 4));
      gl.uniform4fv(sim.u.uDrop, a); gl.uniform1i(sim.u.uN, list.length); bind(0, A.t, sim.u.uS); draw(B.f, B.w, B.h); [A, B] = [B, A];
    }

    let prev = 0, acc = 0, slow = 0, count = 0, raf = 0, fast = 0, tries = 0, trial = null, hold = 0, fails = 0; const full = scale;
    function frame(ms) {
      raf = 0; const dt = Math.min(ms - prev, 100); const gap = ms - prev; prev = ms;
      // 느린 컴퓨터에서는 물의 해상도를 스스로 낮추고, 다시 빨라지면 되돌린다.
      // 낮춰도 빨라지지 않으면(원격 연결처럼 화면 전송이 느린 경우) 원래 해상도로 되돌리고 그대로 둔다
      if (gap < 250) { slow += gap; if (++count === 45) { const av = slow / count; slow = count = 0; if (trial) { if (av > trial.av * .88) { scale = trial.scale; hold = ++fails > 1 ? Infinity : 40; size(); } trial = null; } else if (hold) hold--; else if (av > 26 && scale > .45) { trial = { av, scale }; scale = Math.max(.45, scale * .7); fast = 0; size(); } else if (av < 19 && scale < full) { if (++fast > 3 && tries < 5) { fast = 0; tries++; scale = Math.min(full, scale / .7); size(); } } else fast = 0; } }
      if (!opt.idle || !opt.idle()) render(ms / 1000, dt); if (!reduce) raf = requestAnimationFrame(frame);
    }
    function render(t, dt) {
      if (reduce) t = 12;
      top = opt.fixed ? 0 : Math.round(scrollY) - over; if (lastTop === null) lastTop = top;
      canvas.style.transform = `translate3d(0,${top}px,0)`;
      gl.disable(gl.BLEND);
      if (simOn) { acc = Math.min(acc + dt, 50); let shift = -(top - lastTop) / H, list = drops.splice(0); while (acc >= 16) { step(shift, list); shift = 0; list = []; acc -= 16; } if (shift || list.length) step(shift, list); }
      const moved = -(top - lastTop) / H; lastTop = top;
      if (opt.tick) opt.tick(t, dt / 1000, api);
      if (scene.u.uCau) { gl.useProgram(cau.p); gl.uniform1f(cau.u.uT, t); draw(cauT.f, CA, CA); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, cauT.t); gl.generateMipmap(gl.TEXTURE_2D); }
      if (opt.before) opt.before(kit, t, dt / 1000, { shift: moved, W, H, top, page, api });
      const n = collect(t);
      gl.useProgram(scene.p); common(scene.u, t); let unit = 3; for (const k in textures) bind(unit++, textures[k], scene.u[k]);
      if (scene.u.uBox) { gl.uniform4fv(scene.u.uBox, boxA); gl.uniform1i(scene.u.uN, n); }
      if (opt.uniforms) opt.uniforms(gl, scene.u, t, top);
      draw(back.f, canvas.width, canvas.height); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, back.t); gl.generateMipmap(gl.TEXTURE_2D);
      const g = opt.glass, u = glass.u; gl.useProgram(glass.p); common(u, t); bind(2, back.t, u.uBg);
      gl.uniform4fv(u.uBox, boxA); gl.uniform4fv(u.uProp, propA); gl.uniform1i(u.uN, n);
      gl.uniform1f(u.uMerge, g.merge || 0); gl.uniform1f(u.uDisp, g.disp); gl.uniform1f(u.uRim, g.rim); gl.uniform1f(u.uGlint, g.glint); gl.uniform1f(u.uBlur, Math.max(0, g.blur + lod)); gl.uniform1f(u.uFocus, g.focus || 0); gl.uniform1f(u.uSplit, g.split === undefined ? .05 : g.split);
      gl.uniform4fv(u.uShadow, g.shadow); gl.uniform3fv(u.uShadowCol, g.shadowCol); gl.uniform3fv(u.uTint, g.tint); gl.uniform2fv(u.uLight, g.light || [-.55, -.835]);
      draw(null, canvas.width, canvas.height);
    }

    let lx = 0, ly = 0;
    addEventListener('pointermove', e => { const x = e.clientX, y = e.clientY + scrollY, d = Math.hypot(x - lx, y - ly); lx = x; ly = y; if (opt.move) opt.move(x, y, d, api); }, { passive: true });
    addEventListener('pointerdown', e => { if (opt.down) opt.down(e.clientX, e.clientY + scrollY, api); }, { passive: true });
    addEventListener('resize', () => { size(); if (reduce) render(0, 0); });
    if (reduce) addEventListener('scroll', () => render(0, 0), { passive: true });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && !raf && !reduce) { prev = performance.now(); raf = requestAnimationFrame(frame); } });
    canvas.addEventListener('webglcontextlost', () => { root.classList.remove('gl'); root.classList.add('no-gl'); });

    const start = () => { size(); if (reduce) render(0, 0); };
    document.fonts.ready.then(start); addEventListener('load', start);
    size(); prev = performance.now(); raf = requestAnimationFrame(frame); if (reduce) setTimeout(() => render(0, 0), 300);
    return api;
  };


  // 화면의 제목 글자를 그대로 그림으로 옮겨 물속에서 굴절시킨다
  window.Water.text = (el, dpr) => {
    const r = el.getBoundingClientRect(), s = getComputedStyle(el), c = document.createElement('canvas'), k = Math.min(2, dpr * 1.25);
    c.width = Math.max(2, Math.round(r.width * k)); c.height = Math.max(2, Math.round(r.height * k));
    const x = c.getContext('2d'); x.scale(k, k); x.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; if ('letterSpacing' in x) x.letterSpacing = s.letterSpacing;
    x.fillStyle = '#fff'; x.textBaseline = 'alphabetic'; const m = x.measureText(el.textContent);
    x.fillText(el.textContent, s.textAlign === 'center' ? (r.width - m.width) / 2 : 0, r.height / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
    return { canvas: c, rect: [r.left, r.top + scrollY, r.width, r.height] };
  };
})();
