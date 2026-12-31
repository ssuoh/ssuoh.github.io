// ゲーム全体: 題名、地図を歩く、町、メニュー、戦闘の前後、セーブ
const GAME = (() => {
  const KEY = 'mjrpg1', D = DATA, B = BATTLE, face = j => SPR.url('j' + j, () => SPR.face(j));
  const NAMES = { warrior: 'ガンテツ', cleric: 'シロハ', mage: 'ドラミチ', thief: 'ナキマル', seer: 'ミライ', jester: 'サイコ' };
  let S = null, map = null, held = null, path = null, busy = true, mobs = [], calm = 0;
  const P = { x: 0, y: 0, d: 0, px: 0, py: 0, t: 1, fr: 0 }; let trail = [];
  const g = { set: { assist: true, oneTap: false, fast: false, easy: false, bgm: .5, sfx: .7 } };
  let easy0 = false; // RTA中は難しさを固定し、ふだんの設定を控えておく
  let crew = null; // 1人で挑む試練のあいだの顔ぶれ
  const party = g.party = () => crew || S.active.map(j => S.roster[j]);
  g.aid = () => g.set.easy && g.set.assist; // 打牌の補助は 初心者モードだけ

  // ---- セーブ
  const pack = () => ({ v: 1, active: S.active, roster: S.roster, gold: S.gold, items: S.items, bag: S.bag, flags: S.flags, opened: S.opened, town: S.town, visited: S.visited, hints: S.hints, time: S.time, rec: S.rec, art: 1, pos: [map ? map.id : 'east', P.x, P.y, P.d] });
  const slot = rta => KEY + (rta ? 'r' : ''); // RTAは ふだんのセーブと別に残す
  // 自動セーブ: 書いたあとに読みもどして確かめる。show なら 画面のすみに知らせる
  const save = show => {
    if (!S || S.stale) return false; let ok = false;
    try { const s = JSON.stringify(pack()), k = slot(S.rta), v = S.rta ? RTA.seal(S.rta.id + s) + s : s; localStorage.setItem(k, v); ok = localStorage.getItem(k) === v; } catch (e) { /* 保存できない環境 */ }
    S.nosave = !ok; const el = $('#sv'); el.classList.toggle('bad', !ok); if (!ok) el.textContent = '保存できません'; else if (show === true) { el.textContent = 'セーブしました'; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); } return ok;
  };
  const OLD = KEY + 'p', about1 = o => `${o.roster.hero.name} レベル${o.roster.hero.lv}　${o.pos[0] === 'world' ? '旅の途中' : MAPS.RAW[o.pos[0]].name}　${clock(o)}`;
  const keepOld = () => { try { const s = localStorage.getItem(KEY); if (s) localStorage.setItem(OLD, s); } catch (e) { /* 予備は残せるときだけ */ } }; // 上書きの前に ひとつ前を残す
  const loadOld = () => { try { return check(JSON.parse(localStorage.getItem(OLD))); } catch (e) { return null; } };
  const saveSet = () => { try { localStorage.setItem(KEY + 's', JSON.stringify(S && S.rta ? { ...g.set, easy: easy0 } : g.set)); } catch (e) { /* 保存できない環境 */ } };
  const load = rta => { try { let s = localStorage.getItem(slot(rta)); if (rta) { if (RTA.seal(rta.id + s.slice(24)) !== s.slice(0, 24)) return null; s = s.slice(24); } return check(JSON.parse(s)); } catch (e) { return null; } };
  const sum = s => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h.toString(36); };
  const toCode = () => { const s = JSON.stringify(pack()), b = btoa(String.fromCharCode(...new TextEncoder().encode(s))); return 'MJ1.' + b + '.' + sum(b); };
  function fromCode(c) { try { const l = LINK.find(c); if (l) return check(JSON.parse(l)); const [h, b, k] = c.replace(/\s/g, '').split('.'); if (h !== 'MJ1' || sum(b) !== k) return null; return check(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(b), x => x.charCodeAt(0))))); } catch (e) { return null; } }
  // 読みこんだ記録は形を確かめて使う
  function check(o) {
    if (!o || o.v !== 1 || !Array.isArray(o.active) || o.active.length !== 4 || !o.roster || o.active.some(j => !Object.hasOwn(D.JOBS, j))) return null;
    const num = (v, a, b, d) => Number.isFinite(+v) ? Math.max(a, Math.min(b, Math.floor(+v))) : d, roster = {};
    for (const j of Object.keys(D.JOBS)) { const r = o.roster[j]; if (!r) return null; const m = B.newMember(j, String(r.name || NAMES[j] || 'アカツキ').slice(0, 8), num(r.lv, 1, D.MAXLV, 1)); for (const s of 'wac') m[s] = r[s] && Object.hasOwn(D.gear, r[s]) ? r[s] : null; m.art = r.art === 1 || (!o.art && m.lv >= 16) ? 1 : 0; const st = B.stats(m); m.exp = num(r.exp, 0, 99999, 0); m.hp = num(r.hp, 0, st.hp, st.hp); m.mp = num(r.mp, 0, st.mp, st.mp); m.meter = num(r.meter, 0, 100, 0); roster[j] = m; }
    const items = {}; for (const k of Object.keys(D.ITEMS)) items[k] = num(o.items && o.items[k], 0, 99, 0);
    const obj = x => x && typeof x === 'object' ? x : {}, pos = Array.isArray(o.pos) && (o.pos[0] === 'world' || Object.hasOwn(MAPS.RAW, o.pos[0])) ? o.pos : ['east', 8, 6, 1];
    return { active: o.active.slice(), roster, gold: num(o.gold, 0, 999999, 0), items, bag: (o.bag || []).filter(x => Object.hasOwn(D.gear, x)), flags: obj(o.flags), opened: obj(o.opened), town: ['east', 'south', 'west'].includes(o.town) ? o.town : 'east', visited: obj(o.visited), hints: obj(o.hints), time: num(o.time, 0, 1e9, 0), rec: checkRec(obj(o.rec)), pos };
  }

  // 自慢の記録: 試練の突破、役満、いちばん高いあがり
  function checkRec(o) {
    const n = v => Number.isFinite(+v) ? Math.max(0, Math.min(99999999, Math.floor(+v))) : 0, r = { trials: {}, tries: {}, yakuman: {}, best: null };
    for (const t of D.TRIALS) { if (o.trials && n(o.trials[t.id])) r.trials[t.id] = 1; if (o.tries && n(o.tries[t.id])) r.tries[t.id] = n(o.tries[t.id]); } for (const y of D.YAKUMAN) if (o.yakuman && n(o.yakuman[y])) r.yakuman[y] = n(o.yakuman[y]);
    if (o.best && n(o.best.pts)) r.best = { pts: n(o.best.pts), label: String(o.best.label || '').slice(0, 8), yaku: (Array.isArray(o.best.yaku) ? o.best.yaku : []).slice(0, 14).map(x => String(x).slice(0, 10)) }; return r;
  }
  g.record = res => {
    const R = S.rec, ys = res.ym ? res.yaku.map(y => y[0]) : res.han >= 13 ? ['数え役満'] : []; for (const y of ys) R.yakuman[y] = (R.yakuman[y] || 0) + 1;
    if (!R.best || res.pts > R.best.pts) R.best = { pts: res.pts, label: res.label || '', yaku: res.yaku.map(y => y[0]) }; return ys.join('・');
  };

  // ---- 地図の描画
  const cv = $('#map'), cx = cv.getContext('2d'); let sc = 2, dirty = true;
  function resize() { const r = devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight; if (!W) return; cv.width = W * r; cv.height = H * r; const tiles = Math.max(11.5, Math.min(24, W / 46)); sc = Math.max(1, Math.round(W * r / tiles / 16)); cx.imageSmoothingEnabled = false; dirty = true; }
  addEventListener('resize', () => { resize(); if (!$('#title').hidden) drawTitle(); });
  const lerp = (a, b, t) => a + (b - a) * t;
  let now = 0;
  // 画面の左上が地図のどこか。十字キーの分だけ下をあけ、端では止める
  function camera(px, py) {
    const T = 16 * sc, r = devicePixelRatio || 1, W = cv.width, H = cv.height, top = map.id === 'world' ? 0 : 60 * r, bot = W / r < 700 ? 190 * r : 0, A = H - bot - top, mw = map.w * T, mh = map.h * T, fit = (c, m, a) => m <= a ? (m - a) / 2 : Math.max(0, Math.min(m - a, c - a / 2));
    return [Math.round(fit(px * T + T / 2, mw, W)), Math.round(fit(py * T + T / 2, mh, A) - top)];
  }
  function draw() {
    if (!map || !cv.width) return; const T = 16 * sc, W = cv.width, H = cv.height, px = lerp(P.px, P.x, P.t), py = lerp(P.py, P.y, P.t), [ox, oy] = camera(px, py);
    cx.fillStyle = map.id === 'world' ? '#2f6fc0' : { town: '#2f6a3c', tower: '#1a2034', forest: '#12281a', volcano: '#1c1014', castle: '#0d0a18', hall: '#241310', night: '#070d24' }[map.th]; cx.fillRect(0, 0, W, H);
    const wave = Math.floor(now / 500) % 3, img = (c, x, y, w = T, h = T) => cx.drawImage(c, Math.round(x - ox), Math.round(y - oy), w, h);
    for (let y = Math.max(0, Math.floor(oy / T)); y < Math.min(map.h, (oy + H) / T); y++) for (let x = Math.max(0, Math.floor(ox / T)); x < Math.min(map.w, (ox + W) / T); x++) {
      let c = map.g[y][x]; if (c === 'C' && S.opened[map.id + ':' + map.chests.findIndex(q => q.x === x && q.y === y)]) c = 'c'; if (c === 'Q' && S.opened[map.spots.find(q => q.x === x && q.y === y).key]) c = 'q'; if (c === 'H' && S.rec.trials[stoneAt(x, y).id]) c = 'h'; img(SPR.tile(c, map.th, c === '~' || c === 'w' ? wave + (x + y) % 2 * 3 : (x * 7 + y * 13) % 5), x * T, y * T);
    }
    const spr = []; // 奥から手前へ
    const man = (id, x, y, d, fr) => spr.push([y, () => { cx.fillStyle = '#0004'; cx.beginPath(); cx.ellipse(x * T + T / 2 - ox, y * T + T * .92 - oy, T * .36, T * .14, 0, 0, 7); cx.fill(); img(SPR.walker(id, d, fr), x * T, y * T - T * .18); }]);
    if (map.id === 'world') for (const k in MAPS.PLACE) { const [x, y] = MAPS.PLACE[k], m = SPR.mark(MAPS.PLACES[k].mark); spr.push([y - .4, () => img(m, x * T - T * .5, y * T - T * .95, m.width * sc, m.height * sc)]); }
    for (const n of map.npcs) man(n.look, n.x, n.y, n.d, Math.floor(now / 600) % 2);
    for (const m of mobs) { const c = SPR.mob(m.troop[0]), x = lerp(m.px, m.x, m.t), y = lerp(m.py, m.y, m.t); spr.push([y, () => { cx.fillStyle = '#0005'; cx.beginPath(); cx.ellipse(x * T + T / 2 - ox, y * T + T * .92 - oy, T * .42, T * .15, 0, 0, 7); cx.fill(); cx.globalAlpha = calm > now ? .55 : 1; img(c, x * T - (c.width * sc - T) / 2, y * T + T * .95 - c.height * sc - Math.abs(Math.sin(now / 220 + m.x)) * sc * 2, c.width * sc, c.height * sc); cx.globalAlpha = 1; }]); }
    if (map.boss && !S.flags[map.flag]) { const c = SPR.mob(map.boss), [x, y] = map.bossAt; spr.push([y, () => img(c, x * T + T / 2 - c.width * sc / 2, (y + 1) * T - c.height * sc, c.width * sc, c.height * sc)]); }
    if (guard()) { const c = SPR.mob(guard()[0]), [x, y] = map.bossAt; spr.push([y, () => img(c, x * T + T / 2 - c.width * sc / 2, (y + 1) * T - c.height * sc, c.width * sc, c.height * sc)]); }
    const fol = party(), fr = P.t < 1 ? Math.floor(now / 130) % 2 : Math.floor(now / 500) % 2;
    for (let i = 3; i > 0; i--) { const q = trail[i - 1]; if (!q) continue; const pv = trail[i] || q; man(fol[i].hp > 0 ? fol[i].job : 'old', lerp(pv.x, q.x, P.t), lerp(pv.y, q.y, P.t), q.d, fr); }
    man(fol[0].hp > 0 ? 'hero' : 'old', px, py + .001, P.d, fr); spr.sort((a, b) => a[0] - b[0]).forEach(s => s[1]());
  }
  const guard = () => map.guard && S.flags.chun && !S.flags[map.guard[0]] ? map.guard : null; // 火山のあと、主のいた場所にあらわれる強敵
  const guardAt = (x, y) => guard() && map.bossAt[0] === x && map.bossAt[1] === y;
  const stoneAt = (x, y) => D.TRIALS[map.stones.findIndex(q => q[0] === x && q[1] === y)];
  const DIR = [[0, 1], [0, -1], [-1, 0], [1, 0]];
  const npcAt = (x, y) => map.npcs.find(n => n.x === x && n.y === y), bossAt = (x, y) => map.boss && !S.flags[map.flag] && map.bossAt[0] === x && map.bossAt[1] === y;
  const bump = (x, y) => { const c = map.g[y] && map.g[y][x]; return npcAt(x, y) || bossAt(x, y) || guardAt(x, y) || c === 'C' || c === 'o' || c === 'H' || c === 'Q' || (map.town && 'ISTG'.includes(c)); };
  const free = (x, y) => map.g[y] && map.g[y][x] && !MAPS.SOLID.has(map.g[y][x]) && !bump(x, y);

  let last = 0;
  function loop(t) {
    const dt = Math.min(60, t - last); last = t; now = t;
    if (S && map && $('#title').hidden && $('#battle').hidden) {
      if (!busy) { S.time += dt; step(dt); }
      draw();
    }
    requestAnimationFrame(loop);
  }
  function step(dt) {
    if (P.t < 1) { P.t = Math.min(1, P.t + dt / (RTA.has('shoes') ? 90 : 135)); if (P.t < 1) { moveMobs(dt); return; } arrive(); if (busy) return; }
    moveMobs(dt); if (busy) return;
    let d = held; if (d == null && path && path.length) { const n = path[0]; d = DIR.findIndex(v => v[0] === n[0] - P.x && v[1] === n[1] - P.y); if (d < 0) { path = null; d = null; } else path.shift(); }
    if (d == null) return; P.d = d; const x = P.x + DIR[d][0], y = P.y + DIR[d][1];
    if (map.town && !map.g[y]) return leave();
    if (bump(x, y)) { path = null; if (held != null && P.lock) return; P.lock = true; return act(x, y); }
    P.lock = false; if (!free(x, y)) { path = null; return; }
    const m = mobs.find(m => m.x === x && m.y === y); if (m && calm < now) return meet(m); if (m) { path = null; return; }
    trail.unshift({ x: P.x, y: P.y, d }); trail.length = Math.min(trail.length, 5); P.px = P.x; P.py = P.y; P.x = x; P.y = y; P.t = 0;
  }
  let steps = 0;
  function arrive() {
    if (++steps % 5 === 0) save(); const c = map.g[P.y][P.x];
    if (map.id === 'world') { const k = Object.keys(MAPS.PLACE).find(k => MAPS.PLACE[k][0] === P.x && MAPS.PLACE[k][1] === P.y); if (k) return go(MAPS.PLACES[k].to, null, 'in'); }
    else if (map.town) { if (map.gate[0] === P.x && map.gate[1] === P.y) return leave(); }
    else if (c === '<') return map.prev ? go(map.prev, '>') : map.th === 'night' ? go('castle1', [6, 13]) : leave(); else if (c === '>') return go(map.next, '<');
  }
  const leave = () => { const [x, y] = MAPS.PLACE[map.at]; return go('world', [x, y]); };
  function moveMobs(dt) {
    for (const m of mobs) {
      if (m.t < 1) { m.t = Math.min(1, m.t + dt / 300); }
      if (m.t >= 1 && (m.w -= dt) <= 0) {
        const far = Math.abs(m.x - P.x) + Math.abs(m.y - P.y); m.w = far < 6 ? 420 : 500 + Math.random() * 900; if (far > 22) continue;
        let d = Math.random() * 4 | 0; if (far < 6 && calm < now && Math.random() < .6) d = Math.abs(P.x - m.x) > Math.abs(P.y - m.y) ? (P.x > m.x ? 3 : 2) : (P.y > m.y ? 0 : 1);
        const x = m.x + DIR[d][0], y = m.y + DIR[d][1]; if (!free(x, y) || '<>'.includes(map.g[y][x]) || mobs.some(o => o !== m && o.x === x && o.y === y) || (map.id === 'world' && (map.g[y][x] === 'b' || near(x, y, 3)))) continue;
        if (x === P.x && y === P.y) { if (calm < now) return meet(m); continue; }
        m.px = m.x; m.py = m.y; m.x = x; m.y = y; m.t = 0;
      }
    }
  }
  const near = (x, y, n) => Object.values(MAPS.PLACE).some(q => Math.abs(q[0] - x) + Math.abs(q[1] - y) < n);
  function spawn() {
    mobs = []; const add = (kind, n, ok) => { const c = []; for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) if (free(x, y) && ok(x, y)) c.push([x, y]); while (n-- > 0 && c.length) { const [x, y] = c.splice(Math.random() * c.length | 0, 1)[0]; mobs.push({ x, y, px: x, py: y, t: 1, w: Math.random() * 900, kind, troop: pickOf(D.TROOPS[kind]) }); } };
    if (map.id === 'world') { const near2 = (x, y) => { for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (map.g[y + j] && map.g[y + j][x + i] === '=') return true; return false; }; for (const [r, n] of [['east', 6], ['south', 6], ['west', 5]]) add(r, n, (x, y) => MAPS.region(x, y) === r && !near(x, y, 4) && near2(x, y) && map.g[y][x] !== 'b' && Math.abs(x - P.x) + Math.abs(y - P.y) > 4); }
    else if (map.mobs) add(map.mobs[0], map.mobs[1], (x, y) => '.r'.includes(map.g[y][x]) && Math.abs(x - P.x) + Math.abs(y - P.y) > 4);
  }
  const pickOf = a => a[Math.random() * a.length | 0];
  function enter(id, at) {
    map = MAPS.get(id, S.flags); let x, y; if (Array.isArray(at)) [x, y] = at; else if (map.town) [x, y] = [map.gate[0], map.gate[1] + (map.gate[1] ? -1 : 1)]; else [x, y] = map.stairs[at || '<'];
    if (!map.g[y] || !map.g[y][x] || MAPS.SOLID.has(map.g[y][x])) { if (id !== S.town || at) return enter(S.town); }
    Object.assign(P, { x, y, px: x, py: y, t: 1, d: map.town ? (map.gate[1] ? 1 : 0) : P.d }); trail = []; path = null; held = null; spawn(); calm = now + 1200;
    document.body.classList.toggle('ura', map.th === 'night'); if (map.town) { S.town = id; S.visited[id] = 1; } $('#place').textContent = map.id === 'world' ? { east: '東の野', south: '南の野', west: '西の野', volcano: '火山のふもと', castle: '北の島' }[MAPS.region(x, y)] : map.name; SND.bgm(map.bgm); resize(); save(!!S.time);
  }
  async function go(id, at, how) { busy = true; if (id !== 'world' || !map.town) SND.fx('stairs'); await UI.fade(() => enter(id, how ? null : at)); busy = false; if (map.id === 'world') await g.hint('world'); if (map.boss && map.th !== 'night' && !S.flags[map.flag]) await g.hint('spring'); if (map.rule) await ruleIn(); if (map.id === 'tower2' && !S.flags.haku && S.hints.kuro && !window.__nohint && once('tower2')) { busy = true; await tale(STORY.tower2); busy = false; } if (map.id === 'hall') await g.hint('hall'); }
  async function ruleIn() { const R = D.RULES[map.rule], k = 'r_' + map.rule; if (S.rta || S.hints[k] || window.__nohint) return; S.hints[k] = 1; busy = true; const w = party().find(m => m.job === R.job); await UI.say(w ? [...R.in, `${w.name}が いるから ここは大丈夫だ!`] : R.in); busy = false; }

  // ---- 調べる・話す
  async function act(x, y) {
    const n = npcAt(x, y), c = map.g[y][x]; busy = true; held = null;
    try {
      if (n) { n.d = [1, 0, 3, 2][P.d]; SND.fx('tap'); if (n.fn === 'record') await master(); else if (n.fn === 'dream' && S.flags.end && !S.flags.y_haru) await dream(); else await UI.say(n.say({ ...S.flags, saint: hall() })); }
      else if (bossAt(x, y)) await bossFight(); else if (guardAt(x, y)) await guardFight();
      else if (c === 'C') await chest(map.chests.findIndex(q => q.x === x && q.y === y));
      else if (c === 'Q') await spot(map.spots.find(q => q.x === x && q.y === y)); else if (c === 'H') await trial(stoneAt(x, y));
      else if (c === 'o') { if (map.town) await UI.say('すんだ水が わき出ている。'); else { healAll(); RTA.rest(); SND.fx('heal'); await UI.say('いやしの泉だ。全員の HPとMPが 全快した!'); if (map.boss && !S.flags[map.flag] && !S.hints['f_' + map.id]) { S.hints['f_' + map.id] = 1; await night('泉のそばで 火をおこして、ひと息ついた。'); } save(); } }
      else if (c === 'I') await inn(); else if (c === 'S') await shop('S'); else if (c === 'T') await shop('T'); else if (c === 'G') await guild();
    } finally { busy = false; save(); }
  }
  const healAll = () => { for (const j in S.roster) { const m = S.roster[j], s = B.stats(m); m.hp = s.hp; m.mp = s.mp; } };
  async function chest(i) {
    const c = map.chests[i]; if (S.opened[c.key]) return UI.say('からっぽだ。'); S.opened[c.key] = 1; await gain(c.loot, '宝箱を あけた!');
  }
  async function gain([t, v, n], head) {
    SND.fx('chest'); let w;
    if (t === 'gold') { S.gold += v; w = `${v}点`; } if (t === 'item') { S.items[v] = Math.min(99, S.items[v] + n); w = `${D.ITEMS[v].name}${n > 1 ? ' ×' + n : ''}`; } if (t === 'gear') { S.bag.push(v); w = D.gear[v].name; }
    save(); await UI.say(`${head}\n${w}を 手に入れた。`); if (t === 'gear') await offerEquip(v);
  }
  // 仲間の職業がいないと 開かない仕掛け
  const SPOT = {
    warrior: ['大きな岩が 何かを かくしている。\nものすごい力が あれば どかせそうだ。', 'が 岩を 持ちあげた!'], thief: ['細かい からくり錠の 箱だ。\n手先の器用な仲間なら 開けられそうだ。', 'が 錠を はずした!'], seer: ['何もないのに 気配だけがある。\n見えないものを 見る仲間が いれば……。', 'が かくされた箱を 見つけた!'],
    jester: ['ふきげんな石の顔だ。\nこの顔を 笑わせる仲間が いれば……。', 'の おどりで 石の顔が 笑いだした!'], mage: ['炎のうずが 箱を つつんでいる。\n魔法で しずめられないだろうか。', 'が 炎を こおらせた!'], cleric: ['まがまがしい のろいの箱だ。\n祈りの力で きよめられないだろうか。', 'の 祈りで のろいが とけた!'],
  };
  async function spot(q) {
    if (S.opened[q.key]) return UI.say('もう 何も残っていない。'); const m = party().find(m => m.job === q.job && m.hp > 0); if (!m) return UI.say([SPOT[q.job][0], '(仲間は 町の「仲間の館」で 入れかえられる)']);
    S.opened[q.key] = 1; SND.fx('magic'); await gain(q.loot, m.name + SPOT[q.job][1]);
  }
  // 名人の館
  const stars = n => '★'.repeat(n) + '☆'.repeat(5 - n), hall = () => D.TRIALS.every(t => S.rec.trials[t.id]);
  async function trial(t) {
    const C = D.CONDS[t.cond], done = S.rec.trials[t.id], n = S.rec.tries[t.id] || 0;
    if (await UI.pick(`試練 ${stars(t.star)}`, [{ label: done ? 'もういちど 挑む' : '挑む', sub: `${t.hands}局のうちに ${C.name}` }], { html: `<p style="font-size:20px;color:var(--gold)">${C.name}</p><p>${C.desc}</p><p>石像は この役でしか たおせません。負けても お金は へりません。「自動」は 使えません。</p><p>${done ? `突破ずみ　称号「${t.title}」` : `突破すると 称号「${t.title}」`}${n ? `　挑戦 ${n}回` : ''}</p>` }) !== 0) return;
    S.rec.tries[t.id] = n + 1; const r = await battle(['t_ishi'], 'tower', false, t);
    if (r === 'timeup') return UI.say(['約束の局数が 終わった。\n石像は だまって こちらを見ている。', '「また来るがよい。牌は にげぬ」']); if (r !== 'win') return;
    const was = hall(); S.rec.trials[t.id] = 1; save(); if (done) return UI.say('石像は 満足そうに うなずいた。'); SND.fx('ult'); await UI.say([`石像が 金色に かがやいた!\n称号「${t.title}」を 手に入れた!`]); await gain(t.loot, '石像の足もとに 何かがある。');
    if (!was && hall()) await UI.say(['すべての石像が 金色に そまった!', '館の主「見事じゃ! そなたこそ まことの「雀聖」。\nこの名を 永遠に きざもう」']);
  }
  const rank = () => { const c = D.TRIALS.filter(t => S.rec.trials[t.id]); return c.length === D.TRIALS.length ? '雀聖' : c.length ? c.reduce((a, b) => (b.star >= a.star ? b : a)).title : S.flags.y_haru ? '夜明けの打ち手' : S.flags.end ? '魔王を たおした者' : '旅の打ち手'; };
  async function master() {
    const c = D.TRIALS.filter(t => S.rec.trials[t.id]).length; await UI.say(hall() ? '館の主「おお、雀聖どの。いつでも 腕を見せておくれ」' : ['館の主「ここは 名人の館。石像の求める役で あがれば、称号と 宝を さずけよう。', `そなたの突破は ${c}つ。ぜんぶで ${D.TRIALS.length}ある」`]); const i = await UI.pick('名人の館', [{ label: '職の試練', sub: '1人で挑み、いちばん強い魔法を 身につける' }, { label: 'じまんの記録' }]); if (i === 0) await jobTrial(); if (i === 1) await records();
  }
  async function records() {
    const R = S.rec, i = await UI.pick('じまんの記録', [{ label: 'じまん札を作る', sub: '画像にして 保存や共有ができる' }], { html: `<p>称号 <span style="color:var(--gold)">${rank()}</span></p><table class="tbl">${D.TRIALS.map(t => `<tr><td>${stars(t.star)}</td><td style="text-align:left;white-space:normal;color:inherit">${D.CONDS[t.cond].name}</td><td>${R.trials[t.id] ? '突破' : '-'}</td></tr>`).join('')}</table><p style="margin-top:10px">役満手帳　${D.YAKUMAN.filter(y => R.yakuman[y]).map(y => `${y}×${R.yakuman[y]}`).join('　') || 'まだ ない'}</p><p>最高のあがり　${R.best ? `${esc(R.best.label)} ${R.best.pts}点` : 'まだ ない'}</p>` });
    if (i === 0) await card();
  }
  async function card() { // 自慢するための1枚絵
    const O = UI.board(1156), { c, q, W, T, F } = O, R = S.rec, h = S.roster.hero;
    T(`${INFO.title} じまん札`, W / 2, 76, 28, '#f0c040', 'center'); T(rank(), W / 2, 142, 58, '#fffdf4', 'center'); T(`${h.name}　レベル${h.lv}`, W / 2, 200, 30, '#fbf3dc', 'center');
    S.active.forEach((j, i) => { const f = SPR.face(j); q.drawImage(f, W / 2 - 280 + i * 144, 232, 128, 128 * f.height / f.width); });
    D.TRIALS.forEach((t, i) => { const x = 62 + i % 2 * 305, y = 412 + (i / 2 | 0) * 54, on = R.trials[t.id]; q.fillStyle = on ? '#f0c040' : '#2c5a46'; q.fillRect(x, y - 21, 290, 42); q.font = `20px ${F}`; q.fillStyle = on ? '#3a1a08' : '#8fb8a4'; q.textAlign = 'left'; q.fillText(D.CONDS[t.cond].name.replace('であがる', ''), x + 10, y, 194); q.textAlign = 'right'; q.fillText('★'.repeat(t.star), x + 282, y); });
    T('役満手帳', 62, 704, 24, '#f0c040'); const ys = D.YAKUMAN.filter(y => R.yakuman[y]).map(y => `${y}×${R.yakuman[y]}`); T(ys.slice(0, 5).join('　') || 'これから', 62, 740, 24); if (ys.length > 5) T(ys.slice(5, 9).join('　') + (ys.length > 9 ? '　ほか' : ''), 62, 774, 24);
    T('最高のあがり', 62, 816, 24, '#f0c040'); T(R.best ? `${R.best.label} ${R.best.pts}点` : 'これから', 62, 850, 26); T(`${S.flags.y_haru ? '裏面「夜の卓」突破　' : S.flags.end ? '魔王テンホウ 討伐ずみ　' : ''}プレイ時間 ${clock()}`, W / 2, 896, 22, '#a8d0bc', 'center');
    UI.invite(O); const url = c.toDataURL('image/png'), brag = `麻雀で魔王を倒すゲームで「${rank()}」になりました${R.best ? `\n最高のあがりは ${R.best.label} ${R.best.pts}点` : ''}\n${LURE}`, words = `${INFO.title} じまん札\n称号「${rank()}」 ${h.name} レベル${h.lv}${R.best ? `\n最高のあがり ${R.best.label} ${R.best.pts}点` : ''}\n${INFO.url}`, send = UI.sender(url, 'jiman.png', `${brag}\n${INFO.url} #${INFO.tag}`);
    await UI.pick('じまん札', [...(send ? [{ label: '画像つきで 送る・保存', sub: 'X、LINE、写真などを 選ぶ' }] : []), UI.X, { label: '文字とリンクをコピー' }], { wide: 1, close: 'とじる', html: `${UI.cardImg(url, 'じまん札')}<textarea id="code" readonly aria-label="じまん札の文字" data-copy="${esc(words)}" style="height:auto" rows="4">${esc(words.replace('\n' + INFO.url, ''))}</textarea><p id="cst" role="status" style="font-size:14px;min-height:22px;margin-top:6px"></p>`, init: d => {
      const say = m => { d.querySelector('#cst').textContent = m; }; UI.copier(d.querySelector(`[data-i="${send ? 2 : 1}"]`), d.querySelector('#code'), say); UI.on(d.querySelector(`[data-i="${send ? 1 : 0}"]`), () => UI.toX(brag)); if (send) UI.on(d.querySelector('[data-i="0"]'), () => send(say));
    } });
  }
  const tell = l => [].concat(l).map(t => t.replaceAll('{h}', S.roster.hero.name));
  // 仲間の会話: いっしょに旅している3人だけが話す
  const tale = l => S.rta ? null : UI.say(l); // RTAでは物語を飛ばす
  const talk = k => tale(S.active.slice(1).map(j => { const t = STORY.talk[j][k]; return k === 'end' || k === 'uend' ? { t, img: face(j) } : { t: S.roster[j].name + t, img: face(j) }; }));
  // 会話の場面: 1度だけ見せる。RTAでは出さない
  const once = k => !S.rta && !S.hints[k] && (S.hints[k] = 1), says = (j, l) => tell(l).map(t => ({ t: S.roster[j].name + t, img: face(j) })), mates = () => S.active.slice(1);
  async function kuro(k) { const had = S.hints.kuro; S.hints.kuro = 1; if (!had) await tale(STORY.kuroGet); await tale(tell(STORY.kuro[k])); if (k === 'haku') await tale(STORY.castle); }
  async function night(head) { // 夜の会話: 話す仲間を1人えらぶ。話した仲間は必殺メーターがたまる
    if (S.rta || window.__nohint) return; const n = j => S.hints['n_' + j] | 0, ms = mates().filter(j => n(j) === 0 || (n(j) === 1 && S.flags.haku && S.visited.south)); if (!ms.length) return;
    const i = await UI.pick('だれと 話そうか', ms.map(j => ({ label: S.roster[j].name, sub: n(j) ? 'この前の つづきを 聞く' : '起きているようだ', img: face(j) })), { close: 'もう 休む', html: `<p>${head}</p>` }); if (i < 0) return;
    const j = ms[i], N = STORY.night[j], m = S.roster[j];
    if (n(j)) await tale(says(j, N.b)); else { await tale(says(j, N.a)); const k = await UI.pick(m.name, N.q.map(q => ({ label: q[0] })), { must: true }); await tale(says(j, N.q[k][1])); }
    S.hints['n_' + j] = n(j) + 1; m.meter = Math.min(100, (m.meter || 0) + 30); save(); SND.fx('heal'); await tale(`${m.name}と すこし 打ちとけた。\n必殺技のメーターが たまった。`);
  }
  // 裏面: 魔王をたおしたあと、北の里の老人から入る。主をたおした所の先から続けられる
  async function dream() {
    if (!S.hints.ura) await tale(tell(STORY.uraIn.slice(0, 1))); const n = ['y_haku', 'y_hatsu', 'y_chun', 'y_tenho', 'y_haru'].findIndex(k => !S.flags[k]) + 1;
    if (await UI.pick('裏面「夜の卓」', [{ label: S.hints.ura ? '夢の つづきへ' : 'ペイの 夢の中へ', sub: `${MAPS.RAW['y' + n].name}から　めやす レベル${17 + n}` }], { close: 'まだ やめておく', html: '<p>魔王より 強い相手が 5人 つづきます。負けても お金は へらず、たおした相手の先から つづけられます。</p>' }) !== 0) return;
    if (!S.hints.ura) { await tale(tell(STORY.uraIn.slice(1))); S.hints.ura = 1; healAll(); await go('y' + n); busy = true; await talk('ura'); } else { healAll(); await go('y' + n); }
  }
  async function bossFight() {
    const id = map.boss, flag = map.flag, L = STORY.boss[id];
    if (id === 'b_tenho' && !S.hints.t_last) { S.hints.t_last = 1; await talk('last'); }
    await tale(tell(L[0])); if (id === 'b_tenho' && hall()) await tale(STORY.saintBoss); const r = await battle([id], map.th, true); if (r !== 'win') return;
    const was = S.flags.end; S.flags[flag] = 1; save(); if (!S.rta) STAT.hit(id); await tale(tell(L[1])); if (!S.rta && id[0] === 'b' && !(id === 'b_tenho' && was)) await kuro(id.slice(2)); save(); if (id === 'y_haru') return uraEnding(); if (id[0] === 'y') { healAll(); return save(); } if (S.rta && id === 'b_tenho') return goalIn(); if (id === 'b_tenho') { if (!was) return ending(); }
    const at = map.at; await UI.fade(() => enter('world', [MAPS.PLACE[at][0], MAPS.PLACE[at][1]])); await talk(flag); if (flag === 'haku') await tale(['都の王に 知らせに行こう。', '(進みぐあいは 自動で保存されています。メニューの「セーブ」から 続きのリンクを残すと もっと安心です)']); if (flag === 'chun') await tale(['北に 魔王城が見える。準備をととのえて 向かおう。', '火口と 發の森の奥に、ただならぬ気配が もどっている。\n最強の武器を守る 番人が 目をさましたようだ。']);
  }
  async function guardFight() {
    const [id, prize] = map.guard, E = D.ENEMIES[id], q = D.gear[prize]; if (await UI.pick(E.name, [{ label: '挑む' }], { close: 'やめておく', html: `<p>主のいた場所に 古い像が すわっている。そのひざの上で「${q.name}」が 光っている。</p><p>この番人は 場の牌をよく読み、守りも 打点も考えて 打ってくる。魔王に おとらない 手ごわさだ。</p>` }) !== 0) return;
    if (await battle([id], map.th, true) !== 'win') return; S.flags[id] = 1; save(); await gain(['gear', prize], `${E.name}は しずかに うなずき、石にもどった。`);
  }
  // 職の試練: 1人で挑み、突破すると いちばん強い魔法を身につける
  const secret = m => D.JOBS[m.job].spells.find(x => x[2]);
  async function jobTrial() {
    for (;;) {
      const ms = Object.values(S.roster).filter(m => S.active.includes(m.job)), i = await UI.pick('職の試練', ms.map(m => { const [id, lv] = secret(m), t = D.JOBTRIALS[m.job]; return { label: `${m.name}(${D.JOBS[m.job].name})`, img: face(m.job), sub: m.art ? `「${D.SPELLS[id].name}」を 身につけている` : `${t.hands}局のうちに ${D.CONDS[t.cond].name} → 「${D.SPELLS[id].name}」`, r: m.art ? '突破' : m.lv < lv ? `Lv${lv}から` : '', dis: !!m.art || m.lv < lv }; }), { html: '<p>1人だけで 石像と打ち、その職の いちばん強い魔法を 身につける試練です。負けても お金は へりません。</p>' }); if (i < 0) return;
      const m = ms[i], [id] = secret(m), t = { ...D.JOBTRIALS[m.job], star: 3, id: 'job' }, C = D.CONDS[t.cond], p = D.SPELLS[id];
      if (await UI.pick(`${m.name}の試練`, [{ label: '挑む' }], { html: `<p style="font-size:20px;color:var(--gold)">${C.name}</p><p>${C.desc}。${t.hands}局のうちに あがれば 突破です。</p><p>「${p.name}」 ${p.desc}</p>` }) !== 0) continue;
      const r = await battle(['t_ishi'], 'tower', false, t, m); if (r === 'timeup') await UI.say('約束の局数が 終わった。「また来るがよい」'); if (r !== 'win') continue;
      m.art = 1; save(); SND.fx('ult'); await UI.say(`${m.name}は「${p.name}」を 身につけた!\n${p.desc}`);
    }
  }
  async function meet(m) {
    busy = true; path = null; held = null; mobs = mobs.filter(x => x !== m); const th = map.id === 'world' ? { south: 'sea', volcano: 'volcano', castle: 'castle' }[MAPS.region(P.x, P.y)] || 'field' : map.th; const r = await battle(m.troop, th, false); if (r === 'escape') { m.w = 4000; mobs.push(m); } calm = now + 2500; busy = false; if (r === 'win') await g.hint('after');
    if (r === 'win' && !window.__nohint && !S.rta) { busy = true; if (!S.flags.haku && once('first')) await tale(mates().flatMap(j => says(j, STORY.first[j]))); else if (g.tenun && once('tenun')) await tale(STORY.tenun); busy = false; }
  }
  // ---- 戦闘と結果
  async function battle(ids, th, boss, tr = null, solo = null) {
    save(); busy = true; SND.fx('encounter'); const back = map.bgm; await UI.fade(() => { SND.bgm(ids[0] === 'y_haru' ? 'haru' : boss ? 'boss' : 'battle'); }); if (solo) { crew = [solo]; const s = B.stats(solo); solo.hp = s.hp; solo.mp = s.mp; } const ui = new BattleUI(g, th, boss), P4 = party(), main = ids[0] === map.boss;
    const b = new B.Battle({ party: P4, enemies: ids, ui, boss, easy: g.set.easy, trial: tr, rule: map.rule || null, hard: !!S.rta }); b.ruby = RTA.has('ruby'); RTA.fight(true); g.cur = b; ui.open(b); const r = await b.run();
    const up = RTA.rate(); if (!tr) RTA.over(r, b.stat.hands, boss); else RTA.fight(false); if (r === 'win' && main) RTA.split(map.flag); if (r === 'win' && !S.rta) STAT.hit('win');
    if (r === 'win') {
      SND.bgm(null); SND.fx('victory'); const exp = Math.round(up * ids.reduce((a, i) => a + D.ENEMIES[i].exp, 0)), gold = Math.round(up * ids.reduce((a, i) => a + D.ENEMIES[i].gold, 0)); S.gold += gold; const lines = [], big = [];
      for (const m of P4) if (m.hp <= 0) m.hp = 1;
      for (const j in S.roster) { const m = S.roster[j], on = S.active.includes(j), ups = B.gainExp(m, exp); if (!on) { const s = B.stats(m); m.hp = s.hp; m.mp = s.mp; } else for (const u of ups) big.push([m, u]); }
      if (tr) healAll(); else if (ids[0] !== 'b_tenho' && ids[0] !== 'y_haru') { await UI.say(`敵を たおした!\n経験値 ${exp}　${gold}点を 手に入れた。${up > 1 ? `\n(いきおいで ${up}倍)` : ''}`);
        if (big.length) { SND.fx('level'); const by = {}; for (const [m, u] of big) (by[m.job] ||= { m, a: u.a, sp: [] }, by[m.job].b = u.b, by[m.job].lv = u.lv, by[m.job].b14 ||= u.lv === 14 && !m.art, by[m.job].sp.push(...u.spells)); await UI.info('レベルアップ!', Object.values(by).map(q => `<div class="mem" style="margin-bottom:10px"><img src="${face(q.m.job)}" alt=""><div>${esc(q.m.name)}　レベル${q.lv}<br>HP+${q.b.hp - q.a.hp}　MP+${q.b.mp - q.a.mp}　攻+${q.b.atk - q.a.atk}　守+${q.b.def - q.a.def}　運+${q.b.luk - q.a.luk}${q.sp.map(s => `<br><span style="color:var(--gold)">${D.SPELLS[s].name}を おぼえた!</span>`).join('')}${q.b14 ? '<br><span style="color:var(--gold)">名人の館で「職の試練」に 挑めるようになった!</span>' : ''}</div></div>`).join(''), { close: 'つぎへ' }); } }
    }
    if (r === 'lose' && tr) { SND.bgm(null); SND.fx('lose'); await UI.say('全員 たおれてしまった……。\n館の主が 手あてを してくれた。'); healAll(); } else if (r === 'lose' && map.th === 'night') { SND.bgm(null); SND.fx('lose'); await UI.say(['全員 たおれてしまった……', STORY.uraLose]); healAll(); } else if (r === 'lose') { SND.bgm(null); SND.fx('lose'); await UI.say(['全員 たおれてしまった……', `${MAPS.RAW[S.town].name}に 運ばれた。所持金が 半分になった。`]); S.gold = Math.floor(S.gold / 2); healAll(); }
    await UI.fade(() => { crew = null; ui.close(); if (r === 'lose' && !tr) { if (map.th === 'night') enter('castle1', [6, 13]); else enter(S.town); } else SND.bgm(back); }); g.cur = null; save(true); if (r === 'lose' && !tr && !window.__nohint && once('lose')) { const j = pickOf(mates()); await tale(says(j, STORY.lose[j])); } return r;
  }
  g.battle = battle;

  // ---- 町
  async function inn() {
    const cost = { east: 20, south: 60, west: 120 }[map.id]; if (await UI.pick('宿屋', [{ label: '泊まる', sub: '全員のHPとMPが全快' + (S.rta && S.rta.st ? '。いきおいは きえる' : ''), r: cost + '点', dis: S.gold < cost }], { html: `<div class="head"><span>「おつかれさまです」</span><span>所持金 ${S.gold}点</span></div>` }) !== 0) return;
    S.gold -= cost; await night('宿の夜。みんな まだ 起きている。'); RTA.rest(); SND.fx('inn'); await UI.fade(async () => { healAll(); await sleep(900 * (window.__speed ?? 1)); }); save(); await UI.say('おはようございます。全員 元気になった!');
  }
  const gearText = q => [q.atk && `攻+${q.atk}`, q.def && `守+${q.def}`, q.desc || (q.luk && `運+${q.luk}`)].filter(Boolean).join(' ');
  const canUse = (m, q) => q.kind === 'any' || (q.slot === 'w' ? D.JOBS[m.job].gear === 'any' || D.JOBS[m.job].gear === q.kind : q.kind === 'light' || D.JOBS[m.job].armor === 'heavy');
  const diff = (m, q) => { const a = B.stats(m), n = { ...m, [q.slot]: q.id }, b = B.stats(n), f = (k, l) => a[k] !== b[k] ? `${l}${a[k]}→${b[k]}` : ''; return [f('atk', '攻'), f('def', '守'), f('luk', '運')].filter(Boolean).join(' ') || (m[q.slot] === q.id ? '同じもの' : '数値は変わらない'); };
  async function offerEquip(id) {
    const q = D.gear[id], ms = Object.values(S.roster).filter(m => S.active.includes(m.job) && canUse(m, q)); if (!ms.length) return;
    const i = await UI.pick(`${q.name}(${gearText(q)})を だれが装備する?`, ms.map(m => ({ label: m.name, sub: (m[q.slot] ? '今: ' + D.gear[m[q.slot]].name : '今: なし') + '　' + diff(m, q), img: face(m.job) })), { close: '袋に入れておく' }); if (i >= 0) equip(ms[i], id);
  }
  function equip(m, id) { const q = D.gear[id], k = S.bag.indexOf(id); if (k >= 0) S.bag.splice(k, 1); if (m[q.slot]) S.bag.push(m[q.slot]); m[q.slot] = id; const s = B.stats(m); m.hp = Math.min(m.hp, s.hp); m.mp = Math.min(m.mp, s.mp); SND.fx('ok'); save(); }
  async function shop(kind) {
    const tier = map.tier; let mode = kind === 'S' ? await UI.pick('武具屋', [{ label: '買う' }, { label: '売る', sub: '袋に入っている武具を 半額で' }]) : 0; if (mode < 0) return;
    for (;;) {
      const head = `<div class="head"><span>所持金 ${S.gold}点</span></div>`;
      if (mode === 1) { if (!S.bag.length) return UI.say('売れるものが 袋に入っていない。'); const pr = q => Math.floor((q.price || 6000) / 2), i = await UI.pick('どれを売る?', S.bag.map(b => ({ label: D.gear[b].name, sub: gearText(D.gear[b]), r: pr(D.gear[b]) + '点' })), { html: head }); if (i < 0) return; S.gold += pr(D.gear[S.bag[i]]); S.bag.splice(i, 1); SND.fx('ok'); save(); continue; }
      const list = kind === 'S' ? D.GEAR.filter(q => q.price && !q.rare && q.tier <= tier && q.tier >= tier - 1) : Object.keys(D.ITEMS).filter(k => D.ITEMS[k].price && (k !== 'jocha' || tier > 1)).map(k => ({ id: k, ...D.ITEMS[k] }));
      const who = q => { const ms = party().filter(m => canUse(m, q)); return gearText(q) + '　' + (ms.length ? ms.map(m => m.name).join('・') : '装備できる仲間がいない'); };
      const i = await UI.pick(kind === 'S' ? '武具を買う' : '道具屋', list.map(q => ({ label: q.name + (kind === 'T' && S.items[q.id] ? `(${S.items[q.id]}個)` : ''), sub: kind === 'S' ? who(q) : q.desc, r: q.price + '点', dis: S.gold < q.price })), { html: head }); if (i < 0) return;
      const q = list[i]; S.gold -= q.price; SND.fx('chest'); if (kind === 'S') { S.bag.push(q.id); save(); await offerEquip(q.id); } else { S.items[q.id] = Math.min(99, S.items[q.id] + 1); save(); }
    }
  }
  async function guild() {
    for (;;) {
      const out = Object.keys(D.JOBS).filter(j => !S.active.includes(j)), i = await UI.pick('仲間の館', out.map(j => ({ label: `${S.roster[j].name}(${D.JOBS[j].name})`, sub: D.JOBS[j].trait, r: 'Lv' + S.roster[j].lv, img: face(j) })), { html: '<p>待っている仲間を えらぶと、入れかえます。</p>' }); if (i < 0) return;
      const cur = S.active.slice(1), k = await UI.pick('だれと入れかえる?', cur.map(j => ({ label: `${S.roster[j].name}(${D.JOBS[j].name})`, img: face(j) }))); if (k < 0) continue; S.active[k + 1] = out[i]; SND.fx('ok'); save(); await UI.say({ t: S.roster[out[i]].name + STORY.talk[out[i]].back, img: face(out[i]) });
    }
  }

  // ---- 対象選び・メニュー
  g.pickAlly = async (title, ok) => { const p = party(); return UI.pick(title, p.map(m => { const s = B.stats(m); return { label: m.name, sub: `HP ${m.hp}/${s.hp}　MP ${m.mp}/${s.mp}`, img: face(m.job), dis: !ok(m) }; })); };
  g.pickSupport = async (when, boss) => {
    const p = party(), l = []; for (const m of p) if (m.hp > 0) for (const id of B.spellsOf(m)) if (D.SPELLS[id].when.includes(when) && !(id === 'kemuri' && boss)) l.push([m, id]); if (!l.length) { await UI.say('今 使える魔法がない。'); return null; }
    const i = await UI.pick('魔法', l.map(([m, id]) => ({ label: D.SPELLS[id].name, sub: `${m.name} MP${m.mp}　${D.SPELLS[id].desc}`, r: 'MP' + D.SPELLS[id].mp, dis: m.mp < D.SPELLS[id].mp, img: face(m.job) }))); if (i < 0) return null; const [who, id] = l[i], t = D.SPELLS[id].t; let target = 0;
    if (t === 'ally' || t === 'dead') { target = await g.pickAlly(D.SPELLS[id].name, m => t === 'dead' ? m.hp <= 0 : m.hp > 0 && m.hp < B.stats(m).hp); if (target < 0) return null; } return { who, id, target };
  };
  g.pickItem = async (inBattle, trial) => {
    const ids = Object.keys(D.ITEMS).filter(k => S.items[k] > 0 && !(inBattle && k === 'kaze') && (inBattle || D.ITEMS[k].t !== 'hand') && !(trial && D.ITEMS[k].once)); if (!ids.length) { await UI.say('道具を 持っていない。'); return null; }
    const i = await UI.pick('道具', ids.map(k => ({ label: D.ITEMS[k].name, sub: D.ITEMS[k].desc, r: '×' + S.items[k] }))); if (i < 0) return null; const id = ids[i], it = D.ITEMS[id]; if (it.t === 'warp') return { id };
    if (it.once) { if (await UI.pick(it.name, [{ label: '使う' }], { html: `<p>${it.desc}</p>` }) !== 0) return null; if (inBattle) S.items[id]--; return { id, target: 0 }; }
    const target = await g.pickAlly(it.name, m => it.t === 'dead' ? m.hp <= 0 : m.hp > 0 && (it.mp ? m.mp < B.stats(m).mp : m.hp < B.stats(m).hp)); if (target < 0) return null; if (inBattle) S.items[id]--; return { id, target };
  };
  const clock = (o = S) => { const m = o.time / 60000 | 0; return `${m / 60 | 0}時間${m % 60}分`; };
  async function menu() {
    if (busy) return; busy = true; held = null; path = null;
    try {
      for (;;) {
        const i = await UI.pick('', ['つよさ', '装備', '魔法', '道具', '設定', '遊び方・役の一覧', 'じまんの記録', 'セーブ', '題名にもどる'].map(label => ({ label, dis: !!S.rta && label === 'セーブ', sub: S.rta && label === '題名にもどる' ? '時計は 進みつづけます' : '' })), { html: `<div class="head"><span>${esc(goal())}</span></div>${S.hints.kuro && S.flags.haku && !S.rta ? `<div class="head"><span>黒い「北」の文字　${S.flags.chun ? '「まだ 席は あいている」' : S.flags.hatsu ? '「まだ 席は ……」' : '「まだ ……」'}</span></div>` : ''}<div class="head"><span>所持金 ${S.gold}点</span><span>${S.rta ? '<span class="rn"></span> <span class="rt"></span>' : clock()}</span></div>`, close: 'とじる' }); if (i < 0) return;
        if (i === 0) await UI.info('つよさ', party().map(m => { const s = B.stats(m), J = D.JOBS[m.job]; return `<div class="mem" style="margin-bottom:14px"><img src="${face(m.job)}" alt=""><div>${esc(m.name)}(${J.name})　Lv${m.lv}　次まで ${m.lv >= D.MAXLV ? '-' : D.need(m.lv) - m.exp}<br>HP ${m.hp}/${s.hp}　MP ${m.mp}/${s.mp}<br>攻 ${s.atk}　守 ${s.def}　運 ${s.luk}<br>特技: ${J.trait}<br>必殺「${J.ult}」${J.ultDesc}<br>メーター ${Math.floor(m.meter || 0)}/100 … ${J.gain}</div></div>`; }).join(''));
        if (i === 1) await equipMenu();
        if (i === 2) { const r = await g.pickSupport('map'); if (r) { const q = B.applySupport(party(), r.who, r.id, r.target); if (q) { SND.fx('heal'); await UI.say(q.target ? `${q.target.name}の HPが ${q.n} 回復した。` : '全員の HPが 回復した。'); } } }
        if (i === 3) { const r = await g.pickItem(false); if (r && r.id === 'kaze') { const vs = Object.keys(S.visited).filter(k => MAPS.RAW[k]?.town), k = await UI.pick('どの町へ?', vs.map(v => ({ label: MAPS.RAW[v].name }))); if (k >= 0) { S.items.kaze--; SND.fx('magic'); await UI.fade(() => enter(vs[k])); return; } } else if (r) { const q = B.applyItem(party(), r.id, r.target); if (q) { S.items[r.id]--; SND.fx('heal'); await UI.say(q.all ? '全員の 力が よみがえった!' : `${q.target.name}の ${D.ITEMS[r.id].mp ? 'MP' : 'HP'}が ${q.n} 回復した。`); } } }
        if (i === 4) await settings(); if (i === 5) await g.help();
        if (i === 6) await records(); if (i === 7) await codeOut(); if (i === 8) { save(); return title(); }
        save();
      }
    } finally { busy = !$('#title').hidden; }
  }
  const goal = () => { const f = S.flags; return f.y_haru ? '夜が明けた。席は いつでも あいている' : f.end ? '目的: 魔王城1階の 老人に会う(裏面)' : f.chun ? '目的: 火山の北の橋をわたり 魔王城へ' : f.hatsu ? '目的: 西の砦から 中の火山へ' : f.haku ? '目的: 川をわたり 南の港、その先の 發の森へ' : '目的: 都の南の 白の塔へ'; };
  async function equipMenu() {
    for (;;) {
      const p = party(), i = await UI.pick('だれの装備?', p.map(m => ({ label: m.name, sub: ['w', 'a', 'c'].map(s => m[s] ? D.gear[m[s]].name : 'なし').join(' / '), img: face(m.job) }))); if (i < 0) return; const m = p[i];
      const s = await UI.pick(m.name, [['w', '武器'], ['a', '防具'], ['c', 'お守り']].map(([k, n]) => ({ label: `${n}: ${m[k] ? D.gear[m[k]].name : 'なし'}`, sub: m[k] ? gearText(D.gear[m[k]]) : '' }))); if (s < 0) continue;
      const sl = 'wac'[s], c = [...new Set(S.bag)].filter(b => D.gear[b].slot === sl && canUse(m, D.gear[b])); if (!c.length) { await UI.say('かわりになる装備を 持っていない。'); continue; }
      const k = await UI.pick('どれを装備する?', c.map(b => ({ label: D.gear[b].name, sub: gearText(D.gear[b]) + '　' + diff(m, D.gear[b]) }))); if (k >= 0) equip(m, c[k]);
    }
  }
  async function settings() {
    const o = g.set, on = v => v ? 'オン' : 'オフ', lv = v => v === 0 ? '消す' : v < .4 ? '小' : v < .8 ? '中' : '大', nx = v => v === 0 ? .3 : v < .4 ? .6 : v < .8 ? 1 : 0;
    for (;;) {
      const i = await UI.pick('設定', [{ label: '打牌の補助', sub: '初心者モードだけ。おすすめの牌、残り枚数、安全な牌', r: o.easy ? on(o.assist) : 'なし', dis: !o.easy }, { label: '1タップで捨てる', sub: 'オフなら 2回触って捨てる', r: on(o.oneTap) }, { label: '戦闘をはやくする', r: on(o.fast) }, { label: '遊び方', sub: '初心者は 打牌の補助と自動が使え、受けるダメージが減り 運が上がる', r: o.easy ? '初心者' : 'ふつう', dis: !!S.rta }, { label: '音楽', r: lv(o.bgm) }, { label: '効果音', r: lv(o.sfx) }]); if (i < 0) return;
      if (i === 0) o.assist = !o.assist; if (i === 1) o.oneTap = !o.oneTap; if (i === 2) o.fast = !o.fast; if (i === 3) o.easy = !o.easy; if (i === 4) o.bgm = nx(o.bgm); if (i === 5) o.sfx = nx(o.sfx); SND.set({ bgm: o.bgm, sfx: o.sfx }); saveSet();
    }
  }
  async function codeOut() { // セーブの画面: 今すぐ保存し、続きのリンクを控える
    const ok = save(), text = JSON.stringify(pack()), url = LINK.url(text), can = !!navigator.share;
    const words = `${INFO.title}の続き(${S.roster.hero.name} レベル${S.roster.hero.lv})`;
    await UI.pick('セーブ', [...(can ? [{ label: '続きのリンクを 送る・残す', sub: 'メモや 自分あてのLINEなどに' }] : []), { label: '続きのリンクを コピー' }], { close: 'とじる', html: `<p class="${ok ? 'sok' : 'sng'}">${ok ? '✓ この端末に 保存しました' : '! この端末には 保存できません'}</p><p>${ok ? 'ふだんは 自動で保存されるので、そのまま閉じて 大丈夫です。' : 'とじる前に 下のボタンで リンクを控えてください。'}</p><p style="font-size:14px">「続きのリンク」を残しておくと、開くだけで ここから遊べます。機種を変えたときや、セーブが消えたときの 備えになります。</p><p style="font-size:14px">iPhoneなどのSafariは、7日ほど開かないと セーブを消すことがあります。間があくときは 控えておくと安心です。</p><textarea id="code" readonly aria-label="続きのリンク" hidden style="height:52px">${url}</textarea><p id="cst" role="status" style="font-size:14px;min-height:22px;margin:4px 0 8px"></p>`, init: d => {
      const say = m => { d.querySelector('#cst').textContent = m; }, bs = d.querySelectorAll('[data-i]:not([data-i="-1"])'); UI.copier(bs[can ? 1 : 0], d.querySelector('#code'), say);
      if (can) bs[0].addEventListener('click', async e => { e.stopPropagation(); try { await navigator.share({ title: words, text: words, url }); say('リンクを 渡しました。'); } catch (x) { if (x.name !== 'AbortError') say('送る画面を 開けませんでした。コピーを 使ってください。'); } });
    } });
  }

  // ---- 遊び方
  const YAKU = [['リーチ', '鳴かずにテンパイして宣言', 1], ['ツモ', '鳴かずに自分で引いてあがる', 1], ['タンヤオ', '2から8の数牌だけ', 1], ['役牌', '白・發・中・東・自分の風を3枚', 1], ['平和', '順子だけ、両面待ち、鳴きなし', 1], ['一盃口', '同じ順子を2組、鳴きなし', 1], ['七対子', '対子を7組', 2], ['トイトイ', '同じ牌3枚の組だけ', 2], ['三色同順', '3つの色で同じ数字の順子', '2(鳴き1)'], ['一気通貫', '1つの色で123・456・789', '2(鳴き1)'], ['三暗刻', '鳴かずにそろえた刻子が3組', 2], ['チャンタ', 'すべての組に1・9・字牌', '2(鳴き1)'], ['ホンイツ', '1つの色と字牌だけ', '3(鳴き2)'], ['チンイツ', '1つの色だけ', '6(鳴き5)']];
  g.help = async () => {
    for (;;) {
      const i = await UI.pick('遊び方', ['はじめての麻雀', '戦闘の流れ', '条件の一覧', 'リーチ・鳴き・安全な牌', 'おもな役', '職業と必殺技', '運のしくみ', '場所のしきたりと試練'].map(label => ({ label })), { close: 'とじる' }); if (i < 0) return; if (i === 0) { await g.lesson(); continue; }
      const T = [
        '<p>1局ごとに 打ち手を1人えらび、敵と卓をかこみます。1局は15巡まで。</p><p>ロンは 振り込んだ敵1体、ツモは 敵全体への攻撃です。敵のロンは 打ち手に大ダメージ、敵のツモは 全員にダメージ。</p><p>ダメージ = 攻撃力 × √(点数÷1000) × 条件の倍率 − 敵の守り÷2</p><p>だれもあがらず流局すると、テンパイしていない側が 小さなダメージを受けます。</p><p>牌は 1回触ると選択、もう1回で捨てます。初心者モードでは、黄色い点が おすすめの牌です。</p>',
        `<p>敵の頭の上に出ています。満たしてあがると1.6倍、満たさないと0.35倍。</p><table class="tbl">${Object.values(D.CONDS).filter(c => !c.trial).map(c => `<tr><td>${c.name}</td><td style="text-align:left;white-space:normal;color:inherit">${c.desc}</td></tr>`).join('')}</table>`,
        '<p>リーチ: 鳴かずに あと1枚になったら宣言できます。役がなくても あがれるようになり、あとは自動で切ります。</p><p>ポン・チー: 敵の捨て牌をもらって組を作ります。早くそろいますが、役がないと あがれません。役牌かタンヤオを ねらいましょう。</p><p>安全な牌: リーチした敵がすでに捨てた牌や、リーチのあとに通った牌では 絶対にロンされません。初心者モードでは 青い丸がつきます。</p><p>フリテン: 待ち牌を自分で捨てていると ロンできません(ツモはできます)。敵も同じ決まりです。</p><p>敵どうしは ロンしません。</p>',
        `<table class="tbl">${YAKU.map(y => `<tr><td>${y[0]}</td><td style="text-align:left;white-space:normal;color:inherit">${y[1]}</td><td>${y[2]}翻</td></tr>`).join('')}</table><p style="margin-top:10px">ドラと赤ドラは 1枚で1翻ふえますが、ドラだけでは あがれません。役満もあります。</p>`,
        Object.keys(D.JOBS).map(j => { const J = D.JOBS[j]; return `<div class="mem" style="margin-bottom:14px"><img src="${face(j)}" alt=""><div>${J.name}<br>特技: ${J.trait}<br>必殺「${J.ult}」${J.ultDesc}<br>メーター: ${J.gain}</div></div>`; }).join(''),
        '<p>このゲームの牌は、かんぜんな偶然ではありません。</p><p>「運」は 生まれつきの幸運ではなく、旅で身につける「流れを読む力」です。弱い配牌からでも、手を育てやすくなります。</p><p>打ち手の「運」が高いほど、配牌は 何通りかの中から良いものが選ばれやすくなり、ツモは 手が進む牌を引きやすくなります。</p><p>運8なら 約12%、運30なら 約33%の確率で、有効牌を引きにいきます。</p><p>強い敵やボスも、少し引きが良くなっています。ただし テンパイしたあとは 引きが弱まります。</p>',
        `<p>洞窟や塔には、それぞれ しきたりがあります。仲間の職業か お守りで 防げます。</p><table class="tbl">${Object.values(D.RULES).filter(r => r.job).map(r => `<tr><td>${r.name}</td><td style="text-align:left;white-space:normal;color:inherit">${r.desc}<br>防ぐ: ${D.JOBS[r.job].name}か ${D.gear[r.guard].name}</td></tr>`).join('')}</table><p style="margin-top:10px">紫の印がついた箱は、決まった職業の仲間がいると 開きます。</p><p>東の都の北にある「名人の館」では、決められた役であがる 試練に挑めます。物語を進めるのに 必要はありません。館の主に 話すと、レベル14から「職の試練」で いちばん強い魔法を 身につけられます。</p><p>火山の主を たおすと、火口と 發の森の奥に 最強の武器を守る番人が あらわれます。</p>`];
      await UI.info(['戦闘の流れ', '条件の一覧', 'リーチ・鳴き・安全な牌', 'おもな役', '職業と必殺技', '運のしくみ', '場所のしきたりと試練'][i - 1], T[i - 1], { close: 'もどる' });
    }
  };
  const HINT = {
    hall: ['ここは 名人の館。\n石像に 話しかけると、決められた役であがる 試練に挑める。', '物語とは 関係ないので、いつ挑んでも かまわない。\n突破すると 称号と宝が もらえる。'],
    world: ['行きたい場所を触ると 歩いていきます。左下の十字キーでも動けます。', 'うろつく魔物に ぶつかると戦闘です。よけて進むこともできます。'],
    battle: ['敵の頭の上にあるのが「条件」です。満たしてあがると 大ダメージになります。', '下のカードから、この局で麻雀を打つ人を えらんでください。'],
    hand: ['手牌を1回触ると選択、もう1回触ると捨てます。', '4つの組と 1つの対子を そろえれば あがり。設定で「初心者」にすると、おすすめの牌と「自動」が 使えます。'],
    riichi: ['敵がリーチしました。その敵が捨てた牌と 同じ牌は 必ず安全です。', '初心者モードでは、安全な牌に 青い丸がつきます。'],
    after: ['右上のメニューから 魔法や道具で回復できます。町の宿なら 全員が全快します。'],
    phase: ['ボスは 弱ると条件を変えてきます。条件に合った打ち手に 代えてみましょう。'],
    spring: ['主の気配がする……。近くの泉で 回復してから いどもう。'],
  };
  g.hint = async k => { if (!S || S.rta || S.hints[k] || window.__nohint) return; S.hints[k] = 1; await UI.say(HINT[k]); };

  // ---- はじめての麻雀
  const T = s => { const b = { m: 0, p: 9, s: 18, z: 27 }; let n = [], r = ''; for (const c of s) if (c in b) { r += n.map(x => UI.tile({ k: b[c] + x - 1 })).join(''); n = []; } else if (c === ' ') r += '<span style="width:10px"></span>'; else n.push(+c); return `<div class="picks" style="--w:30px;gap:3px;margin:4px 0 12px">${r}</div>`; };
  const LESSON = [
    ['牌の種類', () => `<p>数字の牌が3色あります。上から 萬子、筒子、索子。それぞれ 1から9まで。</p>${T('123456789m')}${T('123456789p')}${T('123456789s')}<p>文字の牌は 7種類。数字のつながりは ありません。</p>${T('1234567z')}`],
    ['あがりの形', () => `<p>3枚の組を4つと、同じ牌2枚を1つ。合わせて14枚そろえば あがりです。</p>${T('234m 567p 678s 555p 22s')}<p>3枚の組は 2通り。同じ色で数字が続く3枚か、まったく同じ3枚です。</p>${T('234m 777z')}`],
    ['1巡の流れ', () => '<p>1枚引いて、いらない牌を1枚捨てる。これを くり返して 手をそろえます。</p><p>最後の1枚を 自分で引けば「ツモ」、敵が捨てれば「ロン」。どちらも ボタンが出たら押すだけです。</p><p>黄色い点の牌を捨てていけば、自然に 手が進みます。</p>'],
    ['役がひとつ必要', () => `<p>あがるには「役」が 最低ひとつ いります。いちばん簡単なのは「リーチ」。</p><p>ポンやチーをせずに あと1枚まで進むと、リーチのボタンが出ます。迷ったら 押してみましょう。</p><p>まずは「鳴かない」をオンにして、リーチだけを ねらうのが おすすめです。</p>`]];
  g.lesson = async () => { for (let i = 0; i < LESSON.length; i++) await UI.info(`はじめての麻雀 ${i + 1}/${LESSON.length}　${LESSON[i][0]}`, LESSON[i][1](), { close: i < LESSON.length - 1 ? 'つぎへ' : 'わかった' }); };
  const LURE = '無料なので 暇つぶしにどーぞ', PR = `麻雀で魔王を倒すゲーム「${INFO.title}」\n${LURE}`;
  // クリアの画面。文章は 結末にふれない
  const clear = (t, html, text) => UI.pick(t, [UI.X], { close: '題名へ', html, init: d => UI.on(d.querySelector('[data-i="0"]'), () => UI.toX(text)) });
  const about = () => UI.pick('このゲームについて', [{ label: '友だちに すすめる', sub: 'ゲームのリンクを 送る' }, UI.X], { wide: 1, close: 'とじる', init: d => { const b = d.querySelector('[data-i="0"]'), sub = b.querySelector('.sub'); UI.on(d.querySelector('[data-i="1"]'), () => UI.toX(PR)); b.addEventListener('click', async e => { e.stopPropagation(); const text = `${PR}\n#${INFO.tag}`; if (navigator.share) { try { await navigator.share({ title: INFO.title, text, url: INFO.url }); STAT.hit('send'); return; } catch (x) { if (x.name === 'AbortError') return; } } try { await navigator.clipboard.writeText(`${text}\n${INFO.url}`); sub.textContent = 'コピーしました'; } catch (x) { sub.textContent = 'コピーできませんでした。ブラウザの共有ボタンを 使ってください'; } }); }, html: '<p>麻雀で戦う RPGです。無料で遊べます。お金や景品を かけるものではありません。</p><p>セーブと設定は この端末のブラウザの中だけに保存します。名前やセーブの中身を 外へ送るのは、自分で送る・投稿するときだけです。</p>' + (INFO.stat ? '<p>どのくらい遊ばれたかを知るため、GoatCounterというサービスで アクセスを数えています。わかるのは 開いた数、どこのページから来たか、国、端末とブラウザの種類、「開始」「クリア」などの 進みぐあいです。Cookieは使わず、だれが遊んだかは わかりません。</p>' : '') + '<p>絵と音楽は、牌の絵をのぞき このゲームのために作ったものです。牌の絵は FluffyStuff「riichi-mahjong-tiles」(CC0 1.0)を使っています。</p><p>文字は DotGothic16(The DotGothic16 Project Authors)を、SIL Open Font License 1.1 にもとづいて使っています。<br><a href="fonts/OFL-DotGothic16.txt" target="_blank" rel="noopener">DotGothic16の使用許諾</a></p>' });

  // ---- 題名・はじまり・おわり
  function drawTitle() {
    const c = $('#tcv'), W = c.clientWidth || 390, H = c.clientHeight || 700, k = Math.max(2, Math.round(Math.min(W / 190, H / 330))), w = Math.ceil(W / k), h = Math.ceil(H / k); c.width = w; c.height = h; const q = c.getContext('2d'); q.imageSmoothingEnabled = false;
    const sky = ['#0c1c30', '#17304a', '#2c4460', '#5a4a62', '#94504e', '#cf6a40', '#eea24c'], hz = h * .53 | 0; sky.forEach((s, i) => { q.fillStyle = s; q.fillRect(0, hz * (i / 7) ** .9 | 0, w, hz); });
    let sd = 5; const R = () => (sd = sd * 16807 % 2147483647) / 2147483647; q.fillStyle = '#f4ecd0'; for (let i = 0; i < 46; i++) q.fillRect(R() * w | 0, R() * hz * .5 | 0, 1, 1);
    const mx = w / 2 | 0, my = hz * .7 | 0, mr = Math.min(w * .34, hz * .33) | 0; [[1, '#f6e2ac'], [.82, '#c8402f'], [.62, '#f6e2ac'], [.36, '#c8402f']].forEach(([r, f]) => { q.fillStyle = f; for (let y = -mr * r | 0; y <= mr * r; y++) { const x = Math.sqrt((mr * r) ** 2 - y * y) | 0; q.fillRect(mx - x, my + y, x * 2, 1); } }); // 月は一筒
    const t = SPR.foe('b_tenho'); q.globalAlpha = 1; q.drawImage(t, mx - t.width / 2 | 0, my + mr * .55 - t.height * .62 | 0);
    const ridge = (y0, a, f, s) => { q.fillStyle = f; for (let x = 0; x < w; x++) { const y = y0 - Math.abs(Math.sin(x / s + y0)) * a - Math.abs(Math.sin(x / s * 2.3)) * a * .4 | 0; q.fillRect(x, y, 1, h - y); } }; ridge(hz, 22, '#4a2f4a', 23); ridge(hz + 9, 14, '#2a2440', 15);
    const cs = SPR.mark('castle'); q.drawImage(cs, w * .14 | 0, hz - 34); // 牌の城壁
    for (let row = 0; row < 3; row++) { const y = hz + 4 + row * 13, tw = 9 + row, off = row * 4; for (let x = -off, i = 0; x < w; x += tw + 1, i++) { q.fillStyle = '#1f7a48'; q.fillRect(x, y - 2, tw, 15); q.fillStyle = ['#cdbf96', '#e6d9b4', '#fbf3dc'][row]; q.fillRect(x, y, tw, 14); q.fillStyle = ['#c8302a', '#24549a', '#1f7a48'][(i * 7 + row) % 3]; if ((i + row) % 3) q.fillRect(x + (tw >> 1) - 1, y + 4, 3, 6); else { q.fillRect(x + 2, y + 4, tw - 4, 1); q.fillRect(x + (tw >> 1), y + 3, 1, 8); } } }
    const gy = hz + 42; q.fillStyle = '#17523b'; q.fillRect(0, gy, w, h - gy); q.fillStyle = '#1f6a4b'; for (let i = 0; i < 90; i++) q.fillRect(R() * w | 0, gy + R() * (h - gy) | 0, 3, 1);
    const z = 2, jobs = ['thief', 'hero', 'mage', 'cleric'], sp = 34; jobs.forEach((j, i) => { const x = mx + (i - 1.5) * sp - 16 | 0, y = gy - 14 + (i % 2 ? 6 : 0); q.fillStyle = '#0a2a1e'; q.fillRect(x + 4, y + 30, 24, 3); q.drawImage(SPR.walker(j, 1, 0), x, y, 16 * z, 16 * z); });
  }
  function title() {
    if (S && S.rta) { RTA.leave(); g.set.easy = easy0; } S = null; $('#sv').className = '';
    busy = true; $('#title').hidden = false; $('#hud').hidden = $('#pad').hidden = true; drawTitle(); SND.bgm('title'); const has = load(), m = $('#tmenu');
    m.innerHTML = (has ? `<button class="btn" id="tc"><span>つづきから<small>${esc(about1(has))}</small></span></button>` : '') + '<button class="btn" id="tn">はじめから</button><button class="btn" id="to">配牌おみくじ</button><button class="btn" id="ta">RTAモード</button><button class="btn" id="tk">セーブを読む</button><button class="btn sm" id="tr">このゲームについて</button>';
    $('#tr').onclick = about; $('#to').onclick = () => { SND.fx('ok'); omi(); }; $('#ta').onclick = () => { SND.fx('ok'); rtaMenu(); };
    if (has) $('#tc').onclick = () => { SND.fx('ok'); resume(load() || has); };
    $('#tn').onclick = async () => { SND.fx('ok'); if (has && await UI.pick('はじめから遊びますか?', [{ label: 'はじめから遊ぶ' }], { html: `<p>今のセーブ(${esc(about1(has))})は「ひとつ前のセーブ」として 1つだけ 残ります。</p>` }) !== 0) return; start(); };
    $('#tk').onclick = async () => {
      SND.fx('ok'); const old = loadOld(), i = await UI.pick('セーブを読む', [{ label: 'リンクを 貼りつける', sub: '前の「セーブコード」も 使えます' }, { label: 'ひとつ前のセーブ', sub: old ? about1(old) : 'まだ ありません', dis: !old }]);
      if (i === 0) { const c = await UI.ask('続きのリンクを 貼りつける', '<textarea id="cin" placeholder="控えておいた 続きのリンク" aria-label="続きのリンク"></textarea>', 'cin'); if (!c) return; const o = fromCode(c); if (!o) return UI.say('リンクを 読みとれませんでした。最後まで コピーできているか 確かめてください。'); await take(o); }
      if (i === 1) await take(old);
    };
  }
  async function omi() { if (await OMI.open()) $('#tn').click(); }
  const shown = () => { $('#title').hidden = true; $('#hud').hidden = $('#pad').hidden = false; };
  async function take(o) { // 別のセーブに入れかえる。今のセーブは ひとつ前として残す
    const has = load(); if (has && await UI.pick('このセーブで 続けますか?', [{ label: '続ける', sub: about1(o) }], { close: 'やめておく', html: `<p>今この端末にあるセーブ(${esc(about1(has))})は「ひとつ前のセーブ」に 残ります。</p>` }) !== 0) return;
    keepOld(); await resume(o); save(true);
  }
  async function linkIn() { // 続きのリンクで開いたとき
    if (location.hash === '#omikuji') { history.replaceState(null, '', location.pathname + location.search); return omi(); }
    if (!/^#s=/.test(location.hash)) return; const o = fromCode(location.href); history.replaceState(null, '', location.pathname + location.search);
    if (!o) return UI.say('続きのリンクを 読みとれませんでした。\nリンクが 途中で切れていないか 確かめてください。');
    const has = load(); if (has) return take(o); if (await UI.pick('続きから 遊びますか?', [{ label: '続ける', sub: about1(o) }], { close: 'やめておく' }) === 0) { await resume(o); save(true); }
  }
  async function resume(o, rta) { await UI.fade(() => { S = o; if (rta) { easy0 = g.set.easy; g.set.easy = false; S.rta = RTA.resume(rta); } shown(); enter(o.pos[0], [o.pos[1], o.pos[2]]); P.d = o.pos[3] | 0; }); busy = false; }
  const RULE = `<p>旅立ちから 魔王テンホウを たおす瞬間までの時間を 競います。</p><p>時計: 止まりません。画面を閉じても 題名にもどっても 進みます。</p><p>打ち方: 打牌の補助と自動は 使えません。初心者モードでは 挑戦できません。</p><p>旅支度: 6つから2つを えらんで 旅立ちます。仲間3人との 組み合わせが 作戦になります。</p><p>いきおい: ${D.NERVE.hands}局以内に勝つか 主に勝つと 1つたまります(${D.NERVE.max}つまで)。1つごとに 経験値とお金が ${D.NERVE.rate * 100}%ふえます。宿や泉で休む、逃げる、負けると なくなります。</p><p>主: ふだんより強く、河や鳴きを読んで 守りも打点も考えて 打ってきます。</p><p>寄り道: 番人の武器、職の試練、1度きりの切り札。取るか 急ぐかは 自由です。</p><p>証明コード: クリアした記録に つきます。数字や名前を書きかえると 印が合わなくなります。戦闘の途中で抜けた回数も「中断」として のこります。</p>`;
  async function rtaMenu() {
    for (;;) {
      const m = RTA.saved(), run = m && load(m), all = RTA.runs(), b = RTA.best(), it = [...(run ? [{ k: 'go', label: '続きから', sub: `${RTA.fmt(RTA.of(m), false)}　いまも 時計は進んでいます` }] : []), { k: 'new', label: '新しく始める' }, { k: 'rule', label: 'きまりを見る' }, ...(all.length ? [{ k: 'rec', label: '記録を見る', sub: b ? `自己ベスト ${RTA.fmt(b.t)}` : '前のきまりの記録' }] : []), { k: 'ver', label: '証明コードを確かめる' }];
      const i = await UI.pick('RTAモード', it, { html: '<p>旅立ちから 魔王を たおすまでの 時間を競います。時計は 止まりません。</p>' }); if (i < 0) return; const k = it[i].k;
      if (k === 'go') return resume(run, m); if (k === 'rule') await UI.info('RTAのきまり', RULE); if (k === 'ver') await RTA.verify();
      if (k === 'new') { if (run && await UI.pick('途中のRTAは 消えます。新しく始めますか?', [{ label: '新しく始める' }]) !== 0) continue; if (await start(true)) return; }
      if (k === 'rec') for (;;) { let n = 0; const j = await UI.pick('RTAの記録', all.map(x => ({ label: RTA.fmt(x.t), sub: `${x.old ? '前のきまり' : RTA.boon(x)}　${RTA.day(x)}`, r: x.old ? '' : `${++n}位` }))); if (j < 0) break; await RTA.view(all[j]); }
    }
  }
  async function goalIn() { // RTAのゴール
    const h = S.roster.hero, x = RTA.finish({ name: h.name, lv: h.lv, party: S.active }), b = RTA.best(); STAT.hit('rtaend'); try { localStorage.removeItem(slot(true)); } catch (e) { /* 保存できない環境 */ }
    S = null; g.set.easy = easy0; SND.bgm('end'); await UI.pick('クリア!', [], { must: false, close: '記録を見る', html: `<p style="text-align:center;font-size:34px;color:var(--gold)">${RTA.fmt(x.t)}</p><p style="text-align:center">${b.id === x.id ? '自己ベスト!' : `自己ベスト ${RTA.fmt(b.t)}`}</p>` }); await RTA.view(x); await UI.fade(() => title());
  }
  // いくつか えらぶ窓。sel に えらんだものが入る
  const choose = (title, items, sel, n, mark, okLabel) => new Promise(r => {
    const d = UI.open('mid', `<div class="win"><h2>${title}</h2><div class="list"></div><div class="row" style="margin-top:10px"><button data-x="no">もどる</button><button data-x="ok">${okLabel}</button></div></div>`); UI.keys.push(() => false);
    const dr = () => { d.querySelector('.list').innerHTML = items.map(q => `<button data-j="${q.id}" style="${sel.includes(q.id) ? 'background:var(--red);border-color:var(--ivory)' : ''}">${q.img ? `<img class="ic" src="${q.img}" alt="">` : ''}<span>${q.label}<span class="sub">${q.sub}</span></span><span class="r">${sel.includes(q.id) ? mark : ''}</span></button>`).join(''); d.querySelector('[data-x=ok]').disabled = sel.length !== n; }; dr();
    d.onclick = e => { const b = e.target.closest('[data-j]'), x = e.target.closest('[data-x]'); if (b) { const j = b.dataset.j, i = sel.indexOf(j); if (i >= 0) sel.splice(i, 1); else if (sel.length < n) sel.push(j); else return SND.fx('no'); SND.fx('tap'); dr(); } if (x && !x.disabled) { UI.keys.pop(); UI.shut(d); r(x.dataset.x === 'ok'); } };
  });
  async function start(rta) {
    const name = await UI.ask('勇者の名前', '<input id="nm" maxlength="8" value="アカツキ" aria-label="勇者の名前">', 'nm'); if (name === null) return false; const js = Object.keys(NAMES), sel = ['warrior', 'cleric', 'mage'];
    if (!await choose('仲間を3人えらぶ', js.map(j => ({ id: j, img: face(j), label: `${D.JOBS[j].name}　${NAMES[j]}`, sub: D.JOBS[j].trait })), sel, 3, '仲間', rta ? 'つぎへ' : 'これで旅立つ')) return false;
    const boons = []; if (rta && !await choose('旅支度を2つえらぶ', D.BOONS.map(b => ({ id: b.id, label: b.name, sub: b.desc })), boons, 2, '持つ', 'これで旅立つ')) return false;
    const lv = rta ? 0 : await UI.pick('麻雀は 遊んだことがありますか?', [{ label: 'ある', sub: '「ふつう」で始める。補助なしで 自分で考えて打つ' }, { label: 'はじめて・少しだけ', sub: '短い説明を見て「初心者モード」で始める。おすすめの牌が見える' }], { must: true }); if (rta) easy0 = g.set.easy; g.set.easy = lv === 1; if (!rta) { saveSet(); if (lv === 1) await g.lesson(); }
    const roster = {}; for (const j of Object.keys(D.JOBS)) roster[j] = B.newMember(j, j === 'hero' ? (name.trim() || 'アカツキ').slice(0, 8) : NAMES[j], boons.includes('scroll') ? 5 : 1);
    const items = Object.fromEntries(Object.keys(D.ITEMS).map(k => [k, { cha: 3, ame: 1, kaze: 1 }[k] || 0])); if (boons.includes('bag')) { items.cha += 6; items.jocha += 4; items.suzu += 2; }
    await UI.fade(() => { S = { active: ['hero', ...sel], roster, gold: 300 + (boons.includes('gold') ? 1500 : 0), items, bag: [], flags: {}, opened: {}, town: 'east', visited: {}, hints: {}, time: 0, rec: checkRec({}), rta: rta ? RTA.begin(boons) : null }; if (!rta) keepOld(); shown(); enter('east', [9, 6]); P.d = 1; }); STAT.hit(rta ? 'rta' : 'start'); try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) { /* 使えない環境 */ }
    await tale(tell(STORY.prologue)); await talk('join'); S.hints.kuro = 1; await tale('まずは 正面にいる 王さまに 話しかけよう。'); busy = false; return true;
  }
  async function ending() {
    SND.bgm('end'); await UI.say(tell(STORY.ending)); await talk('end'); await UI.say(tell(STORY.endingLast)); if (hall()) await UI.say(STORY.saintEnd);
    await clear('おしまい', `<div style="display:flex;justify-content:center;gap:10px;margin:8px 0 14px">${S.active.map(j => `<img src="${face(j)}" width="64" alt="">`).join('')}</div><p style="text-align:center">遊んでくれて ありがとう!<br>レベル ${S.roster.hero.lv}　プレイ時間 ${clock()}</p><p style="text-align:center">${INFO.title}</p>`, `麻雀で魔王 倒しました (${clock()})\n${LURE}`);
    if (!S.flags.y_haru) await UI.say(tell(STORY.uraHint));
    await UI.fade(() => { enter('east', [8, 6]); save(); title(); });
  }
  async function uraEnding() {
    SND.bgm('end'); await UI.fade(() => { enter('castle1', [6, 13]); SND.bgm('end'); }); await UI.say(tell(STORY.uraEnd)); await talk('uend'); await UI.say(tell(STORY.uraLast));
    await clear('夜明け', `<div style="display:flex;justify-content:center;gap:10px;margin:8px 0 14px">${S.active.map(j => `<img src="${face(j)}" width="64" alt="">`).join('')}</div><p style="text-align:center">裏面「夜の卓」 突破!<br>称号「夜明けの打ち手」<br>レベル ${S.roster.hero.lv}　プレイ時間 ${clock()}</p><p style="text-align:center">さいごまで 遊んでくれて ありがとう!<br>${INFO.title}</p>`, `麻雀で魔王を倒すゲーム、裏面まで クリアしました (${clock()})\n${LURE}`);
    await UI.fade(() => { enter('east', [8, 6]); save(); title(); });
  }

  // ---- 操作
  const press = d => { held = d; path = null; if (d == null) P.lock = false; document.querySelectorAll('#dpad button').forEach(b => b.classList.toggle('on', +b.dataset.d === d)); };
  const dp = $('#dpad'); const from = e => { const r = dp.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2; if (Math.hypot(x, y) < 12) return; const d = Math.abs(x) > Math.abs(y) ? (x > 0 ? 3 : 2) : (y > 0 ? 0 : 1); if (d !== held) { P.lock = false; press(d); } };
  dp.addEventListener('pointerdown', e => { e.preventDefault(); try { dp.setPointerCapture(e.pointerId); } catch (x) { /* 古い端末 */ } from(e); }); dp.addEventListener('pointermove', e => { if (held != null) from(e); }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) dp.addEventListener(t, () => press(null));
  addEventListener('contextmenu', e => { if (!e.target.matches('input,textarea,.cardimg')) e.preventDefault(); }); addEventListener('blur', () => press(null));
  const front = () => { if (busy || P.t < 1) return; const x = P.x + DIR[P.d][0], y = P.y + DIR[P.d][1]; if (bump(x, y)) act(x, y); };
  $('#bA').onclick = front; $('#bMenu').onclick = menu;
  cv.addEventListener('click', e => {
    if (busy || !map) return; const r = devicePixelRatio || 1, T = 16 * sc, [ox, oy] = camera(lerp(P.px, P.x, P.t), lerp(P.py, P.y, P.t));
    const x = Math.floor((e.offsetX * r + ox) / T), y = Math.floor((e.offsetY * r + oy) / T); route(x, y);
  });
  function route(tx, ty) { // 触った場所まで最短で歩く。届かなければ いちばん近い所まで
    if (map.id === 'world') for (const [x, y] of Object.values(MAPS.PLACE)) if (Math.abs(tx - x) <= 1 && (ty === y || ty === y - 1)) { tx = x; ty = y; } if (map.boss && (!S.flags[map.flag] || guard()) && Math.abs(tx - map.bossAt[0]) <= 1 && map.bossAt[1] - ty >= 0 && map.bossAt[1] - ty <= 2) [tx, ty] = map.bossAt;
    const k = (x, y) => y * map.w + x, prev = new Map([[k(P.x, P.y), null]]), q = [[P.x, P.y]]; let best = [P.x, P.y], bd = 1e9, hit = false; const door = (x, y) => (map.id === 'world' && near(x, y, 1)) || '<>'.includes(map.g[y][x]);
    while (q.length && !hit) { const [x, y] = q.shift(), d = Math.abs(x - tx) + Math.abs(y - ty); if (d < bd) { bd = d; best = [x, y]; } for (const [i, j] of DIR) { const a = x + i, b = y + j; if (prev.has(k(a, b)) || !map.g[b] || !map.g[b][a]) continue; const t = a === tx && b === ty; if (!(free(a, b) || (t && bump(a, b))) || (!t && door(a, b))) continue; prev.set(k(a, b), [x, y]); if (t) { best = [a, b]; hit = true; break; } q.push([a, b]); } }
    if (!hit && bd > 3) { path = null; return; } const r = []; for (let c = best; c && (c[0] !== P.x || c[1] !== P.y); c = prev.get(k(c[0], c[1]))) r.unshift(c); path = r;
  }
  const KD = { ArrowDown: 0, ArrowUp: 1, ArrowLeft: 2, ArrowRight: 3, s: 0, w: 1, a: 2, d: 3 };
  addEventListener('keydown', e => { if (UI.keys.length || !$('#title').hidden || e.target.matches('input,textarea')) return; if (e.key in KD) { if (held !== KD[e.key]) press(KD[e.key]); e.preventDefault(); } else if (UI.isOk(e.key)) { e.preventDefault(); if (!e.repeat) front(); } else if (UI.isNo(e.key)) menu(); });
  addEventListener('keyup', e => { if (e.key in KD && held === KD[e.key]) press(null); });
  addEventListener('pagehide', () => { if (!g.cur) save(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) { press(null); if (!g.cur) save(); } });
  setInterval(() => { if (S && !g.cur && !document.hidden && $('#title').hidden) save(); }, 20000);
  $('#sv').onclick = () => { if (S && S.nosave && !busy && !S.rta) { busy = true; codeOut().finally(() => { busy = false; }); } };
  // 別の画面で続きを遊んだら、古いほうの画面は 上書きしない
  addEventListener('storage', e => { if (!S || S.stale || e.key !== slot(S.rta) || !e.newValue) return; S.stale = true; UI.pick('別の画面で 続きを遊んでいます', [{ label: '新しいほうを 読みこむ' }], { must: true, html: '<p>進みぐあいを まもるため、この画面では 保存を止めました。</p>' }).then(() => location.reload()); });
  addEventListener('hashchange', () => { if (/^#s=/.test(location.hash)) location.reload(); });

  try { const o = JSON.parse(localStorage.getItem(KEY + 's')); if (o) for (const k in g.set) if (typeof o[k] === typeof g.set[k]) g.set[k] = o[k]; } catch (e) { /* 設定なし */ } SND.set({ bgm: g.set.bgm, sfx: g.set.sfx });
  function boot(d) { STAT.view(); document.title = $('.tt h1').textContent = INFO.title; title(); if (document.fonts) document.fonts.ready.then(() => resize()); requestAnimationFrame(loop); if (d && d.play) { const m = d.rta ? RTA.saved() : null, o = d.rta ? m && load(m) : load(); if (o) return resume(o, m); } linkIn(); }
  const hot = window.claude && window.claude.hot; if (hot && hot.snapshot) hot.snapshot(() => { const play = !!S && $('#title').hidden; if (play && !g.cur) save(); return { play, rta: play && !!S.rta }; }); if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data);
  return { g, state: () => S, pos: () => ({ map: map && map.id, ...P, mobs, path, busy }), enter: (m, a) => enter(m, a), route, fight: (t, th, b) => battle(t, th, b).finally(() => { busy = false; }), code: toCode, fromCode, setBusy: b => { busy = b; } };
})();
