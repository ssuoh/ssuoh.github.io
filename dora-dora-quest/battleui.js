// 戦闘の画面
class BattleUI {
  constructor(game, th, boss) { this.g = game; this.th = th; this.boss = boss; this.el = $('#battle'); this.auto = false; this.noCall = false; this.fast = () => game.set.fast ? .45 : 1; this.party = game.party(); }
  z(ms) { return sleep(ms * this.fast() * (window.__speed ?? 1)); }
  q(s) { return this.el.querySelector(s); }
  open(B) {
    this.B = B; this.el.hidden = false;
    this.el.innerHTML = '<div class="top"></div><div class="field"></div><div class="play" style="display:contents"><div class="rivers"></div><div class="mine"></div><div class="me"></div><div class="tip"></div><div class="hand"></div><div class="acts"></div></div><div class="pre" hidden></div>';
    this.q('.field').style.backgroundImage = `url(${SPR.url('bg' + this.th, () => SPR.bg(this.th))})`;
    this.play(false); this.view = B.foes(); this.field(); this.top();
    this.el.onclick = e => this.click(e); this.onres = () => { this.sizes(); this.fit(); }; addEventListener('resize', this.onres);
    this.key = k => this.onKey(k); UI.keys.unshift(this.key);
  }
  close() { this.el.hidden = true; this.el.innerHTML = ''; removeEventListener('resize', this.onres); UI.keys.splice(UI.keys.indexOf(this.key), 1); }
  play(on) { for (const c of ['.rivers', '.mine', '.me', '.tip', '.hand', '.acts']) this.q(c).hidden = !on; this.q('.pre').hidden = on; }

  // ---- 部品ごとの描画
  top() {
    const B = this.B, dk = B.inds ? B.doraKinds() : [], rt = RTA.on() ? `<span class="rt">${RTA.fmt(RTA.now(), false)}</span>` : '';
    this.q('.top').innerHTML = (this.inHand ? `<span>${Math.min(15, B.me.turns || 1)}/15巡${rt}</span><span class="dor">ドラ ${dk.map(k => UI.tile({ k })).join('')}</span><span class="sp"></span><button data-a="nocall" class="${this.noCall ? 'on' : ''}">鳴かない</button>${B.trial || !this.g.set.easy ? '' : `<button data-a="auto" class="${this.auto ? 'on' : ''}">自動</button>`}` : `<span>${B.trial ? '試練' : this.boss ? 'ボス戦' : '戦闘'}　第${B.handNo + 1}局${B.trial ? `/${B.trial.hands}局` : ''}${rt}</span><span class="sp"></span>`) + '<button data-a="help">役と条件</button>';
  }
  field() {
    const f = this.q('.field'); f.style.gridTemplateColumns = `repeat(${this.view.length},minmax(0,1fr))`;
    f.innerHTML = this.view.map(e => `<div class="foe ${e.d.boss ? 'boss' : ''}" data-e="${e.idx}"></div>`).join(''); this.view.forEach(e => this.foe(e));
  }
  fe(e) { return this.q(`.foe[data-e="${e.idx}"]`); }
  foe(e) {
    const s = this.inHand && this.B.seats.find(x => x.unit === e), el = this.fe(e); if (!el) return;
    el.innerHTML = `<div class="cond" data-c="${e.cond}">${DATA.CONDS[e.cond].name}</div><img src="${SPR.url('f' + e.id, () => SPR.foe(e.id))}" alt="">${s && s.riichi ? '<div class="rch">リーチ</div>' : ''}<div class="nm">${esc(e.name)}${s && s.i === this.B.dealer ? '・親' : ''}</div>${UI.bar(e.hp, e.max)}`;
    el.classList.toggle('dead', e.hp <= 0);
  }
  sizes() {
    if (!this.inHand) return; const W = Math.min(this.el.clientWidth, 900), n = this.view.length, big = this.el.clientWidth > 700, cw = (W - 16 - (n - 1) * 6) / n - 8, per = n === 1 ? 15 : n === 2 ? 8 : 5;
    const w = Math.min(big ? 42 : 24, Math.floor(cw / per) - 1), R = this.q('.rivers'); R.style.gridTemplateColumns = `repeat(${n},minmax(0,1fr))`; R.style.setProperty('--w', w + 'px');
    R.querySelectorAll('.rv').forEach(r => r.style.minHeight = Math.ceil(15 / Math.max(1, Math.floor(cw / (w + 1)))) * (w * 1.34 + 2) + 8 + 'px');
    this.q('.mine').style.setProperty('--w', Math.min(big ? 42 : 24, Math.floor((W - 24) / 15) - 1) + 'px');
  }
  river(s) {
    const last = this.lastD, rw = s.river.map(r => UI.tile(r.t, (r.rc ? 'rot ' : '') + (r.g ? 'ts ' : '') + (last && last.id === r.t.id ? 'last' : ''))).join('');
    if (s.me) { this.q('.mine').innerHTML = rw; return; }
    const el = this.q(`.rv[data-e="${s.unit.idx}"]`); if (!el) return; const B = this.B; let w = '';
    if (B.fx.senri) { const ws = B.waitsOf(s); w = `<div class="wt">${ws.length ? '待ち ' + ws.map(k => UI.tile({ k })).join('') + (B.furiten(s, ws) ? 'フリテン' : '') : `あと${MJ.shanten(MJ.counts(s.hand), s.melds.length)}枚でテンパイ`}</div>`; }
    el.innerHTML = `<div class="rw">${rw}</div>${s.melds.length ? `<div class="ml">${this.melds(s)}</div>` : ''}${w}`;
  }
  melds(s) { const dk = this.B.doraKinds(); return s.melds.map(m => `<span>${m.tiles.map((t, i) => m.t === 'ankan' && (i === 0 || i === 3) ? '<span class="tile back"></span>' : UI.tile(t, dk.includes(t.k) ? 'dora' : '')).join('')}</span>`).join(''); }
  mebar() {
    const m = this.B.actor, st = BATTLE.stats(m), o = this.party.filter(x => x !== m);
    this.q('.me').innerHTML = `<img src="${SPR.url('j' + m.job, () => SPR.face(m.job))}" alt=""><div class="st"><div><span>${esc(m.name)}</span>${`<span>HP ${m.hp}/${st.hp}　MP ${m.mp}/${st.mp}</span>`}</div>${UI.bar(m.hp, st.hp)}<div><span>${DATA.JOBS[m.job].ult}</span>${UI.bar(m.meter || 0, 100, 'mt')}</div></div><div class="ot">${o.map(x => `<div class="${x.hp <= 0 ? 'ko' : ''}"><img src="${SPR.url('j' + x.job, () => SPR.face(x.job))}" alt="">${x.hp}</div>`).join('')}</div>`;
  }
  hand() {
    const B = this.B, s = B.me, act = this.mode === 'act', dk = B.doraKinds(), rich = B.seats.filter(x => !x.me && x.riichi), o = this.opt, best = this.asMap && this.g.aid() && !s.riichi ? this.best : -1;
    this.q('.hand').innerHTML = s.hand.map(t => {
      const c = [dk.includes(t.k) ? 'dora' : '', s.drawn && s.drawn.id === t.id ? 'new' : '', this.sel === t.id ? 'sel' : '', act && this.rMode && !o.riichi.includes(t.k) ? 'off' : '', act && s.riichi && s.drawn && s.drawn.id !== t.id ? 'off' : '', act && t.k === best && !this.rMode ? 'best' : '', this.g.aid() && rich.length && rich.every(e => B.safeFor(e, t.k)) ? 'safe' : ''];
      return UI.tile(t, c.join(' '), 'button', `data-t="${t.id}"`);
    }).join('') + (s.melds.length ? `<div class="mm">${this.melds(s)}</div>` : ''); this.fit();
  }
  fit() {
    if (!this.inHand) return; const H = this.el.clientHeight, W = this.el.clientWidth, h = this.q('.hand'), n = this.B.me.hand.length; let used = 12;
    for (const c of this.el.querySelectorAll('.top,.field,.rivers,.mine,.me,.tip,.acts')) used += c.offsetHeight;
    const one = W >= 640, per = one ? 14 : 7, rows = Math.max(1, Math.ceil((n + this.B.me.melds.length * (one ? 1.4 : 1.9)) / per)), g = 4;
    const w = Math.max(32, Math.min(one ? 62 : 58, (Math.min(W, 1000) - 20 - g * (per - 1) - (one ? 8 : 0)) / per, (H - used - 20 - rows * 6) / rows / 1.36)); h.style.setProperty('--w', Math.floor(w) + 'px'); h.style.paddingInline = Math.max(4, (W - (one ? n + this.B.me.melds.length * 2 : per) * (Math.floor(w) + g) - 6) / 2) + 'px';
  }
  tip() {
    this.tipBase(); const B = this.B; if (B.next && B.actor.job === 'seer' && this.mode === 'act') this.q('.tip').innerHTML += `<span>次のツモ</span>${UI.tile(B.next)}`;
  }
  tipBase() {
    const B = this.B, s = B.me, el = this.q('.tip'); if (!this.g.aid()) { el.innerHTML = this.mode === 'act' && this.opt.tsumo && !B.meets(s, this.opt.tsumo, true) ? '<span class="bad">試練の役が ついていない</span>' : this.note || ''; return; }
    const seen = B.seen(), rem = u => u.map(k => `${UI.tile({ k })}<span>×${Math.max(0, 4 - seen[k])}</span>`).join('');
    const yakuless = (ws) => !s.riichi && s.melds.some(m => m.t !== 'ankan');
    if (this.mode === 'act' && this.asMap) {
      const t = s.hand.find(x => x.id === this.sel), k = t ? t.k : this.best, d = this.asMap[k]; if (!d) { el.innerHTML = ''; return; }
      if (this.opt.tsumo) { el.innerHTML = B.meets(s, this.opt.tsumo, true) ? '<b>あがれます!</b>' : '<b>あがれます</b><span class="bad">でも 試練の役が ついていない</span>'; return; }
      const name = MJ.name(k); el.innerHTML = `<b>${t ? '' : 'おすすめ '}${name}を切ると</b>` + (d.s === 0 ? `テンパイ ${rem(d.u.length ? d.u : MJ.useful(this.minus(s, k), s.melds.length))}${s.disc.has(k) || (d.u || []).some(x => s.disc.has(x)) ? '<span class="bad">フリテン(ロン不可)</span>' : ''}` : `テンパイまで あと${d.s}枚${d.u.length ? `　進む牌 ${d.n}枚` : ''}`); return;
    }
    if (s.hand.length % 3 === 1) {
      const sh = MJ.shanten(MJ.counts(s.hand), s.melds.length);
      if (sh === 0) { const ws = B.waitsOf(s), no = yakuless() && ws.every(k => !B.evalWin(s, { id: -1, k }, false)); el.innerHTML = `<b>テンパイ</b> 待ち ${rem(ws)}${B.furiten(s, ws) ? '<span class="bad">フリテン(ロン不可)</span>' : ''}${no ? '<span class="bad">役がなく あがれない</span>' : ''}`; }
      else el.innerHTML = `テンパイまで あと${sh}枚${B.next && B.actor.job === 'seer' ? `　次のツモ ${UI.tile(B.next)}` : ''}`;
    }
  }
  minus(s, k) { const c = MJ.counts(s.hand); c[k]--; return c; }
  acts(html = '') { this.q('.acts').innerHTML = html; }
  all() { this.top(); this.view.forEach(e => this.foe(e)); this.sizes(); this.B.seats.forEach(s => this.river(s)); this.mebar(); this.tip(); this.hand(); }
  async cut(t, sub, foe) { const d = document.createElement('div'); d.className = 'cut' + (foe ? ' foe-c' : ''); d.innerHTML = esc(t) + (sub ? `<small>${esc(sub)}</small>` : ''); this.el.append(d); await this.z(950); d.remove(); }
  pop(el, txt, c = '', sub = '') { if (!el) return; const d = document.createElement('div'); d.className = 'dmg ' + c; d.innerHTML = esc(txt) + (sub ? `<small>${sub}</small>` : ''); el.style.position = 'relative'; el.append(d); setTimeout(() => d.remove(), 950); }

  // ---- 入力
  click(e) {
    const t = e.target.closest('[data-t]'), a = e.target.closest('[data-a]'), c = e.target.closest('[data-c]');
    if (c) { const k = DATA.CONDS[c.dataset.c]; UI.info(k.name, `<p>${k.desc}</p><p>${k.trial ? '試練の石像は、この役がついたあがりでしか たおせません。' : k.kind === 'end' ? '局が終わったときに満たしていると、敵の守りを無視した固定ダメージ。あがったときのダメージはふつうの倍率です。' : '満たすとダメージ1.6倍、満たさないあがりは0.35倍です。'}</p>`); return; }
    if (t && this.mode === 'act') return this.tapTile(+t.dataset.t);
    if (a && !a.disabled) this.button(a.dataset.a, a.dataset);
  }
  onKey(k) {
    if (this.mode === 'act') {
      const h = this.B.me.hand, i = h.findIndex(t => t.id === this.sel);
      if (k === 'ArrowRight' || k === 'ArrowLeft') { this.sel = h[(i < 0 ? h.length - 1 : i + (k === 'ArrowRight' ? 1 : -1) + h.length) % h.length].id; this.hand(); this.tip(); return true; }
      if (UI.isOk(k)) { const hot = this.q('.acts .hot[data-a="tsumo"]'); if (hot) hot.click(); else if (this.sel != null) this.tapTile(this.sel); return true; }
    }
    if (this.mode === 'call' && UI.isNo(k)) { this.button('pass', {}); return true; }
    return false;
  }
  done(v) { const r = this.res; if (!r) return; this.res = null; this.mode = 'idle'; this.rMode = false; this.sel = null; r(v); }
  tapTile(id) {
    const s = this.B.me, t = s.hand.find(x => x.id === id); if (!t) return;
    if (s.riichi) { if (this.opt.tsumo) return; return this.done({ type: 'discard', id: s.drawn.id }); }
    if (this.rMode && !this.opt.riichi.includes(t.k)) return SND.fx('no');
    if (this.sel === id || this.g.set.oneTap) return this.done({ type: 'discard', id, riichi: this.rMode });
    this.sel = id; SND.fx('tap'); this.hand(); this.tip();
  }
  async button(a, d) {
    const B = this.B;
    if (a === 'help') return this.g.help();
    if (a === 'auto') { this.auto = !this.auto; SND.fx('tap'); this.top(); if (this.auto && this.mode === 'act') this.done(B.autoAct(this.opt)); else if (this.auto && this.mode === 'call') this.done(B.autoCall(this.ask)); return; }
    if (a === 'nocall') { this.noCall = !this.noCall; SND.fx('tap'); this.top(); return; }
    if (this.mode === 'call') { if (a === 'ron') this.done({ type: 'ron' }); if (a === 'pass') this.done({ type: 'pass' }); if (a === 'call') this.done({ type: 'call', i: +d.i }); return; }
    if (this.mode === 'pre') return this.preButton(a, d);
    if (this.mode !== 'act') return;
    if (a === 'tsumo') return this.done({ type: 'tsumo' });
    if (a === 'keep') return this.done({ type: 'discard', id: B.me.drawn.id });
    if (a === 'riichi') { this.rMode = !this.rMode; this.sel = null; SND.fx('tap'); this.actButtons(); this.hand(); this.q('.tip').innerHTML = this.rMode ? '<b>リーチ宣言</b> 明るい牌から 切る牌を選んでください' : ''; if (!this.rMode) this.tip(); return; }
    if (a === 'kan') { let i = 0; if (this.opt.kans.length > 1) i = await UI.pick('どれをカンする?', this.opt.kans.map(k => ({ label: MJ.name(k.k) }))); if (i >= 0 && this.mode === 'act') this.done({ type: 'kan', ...this.opt.kans[i] }); return; }
    if (a === 'spell') return this.spellMenu();
    if (a === 'ult') return this.ultMenu();
  }
  actButtons() {
    const B = this.B, o = this.opt, m = B.actor, r = B.me.riichi, h = [];
    if (o.tsumo) h.push('<button class="hot" data-a="tsumo">ツモ</button>');
    if (o.riichi.length) h.push(`<button class="${this.rMode ? '' : 'hot'}" data-a="riichi">${this.rMode ? 'やめる' : 'リーチ'}</button>`);
    if (o.kans.length) h.push('<button data-a="kan">カン</button>');
    if ((m.meter || 0) >= 100 && !(m.job === 'thief' && r)) h.push(`<button class="ult" data-a="ult">${DATA.JOBS[m.job].ult}</button>`);
    if (BATTLE.spellsOf(m).some(id => DATA.SPELLS[id].when.includes('hand'))) h.push('<button data-a="spell">魔法</button>');
    if (r) h.push('<button data-a="keep">そのまま切る</button>');
    this.acts(h.join(''));
  }
  act(o) {
    this.opt = o; this.mode = 'act'; this.sel = null; this.rMode = false; const B = this.B, s = B.me;
    const ds = MJ.discards(MJ.counts(s.hand), s.melds.length, B.seen()); this.asMap = Object.fromEntries(ds.map(d => [d.k, d]));
    const a = B.autoAct({ ...o, tsumo: null, riichi: [] }); this.best = s.hand.find(t => t.id === a.id).k;
    this.top(); this.mebar(); this.actButtons(); this.tip(); this.hand();
    return new Promise(r => { this.res = r; if (this.auto) setTimeout(() => { if (this.auto && this.mode === 'act' && this.res === r) this.done(B.autoAct(o)); }, 230 * this.fast() * (window.__speed ?? 1)); });
  }
  call(q) {
    if (this.auto) return Promise.resolve(this.B.autoCall(q)); if (this.noCall && !q.ron) return Promise.resolve({ type: 'pass' });
    this.mode = 'call'; this.ask = q; const s = this.B.me, T = id => s.hand.find(t => t.id === id);
    this.acts(`${q.ron ? '<button class="hot" data-a="ron">ロン</button>' : ''}${q.calls.map((c, i) => `<button data-a="call" data-i="${i}">${c.type === 'pon' ? 'ポン' : 'チー'}${c.ids.map(id => UI.tile(T(id))).join('')}</button>`).join('')}<button data-a="pass">見送る</button>`);
    SND.fx('ok'); this.tip(); this.q('.tip').insertAdjacentHTML('afterbegin', `<b>${esc(q.from.unit.name)}の</b>${UI.tile(q.t)}${q.ron && !this.B.meets(s, q.ron, false) ? '<span class="bad">試練の役が ついていない</span>' : ''}`); return new Promise(r => { this.res = r; }).then(a => { this.acts(''); return a; });
  }
  async spellMenu() {
    const B = this.B, m = B.actor, ids = BATTLE.spellsOf(m).filter(id => DATA.SPELLS[id].when.includes('hand'));
    const i = await UI.pick(`魔法　MP ${m.mp}`, ids.map(id => ({ label: DATA.SPELLS[id].name, sub: DATA.SPELLS[id].desc, r: 'MP' + DATA.SPELLS[id].mp, dis: !B.canCast(id) }))); if (i < 0 || this.mode !== 'act') return;
    const id = ids[i], p = DATA.SPELLS[id], s = B.me, a = { type: 'spell', id };
    if (p.t === 'ally') { a.target = await this.g.pickAlly(p.name, x => x.hp > 0 && x.hp < BATTLE.stats(x).hp); if (a.target < 0) return; }
    if (p.t === 'suit' || p.t === 'num') {
      const v = await UI.pickTile(p.t === 'suit' ? '色を変える牌' : '数字をずらす牌', [{ tiles: s.hand.map(t => ({ t, v: t.id, off: t.k > 26 })) }]); if (v == null) return; const t = s.hand.find(x => x.id === +v);
      const ks = p.t === 'suit' ? [0, 9, 18].map(b => b + t.k % 9).filter(k => k !== t.k) : [t.k - 1, t.k + 1].filter(k => k >= 0 && (k / 9 | 0) === (t.k / 9 | 0));
      const k = await UI.pickTile('どの牌にする?', [{ tiles: ks.map(k => ({ t: { k }, v: k, off: B.kindCount(k) >= 4 })) }]); if (k == null) return; a.tile = t.id; a.k = +k;
    }
    if (p.t === 'next') { const u = new Set(MJ.useful(this.minus(s, this.best), s.melds.length)), g = B.wall.slice(-9), l = [...g.filter(t => u.has(t.k)), ...g.filter(t => !u.has(t.k))].slice(0, 3); this.three ||= {}; const key = B.handNo + ':' + s.turns + ':' + (B.fx.used.mitsu || 0); if (this.three.key !== key) this.three = { key, l }; const v = await UI.pickTile('次に引く牌を 選ぶ', [{ tiles: this.three.l.map(t => ({ t, v: t.id })) }]); if (v == null) return; a.tile = +v; }
    if (p.t === 'river') {
      const v = await UI.pickTile('どの牌を拾う?', B.seats.filter(x => x.river.length).map(x => ({ name: x.me ? '自分の河' : x.unit.name + 'の河', tiles: x.river.map(r => ({ t: r.t, v: x.i + ':' + r.t.id, off: B.kindCount(r.t.k) >= 4 })) }))); if (v == null) return;
      const w = await UI.pickTile('かわりに置く牌', [{ tiles: s.hand.map(t => ({ t, v: t.id })) }]); if (w == null) return;[a.seat, a.river] = v.split(':').map(Number); a.tile = +w;
    }
    if (this.mode === 'act') this.done(a);
  }
  async ultMenu() {
    const B = this.B, m = B.actor, J = DATA.JOBS[m.job], a = { type: 'ult' }, fs = B.foes(); if (B.trial && (m.job === 'warrior' || m.job === 'seer')) return UI.say('試練の石像には きかない。'); if (m.job === 'hero' && B.even()) return UI.say(STORY.noTenun);
    if (m.job === 'thief' || m.job === 'seer') {
      let i = 0; if (fs.length > 1) i = await UI.pick('どの敵に?', fs.map(e => ({ label: e.name, sub: '条件: ' + DATA.CONDS[e.cond].name, img: SPR.url('f' + e.id, () => SPR.foe(e.id)) }))); if (i < 0) return; const e = fs[i];
      if (m.job === 'thief') { const o = B.seats.find(x => x.unit === e); const v = await UI.pickTile(e.name + 'の手牌', [{ name: '欲しい牌を選ぶ', tiles: o.hand.map(t => ({ t, v: t.id, off: B.kindCount(t.k) >= 4 })) }]); if (v == null) return; const w = await UI.pickTile('かわりにわたす牌', [{ tiles: B.me.hand.map(t => ({ t, v: t.id })) }]); if (w == null) return; a.seat = o.i; a.take = +v; a.tile = +w; }
      else { const c = this.fate && this.fate.e === e && this.fate.c === e.cond ? this.fate.list : B.rollConds(e); this.fate = { e, c: e.cond, list: c }; const j = await UI.pick('新しい条件を選ぶ', c.map(k => ({ label: DATA.CONDS[k].name, sub: DATA.CONDS[k].desc }))); if (j < 0) return; a.enemy = e.idx; a.cond = c[j]; }
    } else { const i = await UI.pick(J.ult, [{ label: '使う', sub: J.ultDesc }]); if (i < 0) return; }
    if (this.mode === 'act') this.done(a);
  }
  // 局のあいだ
  pre() {
    this.inHand = false; this.mode = 'pre'; this.view = this.B.foes(); this.play(false); this.top(); this.field(); this.preDraw();
    return new Promise(r => { this.res = r; if (this.auto) setTimeout(() => { if (!this.auto || this.mode !== 'pre') return; const i = this.party.map((m, i) => [m.hp / BATTLE.stats(m).hp, i]).sort((a, b) => b[0] - a[0])[0]; if (i[0] > .35) this.done({ type: 'start', idx: i[1] }); else { this.auto = false; } }, 900 * this.fast()); });
  }
  preDraw() {
    this.q('.pre').innerHTML = `${this.ruleBar()}<h3>この局の 打ち手を えらぶ</h3><div class="cards">${this.party.map((m, i) => { const s = BATTLE.stats(m), J = DATA.JOBS[m.job], f = (m.meter || 0) >= 100; return `<button class="card ${f ? 'full' : ''}" data-a="start" data-i="${i}" ${m.hp <= 0 ? 'disabled' : ''}><img src="${SPR.url('j' + m.job, () => SPR.face(m.job))}" alt=""><span><span class="n">${esc(m.name)}</span> Lv${m.lv}<br>HP ${m.hp}/${s.hp}${UI.bar(m.hp, s.hp)}MP ${m.mp}/${s.mp}${UI.bar(m.meter || 0, 100, 'mt')}</span><span class="tr">${f && !(m.job === 'hero' && this.B.even()) ? `必殺「${J.ult}」が使える` : J.trait}</span></button>`; }).join('')}</div><div class="row"><button data-a="pspell">回復の魔法</button><button data-a="pitem">道具</button><button data-a="flee" ${this.boss ? 'disabled' : ''}>逃げる</button></div>`;
  }
  ruleBar() {
    const B = this.B, R = B.rule; if (B.trial) return `<div class="rule"><b>試練 ${'★'.repeat(B.trial.star)}</b> あと${B.trial.hands - B.handNo}局のうちに「${DATA.CONDS[B.trial.cond].name}」</div>`; if (!R) return '';
    const ok = this.party.filter(m => m.hp > 0 && B.guarded(m)), all = ok.length === B.alive().length; return `<div class="rule ${all ? 'safe' : ''}"><b>${R.name}</b> ${all ? '仲間のおかげで 防いでいる' : R.desc + (ok.length ? `(${ok.map(m => esc(m.name)).join('・')}は 平気)` : '')}</div>`;
  }
  async preButton(a, d) {
    if (a === 'start') { SND.fx('ok'); return this.done({ type: 'start', idx: +d.i }); }
    if (a === 'flee') return this.done({ type: 'flee' });
    if (a === 'pspell') { const r = await this.g.pickSupport('pre', this.boss); if (r && this.mode === 'pre') this.done({ type: 'spell', ...r }); }
    if (a === 'pitem') { const r = await this.g.pickItem(true, !!this.B.trial); if (r && this.mode === 'pre') this.done({ type: 'item', ...r }); }
  }

  // ---- できごと
  async on(type, x) {
    const B = this.B;
    switch (type) {
      case 'start': await this.z(350); await UI.say(`${this.view.map(e => e.name).join('、')}が あらわれた!`, { auto: 1500 * (window.__speed ?? 1) }); await this.g.hint('battle'); break;
      case 'deal': this.inHand = true; this.lastD = null; this.asMap = null; this.view = B.foes(); this.play(true); this.mode = 'idle'; this.acts(''); this.note = '';
        this.q('.rivers').innerHTML = this.view.map(e => `<div class="rv" data-e="${e.idx}"></div>`).join(''); this.field(); this.all(); SND.fx('call'); await this.cut(`第${B.handNo}局`, `打ち手 ${B.actor.name}${B.dealer === 0 ? '(親: 点数1.5倍)' : ''}`); await this.g.hint('hand'); break;
      case 'draw': if (x.s.me) { SND.fx('draw'); this.asMap = null; this.hand(); this.top(); } else { this.fe(x.s.unit)?.classList.add('act'); await this.z(130); } break;
      case 'discard': { const p = this.lastD; this.lastD = x.t; SND.fx('tile'); if (p) B.seats.forEach(s => s !== x.s && this.river(s)); this.river(x.s);
        if (x.s.me) { this.asMap = null; this.acts(''); this.hand(); this.tip(); this.mebar(); } else { this.fe(x.s.unit)?.classList.remove('act'); this.tip(); }
        if (x.riichi) { SND.fx('riichi'); if (!x.s.me) this.foe(x.s.unit); await this.cut('リーチ!', x.s.unit.name, !x.s.me); if (!x.s.me) { this.hand(); await this.g.hint('riichi'); } } else await this.z(x.s.me ? 90 : 170); break; }
      case 'wait': this.mebar(); await this.z(260); break;
      case 'call': SND.fx('call'); this.lastD = null; B.seats.forEach(s => this.river(s)); this.top(); this.hand(); await this.cut({ pon: 'ポン!', chi: 'チー!', kan: 'カン!' }[x.type], x.s.unit.name, !x.s.me); break;
      case 'block': SND.fx('magic'); await this.cut(x.text, `${x.s.unit.name}の ${x.res.pts}点を ふせいだ`); break;
      case 'cast': case 'ult': {
        if (type === 'ult' && x.job === 'hero') this.g.tenun = 1;
        SND.fx(type === 'ult' ? 'ult' : x.sup ? 'heal' : 'magic'); const bet = { heal: '全員のHPが 全快した!', dora: 'ドラが どっさりふえた!', dmg: 'この局の威力が 2.5倍に!', luck: 'この局は ツモがさえわたる!', mp: '全員のMPが 全快した!', tenpai: '手牌が 勝手にそろった!', boom: 'さいころが 大爆発!', ouch: '自分たちに 落ちてきた…' };
        this.all(); await this.cut(type === 'ult' ? DATA.JOBS[x.job].ult + '!' : DATA.SPELLS[x.id].name, x.bet ? bet[x.bet] : type === 'cast' ? x.sup ? `HPが ${x.sup.n} 回復した` : DATA.SPELLS[x.id].desc : DATA.JOBS[x.job].ultDesc); break; }
      case 'support': SND.fx('heal'); this.preDraw(); await UI.say(x.all ? '竜のなみだが かがやき、全員の 力が よみがえった!' : x.item && DATA.ITEMS[x.item].mp ? `${x.target.name}の MPが ${x.n} 回復した。` : x.target ? (x.spell === 'yomigaeri' || x.item === 'suzu' ? `${x.target.name}は 起きあがった!` : `${x.target.name}の HPが ${x.n} 回復した。`) : `全員の HPが 回復した。`, { auto: 1200 }); break;
      case 'msg': await UI.say(x.text); break;
      case 'win': await this.result(x); break;
      case 'seal': SND.fx('weak'); this.pop(this.fe(x.e), 0, 'weak', '役がちがう'); await this.cut('石像は びくともしない', `「${DATA.CONDS[x.e.cond].name}」が必要だ`, true); break;
      case 'heat': SND.fx('hurt'); this.mebar(); await this.cut('熱気で HPがへった', x.l.map(m => m.name).join('・'), true); break;
      case 'ryu': SND.fx('weak'); this.acts(''); await this.cut('流局', B.trial ? '' : x.me ? 'テンパイ! ノーテンの敵に 小ダメージ' : x.tenpai.length ? 'ノーテン… テンパイの敵から 小ダメージ' : '全員ノーテン'); break;
      case 'fixed': SND.fx('magic'); await this.cut(`条件「${DATA.CONDS[x.e.cond].name}」達成!`, x.e.name); break;
      case 'foeHurt': {
        const el = this.fe(x.e); this.foe(x.e); const e2 = this.fe(x.e); if (x.dead) e2.classList.remove('dead'); e2.classList.remove('hit'); void e2.offsetWidth; e2.classList.add('hit');
        SND.fx({ crit: 'big', weak: 'weak', noten: 'weak' }[x.kind] || 'hit'); this.pop(e2, x.n, x.kind === 'weak' || x.kind === 'noten' ? 'weak' : '', { crit: '条件達成!', seal: '試練達成!', weak: '条件はずれ', fix: '固定ダメージ' }[x.kind] || ''); await this.z(620);
        if (x.dead) { SND.fx('die'); e2.classList.add('dead'); await this.z(380); } break; }
      case 'allyHurt': SND.fx('hurt'); if (this.inHand) this.mebar(); else this.preDraw(); this.el.classList.remove('shake'); void this.el.offsetWidth; this.el.classList.add('shake'); await this.cut(`${x.m.name}に ${x.n}のダメージ`, x.dead ? `${x.m.name}は たおれた…` : { ron: '振り込んでしまった!', noten: 'ノーテンのばつ', tsumo: '敵のツモ' }[x.kind] || '', true); break;
      case 'phase': SND.fx('ult'); this.foe(x.e); await this.cut('条件が変わった!', DATA.CONDS[x.e.cond].name, true); await this.g.hint('phase'); if (x.e.id === 'y_haru' && !window.__nohint) await UI.say(STORY.haru[x.e.phase - 1]); break;
      case 'handEnd': this.inHand = false; this.mode = 'idle'; await this.z(200); break;
      case 'over': break;
    }
  }
  async result(x) {
    const B = this.B, me = x.s.me, r = x.res, dk = B.doraKinds(), hand = BATTLE.sortT(x.s.hand.filter(t => !(x.tsumo && t.id === x.t.id))); this.acts(''); SND.fx(me ? 'win' : 'foewin');
    await this.cut(x.tsumo ? 'ツモ!' : 'ロン!', x.s.unit.name, !me); const D = t => dk.includes(t.k) ? 'dora' : '';
    const n = hand.length + 1 + x.s.melds.length * 3, w = Math.min(38, Math.floor((Math.min(this.el.clientWidth, 560) - 70) / Math.min(n + .6, 14.6)) - 2);
    const conds = me ? (x.tsumo ? B.foes() : [x.from.unit]).map(e => { const C = DATA.CONDS[e.cond]; if (e.d.seal) { const ok = C.test(x.x); return `<div class="${ok ? 'ok' : 'ng'}">${C.name} … ${ok ? '達成!' : '役がちがう'}</div>`; } if (B.fx.fate && C.kind !== 'end') return `<div class="ok">${esc(e.name)}: 条件を満たしたことになった! ×1.6</div>`; if (B.fx.ignore) return `<div class="ok">${esc(e.name)}: 条件を無視して 威力2倍</div>`; if (C.kind === 'end') return `<div>${esc(e.name)}: ${C.name}(局の終わりに判定)</div>`; const ok = C.test(x.x); return `<div class="${ok ? 'ok' : 'ng'}">${esc(e.name)}: ${C.name} … ${ok ? '達成! ×1.6' : `はずれ ×${B.fx.push ? '0.9' : '0.35'}`}</div>`; }).join('') : '';
    const html = `<div class="res"><div class="hd">${esc(x.s.unit.name)}の ${x.tsumo ? 'ツモ' : 'ロン'}</div><div class="tl" style="--w:${Math.max(17, w)}px">${hand.map(t => UI.tile(t, D(t))).join('')}<span class="gap"></span>${UI.tile(x.t, 'last ' + D(x.t))}${x.s.melds.map(m => '<span class="gap"></span>' + m.tiles.map(t => UI.tile(t, D(t))).join('')).join('')}</div><ul>${r.yaku.map(y => `<li><span>${y[0]}</span><b>${r.ym ? '役満' : y[1] + '翻'}</b></li>`).join('')}</ul><div class="pt">${r.label ? r.label + ' ' : ''}${r.pts}点</div><div style="text-align:center;font-size:14px">${r.ym ? '' : `${r.han}翻 ${r.fu}符`}${x.s.i === B.dealer ? '　親' : ''}</div><div class="cs">${conds}</div></div>`;
    const quick = (window.__speed ?? 1) < .1 ? 5 : this.auto ? 1700 : 0;
    await UI.pick('', [], { html, close: 'つぎへ', init: (d, end) => { if (quick) { let k = setTimeout(() => d.isConnected && end(-1), quick); } } });
    if (me) { const y = this.g.record(r); if (y) { SND.fx('level'); await this.cut('役満手帳に 記録した!', y); } }
  }
}
