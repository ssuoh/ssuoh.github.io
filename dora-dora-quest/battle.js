// 戦闘のしくみ。画面には触らず、ui.on(できごと) / ui.act(自分の番) / ui.call(鳴き) / ui.pre(局のあいだ) を呼ぶ
const BATTLE = (() => {
  const mj = typeof MJ !== 'undefined' ? MJ : require('./mahjong.js');
  const D = typeof DATA !== 'undefined' ? DATA : require('./data.js');
  const TURNS = 15;
  const sortT = h => h.sort((a, b) => a.k - b.k || (b.r ? 1 : 0) - (a.r ? 1 : 0) || a.id - b.id);

  // ---- 仲間の能力
  function stats(m) {
    const j = D.JOBS[m.job], L = m.lv - 1, s = j.base.map((b, i) => Math.floor(b + j.grow[i] * L));
    const o = { hp: s[0], mp: s[1], atk: s[2], def: s[3], luk: s[4], ronCut: 1, meter: 1, atkMul: 1 };
    for (const id of [m.w, m.a, m.c]) if (id) {
      const g = D.gear[id]; o.atk += g.atk || 0; o.def += g.def || 0; o.luk += g.luk || 0;
      if (g.ronCut) o.ronCut *= g.ronCut; if (g.meter) o.meter *= g.meter; if (g.atkMul) o.atkMul *= g.atkMul;
    }
    return o;
  }
  const spellsOf = m => D.JOBS[m.job].spells.filter(s => m.lv >= s[1] && (!s[2] || m.art)).map(s => s[0]);
  const luckRate = luk => luk / (luk + 60);
  const heal = (m, n) => { const mx = stats(m).hp, b = m.hp; m.hp = Math.min(mx, m.hp + Math.round(n)); return m.hp - b; };
  const addMeter = (m, n) => { m.meter = Math.max(0, Math.min(100, (m.meter || 0) + n * stats(m).meter)); };

  class Battle {
    constructor({ party, enemies, ui, rnd = Math.random, boss = false, easy = false, rule = null, trial = null, hard = false }) {
      this.rule = rule && D.RULES[rule]; this.trial = trial; this.hard = hard;
      this.party = party; this.ui = ui; this.rnd = rnd; this.boss = boss; this.easy = easy; this.handNo = 0; this.over = null; this.stat = { hands: 0, wins: 0, deals: 0, foe: 0 };
      this.enemies = enemies.map((id, i) => {
        const d = D.ENEMIES[id], same = enemies.filter(x => x === id).length;
        const e = { idx: i, id, d, name: d.name + (same > 1 ? 'ABC'[enemies.slice(0, i).filter(x => x === id).length] : ''), hp: d.hp, max: d.hp, atk: d.atk, def: d.def, phase: 0 };
        e.cond = d.phases ? d.phases[0][1] : d.conds[rnd() * d.conds.length | 0];
        if (trial) { e.cond = trial.cond; e.atk = Math.round(6 + Math.max(...party.map(m => m.lv)) * 1.3); }
        if (hard && boss) { e.hp = e.max = Math.round(e.hp * D.NERVE.bossHp); e.atk = Math.round(e.atk * D.NERVE.bossAtk); }
        return e;
      });
    }
    // 場所のしきたりが この人に効くか
    even() { return !!this.rule && this.rule === D.RULES.even; } // 五分の卓: 運の補正なし
    hit(id, m) { const r = this.rule; return !!r && r === D.RULES[id] && !this.guarded(m); }
    guarded(m) { return this.party.some(p => p.job === this.rule.job && p.hp > 0) || m.c === this.rule.guard; }
    gain(m, n) { addMeter(m, n > 0 && this.hit('dark', m) ? n / 2 : n); }
    winInfo(s, res, tsumo) { return { res, tsumo, riichi: !!s.riichi, open: s.melds.some(m => m.t !== 'ankan'), turn: s.turns, dora: res.dora }; }
    // 試練の役がついているか(試練でなければ いつも真)
    meets(s, res, tsumo) { return !this.trial || D.CONDS[this.trial.cond].test(this.winInfo(s, res, tsumo)); }
    pick(a) { return a[this.rnd() * a.length | 0]; }
    alive() { return this.party.filter(m => m.hp > 0); }
    foes() { return this.enemies.filter(e => e.hp > 0); }
    check() { if (!this.foes().length) this.over = 'win'; else if (!this.alive().length) this.over = 'lose'; return this.over; }

    async run() {
      await this.ui.on('start', {});
      while (!this.over) {
        const m = await this.before(); if (this.over) break;
        await this.hand(m); if (!this.check() && this.trial && this.handNo >= this.trial.hands) this.over = 'timeup';
      }
      await this.ui.on('over', { result: this.over });
      return this.over;
    }
    async before() {
      for (;;) {
        const a = await this.ui.pre();
        if (a.type === 'start') { if (this.party[a.idx].hp > 0) return this.party[a.idx]; continue; }
        if (a.type === 'spell') {
          const r = applySupport(this.party, a.who, a.id, a.target); if (!r) continue;
          if (r.flee) { if (this.boss) { await this.ui.on('msg', { text: 'ボスからは逃げられない!' }); continue; } this.over = 'escape'; return; }
          await this.ui.on('support', r);
        }
        if (a.type === 'item' && D.ITEMS[a.id].t === 'hand') { this.gift = { ...this.gift, [a.id]: true }; await this.ui.on('msg', { text: `${D.ITEMS[a.id].name}を かかげた!\n次の1局で 力を発揮する。` }); }
        else if (a.type === 'item') { const r = applyItem(this.party, a.id, a.target); if (r) await this.ui.on('support', { ...r, item: a.id }); }
        if (a.type === 'flee' && !this.boss) {
          if (this.rnd() < .7) { this.over = 'escape'; return; }
          await this.ui.on('msg', { text: '逃げられなかった! 敵におそわれた!' });
          for (const e of this.foes()) { const t = this.pick(this.alive()); if (t) await this.hurtAlly(t, e.atk * .8, e, 'hit'); }
          if (this.check()) return;
        }
      }
    }

    // ---- 1局
    async hand(m) {
      const fs = this.foes(), st = stats(m); if (this.easy) st.luk += 12; if (this.hit('fog', m)) st.luk = Math.floor(st.luk / 2); if (this.even()) st.luk = 0;
      this.stat.hands++;
      this.actor = m; this.st = st; this.fx = { dmg: 1, block: 0, luck: 0, used: {} };
      this.wall = mj.newWall(this.rnd);
      const dead = this.wall.splice(0, 12); this.dead = dead.slice(5); this.inds = [dead[0]]; this.uras = [dead[1]];
      for (const e of fs) for (let i = 0; i < (e.d.extraDora || 0); i++) this.addDora(1); if (this.ruby) this.addDora(1);
      const S = [{ me: true, unit: m }, ...fs.map(e => ({ me: false, unit: e }))];
      this.seats = S.map((s, i) => ({ ...s, i, hand: [], melds: [], river: [], disc: new Set(), passed: new Set(), temp: new Set(), riichi: 0, ippatsu: false, turns: 0, drawn: null, called: false }));
      const gift = this.gift || {}; this.gift = null; if (gift.kagami) this.fx.mirror = true;
      const n = this.seats.length; this.dealer = this.handNo++ % n;
      for (const s of this.seats) { s.wind = 27 + (s.i - this.dealer + n) % n; this.deal(s); }
      if (gift.ten) { // 1枚足してテンパイまで進め、いらない1枚を山へもどす
        const s = this.seats[0]; s.hand.push(this.wall.shift()); this.makeTenpai(s); const k = mj.discards(mj.counts(s.hand), 0)[0].k; this.wall.push(s.hand.splice(s.hand.findIndex(t => t.k === k), 1)[0]); s.drawn = null; this.fx.touched = false;
      }
      this.me = this.seats[0]; this.next = null; this.end = null; this.anyCall = false; this.dealtIn = false;
      await this.ui.on('deal', {});
      if (this.wild) this.wild = 0;
      let cur = this.dealer, skip = false, rinshan = false;
      while (!this.end) {
        const s = this.seats[cur];
        if (!skip) {
          if (!rinshan) { if (s.turns >= TURNS || !this.wall.length) break; s.turns++; s.temp.clear(); }
          s.last = this.seats[(cur + 1) % n].turns >= TURNS; s.rinshan = rinshan;
          this.draw(s); await this.ui.on('draw', { s });
        } else { s.turns++; s.temp.clear(); s.drawn = null; s.rinshan = false; s.last = this.seats[(cur + 1) % n].turns >= TURNS; }
        this.cur = cur;
        const a = s.me ? await this.myTurn(s, skip) : this.foeTurn(s, skip);
        skip = false; rinshan = false;
        if (this.end) break;
        if (a.type === 'tsumo') { await this.win(s, a.res, true, s); break; }
        if (a.type === 'kan') { await this.kan(s, a); rinshan = true; continue; }
        // 打牌
        const t = s.hand.splice(s.hand.findIndex(x => x.id === a.id), 1)[0];
        const tsumogiri = s.drawn && s.drawn.id === t.id;
        if (a.riichi) { s.riichi = s.turns === 1 && !this.anyCall ? 2 : 1; s.ippatsu = true; s.rTurn = s.turns; }
        else if (s.riichi) s.ippatsu = false;
        s.drawn = null; sortT(s.hand); s.river.push({ t, rc: !!a.riichi, g: tsumogiri }); s.disc.add(t.k);
        const danger = s.me && this.seats.some(e => e.riichi && !this.safeFor(e, t.k));
        await this.ui.on('discard', { s, t, riichi: !!a.riichi });
        if (a.riichi && s.me && m.job === 'hero') this.gain(m, 40);
        // ロン
        const ron = await this.askRon(s, t);
        if (this.end) break;
        for (const o of this.seats) if (o !== s) { if (o.riichi) o.passed.add(t.k); else o.temp.add(t.k); }
        if (danger && m.job === 'hero') this.gain(m, 12);
        // 鳴き
        const c = s.last ? null : await this.askCall(s, t);
        if (c) {
          this.anyCall = true; for (const o of this.seats) o.ippatsu = false;
          const o = c.s; s.river.pop(); const got = o.hand.filter(x => c.ids.includes(x.id)); o.hand = o.hand.filter(x => !c.ids.includes(x.id));
          o.melds.push({ t: c.type, k: c.type === 'chi' ? Math.min(t.k, ...got.map(x => x.k)) : t.k, tiles: sortT([...got, t]), from: s.i, got: t.id });
          if (o.me && m.job === 'thief') this.gain(m, 30);
          await this.ui.on('call', { s: o, type: c.type, t });
          cur = o.i; skip = true; continue;
        }
        cur = (cur + 1) % n;
      }
      if (!this.end) await this.drawGame();
      await this.closing();
    }
    deal(s) {
      let tries;
      if (s.me) {
        const p = 1 + this.st.luk / 11; tries = Math.floor(p) + (this.rnd() < p % 1 ? 1 : 0);
        if (s.unit.job === 'jester') tries = this.rnd() < .5 ? tries + 7 : 1;
      } else tries = 1 + (this.rnd() < s.unit.d.lk * 2 ? 1 : 0);
      let best = null;
      for (let i = 0; i < tries; i++) {
        const w = this.wall; for (let j = 0; j < 13; j++) { const q = j + (this.rnd() * (w.length - j) | 0);[w[j], w[q]] = [w[q], w[j]]; }
        const h = w.slice(0, 13), v = mj.shanten(mj.counts(h), 0); if (!best || v < best.v) best = { h, v };
      }
      const ids = new Set(best.h.map(x => x.id)); this.wall = this.wall.filter(x => !ids.has(x.id)); s.hand = sortT(best.h);
    }
    take(rate, uset) {
      const w = this.wall;
      if (uset && this.rnd() < rate) { const lo = rate >= 1 ? 0 : Math.max(0, w.length - 14); for (let j = w.length - 1; j >= lo; j--) if (uset.has(w[j].k)) { [w[j], w[w.length - 1]] = [w[w.length - 1], w[j]]; break; } }
      return w.pop();
    }
    myRate() { return Math.min(.85, luckRate(this.st.luk) + (this.fx.luck > 0 ? .5 : 0)); }
    draw(s) {
      const c = mj.counts(s.hand), u = new Set(mj.useful(c, s.melds.length)); let t;
      if (s.me) {
        if (this.fx.force) { if (this.next && !u.has(this.next.k)) { this.wall.unshift(this.next); this.next = null; } this.fx.force = false; t = this.next || this.take(1, u); }
        else t = this.next || this.take(this.myRate(), u);
        this.next = null; if (this.fx.luck > 0) this.fx.luck--;
      } else t = this.take((this.even() ? 0 : s.unit.d.lk + (s.unit.phase || 0) * .05) * (mj.shanten(c, s.melds.length) === 0 ? .25 : 1), u); // テンパイ後は引きを抑え、振り込みの駆け引きを残す
      s.hand.push(t); s.drawn = t;
      if (s.me) {
        const j = s.unit.job;
        if (j === 'seer') { this.reserve(); this.gain(s.unit, 6); }
        if (j === 'jester') this.gain(s.unit, this.rnd() * 14);
        if (j === 'mage') this.gain(s.unit, 2.5 * this.doraIn(s));
      }
    }
    reserve() {
      if (!this.wall.length) { this.next = null; return; }
      const s = this.me, b = mj.discards(mj.counts(s.hand), s.melds.length)[0];
      this.next = this.take(this.myRate(), new Set(s.hand.length % 3 === 2 ? b.u : mj.useful(mj.counts(s.hand), s.melds.length)));
    }
    // ---- ドラ
    addDora(n) { for (let i = 0; i < n; i++) { const a = this.dead.shift() || this.wall.shift(); if (a) this.inds.push(a); } while (this.uras.length < Math.min(this.inds.length, 2) && this.dead.length > 3) this.uras.push(this.dead.pop()); }
    doraKinds() { return this.inds.map(t => mj.nextDora(t.k)); }
    allTiles(s, extra) { const r = s.hand.slice(); for (const m of s.melds) r.push(...m.tiles); if (extra) r.push(extra); return r; }
    doraIn(s, extra) { const dk = this.doraKinds(); return this.allTiles(s, extra).reduce((a, t) => a + dk.filter(k => k === t.k).length + (t.r ? 1 : 0), 0); }
    // ---- あがり判定
    evalWin(s, t, tsumo) {
      const hand = tsumo ? s.hand : [...s.hand, t], c = mj.counts(hand);
      if (mj.shanten(c, s.melds.length) !== -1) return null;
      const all = this.allTiles(s, tsumo ? null : t), dk = this.doraKinds(), uk = this.uras.map(x => mj.nextDora(x.k));
      const cnt = ks => all.reduce((a, x) => a + ks.filter(k => k === x.k).length, 0);
      const dora = cnt(dk), red = all.filter(x => x.r).length, ura = s.riichi ? cnt(uk) : 0;
      const r = mj.evaluate({ conc: c, melds: s.melds, win: t.k, tsumo, riichi: s.riichi, ippatsu: s.ippatsu, haitei: s.lastTile, rinshan: tsumo && s.rinshan,
        first: tsumo && s.turns === 1 && !this.anyCall && !this.fx.touched, rw: 27, sw: s.wind, dealer: s.i === this.dealer, dora, ura, red });
      if (r) r.dora = dora + red + ura;
      return r;
    }
    waitsOf(s) { return s.hand.length % 3 === 1 ? mj.waits(mj.counts(s.hand), s.melds.length) : []; }
    furiten(s, w = this.waitsOf(s)) { return w.some(k => s.disc.has(k) || s.passed.has(k) || s.temp.has(k)); }
    safeFor(e, k) { return e.disc.has(k) || e.passed.has(k); }
    seen() {
      const c = new Array(34).fill(0), add = t => c[t.k]++;
      this.me.hand.forEach(add); this.inds.forEach(add);
      for (const s of this.seats) { s.river.forEach(r => add(r.t)); s.melds.forEach(m => m.tiles.forEach(add)); }
      return c;
    }
    async askRon(s, t) {
      const n = this.seats.length;
      for (let d = 1; d < n; d++) {
        const o = this.seats[(s.i + d) % n]; if (!o.me && !s.me) continue;
        o.lastTile = s.last; const r = this.furiten(o) ? null : this.evalWin(o, t, false); o.lastTile = false;
        if (!r) continue;
        if (o.me) { const a = await this.ui.call({ t, from: s, ron: r, calls: [] }); if (a.type === 'ron') { await this.win(o, r, false, s, t); return true; } this.skipRon = t.id; }
        else {
          if (this.fx.sanct) { await this.ui.on('block', { s: o, t, res: r, text: '聖域が 振り込みを消した!' }); continue; }
          if (this.fx.block > 0) { this.fx.block--; await this.ui.on('block', { s: o, t, res: r, text: 'マモリ札が ロンを消した!' }); continue; }
          await this.win(o, r, false, s, t); return true;
        }
      }
    }
    callsFor(o, s, t) {
      if (o.riichi || o.melds.length >= 4) return [];
      const r = [], same = o.hand.filter(x => x.k === t.k), pickR = a => a.slice().sort((x, y) => (y.r ? 1 : 0) - (x.r ? 1 : 0));
      if (same.length >= 2) r.push({ type: 'pon', ids: pickR(same).slice(0, 2).map(x => x.id), k: t.k });
      if ((s.i + 1) % this.seats.length === o.i && t.k < 27) {
        const q = t.k % 9, has = k => pickR(o.hand.filter(x => x.k === k))[0];
        for (const [a, b] of [[-2, -1], [-1, 1], [1, 2]]) if (q + a >= 0 && q + b <= 8) { const x = has(t.k + a), y = has(t.k + b); if (x && y) r.push({ type: 'chi', ids: [x.id, y.id], k: Math.min(t.k, t.k + a) }); }
      }
      return r;
    }
    async askCall(s, t) {
      const order = this.seats.filter(o => o !== s), opts = [];
      for (const o of order) for (const c of this.callsFor(o, s, t)) if (o.me || this.foeWants(o, c, t)) opts.push({ ...c, s: o });
      const foePon = opts.find(c => !c.s.me && c.type === 'pon'), mine = opts.filter(c => c.s.me && !(foePon && c.type === 'chi'));
      if (mine.length) { const a = await this.ui.call({ t, from: s, ron: null, calls: mine }); if (a.type === 'call') return mine[a.i]; }
      return foePon || opts.find(c => !c.s.me) || null;
    }
    async kan(s, a) {
      this.anyCall = true; for (const o of this.seats) o.ippatsu = false;
      if (a.kan === 'ankan') { const ts = s.hand.filter(x => x.k === a.k); s.hand = s.hand.filter(x => x.k !== a.k); s.melds.push({ t: 'ankan', k: a.k, tiles: ts, from: s.i }); }
      else { const t = s.hand.find(x => x.k === a.k), m = s.melds.find(x => x.t === 'pon' && x.k === a.k); s.hand = s.hand.filter(x => x !== t); m.t = 'minkan'; m.tiles.push(t); }
      s.drawn = null; sortT(s.hand); this.addDora(1); if (s.me && s.unit.job === 'thief') this.gain(s.unit, 30);
      await this.ui.on('call', { s, type: 'kan' });
    }
    // ---- 自分の番
    options(s = this.me, skip = false) {
      const o = { tsumo: null, riichi: [], kans: [], skip }, c = mj.counts(s.hand), ml = s.melds.length;
      if (s.drawn) { s.lastTile = s.last; o.tsumo = this.evalWin(s, s.drawn, true); s.lastTile = false; }
      if (!s.riichi && s.melds.every(m => m.t === 'ankan') && s.turns < TURNS && s.drawn && mj.shanten(c, ml) <= 0)
        for (let k = 0; k < 34; k++) if (c[k]) { c[k]--; if (mj.shanten(c, ml) === 0) o.riichi.push(k); c[k]++; }
      if (!s.riichi && s.drawn && !s.last && this.wall.length > 4) for (let k = 0; k < 34; k++) {
        if (c[k] === 4) o.kans.push({ kan: 'ankan', k });
        else if (c[k] && s.melds.some(m => m.t === 'pon' && m.k === k)) o.kans.push({ kan: 'kakan', k });
      }
      return o;
    }
    async myTurn(s, skip) {
      for (;;) {
        const o = this.options(s, skip); this.opt = o;
        if (s.riichi && !o.tsumo && !((this.actor.meter || 0) >= 100 && this.actor.job !== 'thief')) { // リーチ後は自動で切る。必殺技が使えるときだけ手を止める
          await this.ui.on('wait', {}); return { type: 'discard', id: s.drawn.id }; }
        const a = await this.ui.act(o);
        if (a.type === 'tsumo' && o.tsumo) return { type: 'tsumo', res: o.tsumo };
        if (a.type === 'kan') return { ...a };
        if (a.type === 'discard') {
          if (s.riichi) return { type: 'discard', id: s.drawn.id };
          const t = s.hand.find(x => x.id === a.id); if (!t) continue;
          if (a.riichi && !o.riichi.includes(t.k)) continue;
          return { type: 'discard', id: a.id, riichi: !!a.riichi };
        }
        if (a.type === 'spell') await this.cast(a);
        if (a.type === 'ult') await this.ult(a);
        if (this.end) return {};
      }
    }
    canCast(id) {
      const p = D.SPELLS[id], m = this.actor, s = this.me;
      if (m.mp < p.mp || !p.when.includes('hand') || (p.per && (this.fx.used[id] || 0) >= p.per)) return false;
      if (['irogae', 'zurashi', 'kawa', 'hikinaoshi', 'erabi', 'somekae', 'nedari', 'mitsu'].includes(id) && s.riichi) return false;
      if (id === 'nedari' && s.melds.length) return false;
      if (id === 'mitsu' && this.wall.length < 3) return false;
      if (id === 'toki' && !this.seats.some(x => !x.me && x.riichi)) return false;
      if (id === 'sadame' && this.trial) return false;
      if (id === 'hikinaoshi' && s.turns > 6) return false;
      if (id === 'yama' && !this.next) return false;
      if (id === 'kawa' && !this.seats.some(x => x.river.length)) return false;
      return true;
    }
    kindCount(k) { return this.allTiles(this.me).filter(t => t.k === k).length; }
    async cast(a) {
      if (!this.canCast(a.id)) return false;
      const m = this.actor, s = this.me, p = D.SPELLS[a.id], fx = this.fx; let text = '', sup = null;
      const swapIn = (oldId, t) => { s.hand = s.hand.filter(x => x.id !== oldId); sortT(s.hand); s.hand.push(t); s.drawn = t; fx.touched = true; };
      if (p.heal || p.healAll) { sup = applySupport(this.party, m, a.id, a.target); if (!sup) return false; m.mp += p.mp; }
      if (a.id === 'hikiyose') fx.luck = 4;
      if (a.id === 'kiai') fx.dmg *= 1.4;
      if (a.id === 'kabau') fx.cover = true;
      if (a.id === 'mamori') fx.block++;
      if (a.id === 'tomoshi') this.addDora(1);
      if (a.id === 'senri') fx.senri = true;
      if (a.id === 'odori') fx.daze = true;
      if (a.id === 'fukutsu') fx.guts = true;
      if (a.id === 'fumikomi') fx.push = true;
      if (a.id === 'daikiai') fx.dmg *= 1.6;
      if (a.id === 'kagenui') fx.bind = true;
      if (a.id === 'hayate') fx.quick = true;
      if (a.id === 'sadame') fx.fate = true;
      if (a.id === 'warai') { fx.daze = true; for (const x of this.alive()) if (x !== m) this.gain(x, 30); }
      if (a.id === 'toki') for (const x of this.seats) if (!x.me) { x.riichi = 0; x.ippatsu = false; x.passed.clear(); }
      if (a.id === 'erabi') { // 切ってもよい順に3枚を、手が進みやすい牌と入れかえる
        const old = []; for (let q = 0; q < 3 && s.hand.length > 1; q++) { const k = mj.discards(mj.counts(s.hand), s.melds.length)[0].k, i = s.hand.findIndex(t => t.k === k && !t.r); const t = s.hand.splice(i < 0 ? s.hand.findIndex(t => t.k === k) : i, 1)[0]; const n = this.take(this.myRate(), new Set(mj.useful(mj.counts(s.hand), s.melds.length))); if (!n) { s.hand.push(t); break; } s.hand.push(n); old.push(t); }
        this.wall.unshift(...old); const last = s.hand.pop(); sortT(s.hand); s.hand.push(last); s.drawn = last; fx.touched = true;
      }
      if (a.id === 'utsushi') {
        const c = new Array(34).fill(0); for (const t of this.allTiles(s)) c[t.k]++; const k = c.indexOf(Math.max(...c)), prev = [...Array(34).keys()].find(q => mj.nextDora(q) === k); this.inds[0] = { ...this.inds[0], k: prev, r: false };
      }
      if (a.id === 'somekae') {
        const n = [0, 1, 2].map(u => this.allTiles(s).filter(t => t.k < 27 && (t.k / 9 | 0) === u).length), u = n.indexOf(Math.max(...n)); let left = 3;
        for (const t of s.hand.slice()) if (left && t.k < 27 && (t.k / 9 | 0) !== u && this.kindCount(u * 9 + t.k % 9) < 4) { s.hand[s.hand.indexOf(t)] = { ...t, k: u * 9 + t.k % 9, m: 1 }; left--; }
        if (left === 3) return false; sortT(s.hand); s.drawn = s.hand[s.hand.length - 1]; fx.touched = true;
      }
      if (a.id === 'mitsu') { const i = this.wall.findIndex(t => t.id === a.tile); if (i < 0) return false; if (this.next) this.wall.unshift(this.next); this.next = this.wall.splice(this.wall.findIndex(t => t.id === a.tile), 1)[0]; }
      if (a.id === 'nedari') {
        const n = s.hand.length, now = mj.shanten(mj.counts(s.hand), 0), pool = this.wall.concat(s.hand); let best = null;
        for (let q = 0; q < 5; q++) { for (let j = 0; j < n; j++) { const r = j + (this.rnd() * (pool.length - j) | 0);[pool[j], pool[r]] = [pool[r], pool[j]]; } const h = pool.slice(0, n), v = mj.shanten(mj.counts(h), 0); if (!best || v < best.v) best = { h, v }; }
        if (best.v < now) { const ids = new Set(best.h.map(x => x.id)); this.wall = this.wall.concat(s.hand).filter(x => !ids.has(x.id)); s.hand = sortT(best.h); s.drawn = s.hand[s.hand.length - 1]; fx.touched = true; }
      }
      if (a.id === 'yama') { this.wall.splice(this.rnd() * this.wall.length * .5 | 0, 0, this.next); this.reserve(); }
      if (a.id === 'irogae' || a.id === 'zurashi') {
        const t = s.hand.find(x => x.id === a.tile); if (!t || t.k > 26 || a.k == null || a.k < 0 || a.k > 26 || this.kindCount(a.k) >= 4) return false;
        const ok = a.id === 'irogae' ? a.k % 9 === t.k % 9 && a.k !== t.k : Math.abs(a.k - t.k) === 1 && (a.k / 9 | 0) === (t.k / 9 | 0); if (!ok) return false;
        swapIn(t.id, { id: t.id, k: a.k, r: a.id === 'irogae' && t.r, m: 1 });
      }
      if (a.id === 'kawa') {
        const o = this.seats[a.seat], i = o.river.findIndex(r => r.t.id === a.river), t = s.hand.find(x => x.id === a.tile);
        if (i < 0 || !t || this.kindCount(o.river[i].t.k) >= 4) return false;
        const g = o.river[i].t; o.river[i] = { ...o.river[i], t }; swapIn(t.id, g);
      }
      if (a.id === 'hikinaoshi') {
        const n = s.hand.length, back = s.hand; let best = null; this.wall.push(...back);
        for (let q = 0; q < 4; q++) { const w = this.wall; for (let j = 0; j < n; j++) { const r = j + (this.rnd() * (w.length - j) | 0);[w[j], w[r]] = [w[r], w[j]]; } const h = w.slice(0, n), v = mj.shanten(mj.counts(h), s.melds.length); if (!best || v < best.v) best = { h, v }; }
        const ids = new Set(best.h.map(x => x.id)); this.wall = this.wall.filter(x => !ids.has(x.id)); s.hand = sortT(best.h); s.drawn = s.hand.pop(); s.hand.push(s.drawn); fx.touched = true;
      }
      m.mp -= p.mp; fx.used[a.id] = (fx.used[a.id] || 0) + 1; if (m.job === 'mage') this.gain(m, 18);
      await this.ui.on('cast', { id: a.id, sup }); return true;
    }
    rollConds(e) {
      const pool = (this.boss ? ['riichi', 'tsumo', 'ron', 'closed', 'open', 'tanyao', 'dora', 'han2'] : Object.keys(D.CONDS).filter(k => k !== 'some' && k !== 'mangan' && !D.CONDS[k].trial)).filter(k => k !== e.cond), r = [];
      while (r.length < 3) r.push(pool.splice(this.rnd() * pool.length | 0, 1)[0]); return r;
    }
    async ult(a) {
      const m = this.actor, s = this.me, fx = this.fx; if ((m.meter || 0) < 100 || (m.job === 'hero' && this.even())) return false;
      if (m.job === 'thief') {
        const o = this.seats[a.seat], i = o && o.hand.findIndex(x => x.id === a.take), t = s.hand.find(x => x.id === a.tile);
        if (!o || o.me || i < 0 || !t || s.riichi || this.kindCount(o.hand[i].k) >= 4) return false;
        const g = o.hand[i]; o.hand[i] = t; sortT(o.hand); if (o.riichi && !this.waitsOf(o).length) o.riichi = 0;
        s.hand = s.hand.filter(x => x !== t); sortT(s.hand); s.hand.push(g); s.drawn = g; fx.touched = true;
      }
      if (m.job === 'seer') { const e = this.enemies[a.enemy]; if (!e || e.hp <= 0 || e.d.seal || !D.CONDS[a.cond]) return false; e.cond = a.cond; }
      m.meter = 0;
      if (m.job === 'hero') { if (this.next) { this.wall.unshift(this.next); this.next = null; } fx.force = true; }
      if (m.job === 'warrior') { fx.ignore = true; fx.dmg *= 2; }
      if (m.job === 'cleric') { fx.sanct = true; for (const x of this.alive()) heal(x, stats(x).hp * .5); }
      if (m.job === 'mage') this.addDora(3);
      let bet = null;
      if (m.job === 'jester') {
        const pool = ['heal', 'dora', 'dmg', 'luck', 'mp', 'boom']; if (!s.riichi && !s.melds.length) pool.push('tenpai', 'tenpai'); if (this.alive().length > 1) pool.push('ouch');
        bet = this.pick(pool);
        if (bet === 'heal') for (const x of this.alive()) heal(x, 9999);
        if (bet === 'dora') this.addDora(4);
        if (bet === 'dmg') fx.dmg *= 2.5;
        if (bet === 'luck') fx.luck = 15;
        if (bet === 'mp') for (const x of this.alive()) x.mp = stats(x).mp;
        if (bet === 'tenpai') this.makeTenpai(s);
      }
      await this.ui.on('ult', { job: m.job, bet });
      if (bet === 'boom') { for (const e of this.foes()) await this.hurtFoe(e, this.st.atk * 2.2, 'fix'); if (!this.foes().length) this.end = { type: 'boom' }; }
      if (bet === 'ouch') for (const x of this.alive()) await this.hurtAlly(x, Math.min(x.hp - 1, stats(x).hp * .2), null, 'raw');
      return true;
    }
    makeTenpai(s) { // 有効牌だけを引いてテンパイまで進める
      for (let q = 0; q < 12; q++) {
        const c = mj.counts(s.hand), b = mj.discards(c, 0)[0]; if (b.s <= 0) break;
        const j = this.wall.findIndex(t => b.u.includes(t.k)); if (j < 0) break;
        const i = s.hand.findIndex(t => t.k === b.k), old = s.hand[i]; s.hand[i] = this.wall[j]; this.wall[j] = old;
      }
      sortT(s.hand); s.drawn = s.hand[s.hand.length - 1]; this.fx.touched = true;
    }

    // ---- 敵の打ち方
    foeWants(o, c, t) {
      if (!o.me && this.fx.bind) return false;
      const d = o.unit.d, cc = mj.counts(o.hand), ml = o.melds.length, now = mj.shanten(cc, ml);
      const yh = k => k >= 31 || k === 27 || k === o.wind, hasY = o.melds.some(m => m.t !== 'chi' && yh(m.k));
      if (this.isPro(o.unit)) { // 役が見えて、打点か速さに見合うときだけ鳴く
        const key = c.type === 'pon' && yh(t.k); if (!key && !hasY) return false; if (now === 0 && this.worth(o, o.hand) >= 4000) return false;
        const rest = o.hand.filter(x => !c.ids.includes(x.id)), cn = mj.counts(rest), aft = mj.discards(cn, ml + 1)[0].s; if (aft >= now) return false;
        return this.threat() >= .7 ? aft === 0 : aft <= 1 || this.worth(o, [...o.hand, t]) >= 3500 || o.turns >= 5;
      }
      if (now === 0 && !ml) return false;
      if (c.type === 'pon' && yh(t.k)) return this.rnd() < d.nk + .25;
      if (!hasY || this.rnd() > d.nk + .3) return false;
      for (const id of c.ids) cc[o.hand.find(x => x.id === id).k]--;
      return mj.discards(cc, ml + 1)[0].s < now;
    }
    isPro(e) { return !!e.d.pro || (this.hard && this.boss); }
    // ---- 読む打ち手(d.pro): 自分の手牌と、河・鳴き・ドラ・リーチだけを見て、進む得と振り込む損をくらべる
    seenBy(s) {
      const c = new Array(34).fill(0), add = t => c[t.k]++; s.hand.forEach(add); this.inds.forEach(add);
      for (const x of this.seats) { x.river.forEach(r => add(r.t)); x.melds.forEach(m => m.tiles.forEach(add)); } return c;
    }
    threat() { // 相手がテンパイしていそうな度合い
      const P = this.me, n = P.melds.filter(m => m.t !== 'ankan').length; if (P.riichi) return 1;
      return Math.min(.9, [0, .12, .35, .7, .9][n] + P.turns * (n ? .02 : .008));
    }
    danger(k, seen) { // その牌で振り込みそうな度合い。現物0、筋や壁、字牌の枚数、染め手の気配で変わる
      const P = this.me; if (this.safeFor(P, k)) return 0; let v;
      if (k >= 27) v = [.09, .08, .04, .005, 0][Math.min(4, seen[k])] * (k >= 31 || k === P.wind || k === 27 ? 1.2 : 1);
      else {
        const n = k % 9, b = k - n, gen = q => q >= 0 && q <= 8 && this.safeFor(P, b + q), wall = q => q >= 0 && q <= 8 && seen[b + q] >= 4;
        const low = n >= 3 && !gen(n - 3) && !wall(n - 1) && !wall(n - 2), high = n <= 5 && !gen(n + 3) && !wall(n + 1) && !wall(n + 2); // 両面で待たれる形が残っているか
        v = .025 + (low ? .05 : 0) + (high ? .05 : 0) + (n > 1 && n < 7 ? .015 : 0);
        const ms = P.melds.filter(m => m.t !== 'ankan'), suits = new Set(ms.flatMap(m => m.tiles).filter(t => t.k < 27).map(t => t.k / 9 | 0));
        if (ms.length >= 2 && suits.size === 1) v *= suits.has(k / 9 | 0) ? 1.5 : .4;
      }
      return v * (this.doraKinds().includes(k) ? 1.5 : 1);
    }
    worth(s, hand) { // 手の打点の見込み
      const all = [...hand, ...s.melds.flatMap(m => m.tiles)], dk = this.doraKinds(), dora = all.reduce((a, t) => a + dk.filter(q => q === t.k).length + (t.r ? 1 : 0), 0), c = mj.counts(all), closed = s.melds.every(m => m.t === 'ankan');
      const suit = Math.max(...[0, 1, 2].map(u => all.filter(t => t.k >= 27 || (t.k / 9 | 0) === u).length)), yaku = [31, 32, 33, 27, s.wind].filter(q => c[q] >= 3).length;
      return Math.min(16000, (closed ? 2600 : 1300) * 1.75 ** (dora + yaku) * (suit >= 11 ? 2.4 : 1) * (all.every(t => !mj.isYao(t.k)) ? 1.5 : 1));
    }
    proTurn(s) {
      const seen = this.seenBy(s), th = this.threat(), left = Math.max(1, TURNS - s.turns), opts = mj.discards(mj.counts(s.hand), s.melds.length, seen), P = this.me;
      const loss = 5200 * 1.5 ** Math.min(3, P.melds.flatMap(m => m.tiles).filter(t => t.r || this.doraKinds().includes(t.k)).length) * (P.i === this.dealer ? 1.5 : 1); let best = null;
      for (const o of opts) {
        if (o.s > opts[0].s + 2) continue; const t = s.hand.filter(x => x.k === o.k).sort((a, b) => (a.r ? 1 : 0) - (b.r ? 1 : 0))[0], val = this.worth(s, s.hand.filter(x => x !== t));
        const win = o.s === 0 ? 1 - (1 - Math.min(.5, o.n / 70)) ** (left * 1.7) : o.s === 1 ? Math.min(.5, o.n / 20 * left * .035) : o.s === 2 ? Math.min(.25, o.n / 45 * left * .016) : .02 * left / TURNS / (o.s - 1);
        const ev = win * val - th * this.danger(o.k, seen) * loss * (o.s === 0 ? 1 : 1.6); if (!best || ev > best.ev) best = { ev, o, t, val };
      }
      const { o, t, val } = best, closed = s.melds.length === 0, wait = o.s === 0 ? o.n : 0;
      const ri = o.s === 0 && s.drawn && closed && s.turns <= 13 && wait > 0 && !this.fx.bind && !(th === 1 && wait <= 2 && val < 5000);
      return { type: 'discard', id: t.id, riichi: ri };
    }
    foeTurn(s, skip) {
      const d = s.unit.d, daze = this.fx.daze;
      if (s.drawn) { s.lastTile = s.last; const r = this.evalWin(s, s.drawn, true); s.lastTile = false; if (r) return { type: 'tsumo', res: r }; }
      if (s.riichi) return { type: 'discard', id: s.drawn.id };
      if (this.isPro(s.unit) && !daze) return this.proTurn(s);
      const opts = mj.discards(mj.counts(s.hand), s.melds.length); let k = opts[0].k;
      const P = this.me, folding = P.riichi && opts[0].s >= 1 && this.rnd() < d.gd;
      if (folding) { const g = opts.find(o => this.safeFor(P, o.k)); if (g) k = g.k; }
      else if (this.rnd() > (daze ? .1 : d.sk)) { const b = opts.filter(o => o.s <= opts[0].s + (daze ? 2 : 1)); k = this.pick(b).k; }
      const o = opts.find(x => x.k === k), t = s.hand.filter(x => x.k === k).sort((a, b) => (a.r ? 1 : 0) - (b.r ? 1 : 0))[0];
      const ri = o.s === 0 && s.drawn && s.melds.length === 0 && s.turns <= 13 && !this.fx.bind && this.rnd() < d.ri;
      return { type: 'discard', id: t.id, riichi: ri };
    }

    // ---- 結果
    async win(s, res, tsumo, from, t) {
      const x = this.winInfo(s, res, tsumo);
      this.end = { type: 'win', s, res, tsumo, from, t }; if (s.me) this.stat.wins++; else if (tsumo) this.stat.foe++; else { this.stat.deals++; this.dealtIn = true; }
      await this.ui.on('win', { s, res, tsumo, from, t: t || s.drawn, x });
      const pow = Math.sqrt(res.pts / 1000);
      if (s.me) {
        const m = this.actor, j = m.job; let mul = this.fx.dmg * this.st.atkMul; const why = [];
        if (j === 'hero' && x.riichi) mul *= 1.35;
        if (j === 'warrior' && res.label) mul *= 1.5;
        if (j === 'thief' && x.open) mul *= 1.45;
        if (x.open && this.fx.quick) mul *= 1.5;
        if (j === 'mage') mul *= 1 + .2 * res.dora;
        if (x.open && this.hit('quiet', m)) mul *= .7;
        for (const e of tsumo ? this.foes() : [from.unit]) {
          if (e.d.seal) { if (D.CONDS[e.cond].test(x)) await this.hurtFoe(e, e.max, 'seal'); else await this.ui.on('seal', { e }); continue; }
          const C = D.CONDS[e.cond], ok = this.fx.ignore || this.fx.fate || (C.kind === 'win' && C.test(x)), cm = C.kind === 'end' ? 1 : ok ? 1.6 : this.fx.push ? .9 : .35;
          await this.hurtFoe(e, this.st.atk * pow * cm * mul - e.def / 2, C.kind === 'end' ? 'hit' : ok ? 'crit' : 'weak');
        }
        this.gain(m, 8);
      } else {
        const e = s.unit;
        if (!tsumo) await this.hurtAlly(this.actor, e.atk * pow * 1.5, e, 'ron');
        else if (this.fx.cover) await this.hurtAlly(this.actor, e.atk * pow * .4, e, 'tsumo');
        else for (const m of this.alive()) await this.hurtAlly(m, e.atk * pow * .7, e, 'tsumo');
      }
    }
    async hurtFoe(e, n, kind) {
      if (e.d.seal && kind !== 'seal') return 0; // 石像は 試練の役でしか くずれない
      n = Math.max(1, Math.round(n)); let hp = e.hp - n, ph = null;
      const P = e.d.phases;
      if (P && P[e.phase + 1] && hp <= e.max * P[e.phase + 1][0]) { hp = Math.round(e.max * P[e.phase + 1][0]); e.phase++; ph = e.phase; }
      const real = e.hp - Math.max(0, hp); e.hp = Math.max(0, hp);
      await this.ui.on('foeHurt', { e, n, kind, dead: e.hp === 0 });
      if (ph !== null && e.hp > 0) { e.cond = P[ph][1]; await this.ui.on('phase', { e }); }
      return real;
    }
    async hurtAlly(m, n, e, kind) {
      const st = stats(m); if (kind !== 'raw' && this.fx && this.fx.mirror) return this.ui.on('msg', { text: '宝鏡が 光をはね返した! 傷ひとつない。' });
      if (kind !== 'raw') { n -= st.def / 2; if (m === this.actor && m.job === 'cleric') n *= .7; if (kind === 'ron') n *= st.ronCut; if (this.easy) n *= .6; }
      n = Math.max(kind === 'raw' ? 0 : 1, Math.round(n)); m.hp = Math.max(this.fx && this.fx.guts ? Math.min(1, m.hp) : 0, m.hp - n);
      if (m.job === 'warrior') this.gain(m, 25 + 100 * n / st.hp);
      await this.ui.on('allyHurt', { m, n, kind, dead: m.hp === 0 });
    }
    async drawGame() {
      const T = this.seats.filter(s => this.waitsOf(s).length), me = T.includes(this.me); this.end = { type: 'draw', tenpai: T };
      await this.ui.on('ryu', { tenpai: T, me });
      if (me) for (const s of this.seats) if (!s.me && !T.includes(s)) await this.hurtFoe(s.unit, this.st.atk * .6, 'noten');
      if (!me) for (const s of T) await this.hurtAlly(this.actor, s.unit.atk * .6 + stats(this.actor).def / 4, s.unit, 'noten');
    }
    async closing() {
      const w = this.end, m = this.actor;
      if (!this.dealtIn && m.job === 'cleric' && m.hp > 0) this.gain(m, 34);
      const tp = (w.type === 'win' && w.s.me) || this.waitsOf(this.me).length > 0 || (this.me.hand.length % 3 === 2 && mj.shanten(mj.counts(this.me.hand), this.me.melds.length) <= 0);
      for (const e of this.foes()) if ((e.cond === 'nodeal' && !this.dealtIn) || (e.cond === 'tenpai' && tp && !this.dealtIn)) {
        await this.ui.on('fixed', { e }); await this.hurtFoe(e, e.d.boss ? this.st.atk * 1.7 : Math.max(e.max * .34, this.st.atk * 1.2), 'fix');
      }
      if (this.rule === D.RULES.heat && !this.over) {
        const l = this.alive().filter(p => this.hit('heat', p)); if (l.length && this.foes().length) { for (const p of l) p.hp = Math.max(1, p.hp - Math.ceil(stats(p).hp * .06)); await this.ui.on('heat', { l }); }
      }
      await this.ui.on('handEnd', {});
    }

    // ---- 自動で打つ(補助と調整用)
    autoAct(o, useMagic = false) {
      const s = this.me, m = this.actor, fx = this.fx;
      if (this.trial) return this.aimAct(o, useMagic);
      if (o.tsumo) return { type: 'tsumo' };
      const cs = this.foes().map(e => e.cond);
      if (useMagic && (m.meter || 0) >= 100) {
        if ((['warrior', 'mage', 'jester'].includes(m.job) || (m.job === 'hero' && !this.even())) || (m.job === 'cleric' && this.seats.some(x => x.riichi))) return { type: 'ult' };
        if (m.job === 'seer') { const e = this.foes().find(x => !['win', 'closed', 'riichi', 'nodeal'].includes(x.cond)); if (e) { const c = this.rollConds(e); return { type: 'ult', enemy: e.idx, cond: ['closed', 'riichi', 'han2', 'win'].find(k => c.includes(k)) || c[0] }; } }
      }
      if (useMagic && m.lv >= 12) { // 後半の技
        const sh = mj.shanten(mj.counts(s.hand), s.melds.length), rc = this.seats.some(x => !x.me && x.riichi), has = id => spellsOf(m).includes(id) && this.canCast(id) && m.mp > D.SPELLS[id].mp * 1.5, big = this.boss;
        for (const [id, ok] of [['toki', rc], ['fukutsu', rc && big && m.hp < stats(m).hp * .5], ['erabi', sh >= 2], ['nedari', sh >= 2], ['daikiai', sh <= 1], ['fumikomi', sh <= 1 && cs.some(c => ['han2', 'han3', 'mangan', 'dora'].includes(c))], ['utsushi', sh <= 1], ['sadame', sh <= 1 && cs.some(c => ['han2', 'han3', 'mangan'].includes(c))], ['kagenui', big && s.turns <= 2], ['warai', big && s.turns <= 2]]) if (ok && has(id)) return { type: 'spell', id };
      }
      if (useMagic) for (const id of ['kiai', 'hikiyose', 'mamori']) if (spellsOf(m).includes(id) && this.canCast(id) && m.mp > D.SPELLS[id].mp * 2 && !(id === 'hikiyose' && fx.luck) && !(id === 'mamori' && !this.seats.some(x => x.riichi))) return { type: 'spell', id };
      const ds = mj.discards(mj.counts(s.hand), s.melds.length, this.seen()), min = ds[0].s;
      if (o.riichi.length) { const b = ds.find(d => d.s === 0 && o.riichi.includes(d.k) && d.n > 0); if (b) return { type: 'discard', id: this.cheap(s, b.k), riichi: true }; }
      const th = this.seats.filter(x => x.riichi);
      if (th.length && (min >= 2 || (min === 1 && cs.includes('nodeal')))) { const g = ds.find(d => th.every(e => this.safeFor(e, d.k))); if (g) return { type: 'discard', id: this.cheap(s, g.k) }; }
      const dk = this.doraKinds(), v = d => d.n - (dk.includes(d.k) ? 3 : 0) - (d.k >= 31 && mj.counts(s.hand)[d.k] > 1 ? 4 : 0);
      const best = ds.filter(d => d.s === min).sort((a, b) => v(b) - v(a))[0];
      return { type: 'discard', id: this.cheap(s, best.k) };
    }
    // 試練の役へ向かう打牌
    aimAct(o, useMagic) {
      const s = this.me, m = this.actor, C = D.CONDS[this.trial.cond]; if (o.tsumo && this.meets(s, o.tsumo, true)) return { type: 'tsumo' };
      if (s.riichi) return { type: 'discard', id: s.drawn.id };
      if (useMagic && (m.meter || 0) >= 100 && ['hero', 'mage', 'jester'].includes(m.job)) return { type: 'ult' };
      if (useMagic && spellsOf(m).includes('hikiyose') && this.canCast('hikiyose') && !this.fx.luck) return { type: 'spell', id: 'hikiyose' };
      const c = mj.counts(s.hand), ks = [...Array(34).keys()].filter(k => c[k]), seen = this.seen(), ds = mj.discards(c, s.melds.length, seen), dk = this.doraKinds(), hon = k => k >= 27;
      const rank = Object.fromEntries(ds.map((d, i) => [d.k, i])), low = l => l.reduce((a, b) => (a[1] <= b[1] ? a : b)), out = k => ({ type: 'discard', id: this.cheap(s, k) });
      const ri = k => (o.riichi.includes(k) && ds.find(d => d.k === k && d.s === 0) ? { ...out(k), riichi: true } : out(k));
      const flush = one => { // 残す色を決めて、ほかの色を切る
        const all = this.allTiles(s), n = [0, 1, 2].map(u => all.filter(t => t.k < 27 && (t.k / 9 | 0) === u).length), mu = s.melds.flatMap(x => x.tiles).find(t => t.k < 27), u = mu ? mu.k / 9 | 0 : n.indexOf(Math.max(...n));
        const off = ks.filter(k => (hon(k) ? one : (k / 9 | 0) !== u)); return off.length ? low(off.map(k => [k, (one && hon(k) ? 2 : 0) + c[k] + (hon(k) ? 0 : (c[k + 1] || 0) * .2)]))[0] : null;
      };
      const trip = () => low(ks.map(k => [k, c[k] * 10 + (c[k] < 3 ? Math.max(0, 4 - seen[k]) * (c[k] === 1 ? 1 : 2) : 0) + (hon(k) ? .5 : 0)]))[0];
      const line = () => { // 三色と一通のうち、いちばん近い形の牌を残す
        const P = []; for (let n = 0; n < 7; n++) P.push([0, 9, 18].flatMap(b => [b + n, b + n + 1, b + n + 2])); for (const b of [0, 9, 18]) P.push([0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => b + i));
        const have = this.allTiles(s).map(t => t.k), p = P.map(q => [q, q.filter(k => !have.includes(k) && seen[k] < 4).length + q.filter(k => !have.includes(k) && seen[k] >= 4).length * 9]).reduce((a, b) => (b[1] < a[1] ? b : a))[0], off = ks.filter(k => !p.includes(k) || c[k] > 1); return low(off.map(k => [k, rank[k]]))[0];
      };
      let k = null; const yao = ks.filter(q => mj.isYao(q)).length;
      if (C.aim === 'flush') k = flush(false); else if (C.aim === 'flush1') k = flush(true); else if (C.aim === 'trip') k = trip(); else if (C.aim === 'line') k = line();
      else if (C.aim === 'pairs') k = low(ks.map(q => [q, c[q] > 2 ? -1 : c[q] === 2 ? 99 : 4 - seen[q] + (dk.includes(q) ? .5 : 0)]))[0];
      else if (C.aim === 'limit') { if (yao >= 9 && !s.melds.length) { const off = ks.filter(q => !mj.isYao(q) || c[q] > 1); k = low(off.map(q => [q, mj.isYao(q) ? 5 : c[q]]))[0]; const pair = ks.some(q => mj.isYao(q) && c[q] > 1); if (off.every(q => mj.isYao(q)) && pair && ks.filter(q => mj.isYao(q) && c[q] > 1).length < 2 && c[k] === 2) k = off[0]; } else k = trip(); }
      if (k == null) k = ds.filter(d => d.s === ds[0].s).sort((a, b) => (b.n - (dk.includes(b.k) ? 9 : 0)) - (a.n - (dk.includes(a.k) ? 9 : 0)))[0].k;
      return C.aim === 'trip' || C.aim === 'limit' ? out(k) : ri(k);
    }
    aimCall(q) {
      const s = this.me, C = D.CONDS[this.trial.cond], pass = { type: 'pass' }; if (q.ron) return this.meets(s, q.ron, false) ? { type: 'ron' } : pass; const c = mj.counts(s.hand), i = q.calls.findIndex(x => x.type === 'pon');
      if (C.aim === 'trip' && !C.closed && i >= 0 && c.filter(n => n > 1).length + s.melds.length >= 4) return { type: 'call', i };
      if (C.aim === 'flush') { const all = this.allTiles(s), n = [0, 1, 2].map(u => all.filter(t => t.k >= 27 || (t.k / 9 | 0) === u).length), u = n.indexOf(Math.max(...n)); if (n[u] >= 9 && (q.t.k >= 27 || (q.t.k / 9 | 0) === u)) for (let j = 0; j < q.calls.length; j++) { const cc = c.slice(), now = mj.shanten(cc, s.melds.length); for (const id of q.calls[j].ids) cc[s.hand.find(x => x.id === id).k]--; if (mj.discards(cc, s.melds.length + 1)[0].s < now) return { type: 'call', i: j }; } }
      return pass;
    }
    cheap(s, k) { return s.hand.filter(t => t.k === k).sort((a, b) => (a.r ? 1 : 0) - (b.r ? 1 : 0))[0].id; }
    autoCall(q) {
      if (this.trial) return this.aimCall(q);
      if (q.ron) return { type: 'ron' };
      const s = this.me, cs = this.foes().map(e => e.cond), yh = k => k >= 31 || k === 27 || k === s.wind;
      if (cs.some(c => ['closed', 'riichi'].includes(c)) && !cs.includes('open')) return { type: 'pass' };
      const c0 = mj.counts(s.hand), now = mj.shanten(c0, s.melds.length), ty = s.melds.some(m => m.t !== 'chi' && yh(m.k));
      for (let i = 0; i < q.calls.length; i++) {
        const c = q.calls[i], cc = c0.slice(); for (const id of c.ids) cc[s.hand.find(x => x.id === id).k]--;
        if (mj.discards(cc, s.melds.length + 1)[0].s >= now) continue;
        if (ty || (c.type === 'pon' && yh(q.t.k))) return { type: 'call', i };
      }
      return { type: 'pass' };
    }
  }

  // ---- 局の外でも使える回復
  function applySupport(party, who, id, target) {
    const p = D.SPELLS[id], t = party[target]; if (who.mp < p.mp || who.hp <= 0) return null; let n = 0;
    if (p.heal) { if (!t || t.hp <= 0 || t.hp >= stats(t).hp) return null; n = heal(t, p.heal * (1 + who.lv * .02)); }
    else if (p.healAll) { for (const m of party) if (m.hp > 0) n += heal(m, p.healAll * (1 + who.lv * .02)); if (!n) return null; }
    else if (id === 'yomigaeri') { if (!t || t.hp > 0) return null; t.hp = Math.ceil(stats(t).hp / 2); n = t.hp; }
    else if (id === 'kemuri') { who.mp -= p.mp; return { flee: true }; } else return null;
    who.mp -= p.mp; return { spell: id, who, target: t, n };
  }
  function applyItem(party, id, target) {
    const it = D.ITEMS[id], t = party[target];
    if (it.t === 'all') { for (const m of party) { const s = stats(m); m.hp = s.hp; m.mp = s.mp; m.meter = 100; } return { all: true, n: 0 }; }
    if (!t) return null; let n = 0;
    if (it.heal) { if (t.hp <= 0 || t.hp >= stats(t).hp) return null; n = heal(t, it.heal); }
    else if (it.mp) { const mx = stats(t).mp; if (t.mp >= mx) return null; n = Math.min(it.mp, mx - t.mp); t.mp += n; }
    else if (it.revive) { if (t.hp > 0) return null; t.hp = Math.ceil(stats(t).hp * it.revive); n = t.hp; } else return null;
    return { target: t, n };
  }
  const newMember = (job, name, lv = 1) => { const m = { job, name, lv, exp: 0, art: 0, w: D.JOBS[job].gear === 'staff' ? 's1' : 'b1', a: 'a1', c: null, meter: 0 }; const s = stats(m); m.hp = s.hp; m.mp = s.mp; return m; };
  function gainExp(m, n) {
    const ups = []; m.exp += n;
    while (m.lv < D.MAXLV && m.exp >= D.need(m.lv)) { m.exp -= D.need(m.lv); const a = stats(m); m.lv++; const b = stats(m); if (m.hp > 0) m.hp += b.hp - a.hp; m.mp += b.mp - a.mp; ups.push({ lv: m.lv, a, b, spells: D.JOBS[m.job].spells.filter(s => s[1] === m.lv && !s[2]).map(s => s[0]) }); }
    return ups;
  }
  return { Battle, stats, spellsOf, luckRate, heal, applySupport, applyItem, newMember, gainExp, TURNS, sortT };
})();
if (typeof module !== 'undefined') module.exports = BATTLE;
