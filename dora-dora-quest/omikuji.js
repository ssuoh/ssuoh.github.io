// 配牌おみくじ: 牌を14枚 本当にランダムに配って 運勢を占う。正月は1年に1回、ほかの日は1日1回
const OMI = (() => {
  const KEY = 'mjrpg1o', url = INFO.url + 'omikuji/';
  const LET = ['見栄', '二度寝', '三日坊主', '夜ふかし', '「あと5分」', 'むだづかい', 'なんとなくの課金', '食べすぎ', '苦労の背負いこみ', '早起きの宣言', '根拠のない自信', '終わった話', '寒い中の立ち話', '白紙の計画', '勢いの買い物', '中途半端な約束'];
  const COME = ['一番のり', '二つ返事の味方', '三連休', 'よい眠り', 'ご縁', '無理のない予定', '思わぬラッキー', '末広がりの運', '急な吉報', '新しい風', 'あたたかい話', '実りの季節', '頼れる仲間', 'まっさらな出会い', '自慢したくなる知らせ', 'ど真ん中の当たり'];
  const word = (d, k) => d[k < 27 ? k % 9 : k - 18];
  function now(d = new Date()) { // 大みそかから1月15日までは「新しい年の運勢」
    const y = d.getFullYear(), m = d.getMonth() + 1, a = d.getDate(), eve = m === 12 && a === 31;
    return eve || (m === 1 && a <= 15) ? { id: 'y' + (y + eve), label: `${y + eve}年の運勢`, when: '今年', next: '正月のおみくじは 1回だけ。1月16日からは 毎日引けます。' } : { id: `${y}-${m}-${a}`, label: '今日の運勢', when: '今日', next: 'また明日 引けます。' };
  }
  function read(tiles, dora) {
    const c = MJ.counts(tiles), s = MJ.shanten(c, 0), n = c[dora] + tiles.filter(t => t.r).length, yao = c.filter((x, k) => x && MJ.isYao(k)).length;
    const [rank, say] = s < 0 ? ['天和', 'もう あがっています。何もしなくても 勝ちです。'] : yao >= 9 ? ['九種九牌', '流局も また一興。国士をねらうか、仕切りなおすか。'] : s < 2 || (s === 2 && n > 1) ? ['大吉', '配られた時点で ほぼ勝ち。先制リーチで 押しきろう。'] : s === 2 ? ['中吉', 'すなおに打てば きれいに仕上がります。'] : s === 3 && n ? ['吉', 'ドラが味方。ここぞで 高くあがれます。'] : s === 3 ? ['小吉', 'こつこつ育つ手。あせって 鳴かないこと。'] : s === 4 ? ['末吉', '1巡ごとに 良くなります。まずは 1枚切ってみよう。'] : ['大器晩成', '配牌は 配牌。ここから まくるのが 勇者です。'];
    const best = s < 0 ? null : MJ.discards(c, 0)[0];
    return { rank, say, s, n, out: best && best.k, come: best && best.u.length ? best.u[0] : null };
  }
  const left = r => r.s < 0 ? 'あがり' : r.s === 0 ? 'もう テンパイ' : `テンパイまで あと${r.s}枚`;
  function draw() { const w = MJ.newWall(), t = w.slice(0, 14).map(({ k, r }) => ({ k, r: !!r })).sort((a, b) => a.k - b.k || a.r - b.r); return { t, d: MJ.nextDora(w[20].k) }; }
  const load = id => { try { const o = JSON.parse(localStorage.getItem(KEY)); return o && o.id === id && o.t.length === 14 && o.t.every(x => x.k >= 0 && x.k < 34) ? o : null; } catch (e) { return null; } };
  const row = (o, f = () => '') => `<div class="omi">${o.t.map((t, i) => UI.tile(t, f(t, i))).join('')}</div>`;
  const lines = (p, r) => [...(r.come != null ? [`${p.when} 来るもの: ${word(COME, r.come)}`] : []), ...(r.out != null ? [`${p.when} 手放すもの: ${word(LET, r.out)}`] : [])];
  const pic = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
  async function card(p, o, r) {
    const O = UI.board(960), { c, q, W, T } = O; T('配牌おみくじ', W / 2, 80, 32, '#f0c040', 'center'); T(p.label, W / 2, 130, 30, '#fffdf4', 'center'); T(r.rank, W / 2, 236, 120, '#fffdf4', 'center');
    const w = 80, h = 107, im = await Promise.all(o.t.map(t => pic(SPR.tileFace(t.k, t.r))));
    im.forEach((m, i) => { const x = W / 2 - 3.5 * (w + 4) + i % 7 * (w + 4) + 2, y = 336 + (i / 7 | 0) * (h + 12); q.fillStyle = '#1b6b3e'; q.fillRect(x, y + 6, w, h); q.fillStyle = o.t[i].k === o.d ? '#ffe48a' : '#f8f2e2'; q.fillRect(x, y, w, h); if (m) { const z = Math.min((w - 12) / m.width, (h - 12) / m.height); q.drawImage(m, x + (w - m.width * z) / 2, y + (h - m.height * z) / 2, m.width * z, m.height * z); } });
    T(left(r) + (r.n ? `　ドラ${r.n}` : ''), W / 2, 590, 26, '#a8d0bc', 'center'); lines(p, r).forEach((l, i) => T(l, W / 2, 632 + i * 38, 28, '#fbf3dc', 'center')); UI.invite(O); return c.toDataURL('image/png');
  }
  async function deal(o) { // 4枚ずつ配って、おもてにする
    const d = UI.open('mid', `<div class="win"><h2>配牌おみくじ</h2>${row(o, () => 'back')}<p style="text-align:center">牌を 配っています……</p></div>`); UI.keys.push(() => true); const el = [...d.querySelectorAll('.tile')]; el.forEach(e => { e.style.visibility = 'hidden'; });
    for (let i = 0; i < 14; i += 4) { await sleep(220); el.slice(i, i + 4).forEach(e => { e.style.visibility = ''; }); SND.fx('tap'); } await sleep(420); el.forEach(e => e.classList.remove('back')); SND.fx('ult'); await sleep(700); UI.keys.pop(); UI.shut(d);
  }
  // play: 「このまま魔王に挑む」を選んだら true
  async function open() {
    const p = now(); let o = load(p.id); const again = !!o;
    if (!o) { o = { id: p.id, ...draw() }; try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { /* 保存できない環境 */ } STAT.hit('omi'); await deal(o); }
    const r = read(o.t, o.d), img = await card(p, o, r), text = `${p.label}を 配牌で占ったら「${r.rank}」でした🀄\n${lines(p, r).join('\n')}`, send = UI.sender(img, 'omikuji.png', `${text}\n${url} #${INFO.tag}`);
    const it = [{ k: 'x', ...UI.X }, ...(send ? [{ k: 'send', label: '画像つきで 送る・保存', sub: 'X、LINE、写真などを 選ぶ' }] : []), { k: 'play', label: 'このまま 魔王をたおしに行く', sub: '麻雀で戦うRPG。無料です' }];
    const i = await UI.pick(p.label, it, { close: 'とじる', html: `<p class="omir">${r.rank}</p>${row(o, t => t.k === o.d ? 'dora' : '')}<p style="text-align:center">${left(r)}${r.n ? `　ドラ${r.n}` : ''}</p><p>${r.say}</p><p>${lines(p, r).join('<br>')}</p>${again ? `<p style="font-size:14px;opacity:.85">${p.next}</p>` : ''}`, init: d => {
      UI.on(d.querySelector('[data-i="0"]'), () => { STAT.hit('omipost'); UI.toX(text, url); }); if (send) UI.on(d.querySelector('[data-i="1"]'), () => send(() => UI.info('配牌おみくじ', UI.cardImg(img, 'おみくじの結果'))));
    } });
    if (i >= 0 && it[i].k === 'play') { STAT.hit('omiplay'); return true; } return false;
  }
  return { open, read, draw, now };
})();
