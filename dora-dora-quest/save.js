// 続きのリンク: セーブを短くちぢめて URL の # のうしろに入れる。サーバーには送られない
if (typeof INFO === 'undefined' && typeof require !== 'undefined') globalThis.INFO = { url: '' };
const LINK = (() => {
  const HOME = INFO.url, V = 'S1';
  // ちぢめるときの見本。よく出る並びを先に知らせておく。変えると古いリンクが読めなくなるので、変えずに V を増やす
  const DICT = '{"v":1,"active":["hero","warrior","cleric","mage","thief","seer","jester"],"roster":{"hero":{"job":"hero","name":"アカツキ","lv":1,"exp":0,"w":null,"a":null,"c":null,"meter":0,"hp":34,"mp":8,"art":1},"warrior":{"job":"warrior","name":"ガンテツ","lv":1,"exp":0,"w":"b2","a":"a2","c":"c1","meter":0,"hp":42,"mp":4},"cleric":{"job":"cleric","name":"シロハ","lv":1,"exp":0,"w":"s2","a":"h2","c":"k1","meter":0,"hp":30,"mp":14},"mage":{"job":"mage","name":"ドラミチ","lv":1,"exp":0},"thief":{"job":"thief","name":"ナキマル","lv":1,"exp":0},"seer":{"job":"seer","name":"ミライ","lv":1,"exp":0},"jester":{"job":"jester","name":"サイコ","lv":1,"exp":0,"w":null,"a":null,"c":null,"meter":100,"hp":3},"gold":300,"items":{"cha":3,"jocha":0,"ame":1,"suzu":0,"kaze":1,"kagami":0,"ten":0,"namida":0},"bag":["b1","a1"],"flags":{"haku":1,"hatsu":1,"chun":1,"end":1,"g_kuren":1,"g_kokushi":1,"y_haku":1,"y_hatsu":1,"y_chun":1,"y_tenho":1},"opened":{"tower1:0":1,"tower1:1":1,"tower2:0":1,"tower3:0":1,"forest1:0":1,"forest1:s0":1,"forest2:0":1,"volcano1:0":1,"volcano2:0":1,"volcano3:0":1,"castle1:0":1,"castle2:0":1,"castle3:0":1},"town":"east","visited":{"east":1,"south":1,"west":1},"hints":{"kuro":1,"world":1,"battle":1,"hand":1,"after":1,"first":1,"riichi":1,"phase":1,"spring":1,"tenun":1,"lose":1,"tower2":1,"f_tower3":1,"r_quiet":1,"r_fog":1,"r_heat":1,"r_dark":1,"n_warrior":2,"n_cleric":1,"n_mage":1,"t_last":1},"time":1,"rec":{"trials":{},"tries":{},"yakuman":{},"best":{"pts":8000,"label":"満貫","yaku":["リーチ","門前清自摸和","ピンフ","タンヤオ","ドラ"]}},"art":1,"pos":["world",49,27,0]}';
  const enc = s => new TextEncoder().encode(s), W = 12, L = 5, MIN = 3, AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  const sum = a => { let h = 2166136261; for (const x of a) h = Math.imul(h ^ x, 16777619) >>> 0; return h & 0xffffff; };
  function pack(text) {
    const d = enc(DICT), t = enc(text), a = new Uint8Array(d.length + t.length); a.set(d); a.set(t, d.length); let bits = [], out = ''; const put = (v, n) => { while (n--) bits.push(v >> n & 1); };
    put(sum(t), 24); put(t.length, 16);
    for (let i = d.length; i < a.length;) {
      let best = 0, at = 0; for (let j = i - 1, e = Math.max(0, i - (1 << W)); j >= e; j--) { let n = 0; while (n < MIN + (1 << L) - 1 && i + n < a.length && a[j + n] === a[i + n]) n++; if (n > best) { best = n; at = i - j; if (n === MIN + (1 << L) - 1) break; } }
      if (best >= MIN) { put(1, 1); put(at - 1, W); put(best - MIN, L); i += best; } else { put(0, 1); put(a[i++], 8); }
    }
    while (bits.length % 6) bits.push(0); for (let i = 0; i < bits.length; i += 6) out += AZ[bits.slice(i, i + 6).reduce((x, b) => x * 2 + b, 0)]; return V + out;
  }
  function unpack(code) {
    if (code.slice(0, 2) !== V) return null; const v = [...code.slice(2)].map(c => AZ.indexOf(c)); if (v.includes(-1)) return null;
    let p = 0; const get = n => { let r = 0; while (n--) { if (p >= v.length * 6) throw 0; r = r * 2 + (v[p / 6 | 0] >> 5 - p % 6 & 1); p++; } return r; };
    try {
      const d = enc(DICT), h = get(24), len = get(16), a = new Uint8Array(d.length + len); a.set(d); let i = d.length;
      while (i < a.length) if (get(1)) { const at = get(W) + 1; let n = get(L) + MIN; if (at > i) return null; while (n-- && i < a.length) { a[i] = a[i - at]; i++; } } else a[i++] = get(8);
      const t = a.slice(d.length); return sum(t) === h ? new TextDecoder().decode(t) : null;
    } catch (e) { return null; }
  }
  const local = typeof location !== 'undefined' && /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const url = text => (local ? location.origin + location.pathname : HOME) + '#s=' + pack(text);
  const find = s => { const m = String(s).replace(/\s/g, '').match(/#s=([\w-]+)/); return m ? unpack(m[1]) : null; }; // リンクの文字から セーブを取りだす
  return { pack, unpack, url, find };
})();
if (typeof module !== 'undefined') module.exports = LINK;

// 別のファイルにすると、広告よけに ファイルごと止められて ゲームが動かなくなるので ここに置く
// アクセス解析(GoatCounter)。INFO.stat が空のとき、公開ページ以外、自動操作のブラウザでは 何も送らない。
// 送るのは ページを開いたことと 進みぐあいの名前だけ。名前やセーブの中身は送らない
const STAT = (() => {
  const KEY = 'mjrpg1a', NAMES = { start: '01 ふつうに開始', win: '02 はじめて戦闘に勝つ', b_haku: '03 白の塔の主', b_hatsu: '04 發の森の主', b_chun: '05 中の火山の主', b_tenho: '06 魔王テンホウ(クリア)', y_haku: '07 裏面の1人目', y_haru: '08 裏面クリア', rta: 'RTA 開始', rtaend: 'RTA クリア', omi: 'おみくじ 引いた', omiplay: 'おみくじから ゲームへ', omipost: 'おみくじ Xに投稿を押す', post: '共有 Xに投稿を押す', send: '共有 画像やリンクを送る' };
  const on = () => { try { return !!INFO.stat && location.hostname === new URL(INFO.url).hostname && !navigator.webdriver && window === window.parent; } catch (e) { return false; } };
  const sent = (() => { try { return new Set(JSON.parse(localStorage.getItem(KEY)) || []); } catch (e) { return new Set(); } })();
  function count(o) {
    if (!on()) return;
    try {
      const u = `https://${INFO.stat}.goatcounter.com/count?` + Object.entries({ ...o, s: screen.width, rnd: Math.random().toString(36).slice(2, 7) }).filter(x => x[1]).map(([k, v]) => k + '=' + encodeURIComponent(v)).join('&');
      if (!navigator.sendBeacon || !navigator.sendBeacon(u)) new Image().src = u;
    } catch (e) { /* 数えられなくても 遊びには関係ない */ }
  }
  // おみくじの入口(omikuji/)から来たときは、入口が控えた「どこから来たか」を使う
  const ref = () => { let r = document.referrer; try { r = sessionStorage.getItem('mjref') || r; sessionStorage.removeItem('mjref'); } catch (e) { /* 控えなし */ } return r.startsWith(location.origin) ? '' : r; };
  const view = () => count({ p: '/', t: INFO.title, r: ref(), q: location.search });
  // 1台につき1回だけ数えるので、数が そのまま「そこまで来た人数」の目安になる
  function hit(k) {
    if (!NAMES[k] || sent.has(k) || !on()) return; sent.add(k); try { localStorage.setItem(KEY, JSON.stringify([...sent])); } catch (e) { /* 保存できない環境 */ }
    count({ p: NAMES[k], t: NAMES[k], e: 'true' });
  }
  return { view, hit, on };
})();
