// 音: WebAudio だけで鳴らす。旋律は8分音符ごと(音名 / - のばす / . 休み)、伴奏は和音から自動で作る
const SND = (() => {
  let ac = null, master, bgmG, sfxG, cur = null, timer = 0, nextT = 0, step = 0, noise; const vol = { bgm: .5, sfx: .7 };
  const N = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
  const midi = s => N[s.slice(0, -1)] + 12 * (+s.slice(-1) + 1), hz = m => 440 * 2 ** ((m - 69) / 12);
  const chord = c => { const m = c.match(/^([A-G]#?)(m?)(7?)$/), r = N[m[1]]; return [r, r + (m[2] ? 3 : 4), r + 7]; };
  const TUNES = {
    title: { bpm: 92, style: 'arp', ch: 'Am F G Am F G Em Am', mel: 'A4 - C5 - E5 - - D5 C5 - A4 - F4 - - . G4 - B4 - D5 - - C5 A4 - - - - - . . F5 - E5 - C5 - A4 - G4 - B4 - D5 - - - E5 - D5 B4 G4 - E4 - A4 - - - - - . .' },
    field: { bpm: 126, style: 'march', ch: 'C G Am F C G F C Am Em F C Dm G C C', mel: 'G4 - C5 D5 E5 - D5 C5 D5 - G4 - - - A4 B4 C5 - A4 C5 E5 - D5 C5 A4 - - - - - G4 A4 G4 - C5 D5 E5 - G5 E5 D5 - B4 - G4 - - . A4 C5 F5 - E5 - D5 - C5 - - - - - . . E5 - A4 C5 E5 - - D5 B4 - G4 - E4 - - . F4 A4 C5 - D5 - C5 A4 G4 - - - E4 - . . F4 A4 D5 - F5 - E5 D5 B4 - D5 - G5 - - F5 E5 - D5 - C5 - - - - - . . . . . .' },
    town: { bpm: 100, style: 'soft', ch: 'F Dm G C F Dm G C', mel: 'A4 - C5 - D5 C5 A4 - F4 - A4 - D5 - - . D5 - C5 B4 G4 - A4 B4 C5 - - - G4 - . . A4 - C5 - F5 - E5 C5 D5 - A4 - F4 - - . G4 A4 B4 - D5 - B4 G4 C5 - - - - - . .' },
    dungeon: { bpm: 84, style: 'dark', ch: 'Em Em C B Em Am C B', mel: 'E4 - - G4 - - F#4 - E4 - - - B3 - - . C4 - - E4 - - G4 - F#4 - - - D#4 - - . B4 - - A4 - - G4 - A4 - - E4 - - C4 - G4 - F#4 - E4 - C4 - B3 - - - - - . .' },
    castle: { bpm: 96, style: 'dark', ch: 'Dm A# A Dm Gm Dm A Dm', mel: 'D4 - F4 - A4 - - G#4 A#4 - A4 - F4 - D4 - C#4 - E4 - A4 - G4 - F4 - E4 - D4 - - . A#4 - - A4 G4 - D4 - F4 - A4 - D5 - - . C#5 - A4 - G4 - E4 - D4 - - - - - . .' },
    battle: { bpm: 144, style: 'drive', ch: 'Am Am F G Am C F E', mel: 'A4 . A4 C5 E5 - D5 C5 A4 - E4 G4 A4 - - . F4 A4 C5 - F5 - E5 C5 D5 - B4 - G4 - B4 D5 E5 . E5 D5 C5 - A4 C5 G5 - E5 - C5 - E5 - F5 E5 D5 C5 A4 - C5 - B4 - G#4 - E4 - . .' },
    boss: { bpm: 156, style: 'drive', ch: 'Dm Dm A# C Dm F Gm A', mel: 'D5 - A4 D5 F5 - E5 D5 C5 - A4 - D5 - - . A#4 D5 F5 - G5 - F5 D5 E5 - C5 - G4 - C5 E5 A5 - G5 F5 E5 - D5 - C5 - A4 C5 F5 - E5 - D5 - A#4 - G4 - A#4 D5 C#5 - E5 - A5 - - .' },
    night: { bpm: 72, style: 'soft', ch: 'Am Em F C Dm Am E Am', mel: 'E5 - - C5 B4 - A4 - B4 - - G4 E4 - - - A4 - - C5 F5 - E5 - E5 - D5 C5 G4 - - - F4 - A4 - D5 - - F5 E5 - - C5 A4 - - - B4 - C5 B4 G#4 - E4 - A4 - - - - - . .' },
    haru: { bpm: 138, style: 'drive', ch: 'Am Em F C Dm Am E Am F G C Am F G C C', mel: 'E5 - - C5 B4 - A4 - B4 - - G4 E4 - - - A4 - - C5 F5 - E5 - E5 - D5 C5 G4 - - - F4 - A4 - D5 - - F5 E5 - - C5 A4 - - - B4 - C5 B4 G#4 - E4 - A4 - - - - - . . A4 - C5 - F5 - E5 - D5 - - B4 G4 - - - C5 - E5 - G5 - E5 - C5 - - B4 A4 - - - A4 - C5 - F5 - A5 - G5 - F5 D5 B4 - - - C5 - - E5 G5 - E5 - C5 - - - - - . .' },
    end: { bpm: 88, style: 'soft', ch: 'C Em F G Am Em F G F G Em Am Dm G C C', mel: 'E5 - D5 C5 G4 - C5 - B4 - - - G4 - . . A4 - C5 - F5 - E5 C5 D5 - - - - - . . C5 - E5 - A5 - G5 E5 G5 - E5 - B4 - . . A4 C5 F5 - E5 - C5 - D5 - - - G4 - . . F5 - E5 - C5 - A4 - B4 - D5 - G5 - - . E5 - D5 B4 G4 - B4 - C5 - - - A4 - . . F4 - A4 - D5 - F5 - E5 - D5 - B4 - G4 - C5 - - - - - - - - - . . . . . .' },
  };
  for (const t of Object.values(TUNES)) { t.m = t.mel.split(' '); t.c = t.ch.split(' ').map(chord); }
  function on() {
    try {
      if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.connect(ac.destination); master.gain.value = .55; bgmG = ac.createGain(); bgmG.connect(master); sfxG = ac.createGain(); sfxG.connect(master); set(); noise = ac.createBuffer(1, ac.sampleRate * .4, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; if (cur) start(); }
      if (ac.state !== 'running') ac.resume();
    } catch (e) { ac = null; }
  }
  function set(o) { Object.assign(vol, o); if (ac) { bgmG.gain.value = vol.bgm * .5; sfxG.gain.value = vol.sfx; } }
  function tone(f, t, d, type, v, out, slide) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.setValueAtTime(v * .8, t + d * .6); g.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(g); g.connect(out); o.start(t); o.stop(t + d + .02); }
  function hit(t, d, v, fr, out, ty = 'highpass') { const s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter(); s.buffer = noise; f.type = ty; f.frequency.value = fr; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + d); s.connect(f); f.connect(g); g.connect(out); s.start(t); s.stop(t + d); }
  function sched() {
    if (!ac || !cur) return; const T = TUNES[cur], q = 30 / T.bpm; if (nextT < ac.currentTime) nextT = ac.currentTime + .05;
    while (nextT < ac.currentTime + .3) {
      const i = step % T.m.length, n = T.m[i], c = T.c[(i >> 3) % T.c.length], b = i % 8, st = T.style;
      if (n !== '-' && n !== '.') { let L = 1; while (T.m[i + L] === '-') L++; tone(hz(midi(n)), nextT, q * L * .95, st === 'soft' || st === 'arp' ? 'triangle' : 'square', st === 'soft' || st === 'arp' ? .34 : .13, bgmG); if (st !== 'dark') tone(hz(midi(n) - 12), nextT, q * L * .8, 'triangle', .1, bgmG); }
      const B = 36 + c[0], P = 60 + c[[0, 1, 2, 1][b % 4]] - (c[0] > 7 ? 12 : 0);
      if (st === 'drive') { tone(hz(B + (b % 2 ? 12 : 0)), nextT, q * .8, 'sawtooth', .13, bgmG); hit(nextT, .04, b % 2 ? .05 : .09, 7000, bgmG); if (b % 4 === 2) hit(nextT, .13, .24, 1500, bgmG); if (b % 4 === 0) tone(130, nextT, .12, 'sine', .5, bgmG, 45); }
      if (st === 'march') { if (b % 4 === 0) tone(hz(B), nextT, q * 1.6, 'triangle', .38, bgmG); if (b % 4 === 2) { tone(hz(B + 7), nextT, q * 1.2, 'triangle', .28, bgmG); hit(nextT, .07, .1, 3000, bgmG); } if (b % 2) tone(hz(P), nextT, q * .6, 'square', .045, bgmG); }
      if (st === 'soft') { if (b % 4 === 0) tone(hz(B), nextT, q * 3, 'triangle', .3, bgmG); tone(hz(P), nextT, q * 1.2, 'sine', .13, bgmG); }
      if (st === 'arp') { if (b === 0) tone(hz(B), nextT, q * 7, 'triangle', .32, bgmG); tone(hz(P), nextT, q, 'square', .045, bgmG); }
      if (st === 'dark') { if (b === 0) tone(hz(B), nextT, q * 6, 'sawtooth', .1, bgmG); if (b === 4) tone(hz(B + 7), nextT, q * 3, 'triangle', .22, bgmG); if (b % 4 === 3) tone(hz(P + 12), nextT, q * .7, 'sine', .07, bgmG); }
      step++; nextT += q;
    }
  }
  function start() { clearInterval(timer); step = 0; nextT = 0; if (ac) timer = setInterval(sched, 90); }
  function bgm(id) { if (cur === id) return; cur = id; start(); if (!id) clearInterval(timer); }
  const seq = (a, d, type, v) => a.forEach((n, i) => n && tone(hz(midi(n)), ac.currentTime + i * d, d * 1.5, type, v, sfxG));
  const FX = {
    tap: () => tone(880, ac.currentTime, .05, 'square', .08, sfxG), ok: () => seq(['E5', 'A5'], .06, 'square', .1), no: () => tone(170, ac.currentTime, .14, 'square', .12, sfxG),
    tile: () => { hit(ac.currentTime, .05, .5, 1800, sfxG, 'bandpass'); tone(420, ac.currentTime, .04, 'triangle', .3, sfxG, 180); }, draw: () => hit(ac.currentTime, .025, .16, 2600, sfxG, 'bandpass'),
    call: () => seq(['C5', 'G5'], .07, 'square', .16), riichi: () => seq(['A4', 'E5', 'A5', 'E6'], .07, 'square', .16), win: () => seq(['C5', 'E5', 'G5', 'C6', 'E6'], .08, 'square', .16), foewin: () => seq(['A4', 'F4', 'D4', 'B3'], .1, 'sawtooth', .16),
    hit: () => { hit(ac.currentTime, .16, .5, 500, sfxG, 'lowpass'); tone(260, ac.currentTime, .16, 'square', .18, sfxG, 60); }, big: () => { hit(ac.currentTime, .35, .8, 900, sfxG, 'lowpass'); tone(340, ac.currentTime, .32, 'sawtooth', .24, sfxG, 40); }, weak: () => tone(300, ac.currentTime, .09, 'square', .12, sfxG, 200),
    hurt: () => { hit(ac.currentTime, .25, .6, 700, sfxG, 'lowpass'); tone(160, ac.currentTime, .24, 'sawtooth', .22, sfxG, 50); }, magic: () => seq(['E5', 'G#5', 'B5', 'E6', 'G#6'], .05, 'sine', .22), ult: () => seq(['A4', 'C5', 'E5', 'A5', 'C6', 'E6', 'A6'], .05, 'square', .14), heal: () => seq(['C5', 'E5', 'G5', 'C6'], .07, 'sine', .25),
    die: () => tone(440, ac.currentTime, .4, 'square', .16, sfxG, 50), chest: () => seq(['G4', 'C5', 'E5', 'G5'], .09, 'square', .15), stairs: () => seq(['C4', 'A3', 'F3'], .09, 'triangle', .35), level: () => seq(['C5', 'C5', 'C5', 'E5', 'G5', 'E5', 'G5', 'C6'], .09, 'square', .15), inn: () => seq(['C5', 'E5', 'D5', 'G5', 'E5', 'C5'], .2, 'triangle', .3), victory: () => seq(['G4', 'C5', 'E5', 'G5', null, 'E5', 'G5', 'C6'], .1, 'square', .15), lose: () => seq(['E4', 'D#4', 'D4', 'C#4', 'C4'], .26, 'triangle', .35), encounter: () => seq(['A5', 'D#5', 'A5', 'D#5', 'A4'], .05, 'sawtooth', .13),
  };
  const fx = id => { if (ac && ac.state === 'running' && vol.sfx > 0) try { FX[id](); } catch (e) { /* 音が出なくても遊べる */ } };
  addEventListener('pointerdown', on, true); addEventListener('keydown', on, true); addEventListener('touchend', on, true);
  document.addEventListener('visibilitychange', () => { if (ac) document.hidden ? ac.suspend() : ac.resume(); });
  return { bgm, fx, set, vol, TUNES };
})();
