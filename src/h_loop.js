
// ---------- 主迴圈 ----------
const DBG = { auto: 0 };
// 車庫：手指左右拖曳轉動機器人，放開有慣性，停手 3 秒後恢復自動旋轉
const grab = { on: 0, x: 0, v: 0, idle: 9, t: 0 };
cv.addEventListener('pointerdown', e => { if (state !== 'menu' || tab !== 'bot' || !preview) return; grab.on = 1; grab.x = e.clientX; grab.t = performance.now(); grab.v = 0; cv.setPointerCapture(e.pointerId); });
cv.addEventListener('pointermove', e => { if (!grab.on || !preview) return; const dx = e.clientX - grab.x, now = performance.now(), dtm = Math.max(1, now - grab.t); grab.x = e.clientX; grab.t = now; const a = dx * .012; preview.rotation.y += a; grab.v = a / dtm * 1000 * .6; grab.idle = 0; });
const grabEnd = () => { grab.on = 0; grab.idle = 0; }; cv.addEventListener('pointerup', grabEnd); cv.addEventListener('pointercancel', grabEnd);
const STEP = 1 / 60; let acc = 0, last = performance.now(), miniK = 0;
const camT = new THREE.Vector3(), camKo = new THREE.Vector3(); let camDist = 25;
function frame(nowT) {
  requestAnimationFrame(frame);
  let dt = Math.min(.05, (nowT - last) / 1000); last = nowT;
  if (slow > 0) { slow -= dt; dt *= .3; if (slow <= 0 && state === 'ko') finish(); }
  if (state === 'intro') { introT -= dt; if (introT <= 0) { state = 'count'; $('vs').hidden = true; cdT = 0; cdN = 4; } }
  if (state === 'count') {   // 3、2、1、開打
    cdT -= dt; if (cdT <= 0) { cdN--; cdT = .62; if (cdN > 0) { banner(String(cdN)); AU.play('beep'); } else { state = 'play'; banner('開打！'); AU.play('go'); AU.play('horn'); setTimeout(() => { if ($('ban').textContent === '開打！') $('ban').hidden = true; }, 700); } }
  }
  if (state === 'judge') { judgeT -= dt; if (judgeT <= 0) judge(); }
  if (state === 'play' || state === 'ko') { acc += dt; while (acc >= STEP && (state === 'play' || state === 'ko')) { acc -= STEP; tick(STEP); } }
  for (let i = sparks.length - 1; i >= 0; i--) { const s = sparks[i]; s.t -= dt; s.v.y -= 20 * dt; s.m.position.addScaledVector(s.v, dt); if (s.t <= 0 || s.m.position.y < -2) { scene.remove(s.m); s.m.material.dispose(); sparks.splice(i, 1); } }
  for (let i = debris.length - 1; i >= 0; i--) { const d = debris[i]; d.t -= dt; d.v.y -= 20 * dt; d.m.position.addScaledVector(d.v, dt); d.m.rotation.x += d.w.x * dt; d.m.rotation.y += d.w.y * dt; d.m.rotation.z += d.w.z * dt;
    if (d.m.position.y < .15 && d.v.y < 0 && (curAr !== 'ice' || Math.max(Math.abs(d.m.position.x), Math.abs(d.m.position.z)) > HOLE)) { d.m.position.y = .15; d.v.y *= -.3; d.v.x *= .6; d.v.z *= .6; d.w.multiplyScalar(.6); }
    if (d.t <= 0) { scene.remove(d.m); debris.splice(i, 1); } }
  for (const b of bots) { b.g.position.copy(b.body.position); b.g.quaternion.copy(b.body.quaternion); b.g.userData.paint.material.emissive.setHex(b.hurtT > 0 ? 0x661111 : 0); }
  if (state === 'menu') {
    if (tab === 'bot' && preview) {   // 車庫：只畫在零件面板以外的那一塊（直式在上方、橫式在左邊）
      if (!grab.on) { grab.v *= Math.pow(.04, dt); grab.idle += dt; preview.rotation.y += grab.v * dt + (grab.idle > 3 ? dt * .6 : 0); } for (const p of Object.values(preview.userData.parts)) { if (p.userData.s) p.userData.s.rotation[p.userData.bl ? 'y' : 'x'] += dt * 8; }
      const r = $('gar').getBoundingClientRect(), W = innerWidth, H = innerHeight, top = $('top').getBoundingClientRect().bottom - 10;
      const vw = r.left > 0 ? r.left : W, vb = r.left > 0 ? H - parseFloat(getComputedStyle($('tabs')).height) : r.top, vh = Math.max(100, vb - top);
      R.setScissorTest(true); R.setViewport(0, H - vb, vw, vh); R.setScissor(0, 0, W, H); R.setClearColor(0x0b0f16); R.clear();
      cam.aspect = vw / vh; const sz = CH[SV.bots[SV.cur].ch].sz, fitK = clamp(Math.max(sz[0], sz[2]) / 1.8, .9, 1.35), dd = (cam.aspect < 1.3 ? 3.3 : 4.4) * fitK; cam.position.set(GX, dd * .5, dd); cam.lookAt(GX, .25, 0); cam.updateProjectionMatrix(); R.render(scene, cam); R.setScissorTest(false); R.setViewport(0, 0, W, H);
    }
    return;
  }
  const portrait = innerHeight > innerWidth;
  const P0 = bots[0].body.position, P1 = bots[1].body.position, k = portrait ? .38 : .25;
  camT.set((P0.x + P1.x) * k, 0, (P0.z + P1.z) * k);
  const sepX = Math.abs(P0.x - P1.x); let want = portrait ? clamp(19 + sepX * 1.35, 21, 31) : clamp(15 + sepX * .5, 16, 21);   // 直式螢幕比較窄：兩台車離越遠鏡頭拉越遠
  if (state === 'ko' && koBot) { want = portrait ? 13 : 10; const K = koBot.body.position; camT.set(camKo.x += (K.x - camKo.x) * Math.min(1, dt * 4), 0, camKo.z += (Math.max(-A, K.z) - camKo.z) * Math.min(1, dt * 4)); } else camKo.copy(camT);   // 擊倒：鏡頭拉近被擊倒的那台
  camDist += (want - camDist) * Math.min(1, dt * (state === 'ko' ? 5 : 2.5)); const dist = camDist;
  cam.position.set(camT.x + (Math.random() - .5) * shakeA, dist * .78 + (Math.random() - .5) * shakeA, camT.z + dist * .72);
  cam.lookAt(camT.x, 0, camT.z - .5);
  shakeA *= .88;
  if (sayT > 0) { sayT -= dt; if (sayT <= 0) $('say').style.opacity = 0; }
  if (bots.length) ui();
  popUI(dt);
  const pr = Math.min(2, devicePixelRatio || 1); if (R.getPixelRatio() !== pr) R.setPixelRatio(pr);
  if (cv.width !== Math.floor(innerWidth * pr) || cv.height !== Math.floor(innerHeight * pr)) resize();
  R.setViewport(0, 0, innerWidth, innerHeight);
  if (cam.aspect !== innerWidth / innerHeight) { cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }
  R.render(scene, cam);
}
function tick(dt) {
  simT += dt;
  if (state === 'play' && MX.kind !== 'tut') { T -= dt; if (T <= 0) { T = 0; timeUp(); return; } }
  const [p, a] = bots, z = { x: 0, y: 0 }, cp = state === 'play' ? (DBG.auto ? (p.ai || (p.ai = { jx: 0, jy: 0, react: 0, sk: .6, st: 'flank' }), aiCtl(p, a, dt)) : readPlayer()) : z, ca = state === 'play' ? aiCtl(a, p, dt) : z;
  for (const [b, c, o] of [[p, cp, a], [a, ca, p]]) {
    b.cdD -= dt; b.boost -= dt; b.hurtT -= dt; b.spikeCd -= dt; b.stun -= dt; b.lavaCd -= dt; b.flameCd -= dt;
    b.en = Math.min(b.S.cap, b.en + b.S.reg * dt);
    if (!b.alive) continue;
    drive(b, c, dt); weapons(b, o, c, dt);
    // 保險：往上的速度有上限；萬一還是跑出圍牆外，拉回場內
    const BP = b.body.position, BV = b.body.velocity;
    if (BV.y > 15) BV.y = 15;
    const lim = A - .6; if (Math.abs(BP.x) > A + .2 || Math.abs(BP.z) > A + .2) { BP.x = clamp(BP.x, -lim, lim); BP.z = clamp(BP.z, -lim, lim); BV.x *= -.3; BV.z *= -.3; }
    const fl = upv(b.body).y < .3; if (fl && !b.wasFlip) { b.flips++; b.everFlip = 1; } b.wasFlip = fl;
    if (fl && b.body.velocity.length() < 3) { b.flipT += dt; if (b.flipT >= 10) ko(b, '翻倒超過 10 秒，翻不回來！'); } else b.flipT = 0;   // 翻倒 10 秒就輸
  }
  if (state === 'play') hazards(dt);
  world.step(dt);
  if (MX.kind === 'tut' && state === 'play') {
    if (tutS === 0) { if (Math.hypot(cp.x, cp.y) > .3) haz.move += dt; if (haz.move > 1.2) { tutS = 1; tip('開到假人旁邊，按「武器」把它鏟起來'); } }
    else if (tutS === 1) { if ((p.wh || 0) >= 1) { tutS = 2; tip('按「衝刺」撞過去！'); } }
    else if (tutS === 2) { if ((p.dashes || 0) >= 1 && (tutK & 4)) { tutS = 3; tip('把假人打到不能動！'); } }
  }
}
function ui() {
  for (const b of bots) { $('h' + b.side).style.width = (b.hp / b.mhp * 100) + '%'; $('e' + b.side).style.width = Math.max(0, b.en / b.S.cap * 100) + '%'; }
  const m = Math.floor(Math.ceil(T) / 60), s = Math.ceil(T) % 60; $('tm').textContent = m + ':' + String(s).padStart(2, '0');
  const ft = bots.find(b => b.flipT > 0); $('flip').textContent = ft ? (ft.side ? '對手' : '你') + '翻倒了 ' + Math.ceil(10 - ft.flipT) : '';
  if (++miniK % 6 === 0) miniUI();
  rangeUI(bots[0], bots[1]);
  const P = bots[0], sp = Math.hypot(P.body.velocity.x, P.body.velocity.z);
  if (P.snd) P.snd.set(42 + sp * 7 + (P.boost > 0 ? 30 : 0), P.alive && state === 'play' ? .05 + Math.min(.07, sp * .008) : 0);
  for (const b of bots) for (const w of b.wpn) if (w.snd) w.snd.set((w.t === 'drum' ? 70 : 110) + w.spin * (w.t === 'drum' ? 260 : 480), b.alive && state === 'play' ? w.spin * (b.side ? .035 : .055) : 0);
}
unlockArenas(); save(); $('muteB').textContent = '音效：' + (AU.muted ? '關' : '開');
$('load').remove();
if (!SV.tut) startMatch({ kind: 'tut', ar: 'scrap' }); else toMenu('main');
requestAnimationFrame(frame);
window.__scrap = { setT(v) { T = v; }, AU, DBG, cam, R, scene, get SV() { return SV; }, get state() { return state; }, get bots() { return bots; }, startMatch, openPre, toMenu, save, ko, judge, damage, breakPart, canGo, itemHP, botHP };
}
</script>
