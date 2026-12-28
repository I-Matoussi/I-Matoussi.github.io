/* One fixed stage, one spacer. Scroll moves a camera from a terrace, over a live sea, to a door.
   The sea is a WebGL shader. The writing in it is drawn with the page's own font, then bent by the waves. */
{
const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const root = document.documentElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };

/* ---- the journey, in screen-heights of scroll ---- */
const LEN = 12;
const STOPS = [0, 2.85, 6.55, 8.8, 12];
// scroll, camera height, pitch down (deg), forward, day, calm, writing
const KEYS = [
  [0,    2.2, -5,   0,   0,   0,   0],
  [1.8,  1.6, -5,   6,   .05, 0,   0],
  [3.6,  1.6, -5,   11,  .2,  0,   0],
  [4.6,  3.4,  30,  15,  .28, .25, .35],
  [5.9,  6,    80,  20,  .4,  .97, 1],
  [7.2,  6,    80,  20.5,.45, .97, 1],
  [8.1,  4.2,  46,  24,  .62, .45, 0],
  [9.5,  3.8,  42,  27,  .75, .4,  0],
  [11.1, 1.45, -6,  33,  1,   .3,  0],
  [12,   1.35, -6,  35,  1,   .3,  0]
];
// monotone cubic through the keys, so the camera never overshoots or stops dead
const curves = KEYS[0].slice(1).map((_, c) => {
  const x = KEYS.map((k) => k[0]), y = KEYS.map((k) => k[c + 1]), n = x.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d[i] = (y[i + 1] - y[i]) / (x[i + 1] - x[i]);
  m[0] = 0; m[n - 1] = 0;
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i]);
  return (t) => {
    let i = 0; while (i < n - 2 && t > x[i + 1]) i++;
    const h = x[i + 1] - x[i], u = clamp((t - x[i]) / h), v = 1 - u;
    return y[i] * (1 + 2 * u) * v * v + m[i] * h * u * v * v + y[i + 1] * u * u * (3 - 2 * u) - m[i + 1] * h * u * u * v;
  };
});
const F = 1.07;              // focal length in screen-heights (50 degree view)
const TEXT_Y = 21.3;         // where the writing lies on the water

/* ---- layout ---- */
let W = 1, H = 1, tall = false, text = null, plate = {};
const stage = $('.world'), wall = $('#wall'), vine = $('#vine'), hero = $('.hero');
const door = $('#door'), doorlink = $('#doorlink'), track = $('#track'), blocks = $$('.block'), boat = $('#boat');
const routeButtons = $$('.route button');

function layout() {
  W = stage.clientWidth; H = stage.clientHeight; tall = W / H <= .9;
  track.style.height = (LEN * innerHeight + innerHeight) + 'px';
  const iw = tall ? 1200 : 2400, ih = tall ? 2200 : 1350, s = Math.max(W / iw, H / ih);
  const pw = iw * s, ph = ih * s;
  plate = { x: tall ? (W - pw) / 2 : (W - pw) * .84, y: tall ? (H - ph) * .72 : (H - ph) * .5, w: pw, h: ph };
  plate.ax = plate.x + pw * (tall ? .5 : .6746); plate.ay = plate.y + ph * (tall ? .626 : .6134);
  for (const p of [wall, vine]) { p.style.width = pw + 'px'; p.style.height = ph + 'px'; }
  const sail = $('#sail'); sail.style.transform = `translate(calc(${plate.ax}px - 50%), calc(${plate.y + ph * (tall ? .655 : .70)}px - 50%))`;
  if (gl) { drawText(); sizeCanvas(); }
  dirty = true;
}

/* ---- the sea ---- */
const canvas = $('#sea');
const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' });
const FRAG = `
precision highp float;
uniform vec2 uRes; uniform float uT,uH,uPitch,uY,uDay,uCalm,uText; uniform vec2 uCol; uniform sampler2D uTex,uMos; uniform vec4 uBed; uniform float uShow;
const float F=1.07, DEPTH=.55;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*noise(p);p=p*2.03+7.1;a*=.5;}return s;}
// crested waves from many headings; each one drags the next, which breaks up the pattern
float swell(vec2 p,int n){
  float f=.62,w=1.,sum=0.,tot=0.,a=0.; float sp=1.05;
  for(int i=0;i<17;i++){ if(i>=n)break;
    vec2 d=vec2(sin(a),cos(a)); float x=dot(d,p)*f+uT*sp+a*3.1; float v=exp(sin(x)-1.);
    p-=d*v*cos(x)*w*.32/f*.62; sum+=v*w; tot+=w; w*=.80; f*=1.21; sp*=1.07; a+=2.399963; }
  return sum/tot;
}
vec3 sunDir(){float e=mix(.62,.135,uDay);return normalize(vec3(mix(.9,.36,uDay),cos(e)*1.2,sin(e)*1.2));}
vec3 sky(vec3 d){
  float z=clamp(d.z,0.,1.); vec3 s=sunDir();
  vec3 day=mix(vec3(.80,.92,.97),vec3(.23,.55,.86),pow(z,.52));
  vec3 eve=mix(vec3(1.,.80,.62),vec3(.50,.66,.88),pow(z,.40));
  vec3 c=mix(day,eve,smoothstep(.3,1.,uDay));
  float m=max(dot(d,s),0.); c+=mix(vec3(1.,.95,.85),vec3(1.,.62,.32),uDay)*(pow(m,900.)*2.+pow(m,28.)*.22*uDay);
  return c;
}
vec3 air(vec3 d){
  vec3 c=sky(d);
  if(d.z>0.){ vec2 q=d.xy/(d.z+.12); float k=smoothstep(.52,.86,fbm(q*vec2(.8,2.1)+vec2(uT*.006,3.)));
    c=mix(c,mix(vec3(1.),vec3(1.,.87,.80),uDay),k*.55*smoothstep(.0,.16,d.z)); }
  float az=d.x/max(d.y,.05);
  float r1=(.020+.050*fbm(vec2(az*2.2+4.,1.))+.016*fbm(vec2(az*11.,3.)))*smoothstep(-1.5,-.35,-abs(az+.75)*1.3);
  float r2=(.012+.030*fbm(vec2(az*3.1+9.,6.))+.007*fbm(vec2(az*17.,8.)))*smoothstep(-1.4,-.2,-abs(az-.85));
  vec3 hz=sky(vec3(d.xy,.02));
  c=mix(c,mix(hz,mix(vec3(.30,.50,.70),vec3(.46,.44,.62),uDay),.42),smoothstep(0.,.0016,r2-d.z));
  c=mix(c,mix(hz,mix(vec3(.18,.36,.55),vec3(.33,.33,.52),uDay),.62),smoothstep(0.,.0016,r1-d.z));
  return c;
}
void main(){
  vec2 q=(gl_FragCoord.xy-.5*uRes)/uRes.y; float cp=cos(uPitch),sp=sin(uPitch);
  vec3 d=normalize(vec3(q.x,F*cp+q.y*sp,-F*sp+q.y*cp));
  vec3 col; 
  if(d.z>-.0006){ col=air(d); }
  else{
    vec3 o=vec3(0.,uY,uH); float amp=DEPTH*mix(1.,.16,uCalm);
    float t0=uH/-d.z, t1=(uH+amp)/-d.z, t=t0; vec2 p;
    if(t0<70.){ for(int i=0;i<22;i++){ p=o.xy+d.xy*t; float h=(swell(p,9)-1.)*amp; float g=uH+d.z*t-h; if(g<.004*t)break; t=min(t+g*.8,t1);} }
    p=o.xy+d.xy*t;
    float e=max(.004,t*.0016); int n=t<34.?17:11;
    float h0=swell(p,n)*amp; vec2 gr=vec2(h0-swell(p+vec2(e,0.),n)*amp,h0-swell(p+vec2(0.,e),n)*amp)/e;
    float far=smoothstep(6.,120.,t); vec3 N=normalize(vec3(gr*(1.-far*.86),1.));
    float fr=.02+.98*pow(1.-max(dot(-d,N),0.),5.); fr*=mix(1.,.72,far);
    vec3 R=reflect(d,N); R.z=abs(R.z); vec3 s=sunDir();
    vec3 deep=mix(vec3(.010,.150,.340),vec3(.030,.120,.300),uDay), lit=mix(vec3(.02,.42,.60),vec3(.10,.34,.50),uDay);
    float crest=clamp(h0/amp,0.,1.); 
    vec3 body=mix(deep,lit,pow(crest,2.2)*.62*(1.-far*.55)+.06);
    body+=vec3(.05,.20,.24)*max(gr.y,0.)*.45*(1.-uCalm);
    // Ulysses' ship, a mosaic lying on the seabed: bent by the surface, tinted by the depth
    if(uShow>.001){
      vec2 b=p+gr*.42+d.xy/max(-d.z,.2)*.35; vec2 u=(b-uBed.xy)/uBed.zw+.5;
      float rag=(fbm(p*2.6)-.45)*.16; vec2 e2=min(u,1.-u)+rag; vec2 ed=smoothstep(vec2(.0),vec2(.045),e2);
      vec3 m=texture2D(uMos,clamp(u,0.,1.)).rgb; m=pow(m,vec3(1.22))*vec3(.80,1.02,1.06)+vec3(.0,.03,.06);
      float ca=pow(1.-abs(sin(gr.x*3.+gr.y*2.+crest*5.)),5.);
      body=mix(body,m*(.80+.45*ca),ed.x*ed.y*uShow);
    }
    col=mix(body,sky(R),fr);
    float gl=pow(max(dot(R,s),0.),mix(220.,130.,uDay)); 
    float over=smoothstep(.35,.9,sp);
    col+=mix(vec3(1.,.97,.9),vec3(1.,.66,.36),uDay)*gl*mix(2.2,.25,over);
    // writing: the page's font, seen through moving water
    if(uText>.001){
      float loose=1.-uCalm; 
      vec2 b=p+gr*(1.6*loose+.055)+vec2(sin(p.y*1.7+uT*.7),cos(p.x*1.3+uT*.6))*(.55*loose*loose+.010);
      vec2 u=vec2(b.x/uCol.x+.5,(b.y-${TEXT_Y.toFixed(2)})/uCol.y+.5);
      vec2 in2=step(vec2(0.),u)*step(u,vec2(1.)); 
      float ink=texture2D(uTex,clamp(u,0.,1.)).r*in2.x*in2.y;
      float glint=mix(smoothstep(.35,.8,crest)*1.5,1.,smoothstep(.35,.95,uCalm));
      col=mix(col,vec3(.97,.99,1.),clamp(ink*glint*uText,0.,1.)*.97);
      col+=vec3(.25,.4,.5)*ink*uText*gr.x*.25;
    }
    col=mix(col,sky(vec3(d.xy,.015)),smoothstep(60.,520.,t)*.72);
  }
  col+=(hash(gl_FragCoord.xy+fract(uT))-.5)*.012;
  gl_FragColor=vec4(col,1.);
}`;
let U = {}, shipReady = 0, tex, scale = window.SEA_SCALE || 0;
function shader(type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
function startSea() {
  const p = gl.createProgram();
  gl.attachShader(p, shader(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'));
  gl.attachShader(p, shader(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(p); gl.useProgram(p);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(p, 0, 'a'); gl.vertexAttribPointer(gl.getAttribLocation(p, 'a'), 2, gl.FLOAT, false, 0, 0);
  for (const n of ['uRes', 'uT', 'uH', 'uPitch', 'uY', 'uDay', 'uCalm', 'uText', 'uCol', 'uBed', 'uShow', 'uTex', 'uMos']) U[n] = gl.getUniformLocation(p, n);
  tex = gl.createTexture(); const mos = gl.createTexture(), im = new Image();
  gl.uniform1i(U.uTex, 0); gl.uniform1i(U.uMos, 1);
  im.onload = () => { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, mos); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.activeTexture(gl.TEXTURE0); shipReady = 1; dirty = true; };
  im.src = 'assets/ulysses.webp';
}
function drawText() {
  const c = document.createElement('canvas'), x = c.getContext('2d');
  c.width = tall ? 1024 : 2048; c.height = tall ? 2048 : 1024;
  const lines = tall ? ['Every', 'sentence', 'begins as', 'a wave.', 'It gathers,', 'it leans,', 'then it breaks', 'into meaning.']
                     : ['Every sentence begins as a wave.', 'It gathers, it leans,', 'then it breaks into meaning.'];
  const ar = 'كل جملة تبدأ موجة';
  x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const size = tall ? 176 : 146, step = tall ? 192 : 190; x.font = `${size}px Forum, Georgia, serif`;
  const top = tall ? 200 : 210;
  lines.forEach((l, i) => x.fillText(l, c.width / 2, top + i * step, c.width * .97));
  x.font = `${tall ? 150 : 150}px Ruqaa, serif`; x.direction = 'rtl';
  x.fillText(ar, c.width / 2, top + lines.length * step + (tall ? 60 : 40), c.width * .95);
  // column size on the water: as wide as the view from six metres up allows
  const viewH = 6 / F, viewW = viewH * W / H, r = c.width / c.height;
  const w = Math.min(viewW * .9, viewH * .80 * r); text = [w, w / r];
  gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
}
function sizeCanvas() {
  if (!scale) scale = Math.min(devicePixelRatio || 1, tall ? 1.25 : 1.1);
  canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale); gl.viewport(0, 0, canvas.width, canvas.height); dirty = true;
}

/* ---- one frame ---- */
let pos = 0, dirty = true, last = 0, slow = 0, count = 0, leg = -1;
const WIN = [[-1, 0, .35, .95], [1.95, 2.45, 3.3, 3.85], [5.4, 5.9, 7.1, 7.5], [7.75, 8.25, 9.3, 9.8], [10.7, 11.35, 99, 100]];
function target() { const t = clamp(scrollY / innerHeight, 0, LEN); return reduce.matches ? STOPS.reduce((a, b) => Math.abs(b - t) < Math.abs(a - t) ? b : a) : t; }
function render(now) {
  const t = pos, [h, deg, y, day, calm, ink] = curves.map((f) => f(t)), pitch = deg * Math.PI / 180;
  // terrace: walk through the arch
  const inside = t < 2.05;
  wall.parentNode.style.visibility = inside ? 'visible' : 'hidden';
  if (inside) {
    const z = Math.exp(1.32 * t), z2 = Math.exp(1.62 * t), k = ss(0, 1.6, t);
    const cx = plate.ax + (W / 2 - plate.ax) * k, cy = plate.ay + (H * .52 - plate.ay) * k;
    const place = (el, s) => { el.style.transform = `translate(${cx - (plate.ax - plate.x) * s}px,${cy - (plate.ay - plate.y) * s}px) scale(${s})`; };
    place(wall, z); place(vine, z2);
    wall.style.opacity = 1 - ss(1.5, 2, t); vine.style.opacity = 1 - ss(1.0, 1.5, t);
    // the name is painted on the wall, so it moves with it
    hero.style.transform = `translate(${cx - plate.ax * z}px,${cy - plate.ay * z}px) scale(${z})`;
    hero.style.transformOrigin = `${-hero.offsetLeft}px ${-hero.offsetTop}px`;
  }
  // copy
  blocks.forEach((b, i) => {
    const w = WIN[i]; let o = ss(w[0], w[1], t) * (1 - ss(w[2], w[3], t));
    if (reduce.matches) o = STOPS[i] === t ? 1 : 0;
    b.style.opacity = o; b.classList.toggle('on', o > .5);
    if (i && !reduce.matches) b.style.transform = `translateY(${((1 - ss(w[0], w[1], t)) * 2 - ss(w[2], w[3], t) * 2).toFixed(2)}vh)`;
  });
  // the door sits on the water at a real distance
  const near = ss(9.4, 12, t), on = t > 9.55;
  door.style.visibility = on ? 'visible' : 'hidden';
  const settled = t > 11.4; doorlink.style.display = settled ? 'block' : 'none';
  if (on) {
    const dist = 70 * Math.pow((tall ? Math.max(15, 19 * .47 / (W / H)) : 7.9) / 70, near), hy = .5 - Math.tan(pitch) * F;
    const size = F * 8.67 / dist * H, water = (hy + F * h / dist) * H;
    const x = W * (tall ? .5 : .5 + .2 * ss(9.4, 11.6, t)) - size / 2, yy = water - size * .872;
    door.style.transform = `translate(${x}px,${yy}px) scale(${size / 1000})`; door.style.opacity = ss(9.55, 10.2, t);
    if (settled) Object.assign(doorlink.style, { left: x + size * .40 + 'px', top: yy + size * .40 + 'px', width: size * .2 + 'px', height: size * .3 + 'px' });
  }
  // chrome
  root.classList.toggle('night', t > 4.35 && t < 9.95); root.classList.toggle('away', t > .25);
  let i = 0; while (i < 3 && t > STOPS[i + 1]) i++;
  boat.style.left = (i + clamp((t - STOPS[i]) / (STOPS[i + 1] - STOPS[i]))) * 25 + '%';
  const near1 = STOPS.reduce((a, b, j) => Math.abs(b - t) < Math.abs(STOPS[a] - t) ? j : a, 0);
  if (near1 !== leg) { leg = near1; routeButtons.forEach((b, j) => b.setAttribute('aria-current', j === leg)); }
  if (ready) {
    gl.uniform2f(U.uRes, canvas.width, canvas.height); gl.uniform1f(U.uT, window.SEA_FREEZE ?? (reduce.matches ? 12 : (now / 1000) % 3600)); gl.uniform1f(U.uH, h); gl.uniform1f(U.uPitch, pitch);
    gl.uniform1f(U.uY, y); gl.uniform1f(U.uDay, day); gl.uniform1f(U.uCalm, calm); gl.uniform1f(U.uText, ink); gl.uniform2f(U.uCol, text[0], text[1]);
    const bw = tall ? 2.25 : 3.7; gl.uniform4f(U.uBed, tall ? 0 : -1.55 * Math.min(W / H, 2.1), tall ? 27.4 : 28.75, bw, bw * .636);
    gl.uniform1f(U.uShow, shipReady * ss(7.2, 7.9, t) * (1 - ss(9.7, 10.3, t)) * (tall ? .8 : .95));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(100, now - last); last = now;
  const to = target(), before = pos;
  pos = reduce.matches ? to : pos + (to - pos) * (1 - Math.exp(-dt / 110)); if (Math.abs(to - pos) < .0006) pos = to;
  const covered = false, still = window.SEA_FREEZE !== undefined || reduce.matches;
  if (still && pos === before && !dirty) return;
  dirty = false; render(now);
  // keep it smooth on slower phones: lower the sea's resolution when frames run long
  if (!window.SEA_SCALE && ready && !document.hidden) { slow += dt; if (++count === 40) { const avg = slow / 40; if (avg > 24 && scale > .5) { scale = Math.max(.5, scale * .8); sizeCanvas(); } slow = count = 0; } }
}

/* ---- moving around ---- */
const go = (i) => scrollTo({ top: STOPS[i] * innerHeight, behavior: reduce.matches ? 'auto' : 'smooth' });
$$('[data-go]').forEach((b) => b.addEventListener('click', (e) => { e.preventDefault(); go(+b.dataset.go); }));
blocks.forEach((b, i) => b.addEventListener('focusin', () => { if (!b.classList.contains('on')) scrollTo({ top: STOPS[i] * innerHeight, behavior: 'instant' }); }));

let ready = false;
if (gl) { try { startSea(); ready = true; } catch (e) { console.error(e); } }
if (!ready) root.classList.add('flat');
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); ready = false; canvas.style.display = 'none'; root.classList.add('flat'); });
let lw = 0; addEventListener('resize', () => { if (innerWidth !== lw || innerWidth > 900) { lw = innerWidth; layout(); } });
layout(); pos = target();
// draw the writing again once its fonts are here
Promise.all([document.fonts.load('40px Forum', 'Every'), document.fonts.load('40px Ruqaa', 'كل')]).then(layout, () => {});
requestAnimationFrame(tick);
}
