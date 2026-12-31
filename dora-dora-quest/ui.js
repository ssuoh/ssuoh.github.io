// 画面の部品: 会話の窓、選ぶ窓、牌の表示
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const UI = (() => {
  const layer = $('#layer'); let depth = 0;
  const open = (cls, html) => { const d = document.createElement('div'); d.className = 'shade ' + cls; d.innerHTML = html; layer.append(d); depth++; return d; };
  const shut = d => { d.remove(); depth--; };
  const keys = []; // いちばん上の窓だけがキー操作を受ける
  addEventListener('keydown', e => { if (e.target.matches('input,textarea') || !keys.length) return; const k = keys[keys.length - 1]; if (k(e.key)) { e.preventDefault(); e.stopPropagation(); } }, true);
  const isOk = k => ['Enter', ' ', 'z', 'Z'].includes(k), isNo = k => ['Escape', 'x', 'X'].includes(k);
  // 会話: 1行ずつ、触ると進む
  async function say(lines, o = {}) {
    for (const l of [].concat(lines)) { // 顔を出すときは { t: せりふ, img: 絵 }
      const t = l.t || l, img = l.img;
      const d = open('clear', `<div class="win msg${img ? ' face' : ''}">${img ? `<img src="${img}" alt="">` : ''}<div>${esc(t)}</div></div>`);
      await new Promise(r => { let done = false; const go = () => { if (done) return; done = true; SND.fx('tap'); keys.pop(); shut(d); r(); }; const at = performance.now(); d.onclick = () => performance.now() - at > 160 && go(); keys.push(k => { if (isOk(k) && performance.now() - at > 160) go(); return true; }); if (o.auto) setTimeout(go, o.auto); });
    }
  }
  // 選ぶ窓: 番号か -1 を返す
  function pick(title, items, o = {}) {
    return new Promise(r => {
      const d = open(o.mid === false ? '' : 'mid', `<div class="win"${o.wide ? ' style="max-width:720px"' : ''}>${title ? `<h2>${esc(title)}</h2>` : ''}${o.html || ''}<div class="list">${items.map((i, n) => `<button data-i="${n}"${i.dis ? ' disabled' : ''}>${i.img ? `<img class="ic" src="${i.img}" alt="">` : ''}<span>${esc(i.label)}${i.sub ? `<span class="sub">${esc(i.sub)}</span>` : ''}</span>${i.r != null ? `<span class="r">${esc(i.r)}</span>` : ''}</button>`).join('')}</div>${o.must ? '' : `<button class="btn close" data-i="-1">${o.close || 'もどる'}</button>`}</div>`);
      const end = i => { SND.fx(i < 0 ? 'tap' : 'ok'); keys.pop(); shut(d); r(i); };
      d.onclick = e => { const b = e.target.closest('[data-i]'); if (b && !b.disabled) end(+b.dataset.i); };
      keys.push(k => { const bs = [...d.querySelectorAll('button:not([disabled])')], i = bs.indexOf(document.activeElement); if (k === 'ArrowDown' || k === 'ArrowRight') { bs[(i + 1) % bs.length]?.focus(); return true; } if (k === 'ArrowUp' || k === 'ArrowLeft') { bs[(i - 1 + bs.length) % bs.length]?.focus(); return true; } if (isNo(k) && !o.must) { end(-1); return true; } if (isOk(k)) { if (i >= 0) bs[i].click(); else if (!items.length) end(-1); return true; } return false; });
      if (o.init) o.init(d, end);
    });
  }
  const info = (title, html, o = {}) => pick(title, [], { html, close: 'とじる', wide: 1, ...o });
  // 入力の窓
  function ask(title, html, id, okLabel = '決定') {
    return new Promise(r => {
      const d = open('mid', `<div class="win"><h2>${esc(title)}</h2>${html}<div class="list" style="margin-top:10px"><button data-ok>${okLabel}</button></div><button class="btn close">もどる</button></div>`);
      keys.push(() => false); const end = v => { keys.pop(); shut(d); r(v); };
      d.querySelector('[data-ok]').onclick = () => end(d.querySelector('#' + id).value); d.querySelector('.close').onclick = () => end(null);
      d.querySelector('#' + id).onkeydown = e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT' && !e.isComposing) end(e.target.value); };
    });
  }
  // 牌
  const cls = t => (t.r ? 'r' : 'k') + t.k;
  const tile = (t, c = '', tag = 'span', at = '') => `<${tag} class="tile ${cls(t)} ${c}" ${at} ${tag === 'button' ? `aria-label="${t.r ? '赤' : ''}${MJ.name(t.k)}"` : `title="${MJ.name(t.k)}"`}></${tag}>`;
  { const css = document.createElement('style'); let s = ''; for (let k = 0; k < 34; k++) s += `.k${k}{background-image:url(${SPR.tileFace(k)})}`; for (const k of [4, 13, 22]) s += `.r${k}{background-image:url(${SPR.tileFace(k, true)})}`; css.textContent = s; document.head.append(css); }
  // 牌を1枚選ぶ
  function pickTile(title, groups, o = {}) {
    return new Promise(r => {
      const d = open('mid', `<div class="win"><h2>${esc(title)}</h2>${groups.map(g => `${g.name ? `<p>${esc(g.name)}</p>` : ''}<div class="picks" style="margin-bottom:12px">${g.tiles.map(x => tile(x.t, (x.off ? 'dim ' : '') + (x.dora ? 'dora' : ''), 'button', `data-v="${x.v}" ${x.off ? 'disabled' : ''}`)).join('')}</div>`).join('')}${o.must ? '' : '<button class="btn close" data-v="">もどる</button>'}</div>`);
      const end = v => { SND.fx('tap'); keys.pop(); shut(d); r(v); }; keys.push(k => { if (isNo(k) && !o.must) { end(null); return true; } return false; });
      d.onclick = e => { const b = e.target.closest('[data-v]'); if (b && !b.disabled) end(b.dataset.v || null); };
    });
  }
  // 記録の1枚絵の台紙と、画像・コピーの部品
  function board(h = 960) {
    const c = document.createElement('canvas'), W = c.width = 720, H = c.height = h, q = c.getContext('2d'); q.imageSmoothingEnabled = false; const F = '"DotGothic16",sans-serif';
    const T = (s, x, y, z, col = '#fbf3dc', al = 'left') => { q.font = `${z}px ${F}`; q.fillStyle = col; q.textAlign = al; q.textBaseline = 'middle'; q.fillText(s, x, y, al === 'center' ? W - 90 : W - x - 40); };
    q.fillStyle = '#123f2d'; q.fillRect(0, 0, W, H); q.fillStyle = '#17523b'; for (let y = 0; y < H; y += 24) for (let x = y / 24 % 2 * 24; x < W; x += 48) q.fillRect(x, y, 24, 24); q.fillStyle = '#0e3324ee'; q.fillRect(30, 30, W - 60, H - 60); q.strokeStyle = '#f0c040'; q.lineWidth = 6; q.strokeRect(24, 24, W - 48, H - 48); q.lineWidth = 2; q.strokeRect(36, 36, W - 72, H - 72);
    return { c, q, W, H, T, F };
  }
  // 公開ページのQRコード(29×29、1行ずつ16進)。INFO.url を変えたら作り直す
  const QR = '1fde1f7f 10531441 1745c65d 1757fe5d 174e325d 104b0e41 1fd5557f 1b0e00 16ed4c4b f9156f1 1eea1d56 10018071 1ec888c 7ade247 fe74fa7 b8261f2 1bd5449a a2252e 15d3ec24 63ee9e4 87dcdfc 1c151f 1fd85b5a 1052e519 17470df7 1755b199 17599425 104eb3ea 1fd007aa'.split(' ').map(x => parseInt(x, 16));
  const qr = (q, x, y, z) => { q.fillStyle = '#fffdf4'; q.fillRect(x, y, 37 * z, 37 * z); q.fillStyle = '#10141c'; QR.forEach((r, j) => { for (let i = 0; i < 29; i++) if (r >> 28 - i & 1) q.fillRect(x + (i + 4) * z, y + (j + 4) * z, z, z); }); };
  // 1枚絵の下に入れる「遊んでみる」の帯
  function invite({ q, W, H, T }) {
    const y = H - 224, x = 66; q.fillStyle = '#fffdf4'; q.fillRect(50, y, W - 100, 170); qr(q, x, y + 11, 4);
    T('麻雀で魔王を倒すRPG', x + 164, y + 42, 36, '#8a1f18'); T('無料・スマホですぐ遊べる', x + 164, y + 87, 28, '#1c2430'); T(INFO.url.replace(/^https:\/\/|\/$/g, ''), x + 164, y + 132, 21, '#4a5260');
  }
  // 画像を そのまま送れる端末なら 送る関数を返す
  function sender(url, name, text) {
    const file = new File([Uint8Array.from(atob(url.split(',')[1]), k => k.charCodeAt(0))], name, { type: 'image/png' }); try { if (!navigator.canShare || !navigator.canShare({ files: [file] })) return null; } catch (e) { return null; }
    return async say => { try { await navigator.share({ files: [file], text }); STAT.hit('send'); } catch (x) { if (x.name !== 'AbortError') say('ここでは 共有を開けません。上の絵を 長押しして保存してください。'); } };
  }
  // Xの投稿画面を、文章とリンクとハッシュタグが入った状態で開く(画像は付けられないので、リンクの紹介画像が出る)
  const X = { label: 'Xに 投稿する', sub: '文章とリンクが 入った状態で開く' };
  const toX = (text, url = INFO.url) => STAT.hit('post') || window.open('https://x.com/intent/tweet?' + Object.entries({ text: text + '\n', url, hashtags: INFO.tag }).map(([k, v]) => k + '=' + encodeURIComponent(v)).join('&'), '_blank', 'noopener');
  const on = (b, f) => b.addEventListener('click', e => { e.stopPropagation(); f(b); });
  const cardImg = (url, alt) => `<p>絵を 長押しすると、保存や共有ができます。</p><img class="cardimg" src="${url}" alt="${alt}">`;
  // t.dataset.copy があれば、見えている文字の代わりに それをコピーする
  const copier = (b, t, say) => { t.onfocus = () => t.select(); b.addEventListener('click', async e => { e.stopPropagation(); let ok = false; const s = t.dataset.copy || t.value; try { await navigator.clipboard.writeText(s); ok = true; } catch (x) { t.value = s; t.hidden = false; t.focus(); t.select(); t.setSelectionRange(0, t.value.length); try { ok = document.execCommand('copy'); } catch (y) { /* 手で選んでもらう */ } } say(ok ? 'コピーしました。' : 'コピーできませんでした。上の文字を長押しして 全選択してください。'); }); };
  const bar = (v, m, c = '') => `<div class="bar ${c} ${!c && v / m < .3 ? 'low' : ''}"><i style="width:${Math.max(0, Math.min(100, v / m * 100))}%"></i></div>`;
  async function fade(fn) { const f = $('#fade'); f.classList.add('on'); await sleep(230); await fn(); f.classList.remove('on'); await sleep(120); }
  // 思わぬ不具合のとき、だまって止まらない
  let told = false; const oops = () => { if (told) return; told = true; const d = document.createElement('div'); d.className = 'oops'; d.innerHTML = '<span>不具合が起きました。動かないときは 読みこみ直してください。最後のセーブから続けられます。</span><button>読みこみ直す</button><button>とじる</button>'; const b = d.querySelectorAll('button'); b[0].onclick = () => location.reload(); b[1].onclick = () => { d.remove(); told = false; }; $('#app').append(d); };
  addEventListener('error', e => { if (e.error) oops(); }); addEventListener('unhandledrejection', oops);
  return { say, pick, info, ask, tile, pickTile, board, qr, invite, sender, X, toX, on, cardImg, copier, bar, fade, open, shut, keys, isOk, isNo, busy: () => depth > 0 };
})();
