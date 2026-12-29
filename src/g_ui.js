
// ---------- 畫面切換 ----------
let tab = 'main';
const TTL = { main: '主線', bot: '機器人', map: '地圖', shop: '工坊' };
function showView(v) {
  const m = v === 'match';
  $('hud').hidden = $('ctl').hidden = !m;
  $('tabs').hidden = $('top').hidden = m;
  $('menu').hidden = true;
  for (const [k, id] of [['main', 'pgMain'], ['map', 'pgMap'], ['shop', 'pgShop']]) $(id).hidden = m || tab !== k;
  $('gar').hidden = m || tab !== 'bot';
  if (m) $('qhint').hidden = true;
  if (!m) { $('ban').hidden = true; $('vs').hidden = true; $('tip').hidden = true; $('skip').hidden = true; }
}
function toMenu(t) {
  clearBots(); state = 'menu'; $('res').hidden = $('pre').hidden = $('dlg').hidden = true; tip();
  if (t) tab = t;
  for (const b of document.querySelectorAll('#tabs button')) b.classList.toggle('sel', b.dataset.t === tab);
  $('ttl').textContent = TTL[tab];
  showView('menu'); render(); refreshDots();
  if (tab === 'main' && !SV.guide) startGuide();
}
$('tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { AU.play('tab'); toMenu(b.dataset.t); } });
// 介面按鈕的點擊聲
document.addEventListener('click', e => { const b = e.target.closest('button'); if (b && !b.closest('#tabs') && !b.disabled) AU.play(b.dataset.bp || b.dataset.bo || b.dataset.q || b.dataset.ms ? 'coin' : 'click'); }, true);
function render() {
  $('money').textContent = SV.money;
  if (tab === 'main') renderMain();
  if (tab === 'bot') renderGarage();
  if (tab === 'map') renderMap();
  if (tab === 'shop') renderShop();
}
// 新手任務提示：下一個還沒做的任務在哪個分頁，那個分頁亮黃點，進去時上方顯示一句提示
const QHINT = { win1: ['main', '點主線第 1 場開打'], swap: ['bot', '點一個掛點，換一個零件'], buy: ['shop', '在商店買一個零件'], repair: ['bot', '打完受傷的機器人會自己慢慢修，等它修好'], prhz: ['map', '點進擂台的練習場，把對手推到陷阱上'], chal: ['map', '點進擂台，完成一個挑戰'], star3: ['main', '回主線把任一場打到 3 星'] };
const nextQ = () => { if (!SV.guide) return null; const q = QUEST.find(q => q.id !== 'tut' && !SV.q[q.id]); return q && QHINT[q.id] ? { q, tab: QHINT[q.id][0], txt: QHINT[q.id][1] } : null; };
function questHint() { const n = nextQ(), e = $('qhint'); if (n && n.tab === tab && state === 'menu' && n.tab !== 'main') { e.innerHTML = `<small>新手任務</small>${n.txt}`; e.hidden = false; } else e.hidden = true; }
// 第一次進主畫面：箭頭帶 4 步
const GUIDE = [['#qbox', '這是新手任務：照著做可以領廢鐵'], ['#curNode', '點這裡開始主線第 1 場'], ['#tabs [data-t="bot"]', '機器人：換零件、取名、看修理進度'], ['#tabs [data-t="shop"]', '工坊：用廢鐵買新零件']];
let gStep = 0;
function startGuide() { if (SV.guide || !SV.tut || tab !== 'main') return; gStep = 0; $('guide').hidden = false; setTimeout(showGuide, 250); }
function showGuide() {
  const [sel, txt] = GUIDE[gStep], el = document.querySelector(sel); if (!el) { endGuide(); return; }
  if (!el.closest('#tabs')) { el.scrollIntoView({ block: 'center' }); }
  setTimeout(() => placeGuide(el, txt), 60);
}
function placeGuide(el, txt) {
  const r = el.getBoundingClientRect(), pd = 6, H = $('guide').querySelector('.hole'), G = $('guide').querySelector('.gtxt');
  Object.assign(H.style, { left: r.left - pd + 'px', top: r.top - pd + 'px', width: r.width + pd * 2 + 'px', height: r.height + pd * 2 + 'px' });
  $('gT').textContent = txt; $('gNext').textContent = gStep === GUIDE.length - 1 ? '開始！' : '下一步';
  if (r.top > innerHeight / 2) { G.style.top = ''; G.style.bottom = (innerHeight - r.top + pd + 12) + 'px'; } else { G.style.bottom = ''; G.style.top = (r.bottom + pd + 12) + 'px'; }
}
function endGuide() { $('guide').hidden = true; SV.guide = 1; save(); refreshDots(); questHint(); }
$('gNext').onclick = () => { gStep++; if (gStep >= GUIDE.length) endGuide(); else showGuide(); };
$('gSkip').onclick = endGuide;
function refreshDots() {
  const nq = nextQ();
  const qc = QUEST.some(q => SV.q[q.id] && !SV.qc[q.id]) || STAR_MS.some(([n]) => totalStars() >= n && !SV.ms[n]);
  const mc = Object.keys(SV.arNew).length > 0;
  for (const b of document.querySelectorAll('#tabs button')) { let d = b.querySelector('.dot'); const on = (b.dataset.t === 'main' && qc) || (b.dataset.t === 'map' && mc); const hint = !on && nq && nq.tab === b.dataset.t && b.dataset.t !== tab; if ((on || hint) && !d) { d = document.createElement('i'); b.appendChild(d); } if (d) d.className = 'dot' + (on ? '' : ' hint'); if (!on && !hint && d) d.remove(); }
  questHint();
}
const hb = (f, attrs = '') => `<div class="hb"><i ${attrs} class="${f < .3 ? 'r' : f < .7 ? 'y' : ''}" style="width:${Math.round(clamp(f, 0, 1) * 100)}%"></i></div>`;
const ava = (o, sz = 64) => o.img ? `<div class="ava" style="width:${sz}px;height:${sz}px;background:${o.col} url(${o.img}) center/cover"></div>` : `<div class="ava" style="background:${o.col};width:${sz}px;height:${sz}px;font-size:${sz * .4}px">${o.n[0]}</div>`;
const ptIcon = (k, sz = 44) => PT[k] && PT[k].img ? `<img class="pic" src="${PT[k].img}" width="${sz}" height="${sz}" alt="">` : '';

// ---------- 主線分頁 ----------
function renderMain() {
  let h = '<div class="mcL">';
  // 新手任務
  const qLeft = QUEST.filter(q => !SV.qc[q.id]);
  if (qLeft.length) {
    h += `<div class="box" id="qbox"><div style="display:flex;justify-content:space-between;align-items:center"><b>新手任務</b><span class="muted">${QUEST.length - qLeft.length} / ${QUEST.length}</span></div>`;
    h += QUEST.map(q => { const d = SV.q[q.id], c = SV.qc[q.id]; return `<div class="qrow${c ? ' done' : ''}"><span class="q">${q.n}</span>${c ? '<span class="muted">已領</span>' : d ? `<button class="sbtn" data-q="${q.id}">領 ${q.pay}</button>` : `<span class="muted">廢鐵 ${q.pay}</span>`}</div>`; }).join('');
    h += '</div>';
  }
  // 星星里程碑
  const ts = totalStars(), nx = STAR_MS.find(([n]) => !SV.ms[n]);
  if (nx) {
    const can = ts >= nx[0];
    h += `<div class="box"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><div><b>主線星星 ${ts} / 30</b><div class="muted">集到 ${nx[0]} 顆：廢鐵 ${nx[1]}${nx[2] ? '＋' + PT[nx[2]].n : ''}</div></div>${can ? `<button class="sbtn" data-ms="${nx[0]}">領取</button>` : ''}</div>${hb(Math.min(1, ts / nx[0]))}</div>`;
  }
  h += `<div class="box" style="opacity:.6"><b>聯賽（排名賽）</b><div class="muted">跟 AI 車隊打積分、升段位，之後換成真人對戰。即將開放。</div></div>`;
  h += `<div class="lockbox">重量級・全國大賽<br><span class="muted">即將推出</span></div><div class="lockbox">中量級・城市聯賽<br><span class="muted">拿下輕量級冠軍後開放（即將推出）</span></div>`;
  h += '</div><div class="mcR">';
  h += `<div class="cls"><b>輕量級</b><span>地下車庫聯賽・上限 ${CLS.light.cap} 公斤</span></div>`;
  // 淘汰賽
  const koOpen = SV.tower >= LIGHT.length;
  h += `<div class="box${koOpen ? ' click' : ''}" data-ko="1" style="${koOpen ? 'border-color:var(--a)' : 'opacity:.5'}"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><b>冠軍賽・淘汰賽</b><span class="muted">${koOpen ? '下一場：' + KO.rounds[SV.ko.r].n : '打完 10 場開放'}</span></div>${SV.ko.wins ? `<div class="troph">冠軍獎盃 ×${SV.ko.wins}<span>三場最快 ${fmt(SV.ko.best)}</span></div>` : ''}${bracketHTML()}</div>`;
  // 爬塔
  h += '<div class="tower">';
  LIGHT.forEach((s, i) => {
    const O = OPP[s.o], st = SV.stars['L' + i] || [0, 0, 0], done = i < SV.tower, cur = i === SV.tower, lock = i > SV.tower;
    h += `<button class="node${done ? ' done' : ''}${cur ? ' cur' : ''}${lock ? ' lock' : ''}${O.rival ? ' rival' : ''}" data-st="${i}"${cur ? ' id="curNode"' : ''}>
      <span class="no">${i + 1}</span>${ava(O, 38)}<span class="who"><b>${O.n}${O.rival ? '<span class="tag">宿敵</span>' : ''}</b><small>「${O.nick}」・${AR[s.ar].n}</small></span>
      ${SV.grade && SV.grade['L' + i] ? `<span class="gb g${SV.grade['L' + i]}">${SV.grade['L' + i]}</span>` : ''}<span class="star">${st.map(v => v ? '<b>★</b>' : '★').join('')}</span></button>`;
  });
  h += '</div>';
  h += '</div>';
  $('pgMain').innerHTML = h;
  const c = $('curNode'); if (c && !renderMain.did) { renderMain.did = 1; setTimeout(() => c.scrollIntoView({ block: 'center' }), 0); }
}
function bracketHTML() {
  const nm = k => !k ? '？' : k === '你' ? '你' : OPP[k].n, r = SV.ko.r, ch = SV.ko.champ;
  const qd = r >= 1 || ch, sd = r >= 2 || ch;
  const cell = (k, w) => `<div class="${k === '你' ? 'me ' : ''}${w && k ? (w === k ? 'w' : 'out') : ''}">${nm(k)}</div>`;
  const m = (a, b, w) => `<div class="bm">${cell(a, w)}${cell(b, w)}</div>`;
  const QW = ['你', 'frost', 'gale', 'shadowF'];
  const col1 = KO.qf.map((p, i) => m(p[0], p[1], qd ? QW[i] : null)).join('');
  const col2 = m(qd ? '你' : null, qd ? 'frost' : null, sd ? '你' : null) + m(qd ? 'gale' : null, qd ? 'shadowF' : null, sd ? 'shadowF' : null);
  const col3 = m(sd ? '你' : null, sd ? 'shadowF' : null, ch ? '你' : null);
  return `<div class="bracket"><div class="col">${col1}</div><div class="col">${col2}</div><div class="col">${col3}<div class="muted" style="text-align:center">${ch ? '冠軍：你' : '冠軍'}</div></div></div>`;
}
$('pgMain').addEventListener('click', e => {
  const q = e.target.closest('[data-q]'); if (q) { const Q = QUEST.find(x => x.id === q.dataset.q); SV.qc[Q.id] = 1; SV.money += Q.pay; save(); toast(`領到廢鐵 ${Q.pay}`); render(); refreshDots(); return; }
  const ms = e.target.closest('[data-ms]'); if (ms) { const n = +ms.dataset.ms, M_ = STAR_MS.find(x => x[0] === n); SV.ms[n] = 1; SV.money += M_[1]; if (M_[2]) addItem(M_[2]); save(); toast(`領到廢鐵 ${M_[1]}${M_[2] ? '＋' + PT[M_[2]].n : ''}`); render(); refreshDots(); return; }
  const st = e.target.closest('[data-st]'); if (st) { const i = +st.dataset.st; if (i > SV.tower) { toast('先打贏前一場'); return; } openPre({ kind: 'tower', stage: i }); return; }
  const ko = e.target.closest('[data-ko]'); if (ko) { if (SV.tower < LIGHT.length) { toast('打完輕量級 10 場才開放'); return; } openPre({ kind: 'ko' }); }
});

// ---------- 上場前（對手卡、選車） ----------
let preCfg = null, preT = 0;
function openPre(cfg) {
  preCfg = cfg; $('res').hidden = true; clearBots(); state = 'menu'; showView('menu');
  if (cfg.kind === 'tower') { cfg.o = LIGHT[cfg.stage].o; cfg.ar = LIGHT[cfg.stage].ar; }
  if (cfg.kind === 'ko') { cfg.o = KO.rounds[SV.ko.r].o; cfg.ar = KO.rounds[SV.ko.r].ar; }
  if (cfg.kind === 'chal') cfg.o = cfg.chal.o;
  renderPre(); $('pre').hidden = false;
}
function renderPre() {
  const cfg = preCfg; let h = '';
  if (cfg.kind === 'prac') {
    h += `<h2>練習場・${AR[cfg.ar].n}</h2><div class="muted">不受傷、沒獎勵。車子在修理中也能來練。</div><h3>對手強度</h3><div class="diff">${['簡單', '普通', '困難'].map((n, i) => `<button class="pk${(cfg.lv || 0) === i ? ' sel' : ''}" data-lv="${i}"><b>${n}</b></button>`).join('')}</div>`;
  } else {
    const O = OPP[cfg.o];
    const head = cfg.kind === 'tower' ? `主線第 ${cfg.stage + 1} 場` : cfg.kind === 'ko' ? `淘汰賽・${KO.rounds[SV.ko.r].n}` : `地圖挑戰・${AR[cfg.ar].n}`;
    h += `<div class="muted">${head}・${AR[cfg.ar].n}</div><div class="vsh" style="margin-top:6px">${ava(O)}<div><h2 style="margin:0">${O.n}${O.rival ? '<span class="tag">宿敵</span>' : ''}</h2><div class="muted">「${O.nick}」・${CH[O.b.ch].n}・${Object.values(O.b.m).map(t => PT[t].n).join('、')}</div></div></div><div class="line">「${O.line}」</div>`;
    if (cfg.kind === 'tower') {
      const s = LIGHT[cfg.stage], st = SV.stars['L' + cfg.stage] || [0, 0, 0];
      h += `<h3>星星條件（要打贏才算）</h3>` + s.st.map(([n], i) => `<div class="cond${st[i] ? ' got' : ''}"><i>★</i>${n}</div>`).join('');
      h += `<h3>獎勵</h3><div class="muted">${cfg.stage === SV.tower ? `第一次過關：廢鐵 ${s.first}＋${PT[LOOT1[cfg.stage]].n}` : `廢鐵 ${s.again}，有機會撿到對手的零件`}</div>`;
    }
    if (cfg.kind === 'ko') { const rd = KO.rounds[SV.ko.r]; h += `<h3>規則</h3><div class="muted">要滿血報名；每場打完自動修好；輸了從八強重來。</div><h3>獎勵</h3><div class="muted">廢鐵 ${SV.ko.champ ? rd.again : rd.pay}${SV.ko.r === 2 && !SV.ko.champ ? '，拿下冠軍解鎖第 3 個車位' : ''}</div>`; }
    if (cfg.kind === 'chal') h += `<h3>挑戰目標</h3><div class="cond${SV.chal[cfg.chal.id] ? ' got' : ''}"><i>★</i>${cfg.chal.n}</div><div class="muted">${SV.chal[cfg.chal.id] ? '已完成，再打沒有獎勵。' : `獎勵：廢鐵 ${CHAL_PAY}（只能拿一次）`}會受傷，建議先去練習場練。</div>`;
  }
  h += `<h3>出場機器人</h3><div class="pick">`;
  for (let i = 0; i < SV.bots.length; i++) { const g = canGo(i, cfg.kind); h += `<button class="pk${i === SV.cur ? ' sel' : ''}" data-bot="${i}"><b>${botLine(i)}</b>${g.ok ? '<small class="ok">可以上場</small>' : `<small style="color:var(--r)">${g.why}</small>`}</button>`; }
  h += '</div>';
  const g = canGo(SV.cur, cfg.kind);
  h += `<button class="go" id="preGo" ${g.ok ? '' : 'disabled'}>開打</button><button class="go alt" id="preBack">返回</button>`;
  $('preC').innerHTML = h;
}
$('preC').addEventListener('click', e => {
  const b = e.target.closest('[data-bot]'); if (b) { SV.cur = +b.dataset.bot; save(); renderPre(); return; }
  const lv = e.target.closest('[data-lv]'); if (lv) { preCfg.lv = +lv.dataset.lv; renderPre(); return; }
  if (e.target.id === 'preBack') { $('pre').hidden = true; render(); return; }
  if (e.target.id === 'preGo') { if (!canGo(SV.cur, preCfg.kind).ok) return; $('pre').hidden = true; if (preCfg.kind === 'prac') preCfg.lv = preCfg.lv || 0; startMatch({ ...preCfg }); }
});

// ---------- 機器人分頁（車庫） ----------
const GX = 60;
add(new THREE.CylinderGeometry(2.6, 2.8, .3, 40), M(0x2a3038, { metalness: .6 }), GX, -.15, 0);
add(new THREE.CylinderGeometry(2.62, 2.62, .04, 40), new THREE.MeshBasicMaterial({ color: 0x2fd4ff }), GX, .01, 0);
add(new THREE.CylinderGeometry(2.5, 2.5, .05, 40), M(0x1b2027, { metalness: .5 }), GX, .02, 0);
let selMt = 'front', preview = null;
function hidePreview() { if (preview) { scene.remove(preview); preview = null; } }
const SLOT_LOCK = ['', '輕量級第 5 場解鎖', '拿下輕量級冠軍解鎖', '之後的量級解鎖', '之後的量級解鎖'];
function itemStatus(x) { const h = itemHP(x); if (h >= 1) return '完好'; return (isBrokenItem(x) ? '壞了・' : '修理中・') + fmt(itemLeft(x)); }
// 六項數值（0～100），車庫數值條和換零件清單共用
function statVals(sp) {
  const S = calc(sp), armK = (S.arm.front + S.arm.back + S.arm.left + S.arm.right) / 4, pc = v => Math.round(clamp(v, 0, 1) * 100);
  return { 速度: pc(S.vmax / 10.5), 轉向: pc(S.turn / 5.2), 推力: pc(S.push * S.mass / 50), 耐打: pc(S.hp / 125 * (1.6 - armK)), 電量: pc(S.cap / 130), 武器: pc(S.wpn.reduce((t, w) => t + ({ flipper: .8, spinner: 1.2, drum: 1, hammer: 1 }[w.t] || 1), 0) / 2.5) };   // 武器：每種武器的威力不一樣
}
const freeItems = (k, m) => SV.inv.filter(x => x.t === k && (() => { const w = whereIs(x.id); return !w || (w[0] === SV.cur && w[1] === m); })());
const bestItem = (k, m) => freeItems(k, m).sort((p, q) => (isBrokenItem(p) - isBrokenItem(q)) || (itemHP(q) - itemHP(p)))[0];
function deltaHTML(a, b) {
  const out = []; for (const k of Object.keys(a)) { const d = b[k] - a[k]; if (d) out.push(`<span class="${d > 0 ? 'up' : 'dn'}">${k} ${d > 0 ? '+' : ''}${d}</span>`); }
  return out.join('');
}
// 點掛點：跳出零件清單
function openParts(m) {
  const b = SV.bots[SV.cur], cur = item(b.m[m]), base = spec(b), bv = statVals(base), bw = calc(base).w;
  const mk = t => { const sp = JSON.parse(JSON.stringify(base)); if (t === 'none') delete sp.m[m]; else sp.m[m] = t; return sp; };
  let h = `<div class="shd"><b>${MN[m]}掛點</b><span class="muted">目前：${cur ? PT[cur.t].n : '空'}</span></div><div class="plist">`;
  const row = (t, title, sub, info, ok) => { const sp = mk(t), d = deltaHTML(bv, statVals(sp)), w = calc(sp).w, dw = w - bw, isCur = (cur ? cur.t : 'none') === t;
    return `<button class="pr${isCur ? ' cur' : ''}" data-pick="${t}" ${ok ? '' : 'disabled'}><div class="prt">${ptIcon(t, 34)}<b>${title}</b>${isCur ? '<span class="tag2">裝著</span>' : ''}<span class="muted" style="margin-left:auto">${dw ? (dw > 0 ? '+' : '') + dw + ' 公斤' : ''}</span></div><small>${sub}</small>${info ? `<small>${info}</small>` : ''}${!isCur && d ? `<div class="dlt">${d}</div>` : ''}${!isCur && w > CLS.light.cap ? `<div class="dlt"><span class="dn">換上去會超過輕量級上限（${w} 公斤）</span></div>` : ''}</button>`; };
  h += row('none', '空', '拆下來放回倉庫', '', true);
  for (const [k, p] of Object.entries(PT)) {
    if (k === 'none' || !p.at.includes(m)) continue;
    const all = SV.inv.filter(x => x.t === k), x = bestItem(k, m);
    const info = !all.length ? '倉庫沒有，去工坊買' : !x ? `有 ${all.length} 個，都裝在別台車上` : `有 ${all.length} 個，可用 ${freeItems(k, m).length} 個・最好的那個：${itemStatus(x)}`;
    h += row(k, p.n, `${p.d}・${p.w} 公斤・耐久 ${PHP(k)}`, info, !!x);
  }
  h += `</div><button class="go alt" id="pkX">關閉</button>`;
  $('dlgC').innerHTML = h; $('dlg').classList.add('sheet'); $('dlg').hidden = false;
  $('dlgC').onclick = e => {
    if (e.target.id === 'pkX') { closeSheet(); return; }
    const t = e.target.closest('[data-pick]'); if (!t || t.disabled) return;
    const k = t.dataset.pick, old = b.m[m], before = statVals(spec(b));
    if (k === 'none') delete b.m[m]; else { const x = bestItem(k, m); if (!x) return; b.m[m] = x.id; }
    if (b.m[m] !== old) quest('swap');
    selMt = m; save(); closeSheet(); const sc = $('gar').scrollTop; renderGarage(); $('gar').scrollTop = sc; flashStats(before);
  };
}
$('dlg').addEventListener('click', e => { if (e.target.id === 'dlg' && $('dlg').classList.contains('sheet')) closeSheet(); });
function openRename() {
  const b = SV.bots[SV.cur];
  $('dlgC').innerHTML = `<h2>幫機器人取名</h2><div class="muted">最多 8 個字，比賽時會顯示在血條上。</div><input id="nmIn" maxlength="8" value="${(b.name || '').replace(/"/g, '')}" placeholder="${SV.cur + 1} 號車" autocomplete="off"><button class="go" id="nmOk">確定</button><button class="go alt" id="nmX">取消</button>`;
  $('dlg').hidden = false; setTimeout(() => $('nmIn').focus(), 50);
  $('dlgC').onclick = e => {
    if (e.target.id === 'nmX') { $('dlg').hidden = true; return; }
    if (e.target.id === 'nmOk') { const v = [...$('nmIn').value.trim()].slice(0, 8).join(''); b.name = v || null; save(); $('dlg').hidden = true; renderGarage(); toast(v ? `改名為「${v}」` : '名字改回預設'); }
  };
}
function closeSheet() { $('dlg').hidden = true; $('dlg').classList.remove('sheet'); }
// 換完零件：數值條上閃一下變化量
function flashStats(before) {
  const now = statVals(spec(SV.bots[SV.cur]));
  for (const e of document.querySelectorAll('#gar [data-stat]')) { const k = e.dataset.stat, d = now[k] - before[k]; if (!d) continue; const dl = e.querySelector('.dl'); dl.textContent = (d > 0 ? '+' : '') + d; dl.className = 'dl show ' + (d > 0 ? 'up' : 'dn'); e.classList.remove('fl'); void e.offsetWidth; e.classList.add('fl', d > 0 ? 'fup' : 'fdn'); }
}
function renderGarage() {
  const b = SV.bots[SV.cur], c = CH[b.ch];
  if (!c.mounts.includes(selMt)) selMt = c.mounts[0];
  let h = `<div class="chips">`;
  for (let i = 0; i < 5; i++) h += i < SV.slots ? `<button class="chip${i === SV.cur ? ' sel' : ''}" data-slot="${i}"><b>${botName(i)}</b><small>${CH[SV.bots[i].ch].n}</small></button>` : `<button class="chip lk lock" data-lock="${i}" aria-label="${i + 1} 號車位（未解鎖）"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg></button>`;
  h += `</div>`;
  h += `<div class="nmrow"><b>${botName(SV.cur)}</b><button class="sbtn alt" id="rename">改名</button><div class="paint">${PAINT.map(([n, c], k) => `<button class="pt${(b.col ?? null) === c ? ' sel' : ''}" data-paint="${k}" style="background:${c == null ? 'conic-gradient(#34d17a,#ff8a1f,#3d84ff,#d94bd4,#34d17a)' : '#' + c.toString(16).padStart(6, '0')}" aria-label="${n}"></button>`).join('')}</div></div>`;
  const bh = botHP(b);
  h += `<div class="bodyst">車身 <span class="tmr" data-botp="${SV.cur}">${Math.floor(bh * 100)}%${bh < 1 ? '・修好還要 ' + fmt(botLeft(b)) : ''}</span>${isBrokenBot(b) ? ' <span style="color:var(--r)">（被擊倒，修好才能上場）</span>' : ''}</div>${hb(bh, `data-botb="${SV.cur}"`)}`;
  h += `<div class="lab">底盤</div><div class="chips">` + Object.entries(CH).map(([k, o]) => SV.own.ch[k] ? `<button class="chip${k === b.ch ? ' sel' : ''}" data-ch="${k}"><b>${o.n}</b><small>${o.d}・${o.w} 公斤</small></button>` : `<button class="chip lk" data-buy="1"><b>${o.n}</b><small>工坊 ${o.price} 廢鐵</small></button>`).join('') + `</div>`;
  h += `<div class="lab">掛點（點一個掛點，再從下面選零件）</div><div class="mounts">`;
  for (const m of c.mounts) {
    const x = item(b.m[m]);
    if (x) { const f = itemHP(x), br = isBrokenItem(x); h += `<button class="mt${m === selMt ? ' sel' : ''}${br ? ' bad' : ''}" data-mt="${m}"><small>${MN[m]}</small><b>${PT[x.t].n}</b>${hb(f, `data-ib="${x.id}"`)}<small class="tmr" data-it="${x.id}">${itemStatus(x)}</small></button>`; }
    else h += `<button class="mt${m === selMt ? ' sel' : ''}" data-mt="${m}"><small>${MN[m]}</small><b>空</b></button>`;
  }
  h += `</div>`;
  h += `<div class="muted" style="margin-top:5px">點掛點換零件</div>`;
  if (Object.values(b.m).some(id => { const x = item(id); return x && isBrokenItem(x); })) h += `<button class="go alt" id="stripBad" style="min-height:42px;font-size:15px">一鍵拆下壞掉的零件</button>`;
  h += `<div class="lab">驅動</div><div class="chips">` + Object.entries(DR).map(([k, o]) => SV.own.dr[k] ? `<button class="chip${k === b.dr ? ' sel' : ''}" data-dr="${k}"><b>${o.n}</b><small>${o.d}・${o.w} 公斤</small></button>` : `<button class="chip lk" data-buy="1"><b>${o.n}</b><small>工坊 ${o.price} 廢鐵</small></button>`).join('') + `</div>`;
  h += `<div class="lab">電池</div><div class="chips">` + Object.entries(BT).map(([k, o]) => SV.own.bt[k] ? `<button class="chip${k === b.bt ? ' sel' : ''}" data-bt="${k}"><b>${o.n}</b><small>${o.d}・${o.w} 公斤</small></button>` : `<button class="chip lk" data-buy="1"><b>${o.n}</b><small>工坊 ${o.price} 廢鐵</small></button>`).join('') + `</div>`;
  const sp = spec(b), S = calc(sp), sv = statVals(sp);
  h += `<div class="stats">` + Object.entries(sv).map(([n, v]) => `<div class="st" data-stat="${n}"><span>${n}</span><b class="sv">${v}</b><em class="dl"></em><div class="bar"><i style="width:${Math.max(5, v)}%"></i></div></div>`).join('') + `</div>`;
  const cl = clsOf(S.w), ok = S.w <= CLS.light.cap;
  h += `<div class="wt${ok ? '' : ' over'}">重量 ${S.w} 公斤・${ok ? '可以打輕量級（上限 100）' : cl ? `超過輕量級，只能打${CLS[cl].n}（尚未開放）` : '超過所有量級上限'}<div class="bar"><i style="width:${Math.min(100, S.w / CLS.light.cap * 100)}%"></i></div></div>`;
  h += `<div class="muted" style="margin-top:8px">零件打壞了會自己慢慢修好；壞掉的零件拆下來，空著也能上場。電腦可用 WASD 開車，J 武器、K 衝刺、L 甩尾。</div>`;
  $('gar').innerHTML = h;
  const rotY = preview ? preview.rotation.y : -.6; hidePreview();
  preview = makeVisual(sp, botCol(SV.cur)); preview.position.set(GX, c.sz[1] / 2 + .15, 0); preview.rotation.y = rotY; scene.add(preview);
}
$('gar').addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  const b = SV.bots[SV.cur], before = statVals(spec(b)), wasSlot = SV.cur;
  if (t.dataset.slot) { SV.cur = +t.dataset.slot; }
  else if (t.dataset.lock) { toast(`${+t.dataset.lock + 1} 號車位：${SLOT_LOCK[+t.dataset.lock]}`); return; }
  else if (t.dataset.paint) { b.col = PAINT[+t.dataset.paint][1]; }
  else if (t.id === 'rename') { openRename(); return; }
  else if (t.dataset.buy) { toMenu('shop'); return; }
  else if (t.dataset.ch) { b.ch = t.dataset.ch; for (const m of Object.keys(b.m)) if (!CH[b.ch].mounts.includes(m)) delete b.m[m]; }
  else if (t.dataset.mt) { selMt = t.dataset.mt; openParts(selMt); return; }
  else if (t.id === 'stripBad') { for (const [m, id] of Object.entries(b.m)) { const x = item(id); if (x && isBrokenItem(x)) delete b.m[m]; } toast('壞掉的零件拆下來放回倉庫了'); }
  else if (t.dataset.dr) b.dr = t.dataset.dr;
  else if (t.dataset.bt) b.bt = t.dataset.bt;
  else return;
  save(); const sc = $('gar').scrollTop; renderGarage(); $('gar').scrollTop = sc;
  if (SV.cur === wasSlot) flashStats(before);
});

// ---------- 地圖分頁 ----------
function renderMap() {
  let h = `<div class="muted" style="margin:4px 0 10px">點進擂台：看陷阱、練習、完成挑戰拿獎勵。擂台跟著主線解鎖。</div><div class="arenas">`;
  for (const [k, a] of Object.entries(AR)) {
    const op = SV.ar[k], done = CHAL[k].filter(c => SV.chal[c.id]).length, first = LIGHT.findIndex(s => s.ar === k) + 1;
    h += `<button class="ar${op ? '' : ' lk'}" data-ar="${k}"><div class="pic" style="background:${a.img ? `url(${a.img}) center/cover, ` : ''}${a.col}">${op ? '' : '？'}</div><div class="inf"><b>${op ? a.n : '未解鎖'}</b><small>${op ? `挑戰 ${done} / 3` : `主線第 ${first} 場解鎖`}</small></div>${SV.arNew[k] ? '<span class="new">新擂台</span>' : ''}</button>`;
  }
  for (const n of AR_LATER) h += `<div class="ar lk"><div class="pic" style="background:#222">？</div><div class="inf"><b>${n}</b><small>之後的量級</small></div></div>`;
  h += `</div>`;
  $('pgMap').innerHTML = h;
}
$('pgMap').addEventListener('click', e => {
  const t = e.target.closest('[data-ar]'); if (!t) return; const k = t.dataset.ar;
  if (!SV.ar[k]) { toast(`主線打到第 ${LIGHT.findIndex(s => s.ar === k) + 1} 場就會解鎖`); return; }
  if (SV.arNew[k]) { delete SV.arNew[k]; save(); refreshDots(); renderMap(); }
  openArena(k);
});
const AR_HELP = {
  scrap: ['四角地刺：碰到會被戳、彈開', '中央推板：每 7 秒把站在上面的車彈飛', '大鐵錘：場邊紅圈閃爍後砸下來，傷害很高'],
  forge: ['噴火口：兩組輪流噴，噴之前會發紅', '熔岩溝：邊緣一圈，掉進去一直燙，還會被彈回來'],
  ice: ['冰面：輪子抓不住，轉彎會滑、煞車很慢', '冰窟窿：中間的洞，掉下去直接輸']
};
function openArena(k) {
  let h = `<div class="ar" style="margin-bottom:10px;pointer-events:none"><div class="pic" style="background:${AR[k].img ? `url(${AR[k].img}) center/cover, ` : ''}${AR[k].col};height:150px"></div><h2 style="margin:8px 0 0">${AR[k].n}</h2></div>`;
  h += `<h3>陷阱</h3>` + AR_HELP[k].map(t => `<div class="row"><span>${t}</span></div>`).join('');
  h += `<h3>練習場（不受傷、沒獎勵）</h3><button class="go alt" data-prac="${k}" style="margin-top:0">進練習場</button>`;
  h += `<h3>擂台挑戰（會受傷，獎勵 ${CHAL_PAY} 廢鐵，只能拿一次）</h3>`;
  h += CHAL[k].map(c => `<div class="qrow${SV.chal[c.id] ? ' done' : ''}"><span class="q">${c.n}<br><span class="muted">對手：${OPP[c.o].n}</span></span><button class="sbtn${SV.chal[c.id] ? ' alt' : ''}" data-ch="${c.id}">${SV.chal[c.id] ? '再打' : '挑戰'}</button></div>`).join('');
  h += `<button class="go alt" id="dlgX">關閉</button>`;
  $('dlgC').innerHTML = h; $('dlg').hidden = false;
  $('dlgC').onclick = e => {
    if (e.target.id === 'dlgX') { $('dlg').hidden = true; return; }
    const p = e.target.closest('[data-prac]'); if (p) { $('dlg').hidden = true; openPre({ kind: 'prac', ar: k, lv: 0 }); return; }
    const c = e.target.closest('[data-ch]'); if (c) { $('dlg').hidden = true; openPre({ kind: 'chal', ar: k, chal: CHAL[k].find(x => x.id === c.dataset.ch) }); }
  };
}

// ---------- 工坊分頁 ----------
let shopSub = 'shop';
// 買得起：黃色「買 X 廢鐵」；買不起：灰色寫還差多少
const buyBtn = (attr, price) => SV.money >= price ? `<button class="sbtn" ${attr}>買 ${price} 廢鐵</button>` : `<button class="sbtn need" disabled>還差 ${price - SV.money} 廢鐵<small>售價 ${price}</small></button>`;
function renderShop() {
  let h = `<div class="sub">${[['shop', '商店'], ['inv', '倉庫'], ['res', '研究'], ['sal', '拆解']].map(([k, n]) => `<button class="${k === shopSub ? 'sel' : ''}${k === 'res' || k === 'sal' ? ' soon' : ''}" data-sub="${k}">${n}</button>`).join('')}</div>`;
  if (shopSub === 'shop') {
    h += `<h3>零件（一次買一個，可以裝在任何一台車上）</h3><div class="shop">`;
    for (const [k, p] of Object.entries(PT)) { if (k === 'none') continue; const n = SV.inv.filter(x => x.t === k).length; h += `<div class="it">${ptIcon(k, 64)}<b>${p.n}</b><small>${p.d}</small><small>${p.w} 公斤・耐久 ${PHP(k)}・裝在${p.at.map(m => MN[m]).join('、')}</small><small>擁有 ${n} 個</small>${buyBtn(`data-bp="${k}"`, p.price)}</div>`; }
    h += `</div>`;
    for (const [lab, obj, key] of [['底盤（買一次，所有車都能用）', CH, 'ch'], ['驅動（買一次，所有車都能用）', DR, 'dr'], ['電池（買一次，所有車都能用）', BT, 'bt']]) {
      h += `<h3>${lab}</h3><div class="shop">` + Object.entries(obj).map(([k, o]) => `<div class="it">${o.img ? `<img class="pic" src="${o.img}" width="64" height="64" alt="">` : ''}<b>${o.n}</b><small>${o.d}・${o.w} 公斤</small>${SV.own[key][k] ? '<small class="ok">已擁有</small>' : buyBtn(`data-bo="${key}:${k}"`, o.price)}</div>`).join('') + `</div>`;
    }
  }
  if (shopSub === 'inv') {
    h += `<div class="muted" style="margin-bottom:8px">每個零件都是單獨一件。壞掉的會自己慢慢修好；裝在 A 車上的，B 車就不能用。</div><div class="inv">`;
    const list = [...SV.inv].sort((a, b) => a.t.localeCompare(b.t) || itemHP(a) - itemHP(b));
    for (const x of list) { const w = whereIs(x.id), f = itemHP(x); h += `<div class="iv"><div class="top"><b>${PT[x.t].n}</b><span class="muted">${w ? `裝在 ${w[0] + 1} 號車・${MN[w[1]]}` : '空閒'}</span></div>${hb(f, `data-ib="${x.id}"`)}<div class="muted tmr" data-it="${x.id}">${itemStatus(x)}</div></div>`; }
    h += `</div>`;
  }
  if (shopSub === 'res') h += `<div class="lockbox">研究：用廢鐵研發進階零件（旋轉流、控制流、坦克流）。<br>即將開放</div>`;
  if (shopSub === 'sal') h += `<div class="lockbox">拆解：把戰利品拆成稀有變體零件。<br>即將開放</div>`;
  $('pgShop').innerHTML = h;
}
$('pgShop').addEventListener('click', e => {
  const s = e.target.closest('[data-sub]'); if (s) { shopSub = s.dataset.sub; renderShop(); return; }
  const bp = e.target.closest('[data-bp]'); if (bp) { const k = bp.dataset.bp; if (SV.money < PT[k].price) return; SV.money -= PT[k].price; addItem(k); quest('buy'); save(); toast(`買了 ${PT[k].n}，放進倉庫`); const sc = $('pgShop').scrollTop; render(); $('pgShop').scrollTop = sc; return; }
  const bo = e.target.closest('[data-bo]'); if (bo) { const [key, k] = bo.dataset.bo.split(':'), o = { ch: CH, dr: DR, bt: BT }[key][k]; if (SV.money < o.price) return; SV.money -= o.price; SV.own[key][k] = 1; save(); toast(`買了 ${o.n}`); const sc = $('pgShop').scrollTop; render(); $('pgShop').scrollTop = sc; }
});

// ---------- 選單 ----------
$('menuB').onclick = () => { $('menu').hidden = !$('menu').hidden; };
$('menu').addEventListener('click', e => {
  const m = e.target.dataset.m; if (!m) return; $('menu').hidden = true;
  if (m === 'quest') { toMenu('main'); setTimeout(() => { const q = $('qbox'); if (q) q.scrollIntoView({ block: 'start' }); else toast('新手任務都完成了'); }, 0); }
  if (m === 'mute') { AU.setMute(!AU.muted); e.target.textContent = '音效：' + (AU.muted ? '關' : '開'); toast(AU.muted ? '音效關了' : '音效開了'); return; }
  if (m === 'tut') startMatch({ kind: 'tut', ar: 'scrap' });
  if (m === 'reset') {
    $('dlgC').innerHTML = `<h2>重置所有進度？</h2><div class="muted">廢鐵、零件、機器人、主線進度都會清空，沒辦法復原。</div><button class="go" id="rsY" style="background:var(--r);color:#fff">確定重置</button><button class="go alt" id="rsN">取消</button>`;
    $('dlg').hidden = false;
    $('dlgC').onclick = e2 => { if (e2.target.id === 'rsY') { SV = newSave(); save(); $('dlg').hidden = true; renderMain.did = 0; startMatch({ kind: 'tut', ar: 'scrap' }); } if (e2.target.id === 'rsN') $('dlg').hidden = true; };
  }
});

// ---------- 每秒更新修理倒數 ----------
setInterval(() => {
  if (state !== 'menu') return;
  for (const pb of SV.bots) if (pb.dmg && botHP(pb) >= 1) { pb.dmg = 0; save(); quest('repair'); }
  for (const e of document.querySelectorAll('[data-it]')) { const x = item(+e.dataset.it); if (x) e.textContent = itemStatus(x); }
  for (const e of document.querySelectorAll('[data-ib]')) { const x = item(+e.dataset.ib); if (x) { const f = itemHP(x); e.style.width = Math.round(f * 100) + '%'; e.className = f < .3 ? 'r' : f < .7 ? 'y' : ''; } }
  for (const e of document.querySelectorAll('[data-botp]')) { const b = SV.bots[+e.dataset.botp], f = botHP(b); e.textContent = Math.floor(f * 100) + '%' + (f < 1 ? '・修好還要 ' + fmt(botLeft(b)) : ''); }
  for (const e of document.querySelectorAll('[data-botb]')) { const f = botHP(SV.bots[+e.dataset.botb]); e.style.width = Math.round(f * 100) + '%'; }
  if (!$('pre').hidden && preCfg) { const sc = $('pre').scrollTop; renderPre(); $('pre').scrollTop = sc; }
}, 1000);
