
// ---------- 輸入 ----------
const inp = { x: 0, y: 0, w: 0, v: 0, d: 0, s: 0 }, keys = {};
addEventListener('keydown', e => { keys[e.key.toLowerCase()] = 1; });
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = 0; });
let jid = null, jx0 = 0, jy0 = 0; const stick = $('stick'), knob = $('knob');
$('joy').addEventListener('pointerdown', e => { jid = e.pointerId; jx0 = e.clientX; jy0 = e.clientY; const r = $('joy').getBoundingClientRect(); stick.style.display = 'block'; stick.style.left = (jx0 - r.left - 60) + 'px'; stick.style.top = (jy0 - r.top - 60) + 'px'; $('joy').setPointerCapture(jid); });
$('joy').addEventListener('pointermove', e => { if (e.pointerId !== jid) return; let dx = e.clientX - jx0, dy = e.clientY - jy0; const L = Math.hypot(dx, dy), m = 50; if (L > m) { dx *= m / L; dy *= m / L; } inp.x = dx / m; inp.y = dy / m; knob.style.left = (35 + dx) + 'px'; knob.style.top = (35 + dy) + 'px'; });
const jend = e => { if (e.pointerId !== jid) return; jid = null; inp.x = inp.y = 0; stick.style.display = 'none'; knob.style.left = knob.style.top = '35px'; };
$('joy').addEventListener('pointerup', jend); $('joy').addEventListener('pointercancel', jend);
for (const [id, k] of [['bW', 'w'], ['bV', 'v'], ['bD', 'd'], ['bS', 's']]) { const b = $(id); b.addEventListener('pointerdown', e => { inp[k] = 1; b.classList.add('on'); b.setPointerCapture(e.pointerId); }); const up = () => { inp[k] = 0; b.classList.remove('on'); }; b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); }
function readPlayer() {
  let x = inp.x, y = inp.y;
  const kx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0), ky = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0);
  if (kx || ky) { const L = Math.hypot(kx, ky); x = kx / L; y = ky / L; }
  return { x, y, w: inp.w || keys.j, v: inp.v || keys.u, d: inp.d || keys.k, s: inp.s || keys.l || keys.shift };
}
// 換頭：點一下，車尾變成開車的方向（後面的武器就能拿來攻擊）
function setRev(b, on) { b.rev = on; $('bR').classList.toggle('on2', on); $('bR').innerHTML = on ? '<span>倒車中<small>點我換回</small></span>' : '換頭'; if (state === 'play' || state === 'count') AU.play('click'); }
$('bR').addEventListener('pointerdown', e => { e.preventDefault(); const p = bots[0]; if (p && p.side === 0 && MX && MX.kind !== 'tut') setRev(p, !p.rev); });
addEventListener('keydown', e => { if (e.key.toLowerCase() === 'r' && bots[0] && !e.repeat) setRev(bots[0], !bots[0].rev); });
// 武器鍵：主武器（第一把）一顆、其他武器共用副武器鍵；按鈕上顯示武器名稱
function setBtns(b) {
  const ws = b.wpn, main = ws.find(w => w.m === b.mainM), subs = ws.filter(w => w.m !== b.mainM);
  $('bW').innerHTML = main ? `<span>${PT[main.t].n}<small>主武器</small></span>` : (ws.length ? '武器' : '<span>沒武器</span>');
  $('bW').classList.toggle('off', !main);
  $('bV').hidden = !subs.length; if (subs.length) $('bV').innerHTML = `<span>${subs.map(w => PT[w.t].n).join('<br>')}<small>副武器</small></span>`;
}

// ---------- 比賽狀態 ----------
let bots = [], T = 0, state = 'menu', haz = {}, slow = 0, endWhy = '', winner = null, simT = 0, lastBang = -1, MX = null, introT = 0, cdT = 0, cdN = 0, judgeT = 0, koBot = null, tutS = 0, tutK = 0;
// 傷害數字：在 3D 位置上跳出文字，往上飄、淡出
const pops = [];
function popNum(pos, txt, cls) { if (!pos) return; const e = document.createElement('div'); e.className = 'pn ' + cls; e.textContent = txt; $('fx').appendChild(e); pops.push({ e, p: new THREE.Vector3(pos.x, pos.y + .9, pos.z), t: 0, dx: (Math.random() - .5) * .8 }); if (pops.length > 14) { const o = pops.shift(); o.e.remove(); } }
function popUI(dt) {
  const v = new THREE.Vector3();
  for (let i = pops.length - 1; i >= 0; i--) { const q = pops[i]; q.t += dt; q.p.y += dt * 1.6; q.p.x += q.dx * dt; v.copy(q.p).project(cam);
    q.e.style.left = ((v.x + 1) / 2 * innerWidth) + 'px'; q.e.style.top = ((1 - v.y) / 2 * innerHeight) + 'px'; q.e.style.opacity = q.t < .9 ? 1 : Math.max(0, 1 - (q.t - .9) / .4); q.e.style.transform = `translate(-50%,-50%) scale(${q.t < .12 ? 1.6 - q.t * 5 : 1})`;
    if (q.t > 1.3) { q.e.remove(); pops.splice(i, 1); } }
}
// 對手說話：白色對話框在對手血條下面，5 秒內最多一句（快輸了那句一定會說）
let sayCd = -9, bubTo = 0;
function oppSay(k, force) {
  if (!MX || !MX.o || MX.kind === 'prac' || MX.kind === 'tut' || state !== 'play') return;
  const L = TAUNT[MX.o] && TAUNT[MX.o][k]; if (!L || !L.length) return;
  if (!force && simT - sayCd < 5) return; sayCd = simT;
  const e = $('bub'); e.textContent = L[Math.floor(Math.random() * L.length)]; e.hidden = false; e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop');
  clearTimeout(bubTo); bubTo = setTimeout(() => { e.hidden = true; }, 2300);
}
function clearPops() { $('bub').hidden = true; for (const q of pops) q.e.remove(); pops.length = 0; }
function clearBots() { clearPops(); AU.stopLoops(); for (const b of bots) { world.removeBody(b.body); scene.remove(b.g); } bots = []; for (const d of debris) scene.remove(d.m); debris.length = 0; }

// 傷害：先看從哪一面被打，那一面有零件就由零件先吃一部分
const blame = b => b.lastBy && simT - b.lastByT < 3 ? b.lastBy : null;   // 陷阱傷害：3 秒內碰過他的對手算分
function damage(b, n, by, why, from, top) {
  if (!b.alive || state !== 'play') return;
  if (MX.kind === 'tut' && b.side === 0) return;   // 教學戰：你不會受傷
  const s = top ? 'top' : from ? sideOf(b, from) : null;
  const p = s && b.parts[s] && !b.parts[s].dead ? b.parts[s] : null;
  let body = n;
  if (p) {
    const k = p.t === 'armor' ? [.85, .4] : p.t === 'plow' ? [.6, .45] : [.6, .8];
    p.hp -= n * k[0]; body = n * k[1];
    if (p.hp <= 0) breakPart(b, s);
  }
  body = Math.max(1, Math.round(body));
  if (MX.kind !== 'tut' || b.side) { const crit = n >= 18 && by, me = b.side === 0 ? ' me' : ''; popNum(b.body.position, (crit ? '爆擊！' : '') + (p ? PT[p.t].n + ' ' : '') + '−' + Math.round(n), (crit ? 'crit' : p ? 'part' : '') + me); }
  if (by && by.side === 0) by.maxHit = Math.max(by.maxHit || 0, Math.round(n));
  if (b.side === 0 && by && n >= 10) oppSay('hit'); else if (b.side === 1 && by && n >= 12) oppSay('hurt');
  b.hp = Math.max(0, b.hp - body); b.hurtT = .15;
  if (b.side === 1 && !b.saidLow && b.hp > 0 && b.hp / b.mhp < .35) { b.saidLow = 1; oppSay('low', true); } if (by) { by.dmgOut += body; by.hits++; b.lastBy = by; b.lastByT = simT; }
  if (b.hp <= 0) ko(b, why || '被打到不能動了！');
}
// 零件被打爛：從車上掉下來、冒煙，武器失效
function breakPart(b, m) {
  const p = b.parts[m]; if (p.dead) return; p.dead = 1; p.hp = 0; b.lost++;
  const vis = b.g.userData.parts[m];
  popNum(vis ? vis.getWorldPosition(new THREE.Vector3()) : b.body.position, '打爛 ' + PT[p.t].n + '！', 'brk' + (b.side === 0 ? ' me' : ''));
  if (vis) {
    scene.attach(vis); delete b.g.userData.parts[m];
    const out = axisOf(b, m);
    debris.push({ m: vis, v: new THREE.Vector3(out.x * 4 + (Math.random() - .5) * 2, 5 + Math.random() * 2, out.z * 4 + (Math.random() - .5) * 2), w: new THREE.Vector3(Math.random() * 8 - 4, Math.random() * 8 - 4, Math.random() * 8 - 4), t: 3.5 });
    spark(vis.getWorldPosition(new THREE.Vector3()), 22, 0xffffff, 8); spark(vis.getWorldPosition(new THREE.Vector3()), 10, 0x777777, 3);
  }
  for (const w of b.wpn) if (w.m === m && w.snd) w.snd.stop();
  b.wpn = b.wpn.filter(w => w.m !== m);
  if (p.t === 'spikes') delete b.S.spikes[m];
  if (p.t === 'thrust') b.S.thrust = Math.max(0, b.S.thrust - 1);
  if (b.side === 1) oppSay('hurt', true);
  const isW = PT[p.t].wpn;
  say(b.side ? (isW ? '打爛對手的武器！' : '打爛對手的' + PT[p.t].n + '！') : '你的' + PT[p.t].n + '被打爛了！');
  shake(.5); AU.play('crunch');
  if (b.side === 0) setBtns(b);
}
function ko(b, why) { if (state !== 'play') return; b.alive = false; winner = bots.find(x => x !== b); endWhy = why; state = 'ko'; slow = 1.6; koBot = b; AU.play('ko'); $('say').style.opacity = 0; banner(b.pit ? '掉下去了！' : MX.kind === 'tut' || b.side ? '擊倒！' : '被擊倒了…', b.side || MX.kind === 'tut' ? 'var(--a)' : 'var(--r)'); }
// 畫面中間的大字（倒數、擊倒、時間到）
function banner(t, col = 'var(--a)', small) { const e = $('ban'); e.innerHTML = t + (small ? `<small>${small}</small>` : ''); e.style.color = col; e.hidden = false; e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); }

// 駕駛：搖桿方向 = 畫面方向；車子自己轉過去再往前開
function drive(b, c, dt) {
  const B = b.body, S = b.S, f0 = fwd(B), f = b.rev ? new CANNON.Vec3(-f0.x, -f0.y, -f0.z) : f0, u = upv(B), h = b.c.sz[1], G = GRIP[curAr];
  const grounded = u.y > .55 && B.position.y < h / 2 + .45 && B.position.y > -.3 && b.stun <= 0;
  const drift = c.s && b.en > 2;
  if (drift) b.en -= 22 * dt;
  if (drift && b.side === 0 && Math.hypot(B.velocity.x, B.velocity.z) > 4) AU.play('skid');
  const mag = Math.min(1, Math.hypot(c.x, c.y));
  if (grounded) {
    const yaw = Math.atan2(f.x, f.z); let wv = 0;
    if (mag > .15) {
      const want = Math.atan2(c.x, c.y), diff = ang(want - yaw), tr = S.turn * (drift ? 1.7 : 1);
      wv = clamp(diff * 7, -tr, tr);
      const push = S.force * mag * Math.max(0, Math.cos(diff)) * (drift ? .6 : 1) * (B.mass / 38) ** .35 * (G < 1 ? .7 : 1);
      B.applyForce(new CANNON.Vec3(f.x * push, 0, f.z * push));
    }
    B.angularVelocity.y += (wv - B.angularVelocity.y) * Math.min(1, dt * 12 * (G < 1 ? .5 : 1));
    const v = B.velocity, vf = v.x * f.x + v.z * f.z, lx = v.x - f.x * vf, lz = v.z - f.z * vf, k = Math.min(1, dt * 9 * S.grip * G * (drift ? .12 : 1));
    v.x -= lx * k; v.z -= lz * k;   // 輪胎抓地：吃掉側滑（冰面抓不住）
    if (mag < .15) { const br = Math.min(1, dt * 2.5 * G); v.x *= 1 - br; v.z *= 1 - br; }
    const hv = Math.hypot(v.x, v.z), mx = b.boost > 0 ? 17 : S.vmax;
    if (hv > mx) { v.x *= mx / hv; v.z *= mx / hv; }
  }
  for (const p of Object.values(b.g.userData.parts)) if (p.userData.fl) p.userData.fl.material.opacity = b.boost > 0 ? .9 : mag > .5 ? .35 : 0;
  if (c.d && b.cdD <= 0 && b.en >= 30 && grounded) {
    const k = 11 * (1 + b.S.thrust * .4) * (b.parts.front && !b.parts.front.dead && b.parts.front.t === 'plow' ? 1.25 : 1);
    b.en -= 30; b.cdD = .8; b.boost = .35; AU.play('dash'); b.dashes = (b.dashes || 0) + 1; B.velocity.x += f.x * k; B.velocity.z += f.z * k; spark(new THREE.Vector3(B.position.x - f.x, .2, B.position.z - f.z), 8, 0x2fd4ff, 4);
  }
  return grounded;
}

// 武器：按武器鍵，全部武器一起發動（各自冷卻）；旋轉類一直在轉，按住會加速
// 武器打得到多遠：從車子中心算起 = 自己半個車身 + 武器伸出去的長度 + 對手半個車身（鏟子、刀片是畫面上看得到的長度）
const reach = (b, o, m, r) => (m === 'left' || m === 'right' ? b.c.sz[0] : b.c.sz[2]) / 2 + r + Math.max(o.c.sz[0], o.c.sz[2]) / 2;
function weapons(b, o, c, dt) {
  const B = b.body, up = upv(B), O = o.body, oh = Math.max(o.c.sz[0], o.c.sz[2]) / 2;
  for (const w of b.wpn) {
    const fire = w.m === b.mainM ? c.w : c.v;   // 主武器聽主武器鍵，其他聽副武器鍵
    w.cd -= dt; const P = w.part, ax = axisOf(b, w.m), mid = () => new THREE.Vector3((B.position.x + O.position.x) / 2, .55, (B.position.z + O.position.z) / 2);
    if (w.t === 'flipper') {
      const f = P.userData.f; f.rotation.x += ((w.cd > .9 ? -1.1 : .28) - f.rotation.x) * Math.min(1, dt * 18);
      if (fire && w.cd <= 0 && b.en >= 22) {
        b.en -= 22; w.cd = 1.2; f.rotation.x = -1.1; AU.play('flip');
        if (up.y < .3) { B.velocity.y += 7; B.angularVelocity.x += 7; B.angularVelocity.z += 4; say(b.side ? '對手自己翻回來了' : '自己翻回來！'); continue; }   // 翻倒時：用鏟子把自己撐回來
        if (inRange(b, o, w)) {
          const r = new CANNON.Vec3(ax.z, 0, -ax.x), nf = o.S.noflip;
          O.velocity.y += 11 * nf; O.velocity.x += ax.x * 3.5; O.velocity.z += ax.z * 3.5; O.angularVelocity.x += r.x * 9 * nf; O.angularVelocity.z += r.z * 9 * nf;
          b.wh = (b.wh || 0) + 1; damage(o, 7, b, null, B.position); AU.play('clang', .6); spark(mid(), 18); shake(.35); say(o.S.noflip < 1 ? '長車身很難翻！' : '鏟飛！');
        }
      }
    }
    if (w.t === 'spinner' || w.t === 'drum') {
      const boost = fire && b.en > 1; if (boost) b.en -= 18 * dt;
      w.spin = Math.min(boost ? 1.25 : 1, w.spin + dt * (boost ? .9 : .45));
      if (w.t === 'spinner') { P.userData.s.rotation.y += w.spin * 40 * dt; P.userData.bl.material.color.setHex(w.spin > .7 ? 0xffffff : 0x9aa3ad); }
      else P.userData.s.rotation.x += w.spin * 35 * dt;
      if (w.cd <= 0 && w.spin > .35 && inRange(b, o, w)) {
        const d = O.position.vsub(B.position); d.y = 0; d.normalize();
        b.wh = (b.wh || 0) + 1;
        if (w.t === 'spinner') { const pw = 6 + w.spin * 13; O.velocity.x += d.x * pw; O.velocity.z += d.z * pw; O.velocity.y += 3 + w.spin * 3; O.angularVelocity.y += 9 * (Math.random() < .5 ? -1 : 1); B.velocity.x -= d.x * pw * .45; B.velocity.z -= d.z * pw * .45; damage(o, 5 + w.spin * 15, b, null, B.position); }
        else { O.velocity.y += (7 + w.spin * 6) * o.S.noflip; O.velocity.x += d.x * 3; O.velocity.z += d.z * 3; const r = new CANNON.Vec3(ax.z, 0, -ax.x); O.angularVelocity.x += r.x * 6; O.angularVelocity.z += r.z * 6; B.velocity.x -= d.x * 3; B.velocity.z -= d.z * 3; damage(o, 4 + w.spin * 11, b, null, B.position); }
        spark(mid(), 26, 0xffe27a, 9); shake(.5); AU.play('clang', .6 + w.spin * .35); if (w.spin > .9) say(w.t === 'drum' ? '拋飛！' : '重擊！');
        w.spin = .15; w.cd = .35;
      }
    }
    if (w.t === 'hammer') {
      const a = P.userData.a; const down = w.cd > 1.45; a.rotation.x += ((down ? P.userData.hs : -1.35) - a.rotation.x) * Math.min(1, dt * (down ? 30 : 4));
      if (fire && w.cd <= 0 && b.en >= 20) {
        b.en -= 20; w.cd = 1.8; a.rotation.x = P.userData.hs; AU.play('swing');
        if (inRange(b, o, w)) { b.wh = (b.wh || 0) + 1; damage(o, 15, b, null, null, true); O.velocity.y -= 5; o.stun = .5; AU.play('thud'); spark(new THREE.Vector3(O.position.x, .9, O.position.z), 20, 0xffffff, 7); shake(.45); say('重錘砸中！'); }
      }
    }
  }
}

// 這把武器現在打不打得到（出手判定和範圍提示共用）
function inRange(b, o, w) {
  const oh = Math.max(o.c.sz[0], o.c.sz[2]) / 2;
  if (w.t === 'flipper') return zone(b, o, w.m, .3, reach(b, o, w.m, 1.05), .75 + oh * .55);
  if (w.t === 'spinner') return zone(b, o, w.m, .3, reach(b, o, w.m, .95), 1.45);
  if (w.t === 'drum') return zone(b, o, w.m, .3, reach(b, o, w.m, .55), .75 + oh * .5);
  if (w.t === 'hammer') return zone(b, o, 'front', .2, HREACH, 1.15);
  return false;
}
const WLEN = { flipper: 1.05, spinner: .95, drum: .55 }, HREACH = 3.3;   // 重錘：長柄，打得遠、出手慢
// 範圍提示：你的車每把武器前面的地上一塊淡淡的框；對手進到範圍就變亮
function buildRange(b) {
  b.rng = {};
  const [w, h, l] = b.c.sz;
  for (const x of b.wpn) {
    const m = x.t === 'hammer' ? 'front' : x.m, side = m === 'left' || m === 'right';
    const len = x.t === 'hammer' ? Math.max(.5, HREACH - l / 2 - .5) : WLEN[x.t], wid = x.t === 'spinner' ? 2.5 : (side ? l : w) + .35;
    const g = new THREE.Group(), half = (side ? w : l) / 2;
    const fill = new THREE.Mesh(new THREE.PlaneGeometry(wid, len), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: .14, depthWrite: false }));
    fill.rotation.x = -Math.PI / 2; fill.position.set(0, 0, half + len / 2); g.add(fill);
    const edge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(wid, len)), new THREE.LineBasicMaterial({ color: 0xffd23f, transparent: true, opacity: .6 }));
    edge.rotation.x = -Math.PI / 2; edge.position.copy(fill.position); g.add(edge);
    g.position.y = -h / 2 + .03; g.rotation.y = ROT[m]; b.g.add(g);
    b.rng[x.m] = { g, fill, edge };
  }
}
function rangeUI(b, o) {
  if (!b.rng) return;
  let ready = false, rM = false, rS = false; const up = upv(b.body).y > .6;
  for (const [m, r] of Object.entries(b.rng)) {
    const w = b.wpn.find(x => x.m === m);
    if (!w) { b.g.remove(r.g); delete b.rng[m]; continue; }
    const hit = up && o.alive && inRange(b, o, w), can = w.t === 'spinner' || w.t === 'drum' ? w.spin > .35 : w.cd <= 0 && b.en >= (w.t === 'hammer' ? 20 : 22);
    r.g.visible = up;
    r.fill.material.opacity = hit ? (can ? .45 : .25) : .14; r.edge.material.opacity = hit ? 1 : .6;
    if (hit && can) { ready = true; if (m === b.mainM) rM = true; else rS = true; }
  }
  if (ready && !b.wasReady && state === 'play') AU.play('ready'); b.wasReady = ready;
  $('bW').classList.toggle('ready', rM && state === 'play'); $('bV').classList.toggle('ready', rS && state === 'play');
}

// 碰撞：撞得越猛越痛；尖刺板反傷
world.addEventListener('postStep', () => {
  if (bots.length < 2) return;
  for (const c of world.contacts) {
    const a = bots.find(b => b.body === c.bi), b = bots.find(x => x.body === c.bj);
    if (!a || !b) continue;
    a.lastBy = b; a.lastByT = simT; b.lastBy = a; b.lastByT = simT;
    for (const [x, y] of [[a, b], [b, a]]) { const s = sideOf(x, y.body.position); if (x.S.spikes[s] && simT - (x.spkT || 0) > .5) { x.spkT = simT; damage(y, 4, x, '被尖刺板刺爛了！', x.body.position); AU.play('spike'); spark(new THREE.Vector3(y.body.position.x, .5, y.body.position.z), 6, 0xff4d5a, 3); } }
    const v = Math.abs(c.getImpactVelocityAlongNormal());
    if (v < 5 || simT - lastBang < .25) continue;
    lastBang = simT;
    const hitter = a.body.velocity.length() > b.body.velocity.length() ? a : b, target = hitter === a ? b : a;
    const n = (v - 5) * 2.2 * (hitter.S.push * hitter.body.mass / 40);
    damage(target, n, hitter, null, hitter.body.position); AU.play('hit', clamp(n / 25, .2, 1)); damage(hitter, n * .3, null, null, target.body.position);
    if (MX && MX.kind === 'tut' && hitter.side === 0) tutK |= 4;
    spark(new THREE.Vector3((a.body.position.x + b.body.position.x) / 2, .5, (a.body.position.z + b.body.position.z) / 2), 10, 0xffffff, 5); shake(.25);
  }
});

// AI：sk 技術越高反應越快、越會閃陷阱；push 會把人推向陷阱、flank 繞到側面、ram 正面衝撞
function aiCtl(b, o, dt) {
  const I = b.ai; I.react -= dt;
  const B = b.body, O = o.body, of = fwd(O), sk = I.sk;
  if (I.st === 'dummy') { if (I.react <= 0) { I.react = 1.5; const a = Math.random() * 6.28; I.jx = Math.cos(a) * .4; I.jy = Math.sin(a) * .4; } return { x: I.jx, y: I.jy, w: 0, d: 0, s: 0 }; }
  const pusher = I.st === 'push' || !b.wpn.length;
  const dist = Math.hypot(B.position.x - O.position.x, B.position.z - O.position.z);
  if (I.react <= 0) {
    I.react = .42 - .28 * sk + Math.random() * .12;
    let tx, tz;
    if (pusher) {
      let best = null, bd = 1e9;
      for (const [x, z] of HZPTS[curAr]) { const d = Math.hypot(O.position.x - x, O.position.z - z); if (d < bd) { bd = d; best = [x, z]; } }
      const dx = best[0] - O.position.x, dz = best[1] - O.position.z, L = Math.hypot(dx, dz) || 1;
      tx = O.position.x - dx / L * 1.8; tz = O.position.z - dz / L * 1.8;
      if (Math.hypot(B.position.x - tx, B.position.z - tz) < 1.2) { tx = O.position.x; tz = O.position.z; }
    } else if (I.st === 'ram') { tx = O.position.x; tz = O.position.z; }
    else { tx = O.position.x - of.x * 1.3; tz = O.position.z - of.z * 1.3; if (dist < 3) { tx = O.position.x; tz = O.position.z; } }
    const av = .5 + sk * 1.8;   // 技術越好越會閃陷阱
    for (const [x, z, r] of AVOID[curAr]) { const d = Math.hypot(B.position.x - x, B.position.z - z); if (d < r) { tx += (B.position.x - x) * av; tz += (B.position.z - z) * av; } }
    if (curAr === 'forge') { const ex = AX - LV - 1.3, e = AZ - LV - 1.3; if (Math.abs(B.position.x) > ex) tx -= Math.sign(B.position.x) * 3 * av; if (Math.abs(B.position.z) > e) tz -= Math.sign(B.position.z) * 3 * av; }
    const jit = (1 - sk) * .7;
    const dx = tx - B.position.x, dz = tz - B.position.z, L = Math.hypot(dx, dz) || 1;
    I.jx = dx / L + (Math.random() - .5) * jit; I.jy = dz / L + (Math.random() - .5) * jit;
  }
  const facing = zone(b, o, 'front', .2, pusher ? 4.5 : 2.4, 1.4), flipped = upv(B).y < .3;
  const anyHit = b.wpn.some(w => zone(b, o, w.m, .2, 2.4, 1.3)) && Math.random() < .35 + .65 * sk;
  let dash = false;
  if (pusher) dash = facing && b.en > 45 && Math.random() < .04 + .1 * sk;
  else if (I.st === 'ram') dash = facing && b.en > 40 && dist < 6 && Math.random() < .03 + .06 * sk;
  else dash = facing && b.en > 70 && Math.random() < .015;
  const aw = anyHit || (flipped && b.wpn.some(w => w.t === 'flipper')); return { x: I.jx, y: I.jy, w: aw, v: aw, d: dash, s: 0 };
}

// ---------- 陷阱 ----------
function hazHit(b, n, kind, why, top) { if (!b.alive) return; if (b.side === 0) oppSay('trap'); const by = blame(b); b.hazIn += n; damage(b, n, by, why, null, top); }
function hazards(dt) {
  if (curAr === 'scrap') {
    // 中央推板：每 7 秒彈一次
    haz.plateT -= dt;
    plate.position.y += ((haz.plateT < .6 && haz.plateT > 0 ? .02 + Math.sin(T * 60) * .02 : .02) - plate.position.y) * .5;
    if (haz.plateT <= 0) {
      haz.plateT = 7; plate.position.y = .7;
      for (const b of bots) { const p = b.body.position; if (Math.abs(p.x) < 1.4 && Math.abs(p.z) < 1.4 && p.y < 1.2) { b.body.velocity.y += 13; b.body.angularVelocity.x += (Math.random() - .5) * 12; b.body.angularVelocity.z += (Math.random() - .5) * 12; b.hz.plate++; hazHit(b, 6, 'plate'); AU.play('boing'); say(b.side ? '推板把對手彈飛！' : '被推板彈飛！'); shake(.4); } }
      spark(new THREE.Vector3(0, .3, 0), 16, 0xffd23f, 6);
    }
    plate.position.y += (.02 - plate.position.y) * Math.min(1, dt * 3);
    // 大鐵錘：每 6 秒砸一次，砸之前 1 秒地上紅圈閃
    haz.hamT -= dt;
    hzRing.material.opacity = haz.hamT < 1 ? .25 + .35 * (Math.sin(T * 25) * .5 + .5) : .18;
    if (haz.hamT <= 0) { haz.hamT = 6; haz.hamPh = 1; }
    if (haz.hamPh > 0) {
      haz.hamPh -= dt * 1.6; const k = haz.hamPh > .75 ? (1 - haz.hamPh) / .25 : haz.hamPh / .75;
      hammer.rotation.x = k * 1.35;
      if (haz.hamPh <= .75 && !haz.hit) { haz.hit = 1; shake(.6); AU.play('boom'); spark(new THREE.Vector3(HZ.x, .4, HZ.z), 24, 0xffffff, 8);
        for (const b of bots) { const p = b.body.position; if (Math.hypot(p.x - HZ.x, p.z - HZ.z) < HZ.r && p.y < 1.5) { b.hz.hammer++; hazHit(b, 22, 'hammer', '被大鐵錘砸爛了！', true); b.body.velocity.y -= 4; b.body.velocity.z += 6; say('大鐵錘砸中！'); } } }
      if (haz.hamPh <= 0) { haz.hamPh = 0; haz.hit = 0; hammer.rotation.x = 0; }
    }
    // 地刺：碰到扣血、往外彈，不會一直卡在上面
    for (const b of bots) { const p = b.body.position; for (const [x, z] of SP) if (Math.hypot(p.x - x, p.z - z) < 1.6 && p.y < 1) { if (b.spikeCd <= 0) { b.hz.spike += 3; hazHit(b, 3, 'spike', '被地刺戳爛了！'); AU.play('spike'); const dx = p.x - x, dz = p.z - z, L = Math.hypot(dx, dz) || 1; b.body.velocity.y += 5; b.body.velocity.x += dx / L * 3; b.body.velocity.z += dz / L * 3; b.spikeCd = .5; spark(new THREE.Vector3(p.x, .3, p.z), 8, 0xff4d5a, 4); } } }
  }
  if (curAr === 'forge') {
    // 噴火口：兩組輪流，噴之前 1 秒會發紅
    for (let gi = 0; gi < 2; gi++) {
      haz.v[gi] -= dt;
      if (haz.v[gi] <= 0 && haz.vf[gi] <= 0) { haz.vf[gi] = 1.4; haz.vid[gi] = Math.random(); AU.play('burn'); }
      if (haz.vf[gi] > 0) { haz.vf[gi] -= dt; if (haz.vf[gi] <= 0) haz.v[gi] = 6; }
    }
    VENT.forEach(([x, z, gi], i) => {
      const firing = haz.vf[gi] > 0, warn = !firing && haz.v[gi] < 1;
      const f = flames[i], tgt = firing ? 1 : 0; f.scale.y += (tgt - f.scale.y) * Math.min(1, dt * (firing ? 14 : 8)); f.scale.y = Math.max(.01, f.scale.y);
      const fl = firing ? .75 + Math.sin(T * 40 + i) * .15 : f.scale.y; f.userData.outer.material.opacity = .8 * fl; f.userData.inner.material.opacity = .9 * fl;
      ventGlow[i].material.opacity = firing ? .9 : warn ? .3 + .5 * (Math.sin(T * 22) * .5 + .5) : 0;
      if (firing) for (const b of bots) { const p = b.body.position; if (Math.hypot(p.x - x, p.z - z) < VR + .25 && p.y < 2) {
        if (b.burnId !== haz.vid[gi] + i) { b.burnId = haz.vid[gi] + i; b.hz.flame++; say(b.side ? '對手被火燒到！' : '被噴火燒到！'); }
        if (b.flameCd <= 0) { b.flameCd = .35; hazHit(b, 4, 'flame', '被噴火口燒壞了！'); b.body.velocity.y += 2.5; spark(new THREE.Vector3(p.x, .6, p.z), 6, 0xff8a1f, 3); } } }
    });
    // 熔岩溝：掉進邊緣就一直燙，還會被彈回場中
    lavaM.map.offset.x += dt * .03; lavaM.map.offset.y += dt * .02;
    for (const b of bots) { const p = b.body.position; if ((Math.abs(p.x) > AX - LV || Math.abs(p.z) > AZ - LV) && p.y < .9 && b.lavaCd <= 0) {
      b.lavaCd = .5; b.hz.lava += 4; hazHit(b, 4, 'lava', '掉進熔岩溝燒壞了！'); AU.play('sizzle');
      const L = Math.hypot(p.x, p.z) || 1; b.body.velocity.x -= p.x / L * 4; b.body.velocity.z -= p.z / L * 4; b.body.velocity.y += 3; spark(new THREE.Vector3(p.x, .3, p.z), 10, 0xff6a00, 4);
      if (simT - (b.lavaSay || -9) > 2) { b.lavaSay = simT; say(b.side ? '對手掉進熔岩溝！' : '掉進熔岩溝！'); } } }
  }
  if (curAr === 'ice') for (const b of bots) if (b.alive && b.body.position.y < -.7) { b.pit = 1; AU.play('fall'); ko(b, '掉進冰窟窿了！'); }
}
