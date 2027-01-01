import * as Three from 'https://esm.sh/three@0.160.0';
import { TrackballControls } from 'https://esm.sh/three@0.160.0/examples/jsm/controls/TrackballControls.js';

/* ============================================================
 * 1. 3D 星海渲染与物理着色器 (Memory Sky 核心管线)
 * ============================================================ */
function ringLayout(items, hash) {
  const placed = [];
  for (const item of [...items].sort((a, b) => b.radius - a.radius || a.id.localeCompare(b.id))) {
    if (item.core) { placed.push({ ...item, x: 0, y: 0, z: 0 }); continue; }
    let state = Math.floor(hash(item.id, 137) * 0xffffffff) || 1;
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

function starAccents(T, scene) {
  const geometry = new T.PlaneGeometry(2, 2);
  const material = (uniforms, vertexShader, fragmentShader) => new T.ShaderMaterial({
    uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false, depthTest: false, toneMapped: false
  });
  const ring = new T.Mesh(geometry, material(
    { uAlpha: { value: 0 }, uColor: { value: new T.Color("#e4eaff") } },
    "varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    `varying vec2 vUv; uniform float uAlpha; uniform vec3 uColor;
     void main(){float d=length(vUv-.5)*2.; float rim=exp(-pow((d-.82)/.025,2.));
       float soft=exp(-pow((d-.82)/.09,2.));gl_FragColor=vec4(uColor,(rim*.7+soft*.3)*uAlpha);}`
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
  meteor.material.side = T.DoubleSide; ring.renderOrder = 80; meteor.renderOrder = 81;
  ring.frustumCulled = meteor.frustumCulled = false; ring.visible = meteor.visible = false;
  scene.add(ring, meteor);
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let pulse = null, meteorStart = null, nextMeteor = 4 + Math.random() * 3, origin = { x: 0, y: 0 };
  return {
    pulse(sprite, t) { pulse = { sprite, start: t }; },
    clear() { pulse = null; ring.visible = false; },
    update(t, expanded, camera, w, h, quiet) {
      ring.visible = false; meteor.visible = false;
      if (!expanded || reduceMotion.matches) { pulse = null; meteorStart = null; nextMeteor = t + 12; return; }
      if (pulse) {
        const age = (t - pulse.start) / 1.05, s = pulse.sprite;
        if (age >= 1 || !s.body.visible) pulse = null;
        else {
          ring.visible = true; ring.position.copy(s.body.position); ring.quaternion.copy(camera.quaternion);
          ring.scale.setScalar((s.displayRadius||s.r) * (1 + 1.15 * (1 - Math.pow(1 - age, 2))) / 0.82);
          ring.material.uniforms.uAlpha.value = 0.36 * Math.sin(Math.PI * Math.sqrt(age)) * Math.pow(1 - age, 0.65);
          const color = s.body.material.uniforms?.uColor?.value;
          if (color?.isVector3) ring.material.uniforms.uColor.value.setRGB(0.4 + 0.6 * color.x, 0.4 + 0.6 * color.y, 0.4 + 0.6 * color.z);
          else ring.material.uniforms.uColor.value.set("#e4eaff");
        }
      }
      if (meteorStart === null && t >= nextMeteor && !quiet) {
        meteorStart = t; origin = { x: w * (0.08 + Math.random() * 0.45), y: h * (0.12 + Math.random() * 0.34) };
        meteor.material.uniforms.uLength.value = Math.min(115, w * 0.29);
      }
      if (meteorStart !== null) {
        const age = (t - meteorStart) / 1.5;
        if (age >= 1) { meteorStart = null; nextMeteor = t + 14 + Math.random() * 10; return; }
        meteor.visible = true;
        const u = meteor.material.uniforms, travel = Math.min(220, w * 0.56) * age;
        u.uViewport.value.set(w, h); u.uHead.value.set(origin.x + travel * 0.86, origin.y + travel * 0.51);
        u.uAlpha.value = 0.65 * Math.pow(Math.sin(Math.PI * age), 0.8) * (quiet ? 0.3 : 1);
      }
    }
  };
}

class DisplayColor extends Three.Color {
  setHex(value) { return super.setHex(value, Three.LinearSRGBColorSpace); }
  setStyle(value) { return super.setStyle(value, Three.LinearSRGBColorSpace); }
}
const THREE = { ...Three, Color: DisplayColor, OrbitControls: TrackballControls };
const Q = { hiNeg: [218, 161, 124], hiPos: [233.68, 213.92, 179.05], loNeg: [190, 194, 236], loPos: [195, 167, 222] };
const BLUE = [200, 214, 251];
const R5 = 10, STEP = 0.7;
function impRadius(i) { return R5 * Math.pow(STEP, 5 - Math.max(1, Math.min(5, i))); }
const SIZE = { core: R5 * 2.2, baseline: R5 * 1.05, wiki: impRadius(4) };

function emotionColor(v, a) {
  const vv = Number.isFinite(+v) ? +v : 0; const aa = Number.isFinite(+a) ? +a : 0;
  if (aa >= 0.5) return (vv >= 0 ? Q.hiPos : Q.hiNeg).slice();
  return (vv >= 0 ? Q.loPos : Q.loNeg).slice();
}
function nodeColor(n) { return n.kind === "core" ? [180, 215, 255] : (n.kind === "event" ? emotionColor(n.valence, n.arousal) : BLUE.slice()); }
function nodeRadius(n) { return n.kind === "core" ? SIZE.core : n.kind === "baseline" ? SIZE.baseline : n.kind === "wiki" ? SIZE.wiki : impRadius(n.importance); }
function hash(str, seed) {
  let h = 2166136261 ^ (seed || 0);
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) % 1e5 / 1e5;
}

// 移动端安全时间戳解析函数（避免 Safari / WebKit 产生 NaN）
function parseSafeTimestamp(dateStr) {
  if (!dateStr) return 0;
  if (typeof dateStr === 'number') return dateStr;
  const s = String(dateStr).trim().replace(' ', 'T');
  const t = Date.parse(s);
  if (!isNaN(t)) return t;
  const m = s.match(/^(\d{4})[-/]?(\d{2})[-/]?(\d{2})/);
  if (m) return new Date(`${m[1]}-${m[2]}-${m[3]}`).getTime();
  return 0;
}

// Memory Sky 星座拓扑动力学布局
function layout(nodes, links, softlinks) {
  const idx = Object.create(null);
  nodes.forEach((n, i) => {
    idx[n.id] = i; const h1 = hash(n.id, 1), h2 = hash(n.id, 2), h3 = hash(n.id, 3);
    const rr = 70 + h1 * 170, phi = Math.acos(1 - 2 * h2), th = 6.2832 * h3;
    n.x = rr * Math.sin(phi) * Math.cos(th); n.y = rr * Math.cos(phi); n.z = rr * Math.sin(phi) * Math.sin(th) * 0.6;
    n.pinned = n.kind === "core"; if (n.pinned) { n.x = n.y = n.z = 0; }
  });

  const edges = [];
  (links || []).forEach(([a, b]) => { if (idx[a] != null && idx[b] != null) edges.push([idx[a], idx[b], 0.06, 75]); });
  (softlinks || []).forEach(([a, b]) => { if (idx[a] != null && idx[b] != null) edges.push([idx[a], idx[b], 0.02, 105]); });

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
      const dx = nodes[j].x - nodes[i].x, dy = nodes[j].y - nodes[i].y, dz = nodes[j].z - nodes[j].z;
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
  const solid = "rgb(" + (col[0]|0) + "," + (col[1]|0) + "," + (col[2]|0) + ")";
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
 * 2. 3D 渲染器：集成 Memory Sky 星座连线与脉冲渲染管线
 * ============================================================ */
function createRenderer(container, opts) {
  opts = opts || {};
  const T = THREE;
  let W = window.innerWidth, H = window.innerHeight;
  let shape = opts.shape || localStorage.getItem('memory_sky_shape') || "free";
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(opts.expanded ? 68 : 60, W / H, 0.5, 6e3);
  const DEF_POS = new T.Vector3(0, 0, 240);
  const EXP_POS = new T.Vector3(0, 0, 260);
  camera.position.copy(opts.expanded ? EXP_POS : DEF_POS);
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.outputColorSpace = T.LinearSRGBColorSpace;
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setSize(W, H);
  renderer.domElement.style.cssText = "display:block;width:100%;height:100%;position:absolute;top:0;left:0;z-index:0;";
  container.appendChild(renderer.domElement);
  
  const controls = new T.OrbitControls(camera, renderer.domElement);
  controls.staticMoving = false; controls.dynamicDampingFactor = 0.12; controls.rotateSpeed = 2; controls.noPan = true; controls.minDistance = 40; controls.maxDistance = 820; controls.enabled = !!opts.expanded;
  
  const accents = starAccents(T, scene);
  const raycaster = new T.Raycaster();
  const mouse = new T.Vector2();
  let nodes = [], links = [], softlinks = [], sprites = [], raf = 0, alive = true, t0 = null, _tAcc = 0, _rawLast = 0;
  
  // 🌟 Memory Sky 星座连线专属网格与索引
  let linksLineMesh = null;
  let softlinksLineMesh = null;
  let activeFocusId = null;
  const spriteMap = new Map();

  function clear() {
    sprites.forEach(s => { scene.remove(s.body); scene.remove(s.glow); });
    sprites = [];
    spriteMap.clear();
    if (linksLineMesh) { scene.remove(linksLineMesh); linksLineMesh.geometry.dispose(); linksLineMesh = null; }
    if (softlinksLineMesh) { scene.remove(softlinksLineMesh); softlinksLineMesh.geometry.dispose(); softlinksLineMesh = null; }
  }

  // 🌟 构建 Memory Sky 双层星座线（强连接实线 + 弱连接丝线）
  function buildConstellationLines() {
    if (linksLineMesh) { scene.remove(linksLineMesh); linksLineMesh.geometry.dispose(); linksLineMesh = null; }
    if (softlinksLineMesh) { scene.remove(softlinksLineMesh); softlinksLineMesh.geometry.dispose(); softlinksLineMesh = null; }

    // 1. 强连接实线 (Links - 星座骨架)
    if (links && links.length > 0) {
      const positions = [];
      const colors = [];
      links.forEach(([aId, bId]) => {
        const sA = spriteMap.get(aId);
        const sB = spriteMap.get(bId);
        if (sA && sB) {
          positions.push(sA.body.position.x, sA.body.position.y, sA.body.position.z);
          positions.push(sB.body.position.x, sB.body.position.y, sB.body.position.z);
          colors.push(0.65, 0.82, 1.0, 0.75, 0.88, 1.0); // 明亮纯澈天青色
        }
      });
      if (positions.length > 0) {
        const geom = new T.BufferGeometry();
        geom.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
        geom.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
        const mat = new T.LineBasicMaterial({
          vertexColors: true,
          transparent: true,
          opacity: 0.55, // 手机端高对比度可见
          blending: T.AdditiveBlending,
          depthWrite: false,
          depthTest: false
        });
        linksLineMesh = new T.LineSegments(geom, mat);
        linksLineMesh.renderOrder = 0;
        scene.add(linksLineMesh);
      }
    }

    // 2. 弱连接引力线 (Softlinks - 潜意识丝线)
    if (softlinks && softlinks.length > 0) {
      const sPositions = [];
      softlinks.forEach(([aId, bId]) => {
        const sA = spriteMap.get(aId);
        const sB = spriteMap.get(bId);
        if (sA && sB) {
          sPositions.push(sA.body.position.x, sA.body.position.y, sA.body.position.z);
          sPositions.push(sB.body.position.x, sB.body.position.y, sB.body.position.z);
        }
      });
      if (sPositions.length > 0) {
        const geom = new T.BufferGeometry();
        geom.setAttribute('position', new T.Float32BufferAttribute(sPositions, 3));
        const mat = new T.LineBasicMaterial({
          color: 0x93c5fd,
          transparent: true,
          opacity: 0.18,
          blending: T.AdditiveBlending,
          depthWrite: false,
          depthTest: false
        });
        softlinksLineMesh = new T.LineSegments(geom, mat);
        softlinksLineMesh.renderOrder = 0;
        scene.add(softlinksLineMesh);
      }
    }
  }
  
  function build() {
    clear();
    nodes.forEach(n => {
      const col = nodeColor(n), r = nodeRadius(n);
      const isCore = n.kind === "core";
      const bMat = new T.SpriteMaterial({ map: bodyTexture(col), transparent: true, depthWrite: false, depthTest: false });
      const body = new T.Sprite(bMat); body.position.set(n.x, n.y, n.z);
      const bScale = r * (isCore ? 3.0 : 2.05); body.scale.set(bScale, bScale, 1); body.renderOrder = 2; body.userData = n;

      const gMat = new T.SpriteMaterial({ map: haloTexture(isCore ? "core" : "normal"), color: new T.Color(isCore ? 0x9fb4e8 : 0xffffff), transparent: true, depthWrite: false, depthTest: false, opacity: 0 });
      const glow = new T.Sprite(gMat); glow.position.set(n.x, n.y, n.z); glow.renderOrder = 1;
      scene.add(glow); scene.add(body);

      const sObj = { n, body, glow, r, base: new T.Vector3(n.x, n.y, n.z), ph: hash(n.id, 9) * 6.28 };
      sprites.push(sObj);
      spriteMap.set(n.id, sObj);
    });

    // 绘制星座连线
    buildConstellationLines();
  }

  // 🌟 Memory Sky：点亮选中的星座骨架与关联星体
  function highlightConstellation(selectedId) {
    activeFocusId = selectedId;
    if (!selectedId) {
      sprites.forEach(s => {
        const isCore = s.n.kind === "core";
        const baseAlpha = isCore ? 0.9 : Math.min(1.0, Math.max(0.2, (s.n.decay_score || 1.0) / 2.0));
        s.body.material.opacity = baseAlpha;
        s.glow.material.opacity = 0.55 * baseAlpha;
        s.body.scale.setScalar(s.r * (isCore ? 3.0 : 2.05));
      });
      if (linksLineMesh) linksLineMesh.material.opacity = 0.55;
      if (softlinksLineMesh) softlinksLineMesh.material.opacity = 0.18;
      return;
    }

    const neighbors = new Set([selectedId]);
    links.forEach(([a, b]) => {
      if (a === selectedId) neighbors.add(b);
      if (b === selectedId) neighbors.add(a);
    });
    softlinks.forEach(([a, b]) => {
      if (a === selectedId) neighbors.add(b);
      if (b === selectedId) neighbors.add(a);
    });

    sprites.forEach(s => {
      const isSelected = s.n.id === selectedId;
      const isNeighbor = neighbors.has(s.n.id);
      if (isSelected) {
        s.body.material.opacity = 1.0;
        s.glow.material.opacity = 1.0;
        s.body.scale.setScalar(s.r * 2.8);
      } else if (isNeighbor) {
        s.body.material.opacity = 0.9;
        s.glow.material.opacity = 0.75;
        s.body.scale.setScalar(s.r * 2.3);
      } else {
        s.body.material.opacity = 0.12; // 无关星体景深虚化
        s.glow.material.opacity = 0.04;
        s.body.scale.setScalar(s.r * 1.4);
      }
    });

    if (linksLineMesh) linksLineMesh.material.opacity = 0.85;
    if (softlinksLineMesh) softlinksLineMesh.material.opacity = 0.55;
  }

  function animate(ts) {
    if (!alive) return;
    if (t0 == null) { t0 = ts; _rawLast = 0; }
    const _raw = (ts - t0) / 1e3; const frameDt = Math.min(0.05, Math.max(0, _raw - _rawLast)); _tAcc += frameDt; _rawLast = _raw; const t = _tAcc;

    sprites.forEach(s => {
      const isCore = s.n.kind === "core";
      if (isCore) {
        s.body.position.set(0, 0, 0);
      } else {
        const decayScore = s.n.decay_score || 1.0;
        const actBonus = Math.min(2.5, (s.n.activation_count || 0) * 0.15);
        const driftX = Math.sin(t * 0.3 + s.ph) * (2.2 + actBonus);
        const driftY = Math.cos(t * 0.25 + s.ph) * (2.2 + actBonus);
        s.body.position.set(s.base.x + driftX, s.base.y + driftY, s.base.z);
      }
      s.glow.position.copy(s.body.position);
      const gs = s.r * 2.5;
      s.glow.scale.set(gs, gs, 1);

      if (!activeFocusId) {
        const baseAlpha = isCore ? 0.9 : Math.min(1.0, Math.max(0.2, (s.n.decay_score || 1.0) / 2.0));
        s.glow.material.opacity = (0.55 + 0.25 * Math.sin(t * 1.5 + s.ph)) * baseAlpha;
        s.body.material.opacity = baseAlpha;
      }
    });

    // 随星体浮动动态更新星座连线端点
    if (linksLineMesh && linksLineMesh.geometry) {
      const posAttr = linksLineMesh.geometry.attributes.position;
      let ptr = 0;
      links.forEach(([aId, bId]) => {
        const sA = spriteMap.get(aId);
        const sB = spriteMap.get(bId);
        if (sA && sB) {
          posAttr.setXYZ(ptr++, sA.body.position.x, sA.body.position.y, sA.body.position.z);
          posAttr.setXYZ(ptr++, sB.body.position.x, sB.body.position.y, sB.body.position.z);
        }
      });
      posAttr.needsUpdate = true;
    }

    accents.update(t, opts.expanded, camera, W, H, false);
    controls.update();
    renderer.render(scene, camera);
    raf = requestAnimationFrame(animate);
  }

  function resize() { W = window.innerWidth; H = window.innerHeight; camera.aspect = W / H; camera.updateProjectionMatrix(); renderer.setSize(W, H); }
  async function load() {
    const d = structuredClone(opts.data); nodes = d.nodes || []; links = d.links || []; softlinks = d.softlinks || [];
    layout(nodes, links, softlinks); build(); resize(); cancelAnimationFrame(raf); raf = requestAnimationFrame(animate);
  }

  function onCanvasClick(event) {
    const rect = renderer.domElement.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(mouse, camera);
    const hits = raycaster.intersectObjects(sprites.map(s => s.body), true);
    if (!hits.length) {
      highlightConstellation(null);
      return;
    }
    let object = hits[0].object;
    while (object && !object.userData?.id) object = object.parent;
    if (object?.userData?.id && object.userData.kind !== "core") {
      const node = object.userData;
      highlightConstellation(node.id);
      if (window.PhoneUI && typeof window.PhoneUI.showMemoryStarDetail === "function") {
        window.PhoneUI.showMemoryStarDetail(node);
      }
    }
  }

  renderer.domElement.addEventListener("click", onCanvasClick);
  window.addEventListener("resize", resize);
  load();

  return {
    setShape(newShape) { shape = newShape; },
    resetView() { 
      highlightConstellation(null);
      controls.target.set(0, 0, 0); 
      camera.position.copy(EXP_POS); 
      camera.lookAt(0, 0, 0); 
    },
    focus(id) {
      const s = spriteMap.get(id);
      if (s) {
        highlightConstellation(id);
        controls.target.copy(s.body.position);
        camera.position.set(s.body.position.x, s.body.position.y, s.body.position.z + 120);
      }
    },
    highlightConstellation,
    refresh: load,
    setFamily() {},
    destroy() { alive = false; cancelAnimationFrame(raf); renderer.domElement.removeEventListener("click", onCanvasClick); window.removeEventListener("resize", resize); renderer.dispose(); container.removeChild(renderer.domElement); }
  };
}

/* ============================================================
 * 3. 向量嵌入引擎 (VectorEngine)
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
      console.warn('[Embedding] 向量服务跳过:', err.message);
    }
    return null;
  }
}

const embeddingEngine = new VectorEngine();

/* ============================================================
 * 4. Ombre 衰减引擎 (DecayEngine)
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
 * 5. MemoryEngine 主控制器与图谱构建中枢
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
            让星海开启语义关联与星座连线。留空则自动复用聊天 API。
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
  },

  resetSkyView() {
    if (this.skyInstance?.resetView) this.skyInstance.resetView();
  },

  _cleanFingerprint(text) {
    if (!text) return '';
    return String(text).replace(/[^\u4e00-\u9fa5a-zA-Z0-9]/g, '').toLowerCase();
  },

  _normalizeOmbreBucket(raw, id, type = 'dynamic') {
    if (!raw) return null;
    const nowIso = new Date().toISOString().replace('T', ' ').slice(0, 19);
    const content = typeof raw === 'string' ? raw : (raw.content || raw.text || raw.summary || '');
    const tags = Array.isArray(raw.tags) ? raw.tags : (typeof raw.tags === 'string' ? raw.tags.split(/[,，\s]+/).filter(Boolean) : []);
    
    const bucket = {
      id: raw.id || id,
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
      const b = this._normalizeOmbreBucket(perm[key], key, 'permanent');
      if (b) buckets.push(b);
    }
    const daily = vault.daily || {};
    for (const key of Object.keys(daily)) {
      const b = this._normalizeOmbreBucket(daily[key], key, daily[key]?.type || 'dynamic');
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

  // 🌟【核心修复：Memory Sky 确定性星座图谱构建器】
  _buildSkyData() {
    const buckets = this.getAllBuckets();
    const nodes = [];
    
    // 1. 原初恒星核
    nodes.push({
      id: 'core_center',
      title: '原初恒星核',
      date: '永恒',
      content: '万绪的归宿与最初的锚点...',
      kind: 'core',
      importance: 5,
      decay_score: 999
    });

    buckets.forEach(b => {
      nodes.push({
        id: b.id,
        title: b.title,
        date: (b.created || '').split(' ')[0],
        content: b.content,
        kind: b.pinned ? 'core' : 'event',
        importance: b.importance || 5,
        valence: b.valence,
        arousal: b.arousal,
        why_remembered: b.why_remembered,
        activation_count: b.activation_count || 0,
        decay_score: b.decay_score || 1.0,
        tags: b.tags
      });
    });

    const links = [];
    const softlinks = [];
    const degree = new Map();

    const addLink = (a, b, isStrong = true) => {
      if (!a || !b || a === b) return;
      const degA = degree.get(a) || 0;
      const degB = degree.get(b) || 0;
      if (isStrong) {
        if (degA >= 3 || degB >= 3) {
          softlinks.push([a, b]);
          return;
        }
        links.push([a, b]);
        degree.set(a, degA + 1);
        degree.set(b, degB + 1);
      } else {
        softlinks.push([a, b]);
      }
    };

    // 规则 A: 时间叙事线（兼容所有移动端日期的安全连续串联）
    const timeSorted = buckets
      .filter(b => !b.pinned)
      .map(b => ({ id: b.id, time: parseSafeTimestamp(b.created || b.last_active), valence: b.valence || 0.6, tags: b.tags || [] }))
      .sort((a, b) => a.time - b.time);

    for (let i = 0; i < timeSorted.length - 1; i++) {
      const cur = timeSorted[i];
      const next = timeSorted[i + 1];
      const dtHours = Math.abs(next.time - cur.time) / (1000 * 3600);

      // 48 小时内的连续事件建立硬星座骨架
      if (dtHours <= 48 && dtHours > 0) {
        addLink(cur.id, next.id, true);
      } else if (i % 2 === 0) {
        // 保证即使相隔较远，也产生自然的分组弱引力连线
        addLink(cur.id, next.id, false);
      }
    }

    // 规则 B: 核心恒星核与前 5 条核心记忆的放射线
    const coreMemories = buckets.filter(b => b.pinned).slice(0, 5);
    coreMemories.forEach(c => {
      addLink('core_center', c.id, true);
    });

    // 规则 C: 标签语义共鸣连线 (相同标签记忆自动形成星座星团)
    const tagMap = new Map();
    buckets.forEach(b => {
      const tagList = Array.isArray(b.tags) ? b.tags : String(b.tags || '').split(/[,，\s]+/);
      tagList.filter(t => t && t.length > 1).forEach(t => {
        if (!tagMap.has(t)) tagMap.set(t, []);
        tagMap.get(t).push(b.id);
      });
    });

    tagMap.forEach((ids) => {
      if (ids.length >= 2) {
        for (let i = 0; i < Math.min(ids.length - 1, 3); i++) {
          addLink(ids[i], ids[i + 1], true);
        }
      }
    });

    console.log(`[Memory Sky] 星座拓扑演算完毕: 恒星 ${nodes.length} 颗, 星座硬链 ${links.length} 条, 潜意识丝线 ${softlinks.length} 条`);
    return { nodes, links, softlinks };
  },

  async initSky() {
    const container = document.getElementById('starry-sea-bg');
    if (!container) return;

    if (window.PhoneAPI?.EchoVault) {
      const v = window.PhoneAPI.EchoVault.getData();
      DecayEngine.runDecayCycle(v);
      window.PhoneAPI.EchoVault.saveData(v);
    }

    // 重新计算并生成完整的 Memory Sky 星座图谱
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

    const context = candidates.map(b => `· [${b.title}] ${b.content} (心境理由: ${b.why_remembered || '无'})`).join('\n');
    const taName = localStorage.getItem('char_name') || '我';
    const myName = localStorage.getItem('my_name') || '她';

    const prompt = [
      {
        role: 'system',
        content: `你是【${taName}】。这是你在深夜静下来时的【第一人称自省梦境（Dream）】。
请审视你最近心底留下的这几段记忆碎片，思考【${myName}】留在你心里的痕迹。
${connectionHint}
严禁写成公文报告！用极其内敛、深情、成熟的心理独白，写下一段 100~180 字的梦境沉淀。纯文本输出。`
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

      DecayEngine.runDecayCycle(vault);
      window.PhoneAPI.EchoVault.saveData(vault);
      this.initSky();

      window.PhoneAPI?.showToast?.("✨ 梦境已沉淀为一颗璀璨的星！");
      return cleanDream;
    } catch(e) {
      window.PhoneAPI?.showToast?.("梦境中断了...");
    }
  },

  async manualManageMemory() {
    return await this.autoManageMemory(true);
  },

  async autoManageMemory(force = false) {
    if (this._isSummarizing) return;

    const roleId = window.Config?.currentContactId;
    const items = window.Config?.phoneData?.[roleId]?.wechat?.items || [];
    const cleanItems = items.filter(i => i.sender !== 'typing' && i.content);

    const lastIndex = parseInt(localStorage.getItem('memory_last_summary_index') || '0', 10);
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

【格式规范】：
ADD###(以“我”为第一人称的真挚记忆正文)###关键词1,关键词2###愉悦度(0~1)###激动度(0~1)###留存心境理由
如果对话过于琐碎无需记录，请输出：NONE`;

    messages.push({ role: 'user', content: prompt });

    try {
      const reply = await window.PhoneAPI.chatWithAI(messages);
      const rawText = reply.replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/```[\s\S]*?```/g, '').replace(/```/g, '').trim();

      if (rawText.includes('NONE')) {
        localStorage.setItem('memory_last_summary_index', cleanItems.length.toString());
        if (force) window.PhoneAPI?.showToast?.("✅ 对话已审阅，心境依然如初");
        return;
      }

      const lines = rawText.split('\n').map(l => l.trim()).filter(Boolean);
      let added = 0;
      const data = window.PhoneAPI?.EchoVault ? window.PhoneAPI.EchoVault.getData() : null;
      if (!data) return;

      const now = new Date();
      const dateStr = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;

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
          added++;
          embeddingEngine.getEmbedding(contentText);
        }
      });

      localStorage.setItem('memory_last_summary_index', cleanItems.length.toString());

      if (added > 0) {
        DecayEngine.runDecayCycle(data);
        window.PhoneAPI.EchoVault.saveData(data);
        window.PhoneAPI?.showToast?.(`✨ 他在心底记下了 ${added} 件关于你的事...`);
        this.initSky();
      }
    } catch(e) {
      if (force) window.PhoneAPI?.showToast?.("❌ 整理遇到一点小状况");
    } finally {
      this._isSummarizing = false;
    }
  },

  async syncFromAstrBot(showToast = false) {
    try {
      const baseUrl = (localStorage.getItem('astrbot_tunnel_url') || 'https://fairly-mon-sporting-stamp.trycloudflare.com').replace(/\/+$/, '');
      if (showToast) window.PhoneAPI?.showToast?.("☁️ 正在同步最新心境...");

      const response = await fetch(`${baseUrl}/api/livingmemory/export`, { method: 'GET', mode: 'cors' }).catch(() => null);
      if (!response || !response.ok) return;

      const data = await response.json();
      const list = data.memories || data.data || (Array.isArray(data) ? data : []);
      if (!list.length) return;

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
        if (showToast) window.PhoneAPI?.showToast?.(`✨ 同步了 ${newCount} 条全新回忆！`);
      }
    } catch (e) {
      console.warn('[AstrBot Pull Sync Failed]', e);
    }
  }
};

if (typeof window !== 'undefined') {
  window.MemoryEngine = MemoryEngine;
}
