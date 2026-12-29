
// ---------- 上場前檢查 ----------
const isBrokenItem = x => { if (x.broken && itemHP(x) >= 1) { x.broken = 0; } return !!x.broken; };
const isBrokenBot = b => { if (b.broken && botHP(b) >= 1) b.broken = 0; return !!b.broken; };
function canGo(i, kind) {
  const b = SV.bots[i], w = calc(spec(b)).w;
  if (kind === 'prac' || kind === 'tut') return w > CLS.light.cap ? { ok: 0, why: `超過輕量級上限（${w} / ${CLS.light.cap} 公斤）` } : { ok: 1 };
  if (w > CLS.light.cap) return { ok: 0, why: `超過輕量級上限（${w} / ${CLS.light.cap} 公斤），去「機器人」拿掉一些零件` };
  if (isBrokenBot(b)) return { ok: 0, why: `車子被擊倒過，修好才能上場（還要 ${fmt(botLeft(b))}）` };
  const bad = Object.values(b.m).map(item).filter(x => x && isBrokenItem(x));
  if (bad.length) return { ok: 0, why: `${bad.map(x => PT[x.t].n).join('、')}壞了：去「機器人」拆下來，或等修好（${fmt(Math.max(...bad.map(itemLeft)))}）` };
  if (kind === 'ko') {
    const hurt = botHP(b) < 1 || Object.values(b.m).some(id => { const x = item(id); return x && itemHP(x) < 1; });
    if (hurt) { const t = Math.max(botLeft(b), ...Object.values(b.m).map(item).filter(Boolean).map(itemLeft)); return { ok: 0, why: `淘汰賽要滿血報名（還要 ${fmt(t)}），也可以換一台車` }; }
  }
  return { ok: 1 };
}
function botLine(i) {
  const b = SV.bots[i], sp = spec(b), w = calc(sp).w, h = botHP(b);
  return `${botName(i)}・${CH[b.ch].n}・${w} 公斤・車身 ${Math.floor(h * 100)}%`;
}

// ---------- 開始比賽 ----------
const COLS = { flank: 0, push: 0, ram: 0 };
function startMatch(cfg) {
  MX = cfg; setArena(cfg.ar); clearBots(); hidePreview();
  const pb = SV.bots[SV.cur], sp = spec(pb), counted = ['tower', 'ko', 'chal'].includes(cfg.kind);
  const php = {}; for (const [m, id] of Object.entries(pb.m)) { const x = item(id); if (x) php[m] = counted ? itemHP(x) : 1; }
  const p = makeBot(sp, 0, botName(SV.cur), { hp: counted ? botHP(pb) : 1, php, col: botCol(SV.cur) });
  let ob, on, ocol, sk, st;
  if (cfg.kind === 'tut') { ob = { ch: 'box', m: {}, dr: 'wheel', bt: 'small' }; on = '練習假人'; ocol = 0xc8a96b; sk = 0; st = 'dummy'; }
  else if (cfg.kind === 'prac') { ob = randomBuild(100); on = ['簡單', '普通', '困難'][cfg.lv] + '對手'; sk = [.1, .4, .75][cfg.lv]; st = ['push', 'flank', 'ram'][Math.floor(Math.random() * 3)]; }
  else { const O = OPP[cfg.o]; ob = O.b; on = O.n; ocol = parseInt(O.col.slice(1), 16); sk = O.sk; st = O.st; }
  const a = makeBot(ob, 1, on, { col: ocol, hp: cfg.kind === 'tut' ? .5 : 1 });
  a.ai = { jx: 0, jy: 0, react: .6, sk, st };
  bots = [p, a]; buildRange(p); setBtns(p); setRev(p, false); $('bR').hidden = cfg.kind === 'tut';
  p.snd = AU.loop('engine'); for (const b of bots) for (const w of b.wpn) if (w.t === 'spinner' || w.t === 'drum') w.snd = AU.loop('spin');
  $('n0').textContent = botName(SV.cur); $('n1').textContent = on + '・' + CH[ob.ch].n;
  buildMini();
  T = 120; haz = { plateT: 5, hamT: 7, hamPh: 0, hit: 0, v: [3, 6], vf: [0, 0], vid: [0, 0] }; slow = 0; winner = null; simT = 0; lastBang = -1;
  $('ban').hidden = true; koBot = null; showView('match'); camDist = fitDist(innerWidth / innerHeight); camT.set(0, 0, 0); punchT = 0;
  $('bW').classList.toggle('off', !p.wpn.length);
  $('tm').style.visibility = cfg.kind === 'tut' ? 'hidden' : 'visible';
  if (cfg.kind === 'tut') { state = 'play'; tutS = 0; tutK = 0; haz.move = 0; $('skip').hidden = false; tip('用左手在畫面左半邊拖曳，開車'); }
  else {
    state = 'intro'; introT = 1.6; $('skip').hidden = true; $('tip').hidden = true;
    $('vsA').textContent = botName(SV.cur) + '・' + CH[sp.ch].n;
    $('vsB').textContent = cfg.kind === 'prac' ? on : `${OPP[cfg.o].n}「${OPP[cfg.o].nick}」`;
    $('vsL').textContent = cfg.kind === 'prac' ? '練習場：不受傷、沒獎勵' : OPP[cfg.o].line;
    $('vs').hidden = false;
  }
}
function tip(t) { if (!t) { $('tip').hidden = true; return; } $('tipT').textContent = t; $('tip').hidden = false; }
$('skip').onclick = () => { if (MX && MX.kind === 'tut') { SV.tut = 1; quest('tut'); save(); toMenu('main'); } };
// 小車圖：九宮格，中間是車身，上下左右是前後左右掛點，左上角是上方掛點
const MINI = [['top', 0], ['front', 1], [null, 2], ['left', 3], ['body', 4], ['right', 5], [null, 6], ['back', 7], [null, 8]];
function buildMini() { for (const b of bots) $('m' + b.side).innerHTML = MINI.map(() => '<i></i>').join(''); }
function miniUI() {
  for (const b of bots) {
    const cells = $('m' + b.side).children;
    MINI.forEach(([m], k) => {
      let c = '';
      if (m === 'body') c = 'body';
      else if (m && b.parts[m]) { const p = b.parts[m], f = p.hp / p.mhp; c = p.dead ? 'dead' : f > .6 ? 'on' : f > .3 ? 'mid' : 'low'; }
      cells[k].className = c;
    });
  }
}

// ---------- 比賽結束 ----------
function judge() {   // 時間到：裁判看命中次數、造成傷害、剩餘血量、打爛幾個零件
  const sc = bots.map(b => ({ b, t: Math.min(10, b.hits) * 2 + b.dmgOut + b.hp / b.mhp * 50 + (bots.find(x => x !== b).lost) * 12 }));
  winner = sc[0].t >= sc[1].t ? bots[0] : bots[1]; endWhy = '時間到，裁判判定'; state = 'end'; $('ban').hidden = true; endMatch(false);
}
// 時間到：先停下來打出大字，1.6 秒後再出結果
function timeUp() { state = 'judge'; judgeT = 1.6; AU.play('horn'); $('say').style.opacity = 0; banner('時間到！', 'var(--a)', '裁判判定中…'); }
function finish() { state = 'end'; $('ban').hidden = true; endMatch(true); }
function persist(p) {
  const pb = SV.bots[SV.cur], f = p.hp / p.mhp;
  pb.hp = f; pb.at = now(); pb.cls = 'light'; if (f <= 0) pb.broken = 1; if (f < 1) pb.dmg = 1;
  for (const [m, id] of Object.entries(pb.m)) { const x = item(id), q = p.parts[m]; if (!x || !q) continue; x.hp = q.dead ? 0 : q.hp / q.mhp; x.at = now(); if (q.dead) x.broken = 1; }
}
function fullRepair(pb) { pb.hp = 1; pb.at = now(); pb.broken = 0; for (const id of Object.values(pb.m)) { const x = item(id); if (x) { x.hp = 1; x.at = now(); x.broken = 0; } } }
function unlockArenas() {
  const need = new Set(); for (let i = 0; i <= Math.min(SV.tower, LIGHT.length - 1); i++) need.add(LIGHT[i].ar);
  if (SV.tower >= LIGHT.length) KO.rounds.forEach(r => need.add(r.ar));
  const got = []; for (const a of need) if (!SV.ar[a]) { SV.ar[a] = 1; SV.arNew[a] = 1; got.push(AR[a].n); }
  return got;
}
function addSlot() { if (SV.slots >= 5) return; SV.slots++; while (SV.bots.length < SV.slots) SV.bots.push({ ch: 'wedge', m: {}, dr: 'wheel', bt: 'small', hp: 1, at: now(), cls: 'light' }); }
const totalStars = () => Object.values(SV.stars).reduce((a, s) => a + s.filter(Boolean).length, 0);

let lastRes = null;
function endMatch(byKO) {
  const [p, o] = bots, win = winner === p;
  const r = { win, ko: win && byKO, koMe: !win && byKO, t: Math.round(120 - T), hpLeft: Math.round(p.hp / p.mhp * 100), lost: p.lost, flipped: p.everFlip, flips: o.flips, brk: o.lost,
    hazOut: Object.values(o.hz).reduce((a, b) => a + b, 0), hazIn: p.hazIn, pit: !!o.pit, hits: p.wh || 0, hzE: o.hz };
  if (MX.kind === 'tut') r.win = true;
  const out = { r, lines: [], stars: null, btn: [] };
  // 評分：勝負、剩血、速度、打爛零件、翻倒、陷阱；輸了最多 C
  const score = (r.win ? 45 : 0) + r.hpLeft * .2 + (r.win ? Math.max(0, 120 - r.t) / 120 * 15 : 0) + Math.min(12, r.brk * 6) + Math.min(6, r.flips * 3) + Math.min(8, r.hazOut / 3);
  out.grade = !r.win ? 'C' : score >= 85 ? 'S' : score >= 70 ? 'A' : score >= 50 ? 'B' : 'C';
  out.hl = [['用時', fmt(r.t)], ['最大一擊', p.maxHit || 0], ['剩餘車身', r.hpLeft + '%'], ['打爛零件', r.brk], ['翻倒對手', r.flips], ['陷阱傷害', Math.round(r.hazOut)]];
  if (MX.kind === 'tower') { const gk = 'L' + MX.stage, G = { S: 4, A: 3, B: 2, C: 1 }; SV.grade = SV.grade || {}; if (r.win && (!SV.grade[gk] || G[out.grade] > G[SV.grade[gk]])) { out.newBest = !!SV.grade[gk] || true; SV.grade[gk] = out.grade; } }
  const counted = ['tower', 'ko', 'chal'].includes(MX.kind);
  if (counted) persist(p);
  if (MX.kind === 'tower') {
    const s = LIGHT[MX.stage], key = 'L' + MX.stage, old = SV.stars[key] || [0, 0, 0];
    if (r.win) {
      const got = s.st.map(([, f]) => !!f(r)); out.stars = got; SV.stars[key] = old.map((v, k) => v || got[k] ? 1 : 0);
      if (SV.stars[key].every(Boolean)) quest('star3');
      if (MX.stage === SV.tower) {
        SV.money += s.first; out.lines.push(`第一次過關：廢鐵 +${s.first}`);
        const x = addItem(LOOT1[MX.stage]); out.lines.push(`從對手身上拆下：${PT[x.t].n}`);
        SV.tower++;
        if (MX.stage === 4) { addSlot(); out.lines.push('解鎖：第 2 個車位！'); }
        for (const n of unlockArenas()) out.lines.push('新擂台解鎖：' + n);
        if (SV.tower === LIGHT.length) out.lines.push('冠軍賽（淘汰賽）開放了！');
      } else {
        SV.money += s.again; out.lines.push(`廢鐵 +${s.again}`);
        if (Math.random() < .25) { const ps = Object.values(OPP[s.o].b.m).filter(t => t && t !== 'none'); if (ps.length) { const x = addItem(ps[Math.floor(Math.random() * ps.length)]); out.lines.push(`撿到戰利品：${PT[x.t].n}`); } }
      }
      if (MX.stage === 0) quest('win1');
      if (MX.stage + 1 < LIGHT.length) out.btn.push(['下一場', () => openPre({ kind: 'tower', stage: MX.stage + 1 })]);
    }
    out.btn.push([r.win ? '再打一次' : '再挑戰一次', () => openPre({ kind: 'tower', stage: MX.stage })]);
    out.btn.push(['回主線', () => toMenu('main')]);
  }
  if (MX.kind === 'ko') {
    const rd = KO.rounds[SV.ko.r];
    if (SV.ko.r === 0) SV.ko.run = 0;
    if (r.win) {
      SV.ko.run = (SV.ko.run || 0) + r.t;
      const pay = SV.ko.champ ? rd.again : rd.pay; SV.money += pay; out.lines.push(`${rd.n}過關：廢鐵 +${pay}`);
      if (SV.ko.r < 2) { SV.ko.r++; fullRepair(SV.bots[SV.cur]); out.lines.push('淘汰賽中：機器人已經自動修好'); out.btn.push([`下一輪：${KO.rounds[SV.ko.r].n}`, () => openPre({ kind: 'ko' })]); }
      else {
        SV.ko.r = 0; SV.ko.wins = (SV.ko.wins || 0) + 1;
        const rec = !SV.ko.best || SV.ko.run < SV.ko.best; if (rec) SV.ko.best = SV.ko.run;
        out.lines.push(`冠軍獎盃 ×${SV.ko.wins}`); out.lines.push(`三場總計 ${fmt(SV.ko.run)}${rec ? '（新紀錄！）' : `（最快 ${fmt(SV.ko.best)}）`}`);
        if (!SV.ko.champ) { SV.ko.champ = 1; addSlot(); out.lines.push('拿下輕量級冠軍！'); out.lines.push('解鎖：第 3 個車位！'); out.lines.push('中量級：即將推出'); }
        else out.lines.push('衛冕成功！');
      }
    } else { SV.ko.r = 0; SV.ko.run = 0; out.lines.push('淘汰賽輸了：要從八強重新報名'); }
    out.btn.push(['回主線', () => toMenu('main')]);
  }
  if (MX.kind === 'chal') {
    const c = MX.chal, ok = !!c.ok(r); out.chalOk = ok;
    if (ok && !SV.chal[c.id]) { SV.chal[c.id] = 1; SV.money += CHAL_PAY; out.lines.push(`挑戰獎勵：廢鐵 +${CHAL_PAY}`); quest('chal'); }
    else if (ok) out.lines.push('已經拿過這個挑戰的獎勵');
    out.btn.push(['再挑戰', () => openPre({ kind: 'chal', ar: MX.ar, chal: c })]);
    out.btn.push(['回地圖', () => toMenu('map')]);
  }
  if (MX.kind === 'prac') {
    if (r.hazOut > 0) quest('prhz');
    out.btn.push(['再打一場', () => startMatch({ ...MX })]);
    out.btn.push(['回地圖', () => toMenu('map')]);
  }
  if (MX.kind === 'tut') { SV.tut = 1; quest('tut'); out.btn.push(['開始遊戲', () => toMenu('main')]); }
  if (counted) {
    const pb = SV.bots[SV.cur], dm = [];
    if (pb.hp < 1) dm.push(`車身 ${Math.floor(pb.hp * 100)}%・修好要 ${fmt(botLeft(pb))}${pb.broken ? '（被擊倒，修好才能再上場）' : ''}`);
    for (const id of Object.values(pb.m)) { const x = item(id); if (x && x.hp < 1) dm.push(`${PT[x.t].n} ${x.broken ? '被打爛了' : Math.floor(x.hp * 100) + '%'}・修好要 ${fmt(itemLeft(x))}`); }
    out.dmg = dm;
    if (dm.length) out.btn.push(['去機器人看看', () => toMenu('bot')]);
  }
  AU.stopLoops(); save(); lastRes = out; showRes(out);
}
function showRes(out) {
  const r = out.r, k = MX.kind;
  let title = r.win ? '你贏了！' : '你輸了', col = r.win ? 'var(--a)' : 'var(--r)';
  if (k === 'tut') title = '教學完成！';
  if (k === 'chal') { title = out.chalOk ? '挑戰成功！' : '挑戰失敗'; col = out.chalOk ? 'var(--a)' : 'var(--r)'; }
  let h = (k !== 'tut' && out.grade ? `<div class="stamp g${out.grade}">${out.grade}</div>` : '') + `<div style="font-size:36px;font-weight:900;color:${col};line-height:1.1">${title}</div><div style="opacity:.8;margin:6px 0 4px">${k === 'tut' ? '你學會開車、用武器和衝刺了。接下來看「主線」的新手任務。' : endWhy}</div>`;
  if (k !== 'tut' && out.hl) h += `<div class="hl">${out.hl.map(([n, v]) => `<div><small>${n}</small><b>${v}</b></div>`).join('')}</div>` + (out.newBest && k === 'tower' ? `<div class="muted" style="margin-top:4px">這關最高評分：${SV.grade['L' + MX.stage]}</div>` : '');
  if (k === 'tower' && out.stars) {
    const s = LIGHT[MX.stage], all = SV.stars['L' + MX.stage];
    h += `<h3>星星</h3>` + s.st.map(([n], i) => `<div class="cond${out.stars[i] ? ' got' : ''}"><i>★</i>${n}${!out.stars[i] && all[i] ? '<span class="muted">（之前拿過）</span>' : ''}</div>`).join('');
  }
  if (k === 'tower' && !r.win) h += `<div class="muted" style="margin-top:6px">${SV.bots[SV.cur].broken ? '車子被擊倒了：等它修好（輕量級最多 2 分鐘），或換另一台車上場。等待時可以去地圖的練習場練習。' : '爬塔輸了可以馬上再打，只是帶著傷上場。'}</div>`;
  if (k === 'chal') h += `<div class="cond${out.chalOk ? ' got' : ''}"><i>★</i>${MX.chal.n}</div>`;
  if (out.lines.length) h += `<h3>獲得</h3>` + out.lines.map(l => `<div class="row"><span>${l}</span></div>`).join('');
  if (out.dmg && out.dmg.length) h += `<h3>損傷（會自己慢慢修好）</h3>` + out.dmg.map(l => `<div class="row"><span>${l}</span></div>`).join('');
  h += out.btn.map((b, i) => `<button class="go${i ? ' alt' : ''}" data-i="${i}">${b[0]}</button>`).join('');
  $('resC').innerHTML = h; $('res').hidden = false;
  AU.play(k === 'chal' ? (out.chalOk ? 'win' : 'lose') : r.win ? 'win' : 'lose');
  if (out.stars) out.stars.forEach((g, i) => { if (g) setTimeout(() => AU.play('star', i), 650 + i * 220); }); $('ctl').hidden = true; $('tip').hidden = true; $('skip').hidden = true;
  $('resC').onclick = e => { const t = e.target.closest('[data-i]'); if (t) { $('res').hidden = true; out.btn[+t.dataset.i][1](); } };
}
