// RTAモード: 止まらない時計、区間の記録、自己ベスト、証明コード、記録の画像と文字
// 証明コードは記録の全部に印(HMAC-SHA256)をつけたもの。数字を書きかえると合わなくなる。
// ただし鍵はこのファイルの中にあるので、プログラムを読める人の偽造までは防げない(防ぐにはサーバーが要る)。
const RTA = (() => {
  const RUN = 'mjrpg1t', BEST = 'mjrpg1b', LEGS = [['haku', '白の塔'], ['hatsu', '發の森'], ['chun', '中の火山'], ['end', '魔王城']], JOBS = Object.keys(DATA.JOBS), CAP = 0xffffff * 100, N = DATA.NERVE;
  const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 保存できない環境 */ } };
  const num = (v, m = 1e14) => Number.isFinite(+v) ? Math.max(0, Math.min(m, Math.floor(+v))) : 0;

  // ---- 印(その場で計算できるよう、同期のSHA-256)
  const PR = []; for (let n = 2; PR.length < 64; n++) if (PR.every(p => n % p)) PR.push(n); const frac = x => (x - Math.floor(x)) * 4294967296 >>> 0, K = PR.map(p => frac(Math.cbrt(p))), H0 = PR.slice(0, 8).map(p => frac(Math.sqrt(p)));
  function sha(b) {
    const n = b.length, m = new Uint8Array((n + 72) >> 6 << 6), dv = new DataView(m.buffer), h = H0.slice(), w = new Uint32Array(64), R = (x, k) => x >>> k | x << 32 - k; m.set(b); m[n] = 128; dv.setUint32(m.length - 4, n * 8);
    for (let o = 0; o < m.length; o += 64) {
      for (let i = 0; i < 64; i++) w[i] = i < 16 ? dv.getUint32(o + i * 4) : w[i - 16] + (R(w[i - 15], 7) ^ R(w[i - 15], 18) ^ w[i - 15] >>> 3) + w[i - 7] + (R(w[i - 2], 17) ^ R(w[i - 2], 19) ^ w[i - 2] >>> 10);
      let [a, c, d, e, f, g, i2, j] = h; // a,b,c,d,e,f,g,h
      for (let i = 0; i < 64; i++) { const t = j + (R(f, 6) ^ R(f, 11) ^ R(f, 25)) + (f & g ^ ~f & i2) + K[i] + w[i] | 0, u = (R(a, 2) ^ R(a, 13) ^ R(a, 22)) + (a & c ^ a & d ^ c & d) | 0; j = i2; i2 = g; g = f; f = e + t | 0; e = d; d = c; c = a; a = t + u | 0; }
      [a, c, d, e, f, g, i2, j].forEach((v, i) => { h[i] = h[i] + v >>> 0; });
    }
    return Uint8Array.from(h.flatMap(v => [v >>> 24, v >>> 16 & 255, v >>> 8 & 255, v & 255]));
  }
  const bytes = s => new TextEncoder().encode(s), join = (...a) => Uint8Array.from(a.flatMap(x => [...x])), KEY = sha(bytes('dora-dora-quest/rta/2'));
  const mac = b => { const k = new Uint8Array(64); k.set(KEY); return sha(join(k.map(x => x ^ 92), sha(join(k.map(x => x ^ 54), b)))); };
  const hex = b => [...b].map(x => x.toString(16).padStart(2, '0')).join(''), seal = s => hex(mac(bytes(s)).slice(0, 12));

  // ---- 走っている挑戦。時計は出発の時刻からの差なので、閉じているあいだも進む
  const fresh = () => ({ id: hex(crypto.getRandomValues(new Uint8Array(6))), t0: Date.now(), seen: 0, sp: [0, 0, 0, 0], win: 0, lose: 0, cut: 0, st: 0, open: false, boons: [] });
  let r = null, at = 0, kept = 0, mem = [];
  const keep = () => { if (!r) return; const s = JSON.stringify(r); write(RUN, { s, m: seal(s) }); };
  const saved = () => { const o = read(RUN); if (!o || typeof o.s !== 'string' || seal(o.s) !== o.m) return null; try { return JSON.parse(o.s); } catch (e) { return null; } };
  const of = o => Math.min(CAP, Math.max(o.seen, Date.now() - o.t0));
  const fmt = (ms, f = true) => { const d = Math.floor(ms / 100), s = Math.floor(d / 10), p = n => String(n).padStart(2, '0'); return `${Math.floor(s / 3600)}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}${f ? '.' + d % 10 : ''}`; };
  const gap = ms => (ms < 0 ? '-' : '+') + fmt(Math.abs(ms)).replace(/^0:/, '');
  const show = () => { document.querySelectorAll('.rt').forEach(e => { e.textContent = r ? fmt(r.seen, false) : ''; }); document.querySelectorAll('.rn').forEach(e => { e.textContent = r && r.st ? `いきおい${r.st}` : ''; }); };
  function tick() {
    if (!r) return; const now = performance.now(), want = r.seen + now - at; at = now; if (Date.now() - r.t0 < want - 2000) r.t0 = Date.now() - want; // 端末の時計を もどしても 記録は縮まない
    r.seen = of(r); if (now - kept > 1000) { kept = now; keep(); } show();
  }
  setInterval(tick, 200); const go = o => { r = o; at = performance.now(); tick(); keep(); return r; };
  addEventListener('pagehide', () => { tick(); keep(); }); document.addEventListener('visibilitychange', () => { tick(); keep(); });
  function toast(s) { const d = document.createElement('div'); d.className = 'rtoast'; d.textContent = s; $('#app').append(d); setTimeout(() => d.remove(), 5000); }

  // ---- 証明コード: 版1 番号6 出発4 区間3×4 レベル・勝ち・負け・中断 各1 仲間と支度2 名前 印10
  const AB = '0123456789ABCDEFGHJKMNPQRSTVWXYZ', be = (v, n) => Array.from({ length: n }, (_, i) => Math.floor(v / 256 ** (n - 1 - i)) & 255);
  function encode(x) {
    const p = x.party.slice(1).map(j => JOBS.indexOf(j)), bo = x.boons.map(b => DATA.BOONS.findIndex(q => q.id === b)), nm = [...x.name].flatMap(c => c.length > 1 ? [255, 31] : be(c.charCodeAt(0), 2)).slice(0, 16);
    const b = join([2], x.id.match(/../g).map(h => parseInt(h, 16)), be(Math.floor(x.t0 / 1000), 4), x.sp.flatMap(t => be(Math.floor(t / 100), 3)), [x.lv, x.win, x.lose, x.cut].map(v => Math.min(255, v)), be(p[0] | p[1] << 3 | p[2] << 6 | bo[0] << 9 | bo[1] << 12, 2), nm), all = join(b, mac(b).slice(0, 10));
    let s = '', v = 0, n = 0; for (const q of all) { v = v << 8 | q; n += 8; while (n >= 5) { n -= 5; s += AB[v >>> n & 31]; } v &= (1 << n) - 1; } if (n) s += AB[v << 5 - n & 31]; return 'DDQ-' + s.match(/.{1,5}/g).join('-');
  }
  function decode(c) {
    const s = String(c).normalize('NFKC').toUpperCase().replace(/[‐‑–—ー−]/g, '-').replace(/^[\s\S]*?DDQ/, '').replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1'); if (!s || [...s].some(q => !AB.includes(q))) return null;
    const a = []; let v = 0, n = 0; for (const q of s) { v = v << 5 | AB.indexOf(q); n += 5; if (n >= 8) { n -= 8; a.push(v >>> n & 255); } v &= (1 << n) - 1; }
    if (v || a.length < 39 || a[0] !== 2) return null; const b = Uint8Array.from(a.slice(0, -10)); if (hex(mac(b).slice(0, 10)) !== hex(a.slice(-10))) return null;
    const g = (i, k) => a.slice(i, i + k).reduce((x, y) => x * 256 + y, 0), z = g(27, 2), sp = [0, 1, 2, 3].map(i => g(11 + i * 3, 3) * 100); let name = ''; for (let i = 29; i + 1 < b.length; i += 2) name += String.fromCharCode(g(i, 2));
    if (sp.some((t, i) => i && t < sp[i - 1])) return null;
    return { id: hex(a.slice(1, 7)), t0: g(7, 4) * 1000, sp, t: sp[3], lv: a[23], win: a[24], lose: a[25], cut: a[26], party: ['hero', z & 7, z >> 3 & 7, z >> 6 & 7].map(j => typeof j === 'string' ? j : JOBS[j]), boons: [z >> 9 & 7, z >> 12 & 7].map(i => DATA.BOONS[i]?.id).filter(Boolean), name, code: encodeSame(c) };
  }
  const encodeSame = c => { const s = String(c).normalize('NFKC').toUpperCase().replace(/^[\s\S]*?DDQ/, '').replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1'); return 'DDQ-' + s.match(/.{1,5}/g).join('-'); };

  // ---- 記録。コードのないものは、時計が止まる前のきまりの記録
  const runs = () => { const o = read(BEST), a = Array.isArray(o) ? o : mem; return a.map(x => x && x.code ? decode(x.code) : x && x.t ? { old: true, t: num(x.t), sp: LEGS.map((_, i) => num(x.sp && x.sp[i])), t0: num(x.d) - num(x.t), lv: num(x.lv), win: num(x.win), lose: num(x.lose), cut: num(x.n), name: String(x.name || '').slice(0, 8), party: (Array.isArray(x.party) ? x.party : ['hero']).filter(j => JOBS.includes(j)).slice(0, 4), boons: [], raw: x } : null).filter(Boolean).sort((a, b) => !!a.old - !!b.old || a.t - b.t); };
  const best = () => runs().find(x => !x.old);
  const day = x => { const d = new Date(x.t0 + x.t); return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`; }, boon = x => x.boons.map(b => DATA.BOONS.find(q => q.id === b).name).join('・');
  const tail = x => `戦闘${x.win + x.lose}回 全滅${x.lose}回 中断${x.cut}回`;
  const text = x => [`${INFO.title} RTA${x.old ? '(前のきまり)' : ''}`, `記録 ${fmt(x.t)}`, ...LEGS.map((l, i) => `${l[1]} ${fmt(x.sp[i])}`), tail(x), `${x.name} レベル${x.lv} / ${x.party.slice(1).map(j => DATA.JOBS[j].name).join('・')}`, ...(x.old ? [] : [`旅支度 ${boon(x)}`]), day(x), ...(x.old ? [] : [`挑戦番号 ${x.id}`, `証明コード ${x.code}`])].join('\n');
  function card(x, top) {
    const { c, q, W, H, T } = UI.board(1200); T(`${INFO.title} RTA`, W / 2, 76, 28, '#f0c040', 'center'); T(fmt(x.t), W / 2, 158, 92, '#fffdf4', 'center'); T(x.old ? '前のきまりの記録' : top ? '自己ベスト' : '魔王テンホウ 討伐', W / 2, 226, 26, '#f0c040', 'center');
    x.party.forEach((j, i) => { const f = SPR.face(j); q.drawImage(f, W / 2 - 280 + i * 144, 258, 128, 128 * f.height / f.width); }); T(`${x.name}　レベル${x.lv}`, W / 2, 420, 28, '#fbf3dc', 'center'); if (!x.old) T(`旅支度　${boon(x)}`, W / 2, 462, 24, '#fbf3dc', 'center');
    LEGS.forEach((l, i) => { const y = 530 + i * 78, w = x.sp[i] - (i ? x.sp[i - 1] : 0); q.fillStyle = i === 3 ? '#8a1f18' : '#2c5a46'; q.fillRect(62, y - 32, W - 124, 64); T(l[1], 84, y, 30); q.textAlign = 'right'; q.font = '32px "DotGothic16",sans-serif'; q.fillText(fmt(x.sp[i]), W - 84, y); q.font = '20px "DotGothic16",sans-serif'; q.fillStyle = '#a8d0bc'; q.fillText('+' + fmt(w), W - 290, y); });
    T(tail(x).replaceAll(' ', '　'), W / 2, 842, 26, '#fbf3dc', 'center'); T(`${day(x)}　作者 ${INFO.author}`, W / 2, 884, 22, '#a8d0bc', 'center');
    if (!x.old) { q.fillStyle = '#fbf3dc'; q.fillRect(56, 916, W - 112, 232); T(`証明コード　挑戦番号 ${x.id}`, W / 2, 946, 22, '#8a1f18', 'center'); const g = x.code.split('-'); for (let i = 0; i < g.length; i += 5) T(g.slice(i, i + 5).join('-') + (i + 5 < g.length ? '-' : ''), W / 2, 986 + i / 5 * 38, 30, '#1c2430', 'center'); }
    return c;
  }
  async function view(x, note = '') {
    if (document.fonts) await document.fonts.ready; const b = best(), c = card(x, b && b.id === x.id), url = c.toDataURL('image/png'), s = text(x);
    const file = new File([Uint8Array.from(atob(url.split(',')[1]), k => k.charCodeAt(0))], 'rta.png', { type: 'image/png' }); let can = false; try { can = !!navigator.canShare && navigator.canShare({ files: [file] }); } catch (e) { /* 使えない環境 */ }
    await UI.pick('RTAの記録', [...(can ? [{ label: '画像を共有・保存' }] : []), { label: '文字をコピー' }], { wide: 1, close: 'とじる', html: `${note}${UI.cardImg(url, 'RTAの記録')}<textarea id="code" readonly aria-label="記録の文字" style="height:auto" rows="13">${esc(s)}</textarea><p id="cst" style="font-size:14px;min-height:22px;margin-top:6px"></p>`, init: d => {
      const say = m => { d.querySelector('#cst').textContent = m; }; UI.copier(d.querySelector(`[data-i="${can ? 1 : 0}"]`), d.querySelector('#code'), say);
      if (can) d.querySelector('[data-i="0"]').addEventListener('click', async e => { e.stopPropagation(); try { await navigator.share({ files: [file] }); } catch (x) { if (x.name !== 'AbortError') say('ここでは 共有を開けません。上の絵を 長押しして保存してください。'); } });
    } });
  }
  async function verify() {
    const c = await UI.ask('証明コードを確かめる', '<p style="font-size:14px">DDQ- で始まるコードを 貼りつけてください。記録の文字を まるごと貼っても かまいません。</p><textarea id="cin" aria-label="証明コード"></textarea>', 'cin', '確かめる'); if (!c) return; const x = decode(c.replace(/[\s\S]*(DDQ)/i, '$1'));
    if (!x) return UI.say('印が 合いません。コードが 欠けているか、書きかえられています。');
    await view(x, '<p style="color:var(--gold)">印が 合いました。下の記録は コードから 作りなおしたものです。見せられた画像の 時間や名前と 同じか くらべてください。</p>');
  }
  return {
    fmt, view, verify, runs, best, toast, day, boon, encode, decode, seal, on: () => !!r, now: () => r ? r.seen : 0, has: b => !!r && r.boons.includes(b), of, saved, keep,
    begin(boons) { return go({ ...fresh(), boons }); }, resume(o) { if (o.open) { o.open = false; o.cut++; } return go(o); }, leave() { tick(); keep(); r = null; show(); },
    // いきおい: 早く勝つと増え、休む・逃げる・負けると消える
    rate: () => r ? 1 + r.st * N.rate : 1, rest() { if (r) { r.st = Math.min(r.st, r.boons.includes('band') ? 2 : 0); keep(); show(); } },
    fight(on) { if (r) { r.open = on; keep(); } }, over(res, hands, boss) { if (!r) return; r.open = false; if (res === 'win') { r.win++; if (boss || hands <= N.hands) r.st = Math.min(N.max, r.st + 1); } else { r.st = 0; if (res === 'lose') r.lose++; } keep(); show(); },
    split(flag) { const i = LEGS.findIndex(l => l[0] === flag); if (!r || i < 0) return; tick(); r.sp[i] = Math.floor(r.seen); keep(); const b = best(); if (i < 3) toast(`${LEGS[i][1]} 突破　${fmt(r.sp[i])}${b ? `\n自己ベストとの差 ${gap(r.sp[i] - b.sp[i])}` : ''}`); },
    finish(o) { const x = decode(encode({ ...r, ...o })), all = [x, ...runs()]; mem = [...all.filter(y => !y.old).sort((a, b) => a.t - b.t).slice(0, 10).map(y => ({ code: y.code })), ...all.filter(y => y.old).map(y => y.raw)]; write(BEST, mem); r = null; show(); try { localStorage.removeItem(RUN); } catch (e) { /* 保存できない環境 */ } return x; },
  };
})();
