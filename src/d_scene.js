
// 組好的車 → 實際數值
function calc(bd) {
  const c = CH[bd.ch], d = DR[bd.dr], bt = BT[bd.bt];
  let w = c.w + d.w + bt.w, thrust = 0; const arm = { front: 1, back: 1, left: 1, right: 1, top: 1 }, wpn = [], spikes = {};
  for (const m of c.mounts) {
    const t = bd.m[m] || 'none', p = PT[t]; w += p.w;
    if (p.wpn) wpn.push({ t, m });
    if (t === 'armor') arm[m] *= .45;
    if (t === 'plow') arm[m] *= .5;
    if (t === 'spikes') spikes[m] = 1;
    if (t === 'thrust') thrust++;
  }
  const heavyK = clamp(1.25 - w / 220, .7, 1.1);   // 越重越慢
  return { w, mass: w * .45, hp: Math.round(100 * (c.hp || 1)), force: 15 * 38 * c.spd * d.spd * (1 + thrust * .15), vmax: 8.8 * c.spd * d.spd * heavyK * (1 + thrust * .1),
    turn: 4.4 * c.turn * d.turn * clamp(1.2 - w / 300, .75, 1), grip: d.grip, push: d.push, cap: bt.cap, reg: bt.reg, arm, wpn, spikes, thrust, noflip: c.noflip || 1 };
}
const clsOf = w => w <= CLS.light.cap ? 'light' : w <= CLS.mid.cap ? 'mid' : w <= CLS.heavy.cap ? 'heavy' : null;
function randomBuild(cap = 100) {
  for (let k = 0; k < 300; k++) {
    const ch = Object.keys(CH)[Math.floor(Math.random() * 4)], m = {};
    for (const mt of CH[ch].mounts) { const opts = Object.keys(PT).filter(p => PT[p].at.includes(mt)); m[mt] = Math.random() < .35 ? 'none' : opts[Math.floor(Math.random() * opts.length)]; }
    if (!['flipper', 'spinner', 'drum', 'plow'].includes(m.front)) m.front = ['flipper', 'spinner', 'drum', 'plow'][Math.floor(Math.random() * 4)];
    const bd = { ch, m, dr: Object.keys(DR)[Math.floor(Math.random() * 3)], bt: Math.random() < .5 ? 'small' : 'big' };
    const w = calc(bd).w; if (w <= cap && w > cap * .7) return bd;
  }
  return { ch: 'box', m: { front: 'spinner', back: 'armor' }, dr: 'wheel', bt: 'small' };
}

// ---------- 畫面 ----------
const cv = $('c');
const R = new THREE.WebGLRenderer({ canvas: cv, antialias: true });
R.setPixelRatio(Math.min(2, devicePixelRatio || 1)); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0b0f16); scene.fog = new THREE.Fog(0x0b0f16, 30, 60);
const cam = new THREE.PerspectiveCamera(42, 1, .1, 200);
function resize() { const w = innerWidth, h = innerHeight; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
scene.add(new THREE.HemisphereLight(0xbcd2ff, 0x1a1410, .55));
const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(-8, 18, 10); sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 50 }); scene.add(sun);
const M = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .55, metalness: .25 }, o));
const add = (geo, mat, x = 0, y = 0, z = 0, par = scene) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; par.add(m); return m; };
const tex = (fn, rep = 1) => { const t = document.createElement('canvas'); t.width = t.height = 512; fn(t.getContext('2d')); const x = new THREE.CanvasTexture(t); x.colorSpace = THREE.SRGBColorSpace; if (rep > 1) { x.wrapS = x.wrapT = THREE.RepeatWrapping; x.repeat.set(rep, rep); } return x; };

// ---------- 物理 ----------
const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -22, 0) });
world.broadphase = new CANNON.SAPBroadphase(world); world.allowSleep = false; world.solver.iterations = 12;
const mGround = new CANNON.Material('g'), mBot = new CANNON.Material('b');
// 地面摩擦設 0：物理引擎的摩擦太黏，改由輪胎抓地程式自己算
world.addContactMaterial(new CANNON.ContactMaterial(mGround, mBot, { friction: 0, restitution: .1 }));
world.addContactMaterial(new CANNON.ContactMaterial(mBot, mBot, { friction: .005, restitution: .25 }));
const box = (x, y, z, hx, hy, hz) => { const b = new CANNON.Body({ mass: 0, material: mGround }); b.addShape(new CANNON.Box(new CANNON.Vec3(hx, hy, hz))); b.position.set(x, y, z); return b; };

// ---------- 擂台（共用：圍牆、霓虹燈、觀眾席） ----------
const AX = 12, AZ = 9, A = AZ;   // 擂台半寬（橫的長方形：寬 24、深 18）
const rectT = t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(AX / AZ, 1); return t; };   // 地板花紋不要被拉長
{
  const wallM = M(0x3a4250, { metalness: .6 }), neonA = new THREE.MeshBasicMaterial({ color: 0x2fd4ff }), neonB = new THREE.MeshBasicMaterial({ color: 0xff3d8b });
  for (const [x, z, w, d, n] of [[0, -AZ - .3, AX * 2 + 1.2, .6, neonA], [0, AZ + .3, AX * 2 + 1.2, .6, neonA], [-AX - .3, 0, .6, AZ * 2, neonB], [AX + .3, 0, .6, AZ * 2, neonB]]) {
    add(new THREE.BoxGeometry(w, 1.1, d), wallM, x, .55, z); add(new THREE.BoxGeometry(w, .08, d + .02), n, x, 1.12, z);
  }
  const crowd = new THREE.MeshBasicMaterial({ color: 0x1b2230 });
  for (const [x, z, w, d] of [[0, -AZ - 3, AX * 2 + 8, 2], [0, AZ + 3, AX * 2 + 8, 2], [-AX - 3, 0, 2, AZ * 2 + 4], [AX + 3, 0, 2, AZ * 2 + 4]]) add(new THREE.BoxGeometry(w, 3, d), crowd, x, 1.2, z);
  for (let i = 0; i < 80; i++) { const a = Math.random() * Math.PI * 2, r = 2.4 + Math.random() * 1.2; add(new THREE.SphereGeometry(.08, 6, 6), new THREE.MeshBasicMaterial({ color: [0xffd23f, 0x2fd4ff, 0xff3d8b][i % 3] }), Math.cos(a) * (AX + r), 2.4 + Math.random() * .6, Math.sin(a) * (AZ + r)); }
  for (const [x, z, w, d] of [[0, -AZ - .3, AX + .6, .3], [0, AZ + .3, AX + .6, .3], [-AX - .3, 0, .3, AZ], [AX + .3, 0, .3, AZ]]) world.addBody(box(x, 6, z, w, 7, d));   // 看不見的高牆（牆頂在 13 格高）：車子被打得再高也飛不出去
}
const ARG = {}, ARB = {};   // 每張擂台的模型和地面

// 廢鐵場：鋼板地面、四角地刺、中央推板、場邊大鐵錘
const SP = [[-AX + 1.6, -AZ + 1.6], [AX - 1.6, -AZ + 1.6], [-AX + 1.6, AZ - 1.6], [AX - 1.6, AZ - 1.6]];
const HZ = { x: 0, z: -A + 2.4, r: 1.8 };
let plate, hzRing, hammer;
{
  const g = ARG.scrap = new THREE.Group(); scene.add(g);
  const t = tex(c => {
    c.fillStyle = '#2a3038'; c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) { c.fillStyle = (i + j) % 2 ? '#2f363f' : '#272d35'; c.fillRect(i * 57, j * 57, 56, 56); }
    c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 3; for (let i = 0; i <= 9; i++) { c.beginPath(); c.moveTo(i * 57, 0); c.lineTo(i * 57, 512); c.stroke(); c.beginPath(); c.moveTo(0, i * 57); c.lineTo(512, i * 57); c.stroke(); }
    for (let k = 0; k < 140; k++) { c.fillStyle = `rgba(255,255,255,${Math.random() * .05})`; c.fillRect(Math.random() * 512, Math.random() * 512, 2 + Math.random() * 30, 1); }
  });
  add(new THREE.BoxGeometry(AX * 2, .4, AZ * 2), M(0xffffff, { map: rectT(t), metalness: .5, roughness: .7 }), 0, -.2, 0, g);
  const spikeM = M(0xd8dde3, { metalness: .9, roughness: .3 });
  for (const [x, z] of SP) {
    add(new THREE.CylinderGeometry(1.6, 1.6, .06, 28), M(0x5a1418), x, .03, z, g);
    for (let i = 0; i < 11; i++) { const a = i * 2.4, r = i ? .55 + (i % 3) * .35 : 0; add(new THREE.ConeGeometry(.16, .7, 6), spikeM, x + Math.cos(a) * r, .35, z + Math.sin(a) * r, g); }
  }
  plate = add(new THREE.BoxGeometry(2.4, .12, 2.4), M(0xffd23f, { metalness: .4 }), 0, .02, 0, g);
  add(new THREE.BoxGeometry(2.5, .02, .25), M(0x16120a), 0, .09, 0, g); add(new THREE.BoxGeometry(.25, .02, 2.5), M(0x16120a), 0, .09, 0, g);
  hzRing = add(new THREE.CylinderGeometry(HZ.r, HZ.r, .04, 32), new THREE.MeshBasicMaterial({ color: 0xff4d5a, transparent: true, opacity: .25 }), HZ.x, .03, HZ.z, g);
  hammer = new THREE.Group(); hammer.position.set(HZ.x, 2.6, -A - .6); g.add(hammer);
  add(new THREE.BoxGeometry(.5, 4.2, .5), M(0x555c66), HZ.x, 1.2, -A - .6, g);
  add(new THREE.BoxGeometry(.25, .25, 3.1), M(0x777f8a), 0, 0, 1.6, hammer);
  add(new THREE.BoxGeometry(1.3, 1, 1), M(0x2a2e34, { metalness: .8 }), 0, 0, 3.1, hammer);
  ARB.scrap = [box(0, -.2, 0, AX, .2, AZ)];
}

// 熔爐場：黑鐵地面、邊緣熔岩溝、四個定時噴火口
const LV = 1.4;   // 熔岩溝寬度
const VENT = [[-5.5, 0, 0], [5.5, 0, 0], [0, -4.2, 1], [0, 4.2, 1]];   // x, z, 哪一組（兩組輪流噴）
const VR = 1.15;
const flames = [], ventGlow = [];
let lavaM;
{
  const g = ARG.forge = new THREE.Group(); scene.add(g);
  const t = tex(c => {
    c.fillStyle = '#1d1a19'; c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { c.fillStyle = (i * 3 + j) % 4 ? '#242120' : '#2b2624'; c.fillRect(i * 64 + 2, j * 64 + 2, 60, 60); }
    c.strokeStyle = 'rgba(255,110,30,.35)'; c.lineWidth = 2; for (let k = 0; k < 18; k++) { c.beginPath(); let x = Math.random() * 512, y = Math.random() * 512; c.moveTo(x, y); for (let s = 0; s < 4; s++) { x += (Math.random() - .5) * 60; y += (Math.random() - .5) * 60; c.lineTo(x, y); } c.stroke(); }
  });
  add(new THREE.BoxGeometry(AX * 2, .4, AZ * 2), M(0xffffff, { map: rectT(t), metalness: .6, roughness: .8 }), 0, -.2, 0, g);
  const lt = tex(c => { const gr = c.createLinearGradient(0, 0, 512, 512); gr.addColorStop(0, '#ff5a1a'); gr.addColorStop(.5, '#ffb02e'); gr.addColorStop(1, '#ff3d0a'); c.fillStyle = gr; c.fillRect(0, 0, 512, 512); for (let k = 0; k < 80; k++) { c.fillStyle = `rgba(80,10,0,${.2 + Math.random() * .4})`; c.beginPath(); c.arc(Math.random() * 512, Math.random() * 512, 6 + Math.random() * 26, 0, 7); c.fill(); } }, 3);
  lavaM = new THREE.MeshBasicMaterial({ map: lt });
  for (const [x, z, w, d] of [[0, -AZ + LV / 2, AX * 2, LV], [0, AZ - LV / 2, AX * 2, LV], [-AX + LV / 2, 0, LV, AZ * 2 - LV * 2], [AX - LV / 2, 0, LV, AZ * 2 - LV * 2]]) { const m = add(new THREE.BoxGeometry(w, .05, d), lavaM, x, .03, z, g); m.receiveShadow = false; }
  const edgeM = M(0x4a4038, { metalness: .5 });
  for (const [x, z, w, d] of [[0, -AZ + LV, AX * 2 - LV * 2 + .2, .12], [0, AZ - LV, AX * 2 - LV * 2 + .2, .12], [-AX + LV, 0, .12, AZ * 2 - LV * 2], [AX - LV, 0, .12, AZ * 2 - LV * 2]]) add(new THREE.BoxGeometry(w, .1, d), edgeM, x, .05, z, g);
  const fM = () => new THREE.MeshBasicMaterial({ color: 0xff8a1f, transparent: true, opacity: 0, depthWrite: false });
  for (const [x, z] of VENT) {
    add(new THREE.CylinderGeometry(VR, VR, .06, 24), M(0x111111, { metalness: .8 }), x, .03, z, g);
    for (let i = -2; i <= 2; i++) add(new THREE.BoxGeometry(VR * 1.6, .03, .08), M(0x3a3a3a, { metalness: .9 }), x, .07, z + i * .35, g);
    const gl = add(new THREE.CylinderGeometry(VR + .05, VR + .05, .02, 24), new THREE.MeshBasicMaterial({ color: 0xff4d00, transparent: true, opacity: 0 }), x, .08, z, g); ventGlow.push(gl);
    const f = new THREE.Group(); f.position.set(x, 0, z); g.add(f);
    const outer = add(new THREE.ConeGeometry(VR * .9, 3.2, 16, 1, true), fM(), 0, 1.6, 0, f); outer.rotation.x = Math.PI; outer.castShadow = false;
    const inner = add(new THREE.ConeGeometry(VR * .5, 2.4, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0, depthWrite: false }), 0, 1.2, 0, f); inner.rotation.x = Math.PI; inner.castShadow = false;
    f.userData = { outer, inner }; f.scale.set(1, .01, 1); flames.push(f);
  }
  ARB.forge = [box(0, -.2, 0, AX, .2, AZ)];
}

// 冰面場：冰地打滑、中間冰窟窿（掉下去直接輸）
const HOLE = 1.9;   // 冰窟窿半寬（方形）
{
  const g = ARG.ice = new THREE.Group(); scene.add(g);
  const t = tex(c => {
    const gr = c.createLinearGradient(0, 0, 512, 512); gr.addColorStop(0, '#cdeeff'); gr.addColorStop(1, '#9fd6f2'); c.fillStyle = gr; c.fillRect(0, 0, 512, 512);
    c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 1.5; for (let k = 0; k < 40; k++) { c.beginPath(); let x = Math.random() * 512, y = Math.random() * 512; c.moveTo(x, y); for (let s = 0; s < 3; s++) { x += (Math.random() - .5) * 120; y += (Math.random() - .5) * 120; c.lineTo(x, y); } c.stroke(); }
    for (let k = 0; k < 200; k++) { c.fillStyle = `rgba(255,255,255,${Math.random() * .35})`; c.fillRect(Math.random() * 512, Math.random() * 512, 3, 3); }
  });
  const iceM = M(0xffffff, { map: t, metalness: .1, roughness: .15 });
  const H = HOLE, ICE = [[0, (H + AZ) / 2, AX, (AZ - H) / 2], [0, -(H + AZ) / 2, AX, (AZ - H) / 2], [(H + AX) / 2, 0, (AX - H) / 2, H], [-(H + AX) / 2, 0, (AX - H) / 2, H]];
  for (const [x, z, hx, hz] of ICE) add(new THREE.BoxGeometry(hx * 2, .4, hz * 2), iceM, x, -.2, z, g);
  add(new THREE.BoxGeometry(H * 2, .1, H * 2), new THREE.MeshBasicMaterial({ color: 0x06202e }), 0, -2.2, 0, g);
  const rim = M(0xeefaff, { roughness: .2 });
  for (const [x, z, w, d] of [[0, -H, H * 2 + .24, .12], [0, H, H * 2 + .24, .12], [-H, 0, .12, H * 2], [H, 0, .12, H * 2]]) add(new THREE.BoxGeometry(w, .08, d), rim, x, .02, z, g);
  for (const [x, z] of [[-H, -H], [H, -H], [-H, H], [H, H]]) add(new THREE.ConeGeometry(.25, .5, 6), new THREE.MeshBasicMaterial({ color: 0xff4d5a }), x, .25, z, g);
  ARB.ice = ICE.map(([x, z, hx, hz]) => box(x, -.2, z, hx, .2, hz));
}
let curAr = null;
function setArena(k) {
  if (curAr === k) return;
  if (curAr) for (const b of ARB[curAr]) world.removeBody(b);
  for (const [n, g] of Object.entries(ARG)) g.visible = n === k;
  for (const b of ARB[k]) world.addBody(b);
  curAr = k;
}
setArena('scrap');
const GRIP = { scrap: 1, forge: 1, ice: .28 };
// 陷阱位置：給 AI 推人用
const HZPTS = { scrap: SP.concat([[HZ.x, HZ.z]]), forge: VENT.map(v => [v[0], v[1]]).concat([[0, -AZ + .6], [0, AZ - .6], [-AX + .6, 0], [AX - .6, 0]]), ice: [[0, 0]] };
const AVOID = { scrap: SP.map(p => [p[0], p[1], 3]).concat([[HZ.x, HZ.z, 2.4]]), forge: VENT.map(v => [v[0], v[1], 2]), ice: [[0, 0, 3.4]] };

// ---------- 機器人外觀（車庫預覽和比賽共用） ----------
const LOC = { front: (w, h, l) => [0, 0, l / 2], back: (w, h, l) => [0, 0, -l / 2], left: (w, h, l) => [w / 2, 0, 0], right: (w, h, l) => [-w / 2, 0, 0], top: (w, h, l) => [0, h / 2, 0] };
const ROT = { front: 0, back: Math.PI, left: Math.PI / 2, right: -Math.PI / 2, top: 0 };
const RB = (w, h, l, r) => new RoundedBoxGeometry(w, h, l, 3, Math.min(r, w / 2 - .001, h / 2 - .001, l / 2 - .001));
// 小細節（螺栓、條紋）不投影，省效能
const det = (geo, mat, x, y, z, par) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); par.add(m); return m; };
const MAT = {};
function mats() {
  if (MAT.dark) return MAT;
  Object.assign(MAT, {
    dark: M(0x262b33, { metalness: .45, roughness: .5 }), tire: M(0x15171b, { roughness: .95, metalness: 0 }),
    steel: M(0xe6eaef, { metalness: .55, roughness: .3 }), yel: M(0xffc928, { metalness: .3, roughness: .4 }),
    white: M(0xf4f6f8, { roughness: .5, metalness: .05 }), red: M(0xff3b3b, { roughness: .4, emissive: 0x551010 }),
    eye: new THREE.MeshBasicMaterial({ color: 0x7ff3ff }), bolt: M(0xb9c0c9, { metalness: .9, roughness: .3 }),
    armor: M(0x9aa5b4, { metalness: .55, roughness: .4 })
  });
  return MAT;
}
// 一排黃黑警示條（沿 x 方向）
function hazard(par, W, H, x, y, z, ry = 0) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; par.add(g);
  det(new THREE.BoxGeometry(W, H, .04), MAT.dark, 0, 0, 0, g);
  const n = Math.max(3, Math.round(W / .22)), sw = W / n;
  for (let i = 0; i < n; i += 2) det(new THREE.BoxGeometry(sw * .96, H * .86, .02), MAT.yel, -W / 2 + sw * (i + .5), 0, .025, g);
  return g;
}
function bolts(par, W, L, y, k = .4) { for (const sx of [-1, 1]) for (const sz of [-1, 1]) det(new THREE.CylinderGeometry(.035, .035, .03, 8), MAT.bolt, sx * W * k, y, sz * L * k, par); }
function makeVisual(bd, col) {
  const c = CH[bd.ch], [w, h, l] = c.sz, g = new THREE.Group(), parts = {}, X = mats();
  const paint = M(col || c.col, { metalness: .15, roughness: .4 });
  // 車身：圓角（約車身厚度 1/5），外形仍貼著物理方塊
  const body = add(RB(w, h, l, h * .2), paint, 0, 0, 0, g); g.userData.paint = body;
  const fr = bd.m.front || 'none';
  if (bd.ch === 'wedge' && !['plow', 'flipper', 'drum', 'spikes', 'armor'].includes(fr)) { const s = add(RB(w * .96, .08, .92, .03), paint, 0, -.02, l / 2 - .1, g); s.rotation.x = .38; det(new THREE.BoxGeometry(w * .96, .03, .05), X.steel, 0, -.02, .45, s); }
  // 頂蓋：深色面板 + 四角螺栓 + 兩條賽車白條紋
  const top = new THREE.Group(); top.position.y = h / 2; g.add(top);
  add(RB(w * .7, .07, l * .55, .03), X.dark, 0, .03, -.1, top); bolts(top, w * .7, l * .55, .075, .42);
  for (const sx of [-1, 1]) det(new THREE.BoxGeometry(w * .08, .012, l * .96), X.white, sx * w * .42, .004, 0, top);
  // 小眼睛面罩（前上方），讓車有玩具臉
  const vz = l / 2 - Math.min(.32, l * .16);
  det(RB(w * .46, .1, .14, .04), X.dark, 0, .04, vz, top);
  for (const sx of [-1, 1]) det(new THREE.SphereGeometry(.035, 10, 8), X.eye, sx * w * .12, .05, vz + .06, top);
  // 天線（後左角）
  det(new THREE.CylinderGeometry(.012, .012, .32, 6), X.dark, -w * .38, .16, -l * .4, top);
  det(new THREE.SphereGeometry(.045, 10, 8), X.red, -w * .38, .33, -l * .4, top);
  // 側面編號圓章
  for (const sx of [-1, 1]) { const d = det(new THREE.CylinderGeometry(h * .26, h * .26, .02, 18), X.white, sx * (w / 2 + .005), .02, -l * .08, g); d.rotation.z = Math.PI / 2; }
  // 後面：尾燈 + 警示條
  if (!c.mounts.includes('back') || !bd.m.back || bd.m.back === 'none') hazard(g, w * .7, h * .28, 0, -h * .1, -l / 2 - .02, Math.PI);
  for (const sx of [-1, 1]) det(new THREE.BoxGeometry(w * .14, h * .16, .03), X.red, sx * w * .38, h * .2, -l / 2 - .01, g);
  // 驅動
  if (bd.dr === 'track') for (const sx of [-1, 1]) {
    const tx = sx * (w / 2 + .15), ty = -h * .12, tl = l * .95, th = h * 1.05;
    add(RB(.3, th, tl, th * .45), X.tire, tx, ty, 0, g);
    for (let i = 0; i < 9; i++) det(new THREE.BoxGeometry(.32, .03, .06), X.dark, tx, ty + th / 2 + .005, -tl / 2 + tl * (i + .5) / 9, g);
    for (const zz of [-.34, 0, .34]) { const r = det(new THREE.CylinderGeometry(th * .28, th * .28, .04, 14), X.yel, tx + sx * .15, ty, zz * l, g); r.rotation.z = Math.PI / 2; }
  } else {
    const big = bd.dr === 'big', r = h * (big ? .78 : .62), tw = big ? .36 : .26, zs = c.wheels === 6 ? [-.36, 0, .36] : [-.3, .3];
    for (const sx of [-1, 1]) for (const zz of zs) {
      const wg = new THREE.Group(); wg.position.set(sx * (w / 2 + tw * .3), -h * .12 + (r - h * .62) * .5, zz * l); wg.rotation.z = Math.PI / 2; g.add(wg);
      add(new THREE.CylinderGeometry(r, r, tw, 20), X.tire, 0, 0, 0, wg);
      if (big) for (let i = 0; i < 10; i++) { const k = det(new THREE.BoxGeometry(.06, tw * 1.02, .08), X.tire, Math.cos(i * .628) * r, 0, Math.sin(i * .628) * r, wg); k.rotation.y = -i * .628; }
      const face = -sx; // 輪框朝外
      det(new THREE.CylinderGeometry(r * .58, r * .58, .03, 18), X.yel, 0, face * (tw / 2 + .01), 0, wg);
      det(new THREE.CylinderGeometry(r * .2, r * .2, .05, 10), X.dark, 0, face * (tw / 2 + .03), 0, wg);
    }
  }
  const ext = bd.dr === 'track' ? .32 : bd.dr === 'big' ? .31 : .23, wy = -h * .12, wH = bd.dr === 'big' ? h * 1.6 : h * 1.3;
  for (const m of c.mounts) {
    const t = bd.m[m] || 'none'; if (t === 'none') continue;
    const sd = m === 'left' || m === 'right', p = new THREE.Group(), [x, y, z] = LOC[m](w, h, l); p.position.set(x + (sd ? Math.sign(x) * ext : 0), y + (sd ? wy : 0), z); p.rotation.y = ROT[m]; g.add(p); parts[m] = p;
    if (t === 'flipper') {
      const f = new THREE.Group(); f.position.set(0, -h / 2 + .05, 0); p.add(f);
      add(RB(w * .96, .08, 1, .03), X.steel, 0, 0, .45, f); det(new THREE.BoxGeometry(w * .96, .1, .12), X.yel, 0, .01, .92, f);
      f.rotation.x = .28; p.userData.f = f;
    }
    if (t === 'spinner') {
      add(RB(.26, .12, .5, .04), X.dark, 0, h / 2 + .02, 0, p);
      const s = new THREE.Group(); s.position.set(0, h / 2 + .15, .25); p.add(s);
      add(new THREE.CylinderGeometry(.11, .13, .2, 14), X.dark, 0, -.08, 0, s); det(new THREE.CylinderGeometry(.14, .14, .05, 14), X.yel, 0, .045, 0, s);
      p.userData.bl = add(RB(1.4, .07, .24, .03), X.steel.clone(), 0, 0, 0, s);
      for (const sx of [-1, 1]) det(new THREE.BoxGeometry(.16, .08, .25), X.red, sx * .62, 0, 0, s);
      p.userData.s = s;
    }
    if (t === 'drum') {
      const s = add(new THREE.CylinderGeometry(.28, .28, w * .9, 18), X.steel, 0, -.02, .35, p); s.rotation.z = Math.PI / 2;
      for (const sy of [-1, 1]) det(new THREE.CylinderGeometry(.3, .3, .05, 18), X.yel, 0, sy * w * .45, 0, s);
      for (let i = 0; i < 3; i++) add(new THREE.BoxGeometry(.14, w * .78, .14), X.dark, Math.cos(i * 2.1) * .3, 0, Math.sin(i * 2.1) * .3, s).rotation.y = -i * 2.1;
      p.userData.s = s;
    }
    if (t === 'hammer') {
      const a = new THREE.Group(); a.position.set(0, .1, .15); p.add(a);
      det(new THREE.CylinderGeometry(.12, .12, .2, 12), X.yel, 0, 0, 0, a).rotation.z = Math.PI / 2;
      const L = 2.15; add(RB(.15, .15, L, .05), X.dark, 0, 0, L / 2, a); det(new THREE.BoxGeometry(.18, .18, .1), X.yel, 0, 0, L * .5, a);
      add(RB(.6, .44, .44, .09), X.steel, 0, 0, L, a); det(new THREE.BoxGeometry(.62, .11, .46), X.yel, 0, 0, L, a);
      a.rotation.x = -1.35; p.userData.a = a; p.userData.hs = Math.asin(clamp((h / 2 + .08 - .12) / L, 0, .5));   // 砸下去的角度：錘頭剛好落在對手車頂高度
    }
    if (t === 'plow') {
      // 推土機鏟：有厚度的弧形鏟面（下緣、上緣往前，中間凹進去）+ 刀口 + 兩支推臂 + 兩支油壓桿
      const W = w * 1.18, bot = -h / 2 + .03, top = h * .72, a0 = -50 * Math.PI / 180, a1 = 58 * Math.PI / 180;
      const R = (top - bot) / (Math.sin(a1) - Math.sin(a0)), yc = bot - R * Math.sin(a0), zc = .26 + R, T = .07, N = 14;
      const sh = new THREE.Shape(), pt = (a, r) => [zc - r * Math.cos(a), yc + r * Math.sin(a)];
      for (let i = 0; i <= N; i++) { const [u, v] = pt(a0 + (a1 - a0) * i / N, R); i ? sh.lineTo(u, v) : sh.moveTo(u, v); }
      for (let i = N; i >= 0; i--) { const [u, v] = pt(a0 + (a1 - a0) * i / N, R + T); sh.lineTo(u, v); }
      const geo = new THREE.ExtrudeGeometry(sh, { depth: W, bevelEnabled: true, bevelThickness: .02, bevelSize: .015, bevelSegments: 2 }); geo.translate(0, 0, -W / 2);
      const blade = add(geo, M(0xffc928, { metalness: .35, roughness: .4 }), 0, 0, 0, p); blade.rotation.y = -Math.PI / 2;
      const [ez, ey] = pt(a0, R);
      add(new THREE.BoxGeometry(W * 1.01, .05, .16), X.steel, 0, ey + .01, ez + .02, p);          // 下緣刀口
      const [tz, ty] = pt(a1, R); det(new THREE.BoxGeometry(W * 1.01, .05, .08), X.dark, 0, ty, tz - .02, p); // 上緣
      for (const sx of [-1, 1]) {
        add(RB(.12, .12, .62, .03), X.dark, sx * w * .36, -h * .2, -.05, p);                      // 推臂
        const ya = h / 2 - .02, yb = h * .35, z0 = -.25, z1 = .24, len = Math.hypot(z1 - z0, yb - ya), ang = Math.atan2(z1 - z0, yb - ya);
        const cyl = new THREE.Group(); cyl.position.set(sx * w * .22, ya, z0); cyl.rotation.x = ang; p.add(cyl);   // 油壓桿
        det(new THREE.CylinderGeometry(.05, .05, len * .55, 10), X.dark, 0, len * .27, 0, cyl);
        det(new THREE.CylinderGeometry(.028, .028, len * .5, 8), X.steel, 0, len * .72, 0, cyl);
      }
    }
    if (t === 'spikes') {
      const W = m === 'front' || m === 'back' ? w : l;
      const SH = sd ? wH : h * .7; add(RB(W * .9, SH, .08, .03), X.dark, 0, 0, .04, p);
      for (let i = 0; i < 5; i++) { det(new THREE.CylinderGeometry(.09, .09, .05, 10), X.yel, (i - 2) * W * .18, 0, .1, p).rotation.x = Math.PI / 2; add(new THREE.ConeGeometry(.07, .3, 8), X.steel, (i - 2) * W * .18, 0, .25, p).rotation.x = Math.PI / 2; }
    }
    if (t === 'armor') {
      if (m === 'top') { add(RB(w * .92, .1, l * .8, .04), X.armor, 0, .06, 0, p); bolts(p, w * .92, l * .8, .115, .44); }
      else { const W = sd ? l * 1.02 : w, AH = sd ? wH : h * .95, q = new THREE.Group(); q.position.z = .07; p.add(q); add(RB(W * .95, AH, .12, .04), X.armor, 0, 0, 0, q); const bg = new THREE.Group(); bg.rotation.x = Math.PI / 2; bg.position.z = .065; q.add(bg); bolts(bg, W * .95, AH, 0, .4); }
    }
    if (t === 'thrust') {
      add(new THREE.CylinderGeometry(.16, .2, .5, 14), X.dark, 0, .05, .2, p).rotation.x = Math.PI / 2;
      det(new THREE.TorusGeometry(.19, .03, 8, 16), M(0xff8a1f, { metalness: .5 }), 0, .05, .45, p);
      p.userData.fl = add(new THREE.ConeGeometry(.14, .45, 12), new THREE.MeshBasicMaterial({ color: 0x2fd4ff, transparent: true, opacity: 0 }), 0, .05, .6, p); p.userData.fl.rotation.x = Math.PI / 2;
    }
  }
  g.userData.parts = parts; return g;
}

// ---------- 比賽用的機器人 ----------
// opt：hp 車身血量比例、php 各掛點零件血量比例、col 塗裝色
function makeBot(bd, side, name, opt = {}) {
  const S = calc(bd), c = CH[bd.ch], [w, h, l] = c.sz;
  const body = new CANNON.Body({ mass: S.mass, material: mBot, linearDamping: .05, angularDamping: .35 });
  body.addShape(new CANNON.Box(new CANNON.Vec3(w / 2, h / 2, l / 2)));
  const sx = side ? 6 : -6, sz = side ? -2 : 2; body.position.set(sx, h / 2 + .15, sz); body.quaternion.setFromEuler(0, Math.atan2(-sx * 2, -sz * 2), 0);   // 左右兩邊出發、面對對手
  world.addBody(body);
  const g = makeVisual(bd, opt.col); scene.add(g);
  const parts = {};
  for (const m of c.mounts) { const t = bd.m[m]; if (!t || t === 'none') continue; const mhp = PHP(t); parts[m] = { t, mhp, hp: mhp * (opt.php && opt.php[m] != null ? opt.php[m] : 1), dead: 0 }; }
  const mhp = S.hp;
  return { bd, S, c, body, g, side, name, parts, mainM: S.wpn.length ? S.wpn[0].m : null, rev: false, hp: mhp * (opt.hp != null ? opt.hp : 1), mhp, en: S.cap, cdD: 0, boost: 0, flipT: 0, dmgOut: 0, hits: 0, hurtT: 0, stun: 0, spikeCd: 0, lavaCd: 0, flameCd: 0, alive: true,
    flips: 0, wasFlip: 0, everFlip: 0, lost: 0, hz: { spike: 0, hammer: 0, plate: 0, flame: 0, lava: 0 }, hazIn: 0,
    wpn: S.wpn.map(x => ({ ...x, cd: 0, spin: 0, part: g.userData.parts[x.m] })) };
}
const fwd = b => b.quaternion.vmult(new CANNON.Vec3(0, 0, 1));
const upv = b => b.quaternion.vmult(new CANNON.Vec3(0, 1, 0));
// 對手在我某個方向的範圍內嗎（dir：掛點方向；z0~z1 前後距離、wx 左右寬度）
function zone(b, o, m, z0, z1, wx) {
  const B = b.body, d = o.body.position.vsub(B.position), f = fwd(B), r = new CANNON.Vec3(f.z, 0, -f.x);
  const [dx, dz] = DIR[m === 'top' ? 'front' : m], ax = { x: f.x * dz + r.x * dx, z: f.z * dz + r.z * dx }, px = { x: -ax.z, z: ax.x };
  const lz = d.x * ax.x + d.z * ax.z, lx = d.x * px.x + d.z * px.z;
  return lz > z0 && lz < z1 && Math.abs(lx) < wx && Math.abs(d.y) < 1.4;
}
// 從哪一面被打
function sideOf(b, fromPos) {
  const B = b.body, d = fromPos.vsub(B.position), f = fwd(B), r = new CANNON.Vec3(f.z, 0, -f.x);
  const lz = d.x * f.x + d.z * f.z, lx = d.x * r.x + d.z * r.z;
  return Math.abs(lz) > Math.abs(lx) ? (lz > 0 ? 'front' : 'back') : (lx > 0 ? 'left' : 'right');
}
const axisOf = (b, m) => { const f = fwd(b.body), r = new CANNON.Vec3(f.z, 0, -f.x), [dx, dz] = DIR[m === 'top' ? 'front' : m]; return new CANNON.Vec3(f.x * dz + r.x * dx, 0, f.z * dz + r.z * dx); };
// ---------- 火花、殘骸、晃動、解說 ----------
const sparks = [], debris = [];
const sparkGeo = new THREE.BoxGeometry(.07, .07, .07);
function spark(p, n = 14, col = 0xffd23f, sp = 7) { for (let i = 0; i < n; i++) { const m = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color: col })); m.position.copy(p); scene.add(m); sparks.push({ m, v: new THREE.Vector3((Math.random() - .5) * sp, Math.random() * sp * .8, (Math.random() - .5) * sp), t: .5 + Math.random() * .4 }); } }
let shakeA = 0, punchT = 0, punchCd = 0; const punchP = new THREE.Vector3();
// 大事件（武器打中、零件被打飛、機關）時：鏡頭短暫拉近到兩台車中間
const shake = a => { shakeA = Math.max(shakeA, a); if (a >= .35 && punchCd <= 0 && state === 'play' && bots.length > 1) { const p0 = bots[0].body.position, p1 = bots[1].body.position; punchP.set((p0.x + p1.x) / 2, 0, (p0.z + p1.z) / 2); punchT = .9; punchCd = 1.6; } };
let sayT = 0; function say(t) { $('say').textContent = t; $('say').style.opacity = 1; sayT = 1.4; }
