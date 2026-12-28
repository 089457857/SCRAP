<script type="importmap">{"imports":{"three":"./lib/three.module.js","cannon-es":"./lib/cannon-es.js"}}</script>
<script type="module">
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { RoundedBoxGeometry } from './lib/RoundedBoxGeometry.js';
{
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ang = a => Math.atan2(Math.sin(a), Math.cos(a));
const now = () => Date.now();
const fmt = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

// ---------- 量級 ----------
const CLS = { light: { n: '輕量級', cap: 100, rep: 120 }, mid: { n: '中量級', cap: 150, rep: 300 }, heavy: { n: '重量級', cap: 220, rep: 600 } };   // rep：車身從全壞修到全滿要幾秒

// ---------- 零件資料 ----------
// 掛點方向（車子自己的座標：前 = +z、左 = +x）
const DIR = { front: [0, 1], back: [0, -1], left: [1, 0], right: [-1, 0], top: [0, 1] };
const MN = { front: '前', back: '後', left: '左', right: '右', top: '上方' };
const CH = {
  wedge: { n: '楔形', d: '前低能鏟人，速度快', sz: [1.4, .45, 1.8], w: 28, mounts: ['front', 'left', 'right', 'top'], spd: 1.08, turn: 1.05, wheels: 4, col: 0x34d17a, price: 0 },
  box:   { n: '方塊', d: '萬用型，5 個掛點', sz: [1.5, .55, 1.6], w: 32, mounts: ['front', 'back', 'left', 'right', 'top'], spd: 1, turn: 1, wheels: 4, col: 0xff8a1f, price: 250 },
  long:  { n: '長車身', d: '最難被翻，轉彎慢', sz: [1.3, .4, 2.3], w: 30, mounts: ['front', 'back', 'top'], spd: 1.02, turn: .82, wheels: 6, col: 0x3d84ff, noflip: .7, price: 300 },
  heavy: { n: '重型六輪', d: '最耐打，很重', sz: [1.8, .6, 2.0], w: 46, mounts: ['front', 'back', 'left', 'right', 'top'], spd: .9, turn: .85, wheels: 6, col: 0xd94bd4, hp: 1.25, price: 500 }
};
const PT = {
  none:    { n: '空', w: 0, at: ['front', 'back', 'left', 'right', 'top'] },
  flipper: { n: '翻轉鏟', d: '把人鏟起來翻倒', w: 18, at: ['front', 'back'], wpn: 1, price: 180 },
  spinner: { n: '水平旋轉刀', d: '轉越快砍越痛', w: 26, at: ['front', 'back'], wpn: 1, price: 280 },
  drum:    { n: '垂直旋轉鼓', d: '把人往上拋', w: 24, at: ['front', 'back'], wpn: 1, price: 240 },
  hammer:  { n: '重錘', d: '從上方砸前面的人', w: 20, at: ['top'], wpn: 1, price: 200 },
  plow:    { n: '推土鏟', d: '這面受傷減半，很會推', w: 14, at: ['front', 'back'], price: 100 },
  spikes:  { n: '尖刺板', d: '撞過來的人被反傷', w: 8, at: ['front', 'back', 'left', 'right'], price: 60 },
  armor:   { n: '裝甲板', d: '替這面擋傷害，被打爛就沒了', w: 10, at: ['front', 'back', 'left', 'right', 'top'], price: 60 },
  thrust:  { n: '推進器', d: '更快，衝刺更猛', w: 10, at: ['back'], price: 120 }
};
const PHP = t => Math.round(22 + PT[t].w * 1.2);                       // 零件的血量
const PREP = t => PT[t].w <= 10 ? 60 : PT[t].w <= 20 ? 120 : 180;    // 零件從全壞修到全滿要幾秒
const DR = {
  wheel: { n: '一般輪', d: '平均', w: 8, spd: 1, grip: 1, turn: 1, push: 1, price: 0 },
  big:   { n: '大輪', d: '快但比較滑', w: 10, spd: 1.12, grip: .85, turn: 1, push: .95, price: 180 },
  track: { n: '履帶', d: '推力強、抓地好，但慢', w: 16, spd: .85, grip: 1.3, turn: .85, push: 1.35, price: 300 }
};
const BT = {
  small: { n: '小電池', d: '容量 80', w: 6, cap: 80, reg: 14, price: 0 },
  big:   { n: '大電池', d: '容量 130', w: 14, cap: 130, reg: 18, price: 220 }
};

// ---------- 擂台 ----------
const AR = {
  scrap: { n: '廢鐵場', d: '四角地刺、中央推板、場邊大鐵錘', col: 'linear-gradient(135deg,#3a4250,#1b2027)' },
  forge: { n: '熔爐場', d: '定時噴火口、邊緣熔岩溝', col: 'linear-gradient(135deg,#a8321c,#3a1208)' },
  ice:   { n: '冰面場', d: '地面打滑、中間冰窟窿', col: 'linear-gradient(135deg,#7fd3ff,#1d4d6b)' }
};
const AR_LATER = ['旋轉平台', '電網場', '礦坑軌道', '壓縮廠', '搖晃甲板', '雙層塔', '暗夜探照燈'];

// ---------- 對手 ----------
// sk：AI 技術（0～1）；st：打法 push 推人進陷阱、flank 繞側面、ram 衝撞
const B = (ch, m, dr = 'wheel', bt = 'small') => ({ ch, m, dr, bt });
const OPP = {
  can:    { n: '罐頭仔', nick: '生鏽新人', line: '拜託手下留情，我的車是借來的……', b: B('box', { front: 'plow' }), sk: .05, st: 'push', col: '#c8a96b' },
  hog:    { n: '刺蝟妹', nick: '撞我試試', line: '撞我啊？痛的是你喔～', b: B('box', { front: 'spikes', left: 'spikes', right: 'spikes', back: 'armor' }), sk: .15, st: 'ram', col: '#ff8ad8' },
  shadow1:{ n: '影子', nick: '銀翼翻轉手', line: '新來的？讓你見識什麼叫真正的翻轉。', b: B('wedge', { front: 'flipper', left: 'armor' }), sk: .3, st: 'flank', col: '#b04bff', rival: 1 },
  drill:  { n: '小電鑽', nick: '滾筒狂', line: '我的滾筒最喜歡吃楔形車了！', b: B('box', { front: 'drum', back: 'armor' }), sk: .3, st: 'flank', col: '#ffd23f' },
  fat:    { n: '大胖', nick: '推土王', line: '我不打你，我只是把你推進火裡。', b: B('heavy', { front: 'plow', back: 'armor' }, 'track'), sk: .35, st: 'push', col: '#ff8a1f' },
  shadow2:{ n: '影子', nick: '銀翼翻轉手', line: '上次是熱身，這次我認真了。', b: B('wedge', { front: 'flipper', left: 'armor', right: 'armor', top: 'hammer' }), sk: .45, st: 'flank', col: '#b04bff', rival: 1 },
  skate:  { n: '溜溜', nick: '冰上飛車', line: '冰上我最快，你追得到嗎？', b: B('long', { front: 'spinner', back: 'thrust' }, 'big'), sk: .45, st: 'ram', col: '#7fd3ff' },
  nail:   { n: '釘釘', nick: '錘子哥', line: '乖乖站好，我一錘就好。', b: B('box', { front: 'plow', left: 'armor', top: 'hammer' }), sk: .5, st: 'push', col: '#9aa3ad' },
  shadow3:{ n: '影子', nick: '銀翼翻轉手', line: '你進步很快……但冠軍只有一個。', b: B('wedge', { front: 'flipper', left: 'armor', right: 'armor', top: 'armor' }, 'wheel', 'big'), sk: .6, st: 'flank', col: '#b04bff', rival: 1 },
  gale:   { n: '狂風', nick: '鋸齒旋風', line: '轉速拉滿，碰到就碎！', b: B('box', { front: 'spinner', back: 'armor', left: 'armor' }), sk: .6, st: 'ram', col: '#3ddc84' },
  gang:   { n: '阿剛', nick: '鐵拳', line: '八強？我去年也在這裡把人打哭。', b: B('heavy', { front: 'drum', left: 'armor' }), sk: .6, st: 'flank', col: '#ff4d5a' },
  frost:  { n: '白霜', nick: '冰后', line: '準決賽就到此為止吧。', b: B('long', { front: 'spinner', back: 'armor', top: 'armor' }, 'track'), sk: .7, st: 'flank', col: '#e8f6ff' },
  shadowF:{ n: '影子', nick: '銀翼翻轉手', line: '終於等到你了。這一場，我不會再留手。', b: B('wedge', { front: 'flipper', left: 'armor', right: 'armor', top: 'armor' }, 'big', 'big'), sk: .82, st: 'flank', col: '#b04bff', rival: 1 }
};

// ---------- 對手比賽中的台詞 ----------
// hit 打中你一大下、hurt 被你打痛或打爛零件、low 快輸了、trap 你踩到陷阱
const TAUNT = {
  can:    { hit: ['欸？我打到了？', '對不起對不起！'], hurt: ['我的車是借來的啦！', '不要打那裡！'], low: ['我想回家了……'], trap: ['哇，看起來好痛'] },
  hog:    { hit: ['痛吧～', '刺刺的感覺如何？'], hurt: ['你、你敢打我？'], low: ['刺刺不夠多……'], trap: ['笨蛋，看路啦！'] },
  drill:  { hit: ['滾筒吃掉你！', '再來一口！'], hurt: ['我的滾筒！'], low: ['轉不動了……'], trap: ['哈，自己掉下去'] },
  fat:    { hit: ['推推推！', '你很輕喔'], hurt: ['唔，有兩下子'], low: ['我、我推不動了'], trap: ['歡迎來到火爐'] },
  skate:  { hit: ['太慢了！', '追不到吧～'], hurt: ['冰上居然被打到？'], low: ['滑……滑不動了'], trap: ['小心腳下喔'] },
  nail:   { hit: ['一錘一個！', '站好別動！'], hurt: ['嘖，閃得真快'], low: ['錘子好重……'], trap: ['不用我出手了'] },
  gale:   { hit: ['碎吧！', '轉速拉滿！'], hurt: ['刀片缺角了！'], low: ['轉速掉了……'], trap: ['風往那邊吹'] },
  gang:   { hit: ['這就是八強的拳頭！', '哭了沒？'], hurt: ['哼，有點意思'], low: ['不可能……'], trap: ['自己找死'] },
  frost:  { hit: ['冷吧？', '凍住了嗎？'], hurt: ['……你很煩'], low: ['冰……要裂了'], trap: ['冰下很冷喔'] },
  shadow1:{ hit: ['這就是翻轉。', '太好懂了。'], hurt: ['……運氣不錯。'], low: ['看來我小看你了。'], trap: ['連路都看不清？'] },
  shadow2:{ hit: ['上次沒學乖？', '你的破綻還是一樣多。'], hurt: ['嘖，你變強了。', '有點意思。'], low: ['不……我還沒認真！'], trap: ['這就是你的極限？'] },
  shadow3:{ hit: ['你追不上我的。', '看清楚了嗎？'], hurt: ['很好，再來！', '這才像樣。'], low: ['……你到底是什麼人？'], trap: ['太嫩了。'] },
  shadowF:{ hit: ['這一下，是替上次討回來的！', '冠軍是我的！'], hurt: ['哈……這才像話！', '全力來吧！'], low: ['輸給你……也不丟臉。'], trap: ['冠軍不會掉進這種陷阱。'] }
};

// ---------- 星星條件 ----------
// 都要在「贏了」的前提下才算
const CND = {
  win:   () => ['獲勝', r => true],
  hp:    p => [`獲勝時車身剩 ${p}% 以上`, r => r.hpLeft >= p],
  time:  s => [`${s} 秒內獲勝`, r => r.t <= s],
  ko:    () => ['擊倒對手（不靠裁判）', r => r.ko],
  keep:  () => ['沒有零件被打爛', r => r.lost === 0],
  noflip:() => ['全場沒被翻倒', r => !r.flipped],
  flip:  n => [`翻倒對手 ${n} 次`, r => r.flips >= n],
  brk:   n => [`打爛對手 ${n} 個零件`, r => r.brk >= n],
  haz:   n => [`陷阱對對手造成 ${n} 點傷害`, r => r.hazOut >= n],
  nohaz: () => ['沒被陷阱傷到', r => r.hazIn === 0],
  pit:   () => ['讓對手掉進冰窟窿', r => r.pit],
  hits:  n => [`武器命中 ${n} 次`, r => r.hits >= n]
};
const C = (k, ...a) => CND[k](...a);
// GE 畫好的圖（還沒畫的先用色塊和字）
for (const k of ['shadow1', 'shadow2', 'shadow3', 'shadowF']) OPP[k].img = 'art/opp_shadow.webp';
for (const k of ['can', 'hog', 'drill', 'fat', 'skate', 'nail', 'gale', 'gang', 'frost']) OPP[k].img = `art/opp_${k}.webp`;
for (const k of ['scrap', 'forge', 'ice']) AR[k].img = `art/ar_${k}.webp`;
for (const k of Object.keys(CH)) CH[k].img = `art/ch_${k}.png`;
for (const k of Object.keys(DR)) DR[k].img = `art/dr_${k}.png`;
for (const k of Object.keys(BT)) BT[k].img = `art/bt_${k}.png`;
for (const k of ['spinner', 'flipper', 'drum', 'hammer', 'armor', 'spikes', 'plow', 'thrust']) PT[k].img = `art/pt_${k}.png`;

// ---------- 主線（輕量級） ----------
const LIGHT = [
  { o: 'can',     ar: 'scrap', st: [C('win'), C('hp', 60), C('time', 90)] },
  { o: 'hog',     ar: 'scrap', st: [C('win'), C('keep'), C('ko')] },
  { o: 'shadow1', ar: 'scrap', st: [C('win'), C('noflip'), C('flip', 2)] },
  { o: 'drill',   ar: 'forge', st: [C('win'), C('brk', 1), C('haz', 15)] },
  { o: 'fat',     ar: 'forge', st: [C('win'), C('hp', 50), C('nohaz')] },
  { o: 'shadow2', ar: 'forge', st: [C('win'), C('ko'), C('keep')] },
  { o: 'skate',   ar: 'ice',   st: [C('win'), C('pit'), C('time', 60)] },
  { o: 'nail',    ar: 'ice',   st: [C('win'), C('hits', 6), C('hp', 50)] },
  { o: 'shadow3', ar: 'ice',   st: [C('win'), C('ko'), C('noflip')] },
  { o: 'gale',    ar: 'scrap', st: [C('win'), C('brk', 2), C('hp', 40)] }
];
LIGHT.forEach((s, i) => { s.i = i; s.first = 80 + i * 20; s.again = 25 + i * 5; });
const LOOT1 = ['plow', 'spikes', 'armor', 'drum', 'plow', 'flipper', 'thrust', 'hammer', 'armor', 'spinner'];   // 第一次打贏拆到的零件
// 淘汰賽：八強對戰樹。你一定在上半邊，宿敵一定在下半邊，決賽才碰頭
const KO = { rounds: [{ n: '八強', o: 'gang', ar: 'scrap', pay: 150, again: 60 }, { n: '四強', o: 'frost', ar: 'forge', pay: 200, again: 80 }, { n: '決賽', o: 'shadowF', ar: 'ice', pay: 400, again: 150 }],
  qf: [['你', 'gang'], ['frost', 'fat'], ['gale', 'nail'], ['shadowF', 'skate']] };
const STAR_MS = [[5, 100], [10, 150], [15, 200, 'armor'], [20, 250], [25, 300, 'spinner'], [30, 500]];

// ---------- 地圖挑戰（會受傷、獎勵只拿一次） ----------
const CHAL = {
  scrap: [
    { id: 's1', n: '用地刺傷害對手 9 點', o: 'can', ok: r => r.hzE.spike >= 9 },
    { id: 's2', n: '讓大鐵錘砸中對手', o: 'hog', ok: r => r.hzE.hammer >= 1 },
    { id: 's3', n: '用推板彈飛對手 2 次', o: 'can', ok: r => r.hzE.plate >= 2 }
  ],
  forge: [
    { id: 'f1', n: '讓對手被噴火口燒到 3 次', o: 'drill', ok: r => r.hzE.flame >= 3 },
    { id: 'f2', n: '讓對手在熔岩溝受到 15 點傷害', o: 'can', ok: r => r.hzE.lava >= 15 },
    { id: 'f3', n: '不碰任何陷阱打贏', o: 'fat', ok: r => r.win && r.hazIn === 0 }
  ],
  ice: [
    { id: 'i1', n: '把對手推進冰窟窿', o: 'hog', ok: r => r.pit },
    { id: 'i2', n: '60 秒內打贏', o: 'skate', ok: r => r.win && r.t <= 60 },
    { id: 'i3', n: '撐到最後不被擊倒', o: 'gale', ok: r => !r.koMe }
  ]
};
const CHAL_PAY = 150;

// ---------- 新手任務 ----------
const QUEST = [
  { id: 'tut', n: '完成教學戰', pay: 50 },
  { id: 'win1', n: '打贏主線第 1 場', pay: 80 },
  { id: 'swap', n: '在「機器人」換一個零件', pay: 50 },
  { id: 'buy', n: '在「工坊」買一個零件', pay: 50 },
  { id: 'repair', n: '等機器人修理完成一次', pay: 60 },
  { id: 'prhz', n: '在練習場用陷阱傷害對手', pay: 60 },
  { id: 'chal', n: '完成任一個地圖挑戰', pay: 100 },
  { id: 'star3', n: '主線任一場拿到 3 星', pay: 120 }
];

// ---------- 存檔 ----------
const KEY = 'scrap_save_v2';
function newSave() {
  const s = { v: 2, money: 200, nid: 1, inv: [], bots: [], slots: 1, cur: 0, own: { ch: { wedge: 1 }, dr: { wheel: 1 }, bt: { small: 1 } },
    tower: 0, stars: {}, ko: { r: 0, champ: 0 }, ar: { scrap: 1 }, arNew: {}, chal: {}, tut: 0, q: {}, qc: {}, ms: {}, seenQ: 0 };
  const it = t => { const x = { id: s.nid++, t, hp: 1, at: now() }; s.inv.push(x); return x.id; };
  s.bots.push({ ch: 'wedge', m: { front: it('flipper'), left: it('armor'), right: it('armor') }, dr: 'wheel', bt: 'small', hp: 1, at: now(), cls: 'light' });
  return s;
}
let SV = (() => { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v === 2) return s; } catch (e) { } return newSave(); })();
// 機器人塗裝（8 種免費顏色；null = 底盤原本的顏色）
const PAINT = [['原色', null], ['綠', 0x34d17a], ['橘', 0xff8a1f], ['藍', 0x3d84ff], ['紫', 0xb04bff], ['紅', 0xff4d5a], ['黃', 0xffd23f], ['白', 0xe8eef5], ['黑', 0x2a2e36]];
const botName = i => (SV.bots[i] && SV.bots[i].name) || `${i + 1} 號車`;
const botCol = i => { const b = SV.bots[i]; return b && b.col != null ? b.col : null; };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(SV)); } catch (e) { } };

// 目前血量（修理用真實時間算，關掉 App 也照樣在修）
const itemHP = x => Math.min(1, x.hp + (now() - x.at) / (PREP(x.t) * 1000));
const botHP = b => Math.min(1, b.hp + (now() - b.at) / (CLS[b.cls || 'light'].rep * 1000));
const itemLeft = x => (1 - itemHP(x)) * PREP(x.t);
const botLeft = b => (1 - botHP(b)) * CLS[b.cls || 'light'].rep;
const item = id => SV.inv.find(x => x.id === id);
const whereIs = id => { for (let i = 0; i < SV.bots.length; i++) for (const [m, v] of Object.entries(SV.bots[i].m)) if (v === id) return [i, m]; return null; };
// 機器人的組裝（零件 id → 種類），給數值計算和畫模型用
const spec = b => { const m = {}; for (const [k, v] of Object.entries(b.m)) { const x = item(v); if (x) m[k] = x.t; } return { ch: b.ch, m, dr: b.dr, bt: b.bt }; };
const addItem = (t, hp = 1) => { const x = { id: SV.nid++, t, hp, at: now() }; SV.inv.push(x); return x; };
function quest(id) { if (SV.q[id]) return; SV.q[id] = 1; save(); toast('新手任務完成：' + QUEST.find(q => q.id === id).n); refreshDots(); }
let toastT = 0;
function toast(t) { const e = $('toast'); e.textContent = t; e.style.opacity = 1; clearTimeout(toastT); toastT = setTimeout(() => e.style.opacity = 0, 2200); }
