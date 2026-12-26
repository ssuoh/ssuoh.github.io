// 麻雀エンジン: 牌の種類 0-8 萬子 / 9-17 筒子 / 18-26 索子 / 27-30 東南西北 / 31 白 32 發 33 中
const MJ = (() => {
  const HON = ['東', '南', '西', '北', '白', '發', '中'];
  const NUMS = '一二三四五六七八九';
  const suit = k => k < 27 ? (k / 9 | 0) : 3;
  const num = k => k < 27 ? k % 9 + 1 : 0;
  const isYao = k => k >= 27 || k % 9 === 0 || k % 9 === 8;
  const name = k => k < 27 ? NUMS[k % 9] + '萬筒索'[k / 9 | 0] : HON[k - 27];
  const nextDora = k => k < 27 ? (k % 9 === 8 ? k - 8 : k + 1) : k < 31 ? (k === 30 ? 27 : k + 1) : (k === 33 ? 31 : k + 1);
  const counts = tiles => { const c = new Array(34).fill(0); for (const t of tiles) c[t.k]++; return c; };

  // ---- 向聴数: 色ごとに (面子数, 雀頭の有無) → 塔子の最大数 を求めて合成する
  const memo = new Map();
  function tab(c, from, len) {
    let key = len === 7 ? 1 : 0;
    for (let i = 0; i < len; i++) key = key * 5 + c[from + i];
    key = key * 2 + (len === 7 ? 1 : 0);
    const hit = memo.get(key); if (hit) return hit;
    const best = [-1, -1, -1, -1, -1, -1, -1, -1, -1, -1]; // p*5+m
    const a = []; for (let i = 0; i < len; i++) a.push(c[from + i]);
    const run = len === 9;
    (function rec(i, m, t, p) {
      while (i < len && a[i] === 0) i++;
      if (i >= len) { const x = p * 5 + m; if (t > best[x]) best[x] = t; return; }
      if (m + t < 4 || !p) {
        if (m + t < 4) {
          if (a[i] >= 3) { a[i] -= 3; rec(i, m + 1, t, p); a[i] += 3; }
          if (run && i < 7 && a[i + 1] && a[i + 2]) { a[i]--; a[i + 1]--; a[i + 2]--; rec(i, m + 1, t, p); a[i]++; a[i + 1]++; a[i + 2]++; }
          if (a[i] >= 2) { a[i] -= 2; rec(i, m, t + 1, p); a[i] += 2; }
          if (run && i < 8 && a[i + 1]) { a[i]--; a[i + 1]--; rec(i, m, t + 1, p); a[i]++; a[i + 1]++; }
          if (run && i < 7 && a[i + 2]) { a[i]--; a[i + 2]--; rec(i, m, t + 1, p); a[i]++; a[i + 2]++; }
        }
        if (!p && a[i] >= 2) { a[i] -= 2; rec(i, m, t, 1); a[i] += 2; }
      }
      a[i]--; rec(i, m, t, p); a[i]++;
    })(0, 0, 0, 0);
    if (memo.size > 200000) memo.clear();
    memo.set(key, best); return best;
  }
  function shantenN(c, melds) {
    let dp = [0, -1, -1, -1, -1, -1, -1, -1, -1, -1];
    for (let s = 0; s < 4; s++) {
      const b = tab(c, s * 9, s === 3 ? 7 : 9), nd = [-1, -1, -1, -1, -1, -1, -1, -1, -1, -1];
      for (let x = 0; x < 10; x++) if (dp[x] >= 0) for (let y = 0; y < 10; y++) if (b[y] >= 0) {
        const p = (x / 5 | 0) + (y / 5 | 0), m = x % 5 + y % 5;
        if (p > 1 || m > 4) continue;
        const z = p * 5 + m, t = dp[x] + b[y]; if (t > nd[z]) nd[z] = t;
      }
      dp = nd;
    }
    let best = 9;
    for (let x = 0; x < 10; x++) if (dp[x] >= 0) {
      const m = x % 5 + melds, p = x / 5 | 0; if (m > 4) continue;
      const s = 8 - 2 * m - Math.min(dp[x], 4 - m) - p; if (s < best) best = s;
    }
    return best;
  }
  function shanten(c, melds = 0) {
    let s = shantenN(c, melds);
    if (melds === 0) {
      let pair = 0, kinds = 0, yk = 0, yp = 0;
      for (let k = 0; k < 34; k++) if (c[k]) { kinds++; if (c[k] > 1) pair++; if (isYao(k)) { yk++; if (c[k] > 1) yp = 1; } }
      s = Math.min(s, 6 - pair + Math.max(0, 7 - kinds), 13 - yk - yp);
    }
    return s;
  }
  // 13枚形での有効牌
  function useful(c, melds, s = shanten(c, melds)) {
    const r = [];
    for (let k = 0; k < 34; k++) {
      if (c[k] >= 4) continue;
      c[k]++; if (shanten(c, melds) < s) r.push(k); c[k]--;
    }
    return r;
  }
  const waits = (c, melds) => shanten(c, melds) === 0 ? useful(c, melds, 0) : [];
  // 14枚形での打牌候補を、向聴数→受け入れ枚数の順に評価
  function discards(c, melds, seen) {
    const out = []; let min = 9;
    for (let k = 0; k < 34; k++) if (c[k]) { c[k]--; const s = shanten(c, melds); c[k]++; out.push({ k, s, n: 0, u: [] }); if (s < min) min = s; }
    for (const o of out) if (o.s === min) {
      c[o.k]--; o.u = useful(c, melds, o.s); c[o.k]++;
      for (const u of o.u) o.n += Math.max(0, 4 - (seen ? seen[u] : c[u]));
    }
    return out.sort((a, b) => a.s - b.s || b.n - a.n);
  }

  // ---- 和了形の分解
  function decompose(c) {
    const res = [], a = c.slice();
    for (let h = 0; h < 34; h++) if (a[h] >= 2) {
      a[h] -= 2;
      (function rec(i, sets) {
        while (i < 34 && !a[i]) i++;
        if (i === 34) { res.push({ head: h, sets: sets.slice() }); return; }
        if (a[i] >= 3) { a[i] -= 3; sets.push({ t: 'k', k: i }); rec(i, sets); sets.pop(); a[i] += 3; }
        if (i < 27 && i % 9 < 7 && a[i + 1] && a[i + 2]) { a[i]--; a[i + 1]--; a[i + 2]--; sets.push({ t: 's', k: i }); rec(i, sets); sets.pop(); a[i]++; a[i + 1]++; a[i + 2]++; }
      })(0, []);
      a[h] += 2;
    }
    return res;
  }
  const ceil100 = x => Math.ceil(x / 100) * 100;
  function points(han, fu, dealer, tsumo, ym) {
    let b, label = '';
    if (ym) { b = 8000 * ym; label = ym > 1 ? ym + '倍役満' : '役満'; }
    else if (han >= 13) { b = 8000; label = '数え役満'; }
    else if (han >= 11) { b = 6000; label = '三倍満'; }
    else if (han >= 8) { b = 4000; label = '倍満'; }
    else if (han >= 6) { b = 3000; label = '跳満'; }
    else { b = fu * 2 ** (2 + han); if (han >= 5 || b >= 2000) { b = 2000; label = '満貫'; } }
    const pts = tsumo ? (dealer ? 3 * ceil100(b * 2) : ceil100(b * 2) + 2 * ceil100(b)) : ceil100(b * (dealer ? 6 : 4));
    return { pts, label };
  }
  /* o: {conc: 手の内の枚数配列(あがり牌込み), melds:[{t:'pon'|'chi'|'ankan'|'minkan', k}], win, tsumo, riichi:0|1|2,
         ippatsu, haitei, rinshan, first, rw, sw, dealer, dora, ura, red} */
  function evaluate(o) {
    const melds = o.melds || [], open = melds.some(m => m.t !== 'ankan'), men = !open;
    const all = o.conc.slice();
    for (const m of melds) { if (m.t === 'chi') { all[m.k]++; all[m.k + 1]++; all[m.k + 2]++; } else all[m.k] += m.t === 'pon' ? 3 : 4; }
    const kinds = []; for (let k = 0; k < 34; k++) if (all[k]) kinds.push(k);
    const common = [];
    if (o.riichi === 2) common.push(['ダブルリーチ', 2]); else if (o.riichi) common.push(['リーチ', 1]);
    if (o.riichi && o.ippatsu) common.push(['一発', 1]);
    if (o.tsumo && men) common.push(['門前清自摸和', 1]);
    if (o.rinshan) common.push(['嶺上開花', 1]);
    else if (o.haitei) common.push([o.tsumo ? '海底摸月' : '河底撈魚', 1]);
    if (kinds.every(k => !isYao(k))) common.push(['タンヤオ', 1]);
    const suits = new Set(kinds.filter(k => k < 27).map(suit)), hasHon = kinds.some(k => k >= 27);
    if (suits.size === 1) common.push(hasHon ? ['ホンイツ', men ? 3 : 2] : ['チンイツ', men ? 6 : 5]);
    const yaoAll = kinds.every(isYao);
    const cands = [];
    const push = (yaku, fu, ym, wait, extra) => {
      if (!ym.length && !yaku.length) return;
      let han = yaku.reduce((s, y) => s + y[1], 0), list = yaku.slice();
      if (!ym.length) {
        if (o.dora) { list.push(['ドラ', o.dora]); han += o.dora; }
        if (o.red) { list.push(['赤ドラ', o.red]); han += o.red; }
        if (o.riichi && o.ura) { list.push(['裏ドラ', o.ura]); han += o.ura; }
      } else { list = ym.map(n => [n, 13]); han = 13 * ym.length; }
      const p = points(han, fu, o.dealer, o.tsumo, ym.length);
      cands.push({ yaku: list, han, fu, wait, ym: ym.length, pts: p.pts, label: p.label, ...extra });
    };
    const ymC = [];
    if (o.first && o.tsumo && !melds.length) ymC.push(o.dealer ? '天和' : '地和');
    if (kinds.every(k => k >= 27)) ymC.push('字一色');
    if (kinds.every(k => k < 27 && isYao(k))) ymC.push('清老頭');
    if (kinds.every(k => [19, 20, 21, 23, 25, 32].includes(k))) ymC.push('緑一色');
    if (!melds.length) {
      const pairs = o.conc.filter(n => n === 2).length;
      if (kinds.length === 13 && yaoAll && kinds.every(isYao) && o.conc.reduce((a, b) => a + b) === 14)
        push([], 30, [...ymC, '国士無双'], '単騎', { shape: 'kokushi', trip: 0 });
      if (pairs === 7) {
        const y = [...common, ['七対子', 2]]; if (yaoAll) y.push(['混老頭', 2]);
        push(y, 25, ymC.slice(), '単騎', { shape: 'chiitoi', trip: 0 });
      }
    }
    const isYh = k => (k >= 31 ? 1 : 0) + (k === o.rw ? 1 : 0) + (k === o.sw ? 1 : 0);
    for (const d of decompose(o.conc)) {
      if (d.sets.length + melds.length !== 4) continue;
      const spots = []; if (d.head === o.win) spots.push(-1);
      const sig = new Set();
      d.sets.forEach((s, i) => { const has = s.t === 'k' ? s.k === o.win : o.win >= s.k && o.win <= s.k + 2; const key = s.t + s.k; if (has && !sig.has(key)) { sig.add(key); spots.push(i); } });
      for (const sp of spots) {
        let wait = '単騎';
        if (sp >= 0) { const s = d.sets[sp]; if (s.t === 'k') wait = '双碰'; else { const q = o.win - s.k; wait = q === 1 ? '嵌張' : (q === 2 && s.k % 9 === 0) || (q === 0 && s.k % 9 === 6) ? '辺張' : '両面'; } }
        const sets = d.sets.map((s, i) => ({ ...s, open: s.t === 'k' && i === sp && !o.tsumo, kan: false }))
          .concat(melds.map(m => ({ t: m.t === 'chi' ? 's' : 'k', k: m.k, open: m.t !== 'ankan', kan: m.t === 'ankan' || m.t === 'minkan' })));
        const ks = sets.filter(s => s.t === 'k'), ss = sets.filter(s => s.t === 's');
        const y = common.slice(), ym = ymC.slice();
        const pinfu = men && ss.length === 4 && !isYh(d.head) && wait === '両面';
        if (pinfu) y.push(['平和', 1]);
        for (const s of ks) {
          if (s.k >= 31) y.push(['役牌 ' + HON[s.k - 27], 1]);
          if (s.k === o.rw) y.push(['場風 ' + HON[s.k - 27], 1]);
          if (s.k === o.sw) y.push(['自風 ' + HON[s.k - 27], 1]);
        }
        if (men) {
          const m = {}; for (const s of ss) m[s.k] = (m[s.k] || 0) + 1;
          const dbl = Object.values(m).reduce((a, n) => a + (n >> 1), 0);
          if (dbl === 2) y.push(['二盃口', 3]); else if (dbl === 1) y.push(['一盃口', 1]);
        }
        for (let n = 0; n < 7; n++) if ([0, 9, 18].every(b => ss.some(s => s.k === b + n))) { y.push(['三色同順', men ? 2 : 1]); break; }
        for (let n = 0; n < 9; n++) if ([0, 9, 18].every(b => ks.some(s => s.k === b + n))) { y.push(['三色同刻', 2]); break; }
        for (const b of [0, 9, 18]) if ([0, 3, 6].every(n => ss.some(s => s.k === b + n))) { y.push(['一気通貫', men ? 2 : 1]); break; }
        const outs = isYao(d.head) && sets.every(s => s.t === 'k' ? isYao(s.k) : s.k % 9 === 0 || s.k % 9 === 6);
        if (outs && ss.length) y.push(hasHon ? ['チャンタ', men ? 2 : 1] : ['ジュンチャン', men ? 3 : 2]);
        if (yaoAll) y.push(['混老頭', 2]);
        if (ks.length === 4) y.push(['トイトイ', 2]);
        const an = ks.filter(s => !s.open).length, kan = ks.filter(s => s.kan).length;
        if (an === 3) y.push(['三暗刻', 2]); if (an === 4) ym.push('四暗刻');
        if (kan === 3) y.push(['三槓子', 2]); if (kan === 4) ym.push('四槓子');
        const dr = ks.filter(s => s.k >= 31).length, wd = ks.filter(s => s.k >= 27 && s.k < 31).length;
        if (dr === 3) ym.push('大三元'); else if (dr === 2 && d.head >= 31) y.push(['小三元', 2]);
        if (wd === 4) ym.push('大四喜'); else if (wd === 3 && d.head >= 27 && d.head < 31) ym.push('小四喜');
        if (!melds.length && suits.size === 1 && !hasHon) { const b = suit(kinds[0]) * 9; if ([3, 1, 1, 1, 1, 1, 1, 1, 3].every((n, i) => o.conc[b + i] >= n)) ym.push('九蓮宝燈'); }
        let fu = 20;
        if (pinfu) fu = o.tsumo ? 20 : 30;
        else {
          if (men && !o.tsumo) fu += 10;
          if (o.tsumo) fu += 2;
          for (const s of ks) fu += (s.open ? 2 : 4) * (isYao(s.k) ? 2 : 1) * (s.kan ? 4 : 1);
          fu += isYh(d.head) * 2;
          if (wait === '嵌張' || wait === '辺張' || wait === '単騎') fu += 2;
          fu = Math.ceil(fu / 10) * 10; if (fu < 30) fu = 30;
        }
        push(y, fu, ym, wait, { shape: 'normal', trip: ks.length });
      }
    }
    if (!cands.length) return null;
    cands.sort((a, b) => b.pts - a.pts || b.han - a.han || b.fu - a.fu);
    return cands[0];
  }
  function newWall(rnd = Math.random) {
    const w = []; let id = 0;
    for (let k = 0; k < 34; k++) for (let i = 0; i < 4; i++) w.push({ id: id++, k, r: i === 0 && (k === 4 || k === 13 || k === 22) });
    for (let i = w.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0;[w[i], w[j]] = [w[j], w[i]]; }
    return w;
  }
  return { suit, num, isYao, name, nextDora, counts, shanten, useful, waits, discards, evaluate, newWall, points, HON };
})();
if (typeof module !== 'undefined') module.exports = MJ;
