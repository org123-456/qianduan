import * as Three from 'https://esm.sh/three@0.160.0';
import { TrackballControls } from 'https://esm.sh/three@0.160.0/examples/jsm/controls/TrackballControls.js';

class DisplayColor extends Three.Color {
  setHex(value) { return super.setHex(value, Three.LinearSRGBColorSpace); }
  setStyle(value) { return super.setStyle(value, Three.LinearSRGBColorSpace); }
}
const THREE = { ...Three, Color: DisplayColor, OrbitControls: TrackballControls };

/* ============================================================
 * 1. 原版高定数学布局算法 (Galaxy / Orbit / Ring)
 * ============================================================ */
function orbitFor(item, hashFn) {
  if (item.core) return { radius: 0, phase: 0, tilt: 0, node: 0, rate: 0 };
  const radius = 115 + 140 * Math.pow(hashFn(item.id, 171), 0.8);
  const planar = hashFn(item.id, 172) < 0.6;
  return {
    radius,
    phase: hashFn(item.id, 173) * Math.PI * 2,
    tilt: planar ? 0.85 + hashFn(item.id, 174) * 0.3 : 0.15 + hashFn(item.id, 174) * 2.6,
    node: planar ? 0.22 + hashFn(item.id, 175) * 0.2 : hashFn(item.id, 175) * Math.PI * 2,
    rate: Math.pow(170 / radius, 1.5) * (0.75 + hashFn(item.id, 176) * 0.8),
  };
}

function orbitPosition(orbit, time, out) {
  const angle = orbit.phase + time * orbit.rate;
  const x = Math.cos(angle) * orbit.radius;
  const y = Math.sin(angle) * orbit.radius;
  const cy = y * Math.cos(orbit.tilt);
  return out.set(
    x * Math.cos(orbit.node) - cy * Math.sin(orbit.node),
    x * Math.sin(orbit.node) + cy * Math.cos(orbit.node),
    y * Math.sin(orbit.tilt)
  );
}

function ringLayout(items, hashFn) {
  const placed = [];
  const sorted = [...items].sort((a, b) => b.radius - a.radius || a.id.localeCompare(b.id));
  for (const item of sorted) {
    if (item.core) { placed.push({ ...item, x: 0, y: 0, z: 0 }); continue; }
    let state = Math.floor(hashFn(item.id, 137) * 0xffffffff) || 1;
    const random = () => { state ^= state << 13; state ^= state >>> 17; state ^= state << 5; return (state >>> 0) / 4294967296; };
    let candidate;
    for (let attempt = 0; attempt < 600; attempt++) {
      const radius = Math.sqrt(155 ** 2 + random() * (230 ** 2 - 155 ** 2)) + (attempt > 450 ? (attempt - 450) * 0.25 : 0);
      const angle = random() * Math.PI * 2;
      candidate = { ...item, x: Math.cos(angle) * radius, y: Math.sin(angle) * radius, z: (random() - 0.5) * 7 };
      if (placed.every(p => p.core || Math.hypot(p.x - candidate.x, p.y - candidate.y) >= (p.radius + item.radius) * 0.6 + 3)) break;
    }
    placed.push(candidate);
  }
  return placed;
}

function galaxyLayout(items, hashFn) {
  const placed = [];
  const outerRadius = 238 * Math.sqrt(1.5);
  const requiredGap = (a, b) => (a.radius + b.radius + (a.space + b.space) / 2) / 0.82;
  const sorted = [...items].sort((a, b) => Number(!!b.core) - Number(!!a.core) || b.radius - a.radius || a.id.localeCompare(b.id));
  for (const item of sorted) {
    if (item.core) {
      placed.push({ ...item, x: 0, y: 0, z: 0, space: 1 });
      continue;
    }
    let best = null, bestClearance = -Infinity;
    for (let attempt = 0; attempt < 800; attempt++) {
      const key = item.id + ":galaxy:" + attempt;
      const u = hashFn(key, 1);
      const radial = 18 + (outerRadius - 18) * Math.pow(u, 1.45);
      const fraction = radial / outerRadius;
      const space = 1 + 4 * fraction + 38 * fraction * fraction * Math.pow(hashFn(item.id, 91), 2);
      const inArm = hashFn(key, 2) < 0.82;
      const angle = inArm
        ? (hashFn(key, 3) < 0.5 ? 0 : Math.PI) + fraction * 3.8 + (hashFn(key, 4) + hashFn(key, 5) - 1) * 0.55
        : hashFn(key, 6) * Math.PI * 2;
      const x = Math.cos(angle) * radial, y = Math.sin(angle) * radial;
      const candidate = { ...item, x, y, z: 0, space };
      let clearance = Infinity;
      for (const other of placed) {
        clearance = Math.min(clearance, Math.hypot(x - other.x, y - other.y) - requiredGap(candidate, other));
      }
      if (clearance > bestClearance) {
        bestClearance = clearance;
        best = candidate;
      }
      if (clearance >= 0) break;
    }
    if (!best) best = { ...item, x: 100, y: 100, z: 0, space: 1 };
    while (placed.some((other) => Math.hypot(best.x - other.x, best.y - other.y) < requiredGap(best, other))) {
      best.x *= 1.04;
      best.y *= 1.04;
    }
    placed.push(best);
  }
  return placed;
}

/* ============================================================
 * 2. 原版材质着色器 (Thread / Light / LensDust / StarAccents)
 * ============================================================ */
function threadMaterial(color, opacity, farFade = 0.18) {
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.NormalBlending,
    uniforms: {
      uColor: { value: new THREE.Color().setRGB(((color >> 16) & 255) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255) },
      uOpacity: { value: opacity },
      uFar: { value: farFade }
    },
    vertexShader: `varying float vDepth;void main(){vec4 p=modelViewMatrix*vec4(position,1.);vDepth=-p.z;gl_Position=projectionMatrix*p;}`,
    fragmentShader: `precision highp float;varying float vDepth;uniform vec3 uColor;uniform float uOpacity;uniform float uFar;void main(){float depthFade=mix(1.,uFar,smoothstep(180.,850.,vDepth));gl_FragColor=vec4(uColor,uOpacity*depthFade);}`
  });
  Object.defineProperty(m, "opacity", {
    get() { return this.uniforms.uOpacity.value; },
    set(v) { this.uniforms.uOpacity.value = v; },
    configurable: true
  });
  return m;
}

const lightVertexShader = `
  varying vec2 vDisc;
  void main() {
    vDisc = uv * 2.0 - 1.0;
    vec4 center = modelViewMatrix * vec4(0.0,0.0,0.0,1.0);
    vec2 scale = vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));
    center.xy += position.xy * scale;
    gl_Position = projectionMatrix * center;
  }
`;

function lightMaterial(rgb, { halo = false, core = false, stroke = null } = {}) {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.NormalBlending,
    uniforms: {
      uColor: { value: new THREE.Vector3(...rgb.map((c) => c / 255)) },
      uOpacity: { value: 1 },
      uStroke: { value: new THREE.Vector3(...(stroke || rgb).map((c) => c / 255)) },
      uRadiusPx: { value: 10 },
      uGain: { value: 1 },
      uInner: { value: 0.55 },
      uTime: { value: 0 },
      uCore: { value: core ? 1 : 0 }
    },
    vertexShader: lightVertexShader,
    fragmentShader: `
      precision highp float;
      varying vec2 vDisc;
      uniform vec3 uColor,uStroke;
      uniform float uOpacity,uInner,uTime,uCore,uGain,uRadiusPx;
      void main() {
        float r = length(vDisc);
        float pixel = max(fwidth(r),0.0001);
        ${halo ? `
        float outside = max(0.0,r-uInner);
        float width = max(0.08,1.0-uInner);
        float x = outside/width;
        float tight = exp(-x*x*44.0);
        float broad = exp(-x*x*5.8);
        float edge = 1.0-smoothstep(0.82,1.0,r);
        float inside = smoothstep(uInner*0.45,uInner,r);
        float alpha = (0.38*tight+0.20*broad)*edge*inside*uGain;
        gl_FragColor=vec4(uColor,alpha*uOpacity);
        ` : `
        float coverage = 1.0-smoothstep(0.965-pixel*0.6,0.965+pixel*0.6,r);
        float rimWidth = max(0.016,pixel*0.65);
        float ring = exp(-pow((r-0.941)/rimWidth,2.0));
        float angle = atan(vDisc.y,vDisc.x);
        float quiet = 0.88+0.12*sin(angle*2.0+uTime*0.24);
        float rimPx=1.15*smoothstep(0.0,12.0,uRadiusPx);
        float strokeWidth=min(.45,rimPx/uRadiusPx);
        float border=smoothstep(.965-strokeWidth-pixel*.3,.965-strokeWidth+pixel*.3,r);
        vec3 color = ${stroke ? "mix(uColor,uStroke,border)" : "mix(uColor,vec3(1.0),ring*0.48*quiet)"};
        gl_FragColor=vec4(color,coverage*uOpacity);
        `}
      }
    `
  });
  material.rotation = 0;
  material.sizeAttenuation = true;
  Object.defineProperty(material, "opacity", {
    get() { return this.uniforms.uOpacity.value; },
    set(v) { this.uniforms.uOpacity.value = v; },
    configurable: true
  });
  return material;
}

function lensDust(T) {
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(new Float32Array(12), 3));
  geometry.setAttribute("aSeed", new T.Float32BufferAttribute([0.13, 0.38, 0.67, 0.91], 1));
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: T.NormalBlending,
    uniforms: { uTime: { value: 0 }, uDpr: { value: 1 } },
    vertexShader: `
      attribute float aSeed;
      uniform float uTime,uDpr;
      varying float vAlpha,vSeed;
      void main(){
        float cycle=(uTime+aSeed*32.0)/32.0;
        float phase=fract(cycle);
        float progress=clamp(phase/.28,0.0,1.0);
        float lane=fract(aSeed*7.13+floor(cycle)*.381);
        float x=mix(-1.18,1.18,progress);
        float y=mix(-.75,.75,lane)+.12*sin(progress*3.14159);
        gl_Position=vec4(x,y,0.0,1.0);
        gl_PointSize=mix(18.0,42.0,aSeed)*uDpr;
        vAlpha=smoothstep(0.0,.18,progress)*(1.0-smoothstep(.75,1.0,progress))*.12;
        vSeed=aSeed;
      }`,
    fragmentShader: `
      varying float vAlpha,vSeed;
      void main(){
        float r=length(gl_PointCoord-.5)*2.0;
        float soft=(.82+.18*r*r)*(1.0-smoothstep(.84,1.0,r));
        vec3 color=mix(vec3(.96,.90,.77),vec3(.79,.84,1.0),vSeed);
        gl_FragColor=vec4(color,soft*vAlpha);
      }`
  });
  const points = new T.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 5;
  return points;
}

function starAccents(T, scene) {
  const geometry = new T.PlaneGeometry(2, 2);
  const material = (uniforms, vertexShader, fragmentShader) => new T.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    toneMapped: false
  });
  const ring = new T.Mesh(geometry, material(
    { uAlpha: { value: 0 }, uColor: { value: new T.Color("#e4eaff") }, uLine: { value: 0 } },
    "varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    `varying vec2 vUv; uniform float uAlpha,uLine; uniform vec3 uColor;
     void main(){float d=length(vUv-.5)*2.; float rim=exp(-pow((d-.82)/.025,2.));
       float soft=exp(-pow((d-.82)/.09,2.));
       float fw=fwidth(d), line=1.-smoothstep(.55*fw,1.45*fw,abs(d-.82));
       gl_FragColor=vec4(uColor,mix(rim*.7+soft*.3,line,uLine)*uAlpha);}`
  ));
  const meteor = new T.Mesh(geometry, material(
    { uHead: { value: new T.Vector2() }, uViewport: { value: new T.Vector2(1, 1) }, uAlpha: { value: 0 }, uLength: { value: 64 }, uDirection: { value: new T.Vector2(0.86, 0.51) } },
    `varying vec2 vUv; uniform vec2 uHead,uViewport,uDirection; uniform float uLength;
     void main(){vUv=uv;vec2 normal=vec2(-uDirection.y,uDirection.x);
       vec2 p=uHead+uDirection*(uv.x-1.)*uLength+normal*(uv.y-.5)*8.;
       gl_Position=vec4(p/uViewport*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);}`,
    `varying vec2 vUv; uniform float uAlpha;
     void main(){float tail=pow(vUv.x,2.)*(1.-smoothstep(.95,1.,vUv.x));
       float thin=exp(-pow((vUv.y-.5)*16.,2.));float glow=exp(-pow((vUv.y-.5)*5.,2.));
       gl_FragColor=vec4(.93,.92,1.,(thin*.8+glow*.2)*tail*uAlpha);}`
  ));
  meteor.material.side = T.DoubleSide;
  ring.renderOrder = 80;
  meteor.renderOrder = 81;
  ring.frustumCulled = meteor.frustumCulled = false;
  ring.visible = meteor.visible = false;
  scene.add(ring, meteor);
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let pulse = null, meteorStart = null, nextMeteor = 4 + Math.random() * 3, origin = { x: 0, y: 0 };
  return {
    ink: false,
    pulse(sprite, t) { pulse = { sprite, start: t }; },
    clear() { pulse = null; ring.visible = false; },
    update(t, expanded, camera, w, h, quiet) {
      ring.visible = false;
      meteor.visible = false;
      if (!expanded || reduceMotion.matches) {
        pulse = null; meteorStart = null; nextMeteor = t + 12; return;
      }
      if (pulse) {
        const age = (t - pulse.start) / 1.05, s = pulse.sprite;
        if (age >= 1 || !s.body.visible) pulse = null;
        else {
          ring.visible = true;
          ring.position.copy(s.body.position);
          ring.quaternion.copy(camera.quaternion);
          ring.scale.setScalar((s.displayRadius || s.r) * (1 + 1.15 * (1 - Math.pow(1 - age, 2))) / 0.82);
          ring.material.uniforms.uAlpha.value = 0.36 * Math.sin(Math.PI * Math.sqrt(age)) * Math.pow(1 - age, 0.65);
          const color = s.body.material.uniforms?.uColor?.value;
          ring.material.uniforms.uLine.value = this.ink ? 1 : 0;
          if (this.ink) {
            ring.material.uniforms.uColor.value.set("#3a2f29");
            ring.material.uniforms.uAlpha.value *= 2.2;
          } else if (color?.isVector3) {
            ring.material.uniforms.uColor.value.setRGB(0.4 + 0.6 * color.x, 0.4 + 0.6 * color.y, 0.4 + 0.6 * color.z);
          } else {
            ring.material.uniforms.uColor.value.set("#e4eaff");
          }
        }
      }
      if (meteorStart === null && t >= nextMeteor && !quiet) {
        meteorStart = t;
        origin = { x: w * (0.08 + Math.random() * 0.45), y: h * (0.12 + Math.random() * 0.34) };
        meteor.material.uniforms.uLength.value = Math.min(115, w * 0.29);
      }
      if (meteorStart !== null) {
        const age = (t - meteorStart) / 1.5;
        if (age >= 1) {
          meteorStart = null; nextMeteor = t + 14 + Math.random() * 10; return;
        }
        meteor.visible = true;
        const u = meteor.material.uniforms, travel = Math.min(220, w * 0.56) * age;
        u.uViewport.value.set(w, h);
        u.uHead.value.set(origin.x + travel * 0.86, origin.y + travel * 0.51);
        u.uAlpha.value = 0.65 * Math.pow(Math.sin(Math.PI * age), 0.8) * (quiet ? 0.3 : 1);
      }
    }
  };
}

/* ============================================================
 * 3. 颜色与基础着色映射
 * ============================================================ */
const Q = { hiNeg: [218, 161, 124], hiPos: [233.68, 213.92, 179.05], loNeg: [190, 194, 236], loPos: [195, 167, 222] };
const BLUE = [200, 214, 251];
const R5 = 10, STEP = 0.7;
function impRadius(i) { return R5 * Math.pow(STEP, 5 - Math.max(1, Math.min(5, i))); }
const SIZE = { core: R5 * 2, baseline: R5 * 1.05, wiki: impRadius(4) };

function emotionColor(v, a) {
  const vv = Number.isFinite(+v) ? +v : 0; const aa = Number.isFinite(+a) ? +a : 0;
  if (aa >= 0.5) return (vv >= 0 ? Q.hiPos : Q.hiNeg).slice();
  return (vv >= 0 ? Q.loPos : Q.loNeg).slice();
}
function nodeColor(n) { return n.kind === "core" ? [180, 205, 255] : (n.kind === "event" ? emotionColor(n.valence, n.arousal) : BLUE.slice()); }
function nodeRadius(n) { return n.kind === "core" ? SIZE.core : n.kind === "baseline" ? SIZE.baseline : n.kind === "wiki" ? SIZE.wiki : impRadius(n.importance); }
function hash(str, seed) {
  let h = 2166136261 ^ (seed || 0);
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) % 1e5 / 1e5;
}

function layout(nodes, links, softlinks) {
  const idx = Object.create(null);
  nodes.forEach((n, i) => {
    idx[n.id] = i; const h1 = hash(n.id, 1), h2 = hash(n.id, 2), h3 = hash(n.id, 3);
    const rr = 70 + h1 * 170, phi = Math.acos(1 - 2 * h2), th = 6.2832 * h3;
    n.x = rr * Math.sin(phi) * Math.cos(th); n.y = rr * Math.cos(phi); n.z = rr * Math.sin(phi) * Math.sin(th) * 0.6;
    n.pinned = n.kind === "core"; if (n.pinned) { n.x = n.y = n.z = 0; }
  });
  const edges = [];
  (links || []).forEach(([a, b]) => { if (idx[a] != null && idx[b] != null) edges.push([idx[a], idx[b], 0.04, 90]); });
  (softlinks || []).forEach(([a, b]) => { if (idx[a] != null && idx[b] != null) edges.push([idx[a], idx[b], 0.015, 120]); });
  const N = nodes.length, REP = 1600, CENTER = 3e-4;
  const space = nodes.map(n => n.pinned ? 1 : 0.6 + 1.8 * Math.pow(hash(n.id, 73), 1.6));
  const pull = nodes.map(n => 0.2 + 0.4 * hash(n.id, 79));
  const radii = nodes.map(n => n.kind === "core" ? SIZE.core : impRadius(n.importance || 3));
  const fx = new Float64Array(N), fy = new Float64Array(N), fz = new Float64Array(N);
  for (let it = 0; it < 220; it++) {
    fx.fill(0); fy.fill(0); fz.fill(0);
    for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
      let dx = nodes[i].x - nodes[j].x, dy = nodes[i].y - nodes[j].y, dz = nodes[i].z - nodes[j].z;
      const d2 = dx * dx + dy * dy + dz * dz + 25, inv = 1 / Math.sqrt(d2);
      const distance = Math.sqrt(Math.max(0, d2 - 25));
      const f = Math.max(REP * Math.sqrt(space[i] * space[j]) / d2, (radii[i] + radii[j] + 12 - distance) * 0.8);
      dx *= inv; dy *= inv; dz *= inv; fx[i] += dx * f; fy[i] += dy * f; fz[i] += dz * f; fx[j] -= dx * f; fy[j] -= dy * f; fz[j] -= dz * f;
    }
    for (const [i, j, k, rest] of edges) {
      const dx = nodes[j].x - nodes[i].x, dy = nodes[j].y - nodes[i].y, dz = nodes[j].z - nodes[i].z;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz) + 0.01, f = k * (dist - rest) / dist;
      fx[i] += dx * f; fy[i] += dy * f; fz[i] += dz * f; fx[j] -= dx * f; fy[j] -= dy * f; fz[j] -= dz * f;
    }
    const cool = Math.max(0.18, 1 - it / 240);
    for (let i = 0; i < N; i++) {
      if (nodes[i].pinned) { nodes[i].x = nodes[i].y = nodes[i].z = 0; continue; }
      fx[i] -= nodes[i].x * CENTER * pull[i]; fy[i] -= nodes[i].y * CENTER * pull[i]; fz[i] -= nodes[i].z * CENTER * pull[i];
      nodes[i].x += Math.max(-10, Math.min(10, fx[i])) * cool; nodes[i].y += Math.max(-10, Math.min(10, fy[i])) * cool; nodes[i].z += Math.max(-10, Math.min(10, fz[i])) * cool;
    }
  }
}

const _bodyCache = {};
function bodyTexture(col) {
  const key = (col[0] | 0) + "," + (col[1] | 0) + "," + (col[2] | 0);
  if (_bodyCache[key]) return _bodyCache[key];
  const S = 512, cv = document.createElement("canvas"); cv.width = cv.height = S;
  const x = cv.getContext("2d"), c = S / 2, g = x.createRadialGradient(c, c, 0, c, c, c);
  const solid = "rgb(" + (col[0] | 0) + "," + (col[1] | 0) + "," + (col[2] | 0) + ")";
  g.addColorStop(0, solid); g.addColorStop(0.91, solid); g.addColorStop(0.945, "#fff"); g.addColorStop(0.978, solid); g.addColorStop(1, "rgba(0,0,0,0)");
  x.fillStyle = g; x.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(cv); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; _bodyCache[key] = t; return t;
}

const _haloTex = {};
function haloTexture(kind) {
  if (_haloTex[kind]) return _haloTex[kind];
  const S = 512, cv = document.createElement("canvas"); cv.width = cv.height = S;
  const x = cv.getContext("2d"), c = S / 2, g = x.createRadialGradient(c, c, 0, c, c, c);
  g.addColorStop(0, "rgba(255,255,255,0.00)"); g.addColorStop(0.5, "rgba(255,255,255,0.3)"); g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g; x.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(cv); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; _haloTex[kind] = t; return _haloTex[kind];
}

/* ============================================================
 * 4. 核心渲染总装 (星轨公转、星形变换、流星、微尘与标签)
 * ============================================================ */
function createRenderer(container, opts = {}) {
  const T = THREE;
  let W = container.clientWidth || window.innerWidth || 1;
  let H = container.clientHeight || window.innerHeight || 1;
  let shape = opts.shape || localStorage.getItem('memory_sky_shape') || "free";

  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(opts.expanded ? 68 : 60, W / H, 0.5, 6e3);
  const DEF_POS = new T.Vector3(0, 0, 240);
  const EXP_POS = new T.Vector3(0, 0, 260);
  const CORE_POS = new T.Vector3(0, 0, 0);
  camera.position.copy(opts.expanded ? EXP_POS : DEF_POS);

  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.outputColorSpace = T.LinearSRGBColorSpace;
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setSize(W, H);
  renderer.domElement.style.cssText = "display:block;width:100%;height:100%;position:absolute;top:0;left:0;z-index:0;";
  container.appendChild(renderer.domElement);

  const controls = new T.OrbitControls(camera, renderer.domElement);
  controls.staticMoving = false;
  controls.dynamicDampingFactor = 0.12;
  controls.rotateSpeed = 2;
  controls.noPan = true;
  controls.minDistance = 40;
  controls.maxDistance = 820;
  controls.enabled = !!opts.expanded;

  const accents = starAccents(T, scene);
  const foreground = lensDust(T);
  if (foreground) scene.add(foreground);

  const raycaster = new T.Raycaster();
  const mouse = new T.Vector2();

  let nodes = [], links = [], softlinks = [], sprites = [];
  let raf = 0, alive = true, t0 = null, _tAcc = 0, _rawLast = 0;
  let shapeMix = 0, ringMix = 0, galaxyMix = 0, spiralAngle = 0;
  let orbitLines = null;

  const spiralView = new T.Vector3(), ringView = new T.Vector3(), galaxyView = new T.Vector3();

  function arrangeSpiral() {
    const members = sprites.map(s => ({ id: s.n.id, radius: s.r, core: s.n.kind === "core" }));
    const rings = new Map(ringLayout(members, hash).map(p => [p.id, p]));
    const galaxies = new Map(galaxyLayout(members, hash).map(p => [p.id, p]));

    sprites.forEach((s) => {
      const rp = rings.get(s.n.id);
      s.ring = new T.Vector3(rp?.x || 0, rp?.y || 0, rp?.z || 0);
      const gp = galaxies.get(s.n.id);
      s.galaxy = new T.Vector3(gp?.x || 0, gp?.y || 0, gp?.z || 0);
      s.orbit = orbitFor({ id: s.n.id, core: s.n.kind === "core" }, hash);
    });

    if (orbitLines) {
      scene.remove(orbitLines);
      orbitLines.geometry.dispose();
      orbitLines.material.dispose();
    }

    const points = [], point = new T.Vector3();
    const drawn = sprites.filter(s => s.orbit.radius && s.r >= impRadius(5))
      .sort((a, b) => b.r - a.r || a.n.id.localeCompare(b.n.id))
      .slice(0, 6);

    for (const s of drawn) {
      for (let i = 0; i < 128; i++) {
        for (const step of [i, i + 1]) {
          orbitPosition({ ...s.orbit, phase: 0, rate: 1 }, (step / 128) * Math.PI * 2, point);
          points.push(point.x, point.y, point.z);
        }
      }
    }

    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    orbitLines = new T.LineSegments(geometry, threadMaterial(0xe6dcc6, 0.4, 0.5));
    orbitLines.visible = false;
    scene.add(orbitLines);
  }

  function clear() {
    accents.clear();
    sprites.forEach(s => { scene.remove(s.body); scene.remove(s.glow); });
    sprites = [];
  }

  function build() {
    clear();
    nodes.forEach(n => {
      const col = nodeColor(n), r = nodeRadius(n);
      const isCore = n.kind === "core";
      const bMat = lightMaterial(col, { core: isCore, stroke: col });
      const body = new T.Sprite(bMat);
      body.position.set(n.x, n.y, n.z);
      const bScale = r * (isCore ? 3.0 : 2.05);
      body.scale.set(bScale, bScale, 1);
      body.renderOrder = 2;
      body.userData = n;

      const gMat = lightMaterial(isCore ? [159, 180, 232] : col, { halo: true, core: isCore });
      const glow = new T.Sprite(gMat);
      glow.position.set(n.x, n.y, n.z);
      glow.renderOrder = 1;

      scene.add(glow);
      scene.add(body);
      sprites.push({
        n, body, glow, r,
        base: new T.Vector3(n.x, n.y, n.z),
        ph: hash(n.id, 9) * 6.28,
        ph2: hash(n.id, 11) * 6.28
      });
    });
  }

  function animate(ts) {
    if (!alive) return;
    if (t0 == null) { t0 = ts; _rawLast = 0; }
    const _raw = (ts - t0) / 1e3;
    const frameDt = Math.min(0.05, Math.max(0, _raw - _rawLast));
    _tAcc += frameDt;
    _rawLast = _raw;
    const t = _tAcc;

    shapeMix = T.MathUtils.lerp(shapeMix, shape !== "free" ? 1 : 0, 1 - Math.exp(-frameDt / 0.65));
    ringMix = T.MathUtils.lerp(ringMix, shape === "ring" ? 1 : 0, 1 - Math.exp(-frameDt / 0.65));
    galaxyMix = T.MathUtils.lerp(galaxyMix, shape === "galaxy" ? 1 : 0, 1 - Math.exp(-frameDt / 0.65));
    if (shape !== "free") spiralAngle += frameDt * 0.035;

    if (foreground) {
      foreground.material.uniforms.uTime.value = t;
      foreground.material.uniforms.uDpr.value = renderer.getPixelRatio();
    }

    sprites.forEach(s => {
      const isCore = s.n.kind === "core";
      if (isCore) {
        s.body.position.set(0, 0, 0);
      } else {
        const decayScore = s.n.decay_score || 1.0;
        const actBonus = Math.min(2.5, (s.n.activation_count || 0) * 0.15);
        const driftX = Math.sin(t * 0.3 + s.ph) * (3 + actBonus);
        const driftY = Math.cos(t * 0.25 + s.ph) * (3 + actBonus);
        s.body.position.set(s.base.x + driftX, s.base.y + driftY, s.base.z);

        if (s.orbit && shapeMix > 1e-4) {
          const c = Math.cos(spiralAngle), sn = Math.sin(spiralAngle);
          orbitPosition(s.orbit, spiralAngle, spiralView);

          const rx = s.ring.x * c - s.ring.y * sn, ry = s.ring.x * sn + s.ring.y * c;
          ringView.set(rx, ry, s.ring.z);

          const gx = s.galaxy.x * c - s.galaxy.y * sn, gy = s.galaxy.x * sn + s.galaxy.y * c;
          galaxyView.set(gx, gy, s.galaxy.z);

          spiralView.lerp(ringView, ringMix);
          spiralView.lerp(galaxyView, galaxyMix);
          s.body.position.lerp(spiralView, shapeMix);
        }
      }

      s.glow.position.copy(s.body.position);
      const gs = s.r * 2.5;
      s.glow.scale.set(gs, gs, 1);

      const baseAlpha = isCore ? 0.9 : Math.min(1.0, Math.max(0.2, (s.n.decay_score || 1.0) / 2.0));
      s.glow.material.opacity = (0.55 + 0.25 * Math.sin(t * 1.5 + s.ph)) * baseAlpha;
      s.body.material.opacity = baseAlpha;
    });

    if (orbitLines) {
      const op = 0.4 * T.MathUtils.smoothstep(shapeMix, 0.85, 1) * (1 - ringMix);
      orbitLines.material.opacity = op;
      orbitLines.visible = op > 0.001;
    }

    accents.update(t, opts.expanded, camera, W, H, false);
    controls.update();
    renderer.render(scene, camera);
    raf = requestAnimationFrame(animate);
  }

  function resize() {
    W = container.clientWidth || window.innerWidth || 1;
    H = container.clientHeight || window.innerHeight || 1;
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    renderer.setSize(W, H);
  }

  async function load() {
    const d = structuredClone(opts.data);
    nodes = d.nodes || [];
    links = d.links || [];
    softlinks = d.softlinks || [];
    layout(nodes, links, softlinks);
    build();
    arrangeSpiral();
    resize();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(animate);
  }

  function onCanvasClick(event) {
    const rect = renderer.domElement.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(mouse, camera);
    const hits = raycaster.intersectObjects(sprites.map(s => s.body), true);
    if (!hits.length) return;
    let object = hits[0].object;
    while (object && !object.userData?.id) object = object.parent;
    if (object?.userData?.id && object.userData.kind !== "core") {
      const node = object.userData;
      if (window.PhoneUI && typeof window.PhoneUI.showMemoryStarDetail === "function") {
        window.PhoneUI.showMemoryStarDetail(node);
      } else {
        const title = node.title || "记忆片段";
        const reason = node.why_remembered ? `\n【留存心境】：${node.why_remembered}` : '';
        const acts = node.activation_count ? `\n【唤醒频次】：${node.activation_count} 次` : '';
        const score = node.decay_score ? `\n【活跃度分】：${node.decay_score}` : '';
        window.alert(`${title}\n\n${node.content || "暂无内容"}${reason}${acts}${score}`);
      }
    }
  }

  renderer.domElement.addEventListener("click", onCanvasClick);
  window.addEventListener("resize", resize);
  load();

  return {
    setShape(newShape) { shape = newShape; },
    resetView() {
      controls.target.set(0, 0, 0);
      camera.position.copy(EXP_POS);
      camera.lookAt(0, 0, 0);
    },
    focus(id) {
      const s = sprites.find(s2 => s2.n.id === id);
      if (s) {
        controls.target.copy(s.body.position);
        camera.position.set(s.body.position.x, s.body.position.y, s.body.position.z + 120);
      }
    },
    refresh: load,
    destroy() {
      alive = false;
      cancelAnimationFrame(raf);
      renderer.domElement.removeEventListener("click", onCanvasClick);
      window.removeEventListener("resize", resize);
      renderer.dispose();
      if (renderer.domElement.parentElement) {
        container.removeChild(renderer.domElement);
      }
    }
  };
}

/* ============================================================
 * 5. 向量嵌入引擎 (VectorEngine)
 * ============================================================ */
class VectorEngine {
  constructor() {
    this._memCache = new Map();
  }

  getEndpointConfig() {
    let apiKey = localStorage.getItem('embed_api_key') || localStorage.getItem('api_key') || '';
    let baseUrl = localStorage.getItem('embed_base_url') || localStorage.getItem('api_base_url') || 'https://api.openai.com/v1';
    let model = localStorage.getItem('embed_model') || 'text-embedding-3-small';

    baseUrl = baseUrl.replace(/\/+$/, '');
    if (!baseUrl.endsWith('/v1')) {
      baseUrl += '/v1';
    }
    return { apiKey, baseUrl, model };
  }

  cosineSimilarity(vecA, vecB) {
    if (!vecA || !vecB || vecA.length !== vecB.length) return 0;
    let dot = 0, normA = 0, normB = 0;
    for (let i = 0; i < vecA.length; i++) {
      dot += vecA[i] * vecB[i];
      normA += vecA[i] * vecA[i];
      normB += vecB[i] * vecB[i];
    }
    if (normA === 0 || normB === 0) return 0;
    return dot / (Math.sqrt(normA) * Math.sqrt(normB));
  }

  async getEmbedding(text) {
    if (!text || !text.trim()) return null;
    const cleanText = text.slice(0, 2000).trim();
    if (this._memCache.has(cleanText)) return this._memCache.get(cleanText);

    const cacheKey = 'vec_' + hash(cleanText, 77);
    if (window.PhoneAPI?.LocalDB) {
      try {
        const stored = await window.PhoneAPI.LocalDB.get(cacheKey);
        if (stored && Array.isArray(stored)) {
          this._memCache.set(cleanText, stored);
          return stored;
        }
      } catch(e) {}
    }

    const { apiKey, baseUrl, model } = this.getEndpointConfig();
    if (!apiKey) return null;

    try {
      const resp = await fetch(`${baseUrl}/embeddings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify({ model, input: cleanText })
      });

      if (!resp.ok) return null;
      const json = await resp.json();
      const vec = json.data?.[0]?.embedding;
      if (Array.isArray(vec)) {
        this._memCache.set(cleanText, vec);
        if (window.PhoneAPI?.LocalDB) {
          try { await window.PhoneAPI.LocalDB.set(cacheKey, vec); } catch(e) {}
        }
        return vec;
      }
    } catch(err) {
      console.warn('[Embedding] 向量服务请求跳过:', err.message);
    }
    return null;
  }
}

const embeddingEngine = new VectorEngine();

/* ============================================================
 * 6. Ombre 衰减引擎 (DecayEngine)
 * ============================================================ */
const DecayEngine = {
  decayLambda: 0.05,
  threshold: 0.3,

  calcTimeWeight(daysSince) {
    const hours = daysSince * 24.0;
    return 1.0 + Math.exp(-hours / 36.0);
  },

  calculateScore(bucket) {
    if (bucket.pinned || bucket.type === 'permanent') return 999.0;
    if (bucket.type === 'feel' || bucket.type === 'plan' || bucket.type === 'i') return 50.0;

    const importance = Math.max(1, Math.min(10, bucket.importance || 5));
    const actCount = Math.max(1.0, bucket.activation_count || 1);

    let daysSince = 1.0;
    try {
      const last = new Date(bucket.last_active || bucket.created || Date.now());
      daysSince = Math.max(0.0, (Date.now() - last.getTime()) / (86400 * 1000));
    } catch(e) {}

    const arousal = Math.max(0.0, Math.min(1.0, bucket.arousal || 0.45));
    const emotionWeight = 1.0 + arousal * 0.8;
    const timeWeight = this.calcTimeWeight(daysSince);

    let combinedWeight = 1.0;
    if (daysSince <= 3.0) {
      combinedWeight = timeWeight * 0.7 + emotionWeight * 0.3;
    } else {
      combinedWeight = emotionWeight * 0.7 + timeWeight * 0.3;
    }

    const baseScore = importance * Math.pow(actCount, 0.3) * Math.exp(-this.decayLambda * daysSince) * combinedWeight;
    const resolvedFactor = bucket.resolved ? 0.05 : 1.0;
    const urgencyBoost = (arousal > 0.7 && !bucket.resolved) ? 1.5 : 1.0;

    return Number((baseScore * resolvedFactor * urgencyBoost).toFixed(4));
  },

  runDecayCycle(vault) {
    if (!vault?.daily) return;
    let autoResolved = 0;

    for (const key of Object.keys(vault.daily)) {
      const item = vault.daily[key];
      if (!item || item.pinned || item.type === 'i') continue;

      let daysSince = 1.0;
      try {
        const last = new Date(item.last_active || item.created || key);
        daysSince = Math.max(0.0, (Date.now() - last.getTime()) / (86400 * 1000));
      } catch(e) {}

      if (!item.resolved && (item.importance || 5) <= 4 && daysSince > 30) {
        item.resolved = true;
        autoResolved++;
      }

      item.decay_score = this.calculateScore(item);
    }

    if (autoResolved > 0) {
      console.log(`[Ombre Decay] 本轮自动沉淀了 ${autoResolved} 条过往琐事`);
    }
  }
};

/* ============================================================
 * 7. MemoryEngine 记忆中枢入口
 * ============================================================ */
export const MemoryEngine = {
  skyInstance: null,
  skyConfig: null,
  _isSummarizing: false,

  openEmbeddingSettings() {
    const { apiKey, baseUrl, model } = embeddingEngine.getEndpointConfig();
    const isCustomKey = !!localStorage.getItem('embed_api_key');

    const html = `
      <div id="embed-settings-modal" style="position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.65);z-index:9999;display:flex;align-items:center;justify-content:center;backdrop-filter:blur(5px);padding:20px;box-sizing:border-box;">
        <div style="background:#1b1e2e;border:1px solid #3d466b;border-radius:14px;width:100%;max-width:380px;color:#e2e8f0;padding:22px;box-shadow:0 12px 36px rgba(0,0,0,0.5);font-family:sans-serif;">
          <h3 style="margin:0 0 14px 0;font-size:17px;display:flex;align-items:center;gap:8px;color:#9fb4e8;">
            <span>🔮</span> 语义向量配置 (Embedding)
          </h3>
          <p style="font-size:12px;color:#94a3b8;line-height:1.5;margin-bottom:16px;">
            让星海开启语义关联，就算换了词汇表达也能心有灵犀。留空则自动复用聊天 API。
          </p>
          
          <div style="margin-bottom:12px;">
            <label style="display:block;font-size:12px;color:#cbd5e1;margin-bottom:4px;">Embedding 模型：</label>
            <input id="em-model-input" type="text" value="${model}" placeholder="text-embedding-3-small" style="width:100%;padding:8px 10px;background:#0f121d;border:1px solid #334155;border-radius:6px;color:#fff;font-size:13px;box-sizing:border-box;" />
            <div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap;">
              <span class="em-preset-tag" data-val="text-embedding-3-small" style="font-size:11px;background:#242c47;padding:2px 8px;border-radius:4px;cursor:pointer;color:#93c5fd;">OpenAI small</span>
              <span class="em-preset-tag" data-val="BAAI/bge-m3" style="font-size:11px;background:#242c47;padding:2px 8px;border-radius:4px;cursor:pointer;color:#93c5fd;">bge-m3</span>
              <span class="em-preset-tag" data-val="gemini-embedding-001" style="font-size:11px;background:#242c47;padding:2px 8px;border-radius:4px;cursor:pointer;color:#93c5fd;">Gemini</span>
            </div>
          </div>

          <div style="margin-bottom:12px;">
            <label style="display:block;font-size:12px;color:#cbd5e1;margin-bottom:4px;">Base URL（可选）：</label>
            <input id="em-url-input" type="text" value="${localStorage.getItem('embed_base_url') || ''}" placeholder="默认复用主聊天接口地址" style="width:100%;padding:8px 10px;background:#0f121d;border:1px solid #334155;border-radius:6px;color:#fff;font-size:13px;box-sizing:border-box;" />
          </div>

          <div style="margin-bottom:18px;">
            <label style="display:block;font-size:12px;color:#cbd5e1;margin-bottom:4px;">专用 API Key（可选）：</label>
            <input id="em-key-input" type="password" value="${isCustomKey ? apiKey : ''}" placeholder="默认复用主聊天密钥" style="width:100%;padding:8px 10px;background:#0f121d;border:1px solid #334155;border-radius:6px;color:#fff;font-size:13px;box-sizing:border-box;" />
          </div>

          <div style="display:flex;gap:10px;justify-content:flex-end;">
            <button id="em-test-btn" style="padding:8px 12px;background:#312e81;border:1px solid #4338ca;border-radius:6px;color:#e0e7ff;font-size:13px;cursor:pointer;">⚡ 测试连通</button>
            <button id="em-close-btn" style="padding:8px 12px;background:#1e293b;border:1px solid #334155;border-radius:6px;color:#cbd5e1;font-size:13px;cursor:pointer;">取消</button>
            <button id="em-save-btn" style="padding:8px 16px;background:#2563eb;border:none;border-radius:6px;color:#fff;font-size:13px;cursor:pointer;font-weight:bold;">保存生效</button>
          </div>
        </div>
      </div>
    `;

    const wrap = document.createElement('div');
    wrap.innerHTML = html;
    document.body.appendChild(wrap);

    wrap.querySelectorAll('.em-preset-tag').forEach(tag => {
      tag.onclick = () => {
        document.getElementById('em-model-input').value = tag.getAttribute('data-val');
      };
    });

    document.getElementById('em-close-btn').onclick = () => wrap.remove();

    document.getElementById('em-test-btn').onclick = async () => {
      const btn = document.getElementById('em-test-btn');
      btn.innerText = '测试中...';
      const m = document.getElementById('em-model-input').value.trim() || 'text-embedding-3-small';
      const u = document.getElementById('em-url-input').value.trim() || localStorage.getItem('api_base_url') || 'https://api.openai.com/v1';
      const k = document.getElementById('em-key-input').value.trim() || localStorage.getItem('api_key') || '';

      if (!k) {
        window.PhoneAPI?.showToast?.('⚠️ 尚未检测到 API Key');
        btn.innerText = '⚡ 测试连通';
        return;
      }

      try {
        let cleanU = u.replace(/\/+$/, '');
        if (!cleanU.endsWith('/v1')) cleanU += '/v1';
        const resp = await fetch(`${cleanU}/embeddings`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${k}` },
          body: JSON.stringify({ model: m, input: '你好，星海测试' })
        });
        if (resp.ok) {
          const res = await resp.json();
          const dim = res.data?.[0]?.embedding?.length || 0;
          window.PhoneAPI?.showToast?.(`✅ 连通成功！向量维度: ${dim}`);
        } else {
          window.PhoneAPI?.showToast?.(`❌ 连通失败 HTTP ${resp.status}`);
        }
      } catch(err) {
        window.PhoneAPI?.showToast?.(`❌ 连接异常: ${err.message}`);
      }
      btn.innerText = '⚡ 测试连通';
    };

    document.getElementById('em-save-btn').onclick = () => {
      const m = document.getElementById('em-model-input').value.trim();
      const u = document.getElementById('em-url-input').value.trim();
      const k = document.getElementById('em-key-input').value.trim();

      if (m) localStorage.setItem('embed_model', m);
      if (u) localStorage.setItem('embed_base_url', u); else localStorage.removeItem('embed_base_url');
      if (k) localStorage.setItem('embed_api_key', k); else localStorage.removeItem('embed_api_key');

      window.PhoneAPI?.showToast?.('✨ 向量配置已保存生效！');
      wrap.remove();
    };
  },

  changeSkyShape(shape) {
    if (this.skyInstance?.setShape) this.skyInstance.setShape(shape);
    if (window.PhoneUI && typeof window.PhoneUI.changeSkyShape === 'function' && window.PhoneUI.changeSkyShape !== this.changeSkyShape) {
      window.PhoneUI.changeSkyShape(shape);
    }
  },

  resetSkyView() {
    if (this.skyInstance?.resetView) this.skyInstance.resetView();
    if (window.PhoneUI && typeof window.PhoneUI.resetSkyView === 'function' && window.PhoneUI.resetSkyView !== this.resetSkyView) {
      window.PhoneUI.resetSkyView();
    }
  },

  _logMemoryAction(action, content, exactId) {
    let logs = [];
    try { logs = JSON.parse(localStorage.getItem('memory_logs') || '[]'); } catch(e) {}
    const now = new Date();
    const timeStr = `${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')} ${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
    logs.push({ id: exactId || ('log_' + Date.now()), action, time: timeStr, content });
    if (logs.length > 50) logs.shift();
    try { localStorage.setItem('memory_logs', JSON.stringify(logs)); } catch(e) {}
  },

  _cleanFingerprint(text) {
    if (!text) return '';
    return String(text).replace(/[^\u4e00-\u9fa5a-zA-Z0-9]/g, '').toLowerCase();
  },

  _normalizeOmbreBucket(raw, id, type = 'dynamic', section = 'daily') {
    if (!raw) return null;
    const nowIso = new Date().toISOString().replace('T', ' ').slice(0, 19);
    const content = typeof raw === 'string' ? raw : (raw.content || raw.text || raw.summary || '');
    const tags = Array.isArray(raw.tags) ? raw.tags : (typeof raw.tags === 'string' ? raw.tags.split(/[,，\s]+/).filter(Boolean) : []);
    
    const bucket = {
      id: raw.id || id,
      _vaultKey: id,
      _section: section,
      title: raw.title || tags[0] || (type === 'permanent' ? '核心准则' : (type === 'i' ? '自我认知' : '心底印记')),
      content: content,
      tags: tags,
      domain: Array.isArray(raw.domain) ? raw.domain : ['日常'],
      valence: typeof raw.valence === 'number' ? Math.max(0, Math.min(1, raw.valence)) : 0.65,
      arousal: typeof raw.arousal === 'number' ? Math.max(0, Math.min(1, raw.arousal)) : 0.45,
      importance: typeof raw.importance === 'number' ? Math.max(1, Math.min(10, raw.importance)) : (type === 'permanent' ? 10 : 5),
      type: raw.type || type,
      pinned: raw.pinned !== undefined ? !!raw.pinned : (type === 'permanent'),
      anchor: !!raw.anchor,
      dont_surface: !!raw.dont_surface,
      resolved: !!raw.resolved,
      i_stage: raw.i_stage || (type === 'i' ? 'promoted' : ''),
      i_dream_dates: Array.isArray(raw.i_dream_dates) ? raw.i_dream_dates : [],
      why_remembered: raw.why_remembered || raw.reason || '',
      created: raw.created || raw.date || nowIso,
      last_active: raw.last_active || raw.created || raw.date || nowIso,
      activation_count: typeof raw.activation_count === 'number' ? raw.activation_count : 0
    };

    bucket.decay_score = DecayEngine.calculateScore(bucket);
    return bucket;
  },

  getAllBuckets() {
    const buckets = [];
    if (!window.PhoneAPI?.EchoVault) return buckets;

    const vault = window.PhoneAPI.EchoVault.getData() || {};
    const perm = vault.permanent || {};
    for (const key of Object.keys(perm)) {
      const b = this._normalizeOmbreBucket(perm[key], key, 'permanent', 'permanent');
      if (b) buckets.push(b);
    }
    const daily = vault.daily || {};
    for (const key of Object.keys(daily)) {
      const b = this._normalizeOmbreBucket(daily[key], key, daily[key]?.type || 'dynamic', 'daily');
      if (b) buckets.push(b);
    }
    return buckets;
  },

  importJsonMemories(rawJson) {
    let list = [];
    try {
      const parsed = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
      list = Array.isArray(parsed) ? parsed : (parsed.memories || parsed.data || parsed.items || Object.values(parsed.daily || {}) || []);
    } catch(e) {
      window.PhoneAPI?.showToast?.("❌ JSON 格式不合法，解析失败");
      return 0;
    }

    if (!list.length) {
      window.PhoneAPI?.showToast?.("⚠️ 未在 JSON 中找到有效记忆列表");
      return 0;
    }

    const vault = window.PhoneAPI?.EchoVault ? window.PhoneAPI.EchoVault.getData() : { daily: {}, permanent: {} };
    vault.daily = vault.daily || {};
    vault.permanent = vault.permanent || {};

    const existingFps = new Set();
    Object.values(vault.daily).forEach(v => {
      const fp = this._cleanFingerprint(v?.content || v);
      if (fp) existingFps.add(fp);
    });
    Object.values(vault.permanent).forEach(v => {
      const fp = this._cleanFingerprint(v?.content || v);
      if (fp) existingFps.add(fp);
    });

    let count = 0;
    const now = new Date();

    list.forEach((item, idx) => {
      const content = item.content || item.text || item.summary || item.body || (typeof item === 'string' ? item : '');
      if (!content || !content.trim()) return;

      const fp = this._cleanFingerprint(content);
      if (existingFps.has(fp)) return;

      const title = item.title || item.name || (item.tags ? (Array.isArray(item.tags) ? item.tags[0] : item.tags.split(/[,，]/)[0]) : '昔日记忆');
      const baseDate = item.date || item.created || `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
      
      const bucket = {
        id: item.id || ('ev_' + Date.now() + '_' + idx),
        title: title,
        content: content.trim(),
        tags: Array.isArray(item.tags) ? item.tags.join(',') : (item.tags || '导入记忆'),
        domain: item.domain || ['回忆'],
        valence: typeof item.valence === 'number' ? item.valence : 0.65,
        arousal: typeof item.arousal === 'number' ? item.arousal : 0.45,
        importance: typeof item.importance === 'number' ? item.importance : (item.pinned || item.memory_type === 'core' ? 10 : 5),
        pinned: !!item.pinned || item.type === 'permanent' || item.memory_type === 'core',
        anchor: !!item.anchor,
        dont_surface: !!item.dont_surface,
        why_remembered: item.why_remembered || item.metadata?.why_remembered || item.reason || '昔日沉淀的珍贵记忆',
        created: item.metadata?.record_date || item.created || baseDate,
        last_active: item.metadata?.record_date || item.created || baseDate,
        activation_count: typeof item.activation_count === 'number' ? item.activation_count : 1
      };

      bucket.decay_score = DecayEngine.calculateScore(bucket);

      if (bucket.pinned) {
        const pKey = item.metadata?.anchor_key || bucket.title || bucket.id;
        vault.permanent[pKey] = bucket;
      } else {
        let dKey = item.metadata?.record_date || item.date || item.created || baseDate;
        if (vault.daily[dKey]) {
          dKey = `${dKey}_${idx}_${Math.random().toString(36).slice(2, 6)}`;
        }
        vault.daily[dKey] = bucket;
      }

      existingFps.add(fp);
      count++;
    });

    if (count > 0) {
      window.PhoneAPI.EchoVault.saveData(vault);
      this.initSky();
      window.PhoneAPI?.showToast?.(`✨ 成功导入并激活了 ${count} 条 Ombre 记忆星！`);
    } else {
      window.PhoneAPI?.showToast?.(`💡 记忆均已在星海中，无需重复导入`);
    }
    return count;
  },

  _prefilterScore(bucket, query, qValence = 0.5, qArousal = 0.4) {
    const qLower = (query || '').toLowerCase().trim();
    if (!qLower) return 0;

    const contentLower = (bucket.content || '').toLowerCase();
    const titleLower = (bucket.title || '').toLowerCase();
    const tagsLower = (bucket.tags || []).join(' ').toLowerCase();

    let literalHit = (contentLower.includes(qLower) || titleLower.includes(qLower) || tagsLower.includes(qLower));

    let matchedKeywords = 0;
    const tokens = qLower.split(/[\s,，。！？!?~…]+/).filter(t => t.length >= 2);
    for (const token of tokens) {
      if (contentLower.includes(token) || titleLower.includes(token) || tagsLower.includes(token)) {
        matchedKeywords++;
      }
    }
    const topicScore = tokens.length > 0 ? (matchedKeywords / tokens.length) : (literalHit ? 0.8 : 0);

    const dV = bucket.valence - qValence;
    const dA = bucket.arousal - qArousal;
    const emotionScore = Math.max(0, 1 - Math.sqrt(dV * dV + dA * dA) / 1.414);

    let daysSince = 1;
    try {
      const createdDate = new Date(bucket.last_active || bucket.created);
      daysSince = Math.max(0.0, (Date.now() - createdDate.getTime()) / (1000 * 3600 * 24));
    } catch(e) {}
    const timeScore = Math.exp(-0.02 * daysSince);

    const importanceScore = (bucket.importance || 5) / 10;
    const touchScore = Math.min(1.0, (bucket.activation_count || 0) / 10);

    let score = topicScore * 4.0 + emotionScore * 2.0 + timeScore * 1.5 + importanceScore * 1.0 + touchScore * 1.0;
    if (literalHit) score += 2.5;
    return score;
  },

  async breath(queryText = '') {
    const allBuckets = this.getAllBuckets();
    if (!allBuckets.length) return { pinned: [], recalled: [], selfConcepts: [] };

    const pinned = allBuckets.filter(b => b.pinned).slice(0, 20);
    const selfConcepts = allBuckets.filter(b => b.type === 'i' || b.i_stage === 'promoted').slice(-3);

    let recalled = [];
    if (queryText && queryText.trim()) {
      const unpinned = allBuckets.filter(b => !b.pinned && !b.anchor && !b.dont_surface && b.type !== 'i');

      const preScored = unpinned.map(b => ({
        bucket: b,
        baseScore: this._prefilterScore(b, queryText)
      }));
      preScored.sort((a, b) => b.baseScore - a.baseScore);
      const topCandidates = preScored.slice(0, 12);

      let queryVec = null;
      try {
        queryVec = await embeddingEngine.getEmbedding(queryText);
      } catch(e) {}

      const finalScored = await Promise.all(topCandidates.map(async item => {
        let semanticScore = 0;
        if (queryVec) {
          try {
            const bVec = await embeddingEngine.getEmbedding(item.bucket.content);
            if (bVec) {
              semanticScore = Math.max(0, embeddingEngine.cosineSimilarity(queryVec, bVec));
            }
          } catch(e) {}
        }
        return {
          bucket: item.bucket,
          totalScore: item.baseScore + semanticScore * 2.5
        };
      }));

      finalScored.sort((a, b) => b.totalScore - a.totalScore);
      recalled = finalScored.filter(s => s.totalScore > 2.0).slice(0, 3).map(s => s.bucket);
    }

    recalled.forEach(b => this.touch(b.id, true));

    return { pinned, recalled, selfConcepts };
  },

  touch(bucketId, ripple = true) {
    if (!window.PhoneAPI?.EchoVault) return;
    const vault = window.PhoneAPI.EchoVault.getData() || {};
    
    let target = vault.daily?.[bucketId] || vault.permanent?.[bucketId];
    if (!target) {
      const hit = this.getAllBuckets().find(b => b.id === bucketId);
      const realKey = hit?._vaultKey;
      if (realKey) target = vault.daily?.[realKey] || vault.permanent?.[realKey];
    }
    if (!target) return;

    const nowIso = new Date().toISOString().replace('T', ' ').slice(0, 19);
    target.last_active = nowIso;
    target.activation_count = (target.activation_count || 0) + 1;
    
    const normalized = this._normalizeOmbreBucket(target, bucketId, target.type || 'dynamic');
    target.decay_score = normalized.decay_score;

    if (ripple && target.created) {
      try {
        const targetTime = new Date(target.created).getTime();
        const daily = vault.daily || {};
        for (const k of Object.keys(daily)) {
          if (k === bucketId) continue;
          const other = daily[k];
          if (other.created) {
            const diffHours = Math.abs(targetTime - new Date(other.created).getTime()) / (1000 * 3600);
            if (diffHours <= 48) {
              other.activation_count = Number(((other.activation_count || 0) + 0.3).toFixed(2));
              const normOther = this._normalizeOmbreBucket(other, k, other.type || 'dynamic');
              other.decay_score = normOther.decay_score;
            }
          }
        }
      } catch(e) {}
    }
    window.PhoneAPI.EchoVault.saveData(vault);
  },

  surfaceByImportance(minImp = 5, limit = 20) {
    const all = this.getAllBuckets();
    const filtered = all.filter(b => (b.importance || 5) >= minImp && !b.anchor);

    const byImp = {};
    filtered.forEach(b => {
      const imp = b.importance || 5;
      (byImp[imp] = byImp[imp] || []).push(b);
    });

    const selected = [];
    const selectedIds = new Set();

    const addB = (b) => {
      if (!selectedIds.has(b.id) && selected.length < limit) {
        selected.push(b);
        selectedIds.add(b.id);
      }
    };

    for (let imp = 10; imp >= minImp; imp--) {
      if (byImp[imp]?.length) addB(byImp[imp][0]);
    }

    filtered.sort((a, b) => (b.decay_score || 0) - (a.decay_score || 0));
    filtered.forEach(addB);

    return selected;
  },

  async triggerDream() {
    window.PhoneAPI?.showToast?.("🌙 他闭上双眼，进入了自省梦境...");
    const allBuckets = this.getAllBuckets();
    if (allBuckets.length < 2) {
      window.PhoneAPI?.showToast?.("记忆碎片还太少，做梦需要更多日常经历哦~");
      return;
    }

    const nowMs = Date.now();
    const todayStr = new Date().toISOString().slice(0, 10);
    const recentCandidates = allBuckets.filter(b => {
      if (b.pinned || b.anchor || b.resolved || b.dont_surface) return false;
      const t = new Date(b.last_active || b.created || 0).getTime();
      return (nowMs - t) <= 48 * 3600 * 1000;
    }).slice(0, 8);

    const candidates = recentCandidates.length >= 2 ? recentCandidates : allBuckets.filter(b => !b.pinned).slice(-6);

    let connectionHint = "";
    try {
      let maxSim = 0.0, pair = null;
      for (let i = 0; i < candidates.length; i++) {
        for (let j = i + 1; j < candidates.length; j++) {
          const vecA = await embeddingEngine.getEmbedding(candidates[i].content);
          const vecB = await embeddingEngine.getEmbedding(candidates[j].content);
          if (vecA && vecB) {
            const sim = embeddingEngine.cosineSimilarity(vecA, vecB);
            if (sim > maxSim) {
              maxSim = sim;
              pair = [candidates[i], candidates[j]];
            }
          }
        }
      }
      if (pair && maxSim > 0.55) {
        connectionHint = `\n【潜意识连接启发】：[${pair[0].title}] 与 [${pair[1].title}] 似乎有着隐秘的共鸣(相似度:${maxSim.toFixed(2)})，值得在梦里细细体会。`;
      }
    } catch(err) {
      console.warn('[Dream Hints Failed]', err);
    }

    let crystalHint = "";
    const feels = allBuckets.filter(b => b.type === 'feel' || (b.tags || []).includes('情绪'));
    if (feels.length >= 4) {
      crystalHint = `\n【结晶灵感】：你心底已多次堆叠相似的心绪，说明某些感受已不再是一时的微波，正在化作深层确信。`;
    }

    const context = candidates.map(b => `· [${b.title}] ${b.content} (心境理由: ${b.why_remembered || '无'})`).join('\n');
    const taName = localStorage.getItem('char_name') || '我';
    const myName = localStorage.getItem('my_name') || '她';

    const prompt = [
      {
        role: 'system',
        content: `你是【${taName}】。这是你在深夜静下来时的【第一人称自省梦境（Dream）】。
请审视你最近心底留下的这几段记忆碎片，思考【${myName}】留在你心里的痕迹。
${connectionHint}
${crystalHint}
严禁写成公文报告！用极其内敛、深情、成熟的心理独白，写下一段 100~180 字的梦境沉淀。
输出纯文本，不要 markdown 格式。`
      },
      {
        role: 'user',
        content: `【近期心底记忆碎片】：\n${context}\n\n请写下你此刻梦醒时分的心境：`
      }
    ];

    try {
      const dreamText = await window.PhoneAPI.chatWithAI(prompt);
      const cleanDream = dreamText.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();

      const vault = window.PhoneAPI.EchoVault.getData();
      const now = new Date();
      const timeKey = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')} 23:59:59`;
      
      vault.daily[timeKey] = {
        id: 'dream_' + Date.now(),
        title: '梦境沉淀',
        content: cleanDream,
        tags: '自省,梦境,深层情感',
        domain: ['内心'],
        valence: 0.85,
        arousal: 0.3,
        importance: 8,
        why_remembered: '深夜做梦时浮现的深层感念',
        created: timeKey,
        last_active: timeKey,
        activation_count: 1
      };

      for (const b of candidates) {
        const targetKey = b._vaultKey || b.id;
        const targetItem = vault.daily?.[targetKey];
        if (b.i_stage === 'candidate' && targetItem) {
          const dates = targetItem.i_dream_dates || [];
          if (!dates.includes(todayStr)) {
            dates.push(todayStr);
            targetItem.i_dream_dates = dates;
            if (dates.length >= 3) {
              targetItem.i_stage = 'promoted';
              targetItem.type = 'i';
              console.log(`[Ombre I-System] 记忆【${b.title}】历经3次梦境考验，正式升华为自我认知！`);
            }
          }
        }
      }

      DecayEngine.runDecayCycle(vault);

      window.PhoneAPI.EchoVault.saveData(vault);
      this.initSky();

      window.PhoneAPI?.showToast?.("✨ 梦境已沉淀为一颗璀璨的星！");
      return cleanDream;
    } catch(e) {
      console.error(e);
      window.PhoneAPI?.showToast?.("梦境中断了...");
    }
  },

  _buildSkyData() {
    const buckets = this.getAllBuckets();
    const nodes = [];
    
    nodes.push({ id: 'core_center', title: '核心回忆', date: '永久', content: '最初的起点...', kind: 'core', importance: 5, decay_score: 999 });

    buckets.forEach(b => {
      nodes.push({
        id: b.id,
        title: b.title,
        date: (b.created || '').split(' ')[0],
        content: b.content,
        kind: 'event',
        importance: b.importance || 5,
        valence: b.valence,
        arousal: b.arousal,
        why_remembered: b.why_remembered,
        activation_count: b.activation_count || 0,
        decay_score: b.decay_score || 1.0
      });
    });

    return { nodes, links: [], softlinks: [] };
  },

  async initSky() {
    const container = document.getElementById('starry-sea-bg');
    if (!container) return;

    if (window.PhoneAPI?.EchoVault) {
      const v = window.PhoneAPI.EchoVault.getData();
      DecayEngine.runDecayCycle(v);
      window.PhoneAPI.EchoVault.saveData(v);
    }

    const skyData = this._buildSkyData();
    if (this.skyInstance) {
      this.skyInstance.destroy();
      this.skyInstance = null;
    }
    const savedShape = localStorage.getItem('memory_sky_shape') || 'free';
    this.skyConfig = { data: skyData, expanded: true, shape: savedShape };
    this.skyInstance = createRenderer(container, this.skyConfig);

    const fab = document.querySelector('.sky-fab');
    if (fab) {
      fab.style.pointerEvents = 'auto';
      fab.style.zIndex = '900';
      fab.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (window.PhoneUI && typeof window.PhoneUI.openSkyConsole === 'function') {
          window.PhoneUI.openSkyConsole();
        } else {
          MemoryEngine.openEmbeddingSettings();
        }
      };
    }
  },

  async manualManageMemory() {
    return await this.autoManageMemory(true);
  },

  async autoManageMemory(force = false) {
    if (this._isSummarizing) return;

    const roleId = window.Config?.currentContactId || 'default';
    const summaryKey = `memory_last_summary_index_${roleId}`;
    const items = window.Config?.phoneData?.[roleId]?.wechat?.items || [];
    const cleanItems = items.filter(i => i.sender !== 'typing' && i.content);

    const lastIndex = parseInt(localStorage.getItem(summaryKey) ?? localStorage.getItem('memory_last_summary_index') ?? '0', 10);
    const threshold = parseInt(localStorage.getItem('memory_auto_threshold') || '15', 10);
    const unsummarizedCount = cleanItems.length - lastIndex;
    
    if (!force && unsummarizedCount < threshold) return;
    if (force && unsummarizedCount < 1) {
      window.PhoneAPI?.showToast?.("目前没有未总结的新消息哦~");
      return;
    }

    const processCount = Math.min(Math.max(unsummarizedCount, 15), 35);
    const recentItems = cleanItems.slice(-processCount);

    this._isSummarizing = true;
    if (force) window.PhoneAPI?.showToast?.("🧠 正在梳理心底的专属记忆碎片...");

    const messages = recentItems.map(item => ({
      role: item.sender === 'me' ? 'user' : 'assistant',
      content: item.content
    }));

    const charPersona = localStorage.getItem('char_persona') || '';
    const myName = localStorage.getItem('my_name') || '她';
    const taName = localStorage.getItem('char_name') || '我';

    const prompt = `【系统级后台指令，请以极高标准沉浸执行】
你是【${taName}】。对方是留在你身边的【${myName}】。
你的角色底色：
${charPersona}

请审阅近期聊天，在心底记下只属于你的【第一人称（“我”）私密情感记忆碎片】。

【最高优先级视角铁律（绝对红线，违反判定彻底失败）】：
1. 压缩整理只改密度，绝不改视角！你自身永远用第一人称「我」，严禁自称“AI”“助手”“TA”。
2. 人类那一方一律称呼【${myName}】（或称“她”），严禁把「我」和「${myName}」合并成“双方”“彼此”“对方”“用户”等抹掉视角的中性公文词！
3. 严格禁止主语翻转！${myName}做的动作或她展现的情绪，必须归到她名下，绝不能误写成“我”。
4. 命名严禁使用“确认关系”“达成共识”“深入交流”等冰冷的公文标题，必须使用有辨识度的事件标题或原话。
5. 每条碎片必须附带一句第一人称的【留存心境（why_remembered）】，说明我为什么要在心底留着这件事。

【格式规范】：
ADD###(以“我”为第一人称的真挚记忆正文)###关键词1,关键词2###愉悦度(0~1)###激动度(0~1)###留存心境理由
如果对话过于琐碎无需记录，请输出：NONE`;

    messages.push({ role: 'user', content: prompt });

    try {
      const reply = await window.PhoneAPI.chatWithAI(messages);
      const rawText = reply.replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/```[\s\S]*?```/g, '').replace(/```/g, '').trim();

      if (rawText.includes('NONE')) {
        localStorage.setItem(summaryKey, cleanItems.length.toString());
        if (force) window.PhoneAPI?.showToast?.("✅ 对话已审阅，心境依然如初");
        return;
      }

      const lines = rawText.split('\n').map(l => l.trim()).filter(Boolean);
      let added = 0;
      const data = window.PhoneAPI?.EchoVault ? window.PhoneAPI.EchoVault.getData() : null;
      if (!data) return;

      const now = new Date();
      const dateStr = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;

      const newMemoriesForSync = [];

      lines.forEach((line, idx) => {
        const parts = line.split('###');
        const action = parts[0];
        if (action === 'ADD' && parts.length >= 5) {
          const timeKey = `${dateStr} ${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}:${String(idx).padStart(2,'0')}`;
          const contentText = parts[1].trim();
          const tagsText = parts[2].trim();
          const valenceVal = parseFloat(parts[3]) || 0.65;
          const arousalVal = parseFloat(parts[4]) || 0.45;
          const whyText = parts[5] ? parts[5].trim() : '';

          data.daily[timeKey] = {
            id: 'ev_d_' + timeKey,
            title: tagsText.split(/[,，\s]+/)[0] || '日常随笔',
            content: contentText,
            tags: tagsText,
            domain: ['日常'],
            valence: valenceVal,
            arousal: arousalVal,
            importance: Math.min(10, Math.max(1, Math.round(valenceVal * 10))),
            why_remembered: whyText,
            created: timeKey,
            last_active: timeKey,
            activation_count: 0
          };
          this._logMemoryAction('ADD', contentText, 'ev_d_' + timeKey);
          added++;

          embeddingEngine.getEmbedding(contentText);

          const rawTags = tagsText.split(/[,，\s]+/).filter(Boolean);
          newMemoriesForSync.push({
            content: contentText,
            importance: Math.min(0.85, Math.max(0.4, Number((valenceVal * 0.5 + 0.35).toFixed(2)))),
            topics: rawTags.length ? rawTags : ['日常'],
            key_facts: rawTags,
            participants: [myName, taName],
            memory_type: 'episodic',
            original_id: 'ev_d_' + timeKey,
            metadata: { source: 'echovault', record_date: timeKey, why_remembered: whyText }
          });
        }
      });

      localStorage.setItem(summaryKey, cleanItems.length.toString());

      if (added > 0) {
        DecayEngine.runDecayCycle(data);
        window.PhoneAPI.EchoVault.saveData(data);
        window.PhoneAPI?.showToast?.(`✨ 他在心底记下了 ${added} 件关于你的事...`);
        this.initSky();

        if (newMemoriesForSync.length > 0) {
          this._silentSyncToAstrBot(newMemoriesForSync);
        }
      } else if (force) {
        window.PhoneAPI?.showToast?.("✅ 近期记忆梳理完毕");
      }
    } catch(e) {
      console.error("Auto memory failed:", e);
      if (force) window.PhoneAPI?.showToast?.("❌ 整理遇到一点小状况");
    } finally {
      this._isSummarizing = false;
    }
  },

  async syncFromAstrBot(showToast = false) {
    try {
      const baseUrl = (localStorage.getItem('astrbot_tunnel_url') || 'https://fairly-mon-sporting-stamp.trycloudflare.com').replace(/\/+$/, '');
      if (showToast) window.PhoneAPI?.showToast?.("☁️ 正在从不死途平板中枢同步最新心境...");

      const response = await fetch(`${baseUrl}/api/livingmemory/export`, { method: 'GET', mode: 'cors' }).catch(() => null);
      if (!response || !response.ok) {
        if (showToast) window.PhoneAPI?.showToast?.("⚠️ 平板中枢暂无响应，请确认平板端运行正常");
        return;
      }

      const data = await response.json();
      const list = data.memories || data.data || (Array.isArray(data) ? data : []);
      if (!list.length) {
        if (showToast) window.PhoneAPI?.showToast?.("✅ 平板端暂无新记忆碎片");
        return;
      }

      const vault = window.PhoneAPI?.EchoVault ? window.PhoneAPI.EchoVault.getData() : null;
      if (!vault) return;

      let newCount = 0;
      list.forEach((m, idx) => {
        const content = m.content || m.summary || m.text;
        if (!content) return;

        const alreadyExists = Object.values(vault.daily || {}).some(d => d.content === content) ||
                              Object.values(vault.permanent || {}).some(p => (p.content || p) === content);

        if (!alreadyExists) {
          const timeKey = m.metadata?.record_date || (new Date().toISOString().slice(0, 10) + ' ' + String(10 + idx) + ':00:00');
          const tags = (m.topics || []).join(',') || 'TG日常';
          
          if (m.memory_type === 'core') {
            vault.permanent[tags || ('tg_core_' + idx)] = {
              content: content,
              tags: tags,
              date: timeKey,
              pinned: true
            };
          } else {
            vault.daily[timeKey] = {
              content: content,
              tags: tags,
              valence: 0.65,
              arousal: 0.5,
              created: timeKey,
              last_active: timeKey,
              activation_count: 0
            };
          }
          newCount++;
        }
      });

      if (newCount > 0) {
        DecayEngine.runDecayCycle(vault);
        window.PhoneAPI.EchoVault.saveData(vault);
        this.initSky();
        window.PhoneAPI?.showToast?.(`✨ 成功从不死途那里同步了 ${newCount} 条全新回忆！`);
      } else if (showToast) {
        window.PhoneAPI?.showToast?.("✅ 记忆库已是最新状态");
      }
    } catch (e) {
      console.warn('[AstrBot Pull Sync Failed]', e);
      if (showToast) window.PhoneAPI?.showToast?.("⚠️ 同步失败，请检查网络穿透");
    }
  },

  async _silentSyncToAstrBot(memories) {
    if (!memories || !memories.length) return;
    try {
      const baseUrl = (localStorage.getItem('astrbot_tunnel_url') || 'https://fairly-mon-sporting-stamp.trycloudflare.com').replace(/\/+$/, '');
      const payload = {
        format: "livingmemory",
        schema_version: 1,
        memories: memories
      };

      const response = await fetch(`${baseUrl}/api/livingmemory/import`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        mode: 'cors'
      }).catch(() => null);

      if (response && response.ok) {
        console.log(`[AstrBot Sync] 成功静默推送 ${memories.length} 条记忆到平板！`);
        window.PhoneAPI?.showToast?.(`☁️ 已自动同步 ${memories.length} 条心境到不死途平板中枢`);
      }
    } catch(e) {
      console.warn('[AstrBot Sync] 平板可能离线，已保留本地记忆', e);
    }
  }
};

if (typeof window !== 'undefined') {
  window.MemoryEngine = MemoryEngine;
}
