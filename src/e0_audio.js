
// ---------- 音效（全部用程式合成，不用音檔） ----------
const AU = (() => {
  let ctx = null, master = null, nbuf = null, muted = false, lastT = {};
  try { muted = localStorage.getItem('scrap_mute') === '1'; } catch (e) { }
  function init() {
    if (ctx) { if (ctx.state !== 'running') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC(); master = ctx.createGain(); master.gain.value = muted ? 0 : .8;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6;
    master.connect(comp); comp.connect(ctx.destination);
    nbuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = nbuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // iOS：第一次觸控時放一個無聲的音，讓聲音通道打開
    const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0);
  }
  const ok = () => ctx && ctx.state === 'running' && !muted;
  const T = () => ctx.currentTime;
  function env(g, t, a, peak, d) { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(.0002, peak), t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); }
  function tone(type, f0, f1, dur, vol, dl = 0, a = .005) {
    const t = T() + dl, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    env(g, t, a, vol, dur); o.connect(g); g.connect(master); o.start(t); o.stop(t + a + dur + .05);
  }
  function noise(dur, vol, ft, f0, f1, q = 1, dl = 0, a = .003) {
    const t = T() + dl, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = nbuf; s.loop = true; f.type = ft; f.Q.value = q; f.frequency.setValueAtTime(f0, t); if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    env(g, t, a, vol, dur); s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random()); s.stop(t + a + dur + .05);
  }
  // 同一種聲音太密集就跳過，避免糊成一團
  const gate = (n, ms) => { const now = performance.now(); if (now - (lastT[n] || 0) < ms) return false; lastT[n] = now; return true; };
  const SFX = {
    click: () => { tone('square', 900, 700, .04, .14); },
    tab: () => { tone('triangle', 520, 780, .06, .12); },
    coin: () => { tone('square', 988, 988, .06, .1); tone('square', 1319, 1319, .18, .1, .07); },
    beep: () => { tone('square', 660, 660, .12, .14); },
    go: () => { tone('square', 1320, 1320, .3, .14); },
    ready: () => { tone('sine', 1400, 1800, .06, .14); },
    horn: () => { tone('sawtooth', 220, 220, .5, .18, 0, .02); tone('sawtooth', 277, 277, .5, .14, 0, .02); tone('sawtooth', 330, 330, .5, .12, 0, .02); noise(.6, .08, 'bandpass', 2000, 800, .8); },
    hit: k => { if (!gate('hit', 60)) return; tone('sine', 140 * (1.2 - k * .3), 45, .18 + k * .12, .35 * k + .1); noise(.08 + k * .1, .25 * k + .08, 'lowpass', 3000, 400); tone('square', 600 + Math.random() * 400, 300, .05, .05 * k); },
    clang: k => { if (!gate('clang', 50)) return; const f = 700 + Math.random() * 500; tone('square', f, f * .7, .25, .12 * k); tone('triangle', f * 1.51, f * 1.2, .35, .1 * k); noise(.15, .3 * k, 'highpass', 4000, 2000); tone('sine', 120, 50, .2, .3 * k); },
    flip: () => { noise(.18, .45, 'bandpass', 1800, 600, 1); tone('square', 180, 90, .08, .1); },
    swing: () => { noise(.22, .5, 'bandpass', 500, 1600, 1.2); },
    thud: () => { tone('sine', 110, 35, .35, .55); noise(.2, .3, 'lowpass', 1200, 200); tone('square', 420, 300, .12, .06, .02); },
    crunch: () => { noise(.35, .45, 'bandpass', 2500, 500, 1.5); tone('sawtooth', 300, 60, .3, .15); for (let i = 0; i < 5; i++) tone('square', 1200 + Math.random() * 1500, 800, .03, .05, .08 + i * .07); },
    spike: () => { if (!gate('spike', 120)) return; tone('square', 1600, 900, .05, .08); noise(.07, .15, 'highpass', 3000, 3000); },
    boing: () => { tone('sine', 180, 520, .25, .3); noise(.12, .2, 'lowpass', 900, 300); },
    boom: () => { tone('sine', 90, 28, .7, .7); noise(.7, .5, 'lowpass', 2000, 120); },
    dash: () => { noise(.3, .65, 'bandpass', 400, 2500, 1); tone('sawtooth', 90, 180, .25, .08); },
    skid: () => { if (!gate('skid', 180)) return; noise(.18, .3, 'bandpass', 2600, 2200, 3); },
    sizzle: () => { if (!gate('sizzle', 250)) return; noise(.4, .18, 'highpass', 5000, 3000, .7); tone('sine', 80, 60, .2, .1); },
    fall: () => { tone('sine', 900, 120, .9, .2); noise(.6, .25, 'lowpass', 800, 150, 1, .7); },
    ko: () => { SFX.boom(); noise(2.2, .14, 'bandpass', 900, 1400, .5, .15, .4); },
    star: i => { const f = [1047, 1319, 1568][i] || 1568; tone('square', f, f, .2, .1); tone('sine', f * 2, f * 2, .3, .05); },
    win: () => { [523, 659, 784, 1047].forEach((f, i) => tone('square', f, f, i === 3 ? .5 : .12, .1, i * .12)); },
    lose: () => { [392, 330, 262].forEach((f, i) => tone('triangle', f, f * .97, .3, .14, i * .22)); },
    burn: () => { if (!gate('burn', 900)) return; noise(1.3, .5, 'bandpass', 500, 1200, .5, 0, .08); }
  };
  function play(n, k = 1) { if (!ok() || !SFX[n]) return; try { SFX[n](k); } catch (e) { } }
  // 持續的聲音：引擎、旋轉刀
  const loops = [];
  function loop(kind) {
    if (!ctx) return null;
    const g = ctx.createGain(); g.gain.value = 0; g.connect(master);
    const o = ctx.createOscillator(), f = ctx.createBiquadFilter();
    if (kind === 'engine') { o.type = 'sawtooth'; f.type = 'lowpass'; f.frequency.value = 380; }
    else { o.type = 'sawtooth'; f.type = 'bandpass'; f.Q.value = 3; f.frequency.value = 1500; }
    o.frequency.value = 60; o.connect(f); f.connect(g); o.start();
    const L = { set(freq, vol) { const t = T(); o.frequency.setTargetAtTime(freq, t, .05); if (kind !== 'engine') f.frequency.setTargetAtTime(freq * 2.2, t, .05); g.gain.setTargetAtTime(muted ? 0 : vol, t, .06); }, stop() { try { g.gain.setTargetAtTime(0, T(), .05); o.stop(T() + .3); } catch (e) { } } };
    loops.push(L); return L;
  }
  function stopLoops() { while (loops.length) loops.pop().stop(); }
  function setMute(m) { muted = m; try { localStorage.setItem('scrap_mute', m ? '1' : '0'); } catch (e) { } if (master) master.gain.value = m ? 0 : .8; }
  for (const ev of ['pointerdown', 'touchend', 'keydown']) addEventListener(ev, init, { passive: true });
  return { init, play, loop, stopLoops, setMute, get muted() { return muted; } };
})();
