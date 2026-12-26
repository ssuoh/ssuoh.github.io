// アクセス解析(GoatCounter)。INFO.stat が空のとき、公開ページ以外、自動操作のブラウザでは 何も送らない。
// 送るのは ページを開いたことと 進みぐあいの名前だけ。名前やセーブの中身は送らない
const STAT = (() => {
  const KEY = 'mjrpg1a', NAMES = { start: '01 ふつうに開始', win: '02 はじめて戦闘に勝つ', b_haku: '03 白の塔の主', b_hatsu: '04 發の森の主', b_chun: '05 中の火山の主', b_tenho: '06 魔王テンホウ(クリア)', y_haku: '07 裏面の1人目', y_haru: '08 裏面クリア', rta: 'RTA 開始', rtaend: 'RTA クリア', post: '共有 Xに投稿を押す', send: '共有 画像やリンクを送る' };
  const on = () => { try { return !!INFO.stat && location.hostname === new URL(INFO.url).hostname && !navigator.webdriver && window === window.parent; } catch (e) { return false; } };
  const sent = (() => { try { return new Set(JSON.parse(localStorage.getItem(KEY)) || []); } catch (e) { return new Set(); } })();
  function count(o) {
    if (!on()) return;
    try {
      const u = `https://${INFO.stat}.goatcounter.com/count?` + Object.entries({ ...o, s: screen.width, rnd: Math.random().toString(36).slice(2, 7) }).filter(x => x[1]).map(([k, v]) => k + '=' + encodeURIComponent(v)).join('&');
      if (!navigator.sendBeacon || !navigator.sendBeacon(u)) new Image().src = u;
    } catch (e) { /* 数えられなくても 遊びには関係ない */ }
  }
  const view = () => count({ p: '/', t: INFO.title, r: document.referrer.startsWith(location.origin) ? '' : document.referrer, q: location.search });
  // 1台につき1回だけ数えるので、数が そのまま「そこまで来た人数」の目安になる
  function hit(k) {
    if (!NAMES[k] || sent.has(k) || !on()) return; sent.add(k); try { localStorage.setItem(KEY, JSON.stringify([...sent])); } catch (e) { /* 保存できない環境 */ }
    count({ p: NAMES[k], t: NAMES[k], e: 'true' });
  }
  return { view, hit, on };
})();
