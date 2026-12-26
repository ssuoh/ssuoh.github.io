// 地図: 世界は式で描き、町とダンジョンは文字の地図。人・宝箱・出現・物語のせりふもここ
const MAPS = (() => {
  // # 壁  . 床  < 前へ(入口)  > 奥へ  C 宝箱  B ボス  o 泉  P 柱  w 水・溶岩  r じゅうたん  R 屋根 W 壁  I 宿 S 武具 T 道具 G 仲間
  const RAW = {
    east: { name: '東の都', th: 'town', bgm: 'town', town: 1, tier: 1, at: 'east', rows: `
#################
#RRRRR.....RRRRR#
#RRRRR..F..RRRRR#
#WWIWW.....WWSWW#
#...=...o....=..#
#...==========..#
#.F.....=.....F.#
#RRRRR..=..RRRRR#
#RRRRR..=..RRRRR#
#WWTWW..=..WWGWW#
#...=...=....=..#
#...==========..#
#F......=......F#
#..#....=....#..#
########=########`, npcs: [
      { x: 9, y: 4, d: 0, look: 'king', say: f => f.end ? [f.saint ? '東の王「魔王をすくい、雀聖とまで よばれるとは。都の ほこりじゃ」' : '東の王「そなたらの名は 牌に刻まれ 永く語りつがれよう」', '「北の里からも 便りがとどいたぞ。ペイという老人が、毎日 楽しそうに 打っておるそうじゃ」'] : f.chun ? ['東の王「3つの宝珠がそろったか! 中の火山の北に 光の橋がかかったはず。', '魔王テンホウは 3つの姿を持つという。まずは 振り込まぬことじゃ」', ...(f.saint ? ['「おお、そなた「雀聖」に なったのか。これは 心強い!」'] : [])] : f.haku ? ['東の王「白の守り主が 正気にもどったか! 見事じゃ。', '川の番兵には 話を通しておいた。橋をわたり 南の港へ向かうがよい。', '……北にも かつて 里があった。あの夜、闇にのまれて 消えてしもうた。そこに 今は 魔王城が 立っておる」'] : ['東の王「よくぞ来た。魔王テンホウが 白・發・中の宝珠をうばい、宝珠の守り主たちを あやつっておる。', 'まずは 都の南にある「白の塔」へ。守り主ハクオウの 目を さまさせてくれ。', 'レベル4か5は ほしいところじゃ。外にいる魔物で 腕をみがくとよい」'] },
      { x: 2, y: 6, d: 0, look: 'girl', say: () => ['「敵の頭の上に出る 条件を見た?', '条件を満たしてあがると ダメージが1.6倍。満たさないと 3分の1くらいになっちゃうの」'] },
      { x: 13, y: 12, d: 2, look: 'man', say: () => ['「ロンは 振り込んだ敵1体に、ツモは 敵全員に当たる。', '敵が多いときは ツモを狙うのも手だな」'] },
      { x: 6, y: 13, d: 3, look: 'old', say: () => ['「リーチした敵が 前に捨てた牌は「現物」といってな、ぜったいに当たらん。', '青い印の牌がそれじゃ。困ったら 青を切るんじゃよ」'] },
      { x: 10, y: 6, d: 0, look: 'kid', say: () => ['「運が高いとね、配牌もツモも よくなるんだって! お守りって すごいんだね」', '「都の北の道の先に 名人の館があるよ。むずかしい役であがると 名前をのこせるんだって!」'] }] },
    south: { name: '南の港', th: 'town', bgm: 'town', town: 1, tier: 2, at: 'south', rows: `
########=########
#RRRRR..=..RRRRR#
#RRRRR..=..RRRRR#
#WWIWW..=..WWSWW#
#...=...=....=..#
#...==========..#
#.F.....=...F...#
#RRRRR..=..RRRRR#
#RRRRR..=..RRRRR#
#WWTWW..=..WWGWW#
#...=========...#
#.F....,,,bb,,..#
#,,,,,,,,,bb,,,,#
#~~~~~~~~~bb~~~~#
#~~~~~~~~~bb~~~~#
#################`, npcs: [
      { x: 6, y: 5, d: 0, look: 'man', say: f => f.hatsu ? ['「森のいばらが ほどけたって? 西の砦と また商売ができるよ!」'] : ['「西へ行く道は 發の森のいばらで ふさがれてる。', '森の奥の 守り主が、魔王に あやつられて 道をとざしたらしい。レベル8くらいで 挑むといい」'] },
      { x: 10, y: 14, d: 1, look: 'old', say: () => ['「わしの若いころは 役牌を鳴いて ばんばんあがったもんじゃ。', '白・發・中と 東、それに自分の風。3枚そろえば それだけで役になるぞい」', '「北の里には ペイという若者がおってな。だれより 牌を愛しておったが、いつも ひどい配牌で……。今ごろ どうしておるかのう」'] },
      { x: 13, y: 6, d: 0, look: 'woman', say: () => ['「打ち手は 1局ごとに代えられます。', 'メーターが満タンの人や、条件に向いた人を 選ぶといいですよ」', '「發の森は 霧が深くて 運が半分になるそうです。\n占い師の仲間か、武具屋の「霧はらいの灯」が あると安心ですね」'] },
      { x: 3, y: 12, d: 0, look: 'girl', say: () => ['「フリテンガニは 振り込まずに局を終えるだけで ダメージが入るの。', 'むりに あがらなくても いいのよ」'] }] },
    west: { name: '西の砦', th: 'town', bgm: 'town', town: 1, tier: 3, at: 'west', rows: `
#################
#RRRRR.....RRRRR#
#RRRRR.....RRRRR#
#WWIWW.....WWSWW#
#...=...o....=..#
#...==========..#
#.......=.......#
#RRRRR..=..RRRRR#
#RRRRR..=..RRRRR#
#WWTWW..=..WWGWW#
#...=...=....=..#
#...==========..#
#.......=.......#
########=########`, npcs: [
      { x: 9, y: 6, d: 2, look: 'guard', say: f => f.chun ? ['隊長「炎竜をたおしたのか! あとは 北の魔王城だけだな。', 'ここで 買えるだけの装備を そろえておけよ」'] : ['隊長「砦の東に見えるのが 中の火山だ。守り主の炎竜チュンロンが、魔王に あやつられて 暴れている。', 'やつは 戦いのたびに ドラをふやす。レベル12は ほしい。', '3つの宝珠がそろえば 火山の北に 魔王城への橋がかかるはずだ」'] },
      { x: 3, y: 6, d: 0, look: 'guard', say: () => ['「3翻や満貫が条件の敵には ドラが頼りだ。', '魔法使いの ドラ流星や、戦士の 豪腕うちが よく効くぞ」', '「それと 火山は 熱気で じわじわHPがへる。\n魔法使いを つれて行くか、「氷の首かざり」を 着けて行け」'] },
      { x: 13, y: 12, d: 0, look: 'woman', say: () => ['「宿では 仲間の入れかえも できますよ。待っている仲間も いっしょに成長します」'] },
      { x: 5, y: 12, d: 3, look: 'man', say: () => ['「占い師は 敵の条件を 選びなおせる。ボスにも効くって話だ」'] }] },
    tower1: { name: '白の塔 1階', th: 'tower', bgm: 'dungeon', at: 'tower', mobs: ['tower', 3], next: 'tower2', chests: [['item', 'cha', 2], ['gear', 'a2'], ['gold', 180]], rule: 'quiet', spots: [[13, 13, 'warrior', ['gear', 'h2']]], rows: `
###############
#C..#.....#..>#
#...#..P..#...#
##.##.....##.##
#.............#
#..P..###..P..#
#.....#C#.....#
#.....#.#.....#
#..P.......P..#
##.##.....##.##
#...#..P..#...#
#...#.....#..C#
#...###.###...#
#......<......#
###############` },
    tower2: { name: '白の塔 2階', th: 'tower', bgm: 'dungeon', at: 'tower', mobs: ['tower', 2], prev: 'tower1', next: 'tower3', chests: [['gear', 'c1'], ['item', 'suzu', 1], ['gear', 'b2']], rule: 'quiet', spots: [[13, 13, 'thief', ['gear', 'c2']]], rows: `
###############
#>....#...#..C#
#.###.#.#.#.#.#
#.#...#.#...#.#
#.#.###.#####.#
#.#.....#.....#
#.#####.#.###.#
#.....#...#C#.#
#.###.###.#.#.#
#.#C#.....#...#
#.#.#######.###
#.#...........#
#.###########.#
#............<#
###############` },
    tower3: { name: '白の塔 最上階', th: 'tower', bgm: 'dungeon', at: 'tower', prev: 'tower2', boss: 'b_haku', flag: 'haku', chests: [['item', 'ame', 1], ['gear', 's2']], rule: 'quiet', rows: `
###############
##P.........P##
#......r......#
#..P...B...P..#
#......r......#
#..P...r...P..#
#......r......#
#..P...r...P..#
#C.....r.....C#
#..P.o.r...P..#
##.....<.....##
###############` },
    forest1: { name: '發の森', th: 'forest', bgm: 'dungeon', at: 'wood', mobs: ['forest', 5], next: 'forest2', chests: [['gear', 'b3'], ['item', 'jocha', 2], ['gear', 's3'], ['gold', 900]], rule: 'fog', spots: [[16, 17, 'seer', ['item', 'kagami', 1]]], rows: `
###################
#>..#....#...#...C#
#...#.##.#.#.#.##.#
##.##.#..#.#...#..#
#.....#.##.#####.##
#.###.#..#.....#..#
#.#C#.##.#####.##.#
#.#.#..#.......#..#
#.#.##.#####.###.##
#....#.....#.....w#
####.###.#.#####.w#
#C...#...#.....#.w#
#.####.#######.#..#
#......#.....#.##.#
#.##.###.www.#..#.#
#..#.....www.##.#.#
##.#####.....#..#.#
#C.......#.<...#..#
###################` },
    forest2: { name: '發の森 奥', th: 'forest', bgm: 'dungeon', at: 'wood', prev: 'forest1', boss: 'b_hatsu', flag: 'hatsu', guard: ['g_kuren', 's5'], chests: [['item', 'ame', 2], ['item', 'suzu', 1]], rule: 'fog', spots: [[2, 7, 'jester', ['item', 'ame', 3]]], rows: `
#################
######.....######
####....B....####
###...........###
##..##.....##..##
##.###.....###.##
##.C##.....##C.##
##.####...####.##
##......o......##
###....w.w....###
####...w.w...####
#####.......#####
#######.<.#######
#################` },
    volcano1: { name: '中の火山 ふもと', th: 'volcano', bgm: 'dungeon', at: 'volcano', mobs: ['volcano', 3], next: 'volcano2', chests: [['item', 'jocha', 2], ['gold', 1800], ['item', 'ame', 2], ['gear', 'a4']], rule: 'heat', rows: `
#################
#C..#....w.....>#
#...#.##.w.###..#
##.##.#..w.#C#.##
#.....#.ww.#.#..#
#.###.#.w..#.##.#
#.#...#.w.##....#
#.#.###.w.#..##.#
#.#.#C..w.#.###.#
#.#.#####.#.#...#
#...ww....#.#.###
###.www.###.#...#
#...ww....#.###.#
#.#####.#.#.....#
#.....#.#.#####.#
#C###...#...<...#
#################` },
    volcano2: { name: '中の火山 溶岩洞', th: 'volcano', bgm: 'dungeon', at: 'volcano', mobs: ['volcano', 3], prev: 'volcano1', next: 'volcano3', chests: [['gear', 'k4'], ['gear', 'h4'], ['item', 'suzu', 2]], rule: 'heat', spots: [[15, 11, 'mage', ['item', 'ten', 1]]], rows: `
#################
#<..#C..ww...#.>#
#...#...ww.#.#..#
##.###.###.#.##.#
#......w...#..#.#
#.####.w.####.#.#
#.#C.#.w.#....#.#
#.#..#.w.#.####.#
#.##.#.w.#......#
#....#...#.####.#
####.#####.#ww#.#
#C.........#ww#.#
#################` },
    volcano3: { name: '中の火山 火口', th: 'volcano', bgm: 'dungeon', at: 'volcano', prev: 'volcano2', boss: 'b_chun', flag: 'chun', guard: ['g_kokushi', 'b5'], chests: [['gear', 'b4'], ['gear', 's4']], rule: 'heat', rows: `
#################
#www.........www#
#ww...........ww#
#w......B......w#
#......w.w......#
#..ww...r...ww..#
#..ww...r...ww..#
#C......r......C#
####....r....####
#ww..o..r.....ww#
#www....<....www#
#################` },
    castle1: { name: '魔王城 1階', th: 'castle', bgm: 'castle', at: 'castle', mobs: ['castle', 3], next: 'castle2', npcs: [{ x: 6, y: 12, d: 0, look: 'old', fn: 'dream', say: f => f.end ? ['「里に ほんとうの朝が 来た。ありがとうよ、旅の人」', '「ペイの やつ、きょうも 広場で 言うておるよ。\n『もう1局 打とう』とな」'] : ['すきとおった老人が 立っている。', '「ここは 北の里の 広場じゃった。ペイは ここで 負けては 笑われておった。', 'わしらは だれひとり「もう1局 打とう」と 言うてやらなんだ。……あの子を たのむ」'] }], chests: [['item', 'jocha', 3], ['gold', 2500], ['item', 'ame', 3], ['item', 'suzu', 2]], rule: 'dark', spots: [[15, 13, 'cleric', ['item', 'namida', 1]]], rows: `
#################
#C..#...>...#..C#
#...#..P.P..#...#
#...###...###...#
##.##.......##.##
#......P.P......#
#.####.....####.#
#.#...........#.#
#.#.##P...P##.#.#
#...#C#...#C#...#
###.#.#...#.#.###
#...#.......#...#
#.P....P.P....P.#
#.......<.......#
#################` },
    castle2: { name: '魔王城 2階', th: 'castle', bgm: 'castle', at: 'castle', mobs: ['castle', 3], prev: 'castle1', next: 'castle3', chests: [['item', 'ame', 2], ['item', 'jocha', 3], ['item', 'ame', 2], ['item', 'suzu', 2]], rule: 'dark', rows: `
#################
#<....#...#....C#
#.###.#.#.#.###.#
#.#...#.#.#.#...#
#.#.###.#.#.#.###
#.#.#C..#...#...#
#.#.#####.#####.#
#.#.......#.....#
#.#######.#.###.#
#.....#...#.#C#.#
#####.#.###.#.#.#
#C..#.#.....#...#
#.#.#.#######.###
#.#...........>.#
#################` },
    castle3: { name: '魔王城 玉座の間', th: 'castle', bgm: 'castle', at: 'castle', prev: 'castle2', boss: 'b_tenho', flag: 'end', chests: [['item', 'jocha', 3], ['item', 'suzu', 2]], rule: 'dark', rows: `
#################
##P...........P##
#......rrr......#
#..P...rBr...P..#
#......rrr......#
#..P....r....P..#
#.......r.......#
#..P....r....P..#
#C......r......C#
#..P.o..r....P..#
##......<......##
#################` },
  };
  // 裏面「夜の卓」: 主が道をふさぎ、たおすと奥へ進める。町へはもどらず そのまま続く
  const N1 = (name, boss, rule, prev, next, chests, rows) => ({ name: '夜の卓 ' + name, th: 'night', bgm: 'night', at: 'castle', mobs: next && ['night', 2], prev, next, boss, flag: boss, rule, chests, rows });
  Object.assign(RAW, {
    y1: N1('東の席', 'y_haku', 'quiet', null, 'y2', [['item', 'jocha', 3], ['item', 'ame', 3]], `
###############
#......>......#
#..P.......P..#
#######B#######
#..P...r...P..#
#C.....r.....C#
#..o...r...P..#
####...r...####
#......r......#
#.##.##r##.##.#
#.#....r....#.#
#.#.##.r.##.#.#
#...#..r..#...#
#......<......#
###############`),
    y2: N1('南の席', 'y_hatsu', 'fog', 'y1', 'y3', [['item', 'kagami', 1], ['item', 'suzu', 2]], `
###############
#>...........C#
#.###########.#
#......B......#
#######r#######
#..P...r...P..#
#..o...r......#
#.####.r.####.#
#.#....r....#.#
#.#.##.r.##.#.#
#...#C.r..#...#
####.##r##.####
#......r......#
#..P...<...P..#
###############`),
    y3: N1('西の席', 'y_chun', 'heat', 'y2', 'y4', [['item', 'ten', 1], ['item', 'jocha', 4]], `
###############
#......>......#
#.w.........w.#
#.ww.......ww.#
#######B#######
#..P...r...P..#
#.o....r....C.#
#.ww...r...ww.#
#.www..r..www.#
#......r......#
###.##.r.##.###
#C..#..r..#...#
#.#....r....#.#
#......<......#
###############`),
    y4: N1('北の席', 'y_tenho', 'dark', 'y3', 'y5', [['item', 'namida', 1], ['item', 'ame', 4], ['item', 'suzu', 3]], `
###############
#......>......#
#..P.......P..#
#######B#######
#..P..rrr..P..#
#.o....r....C.#
#..P...r...P..#
#.####.r.####.#
#.#C...r....#.#
#.#.##.r.##.#.#
#.#.#..r..#...#
#...#..r..###.#
#.###..r..#C..#
#......<......#
###############`),
    y5: N1('まんなかの席', 'y_haru', 'even', 'y4', null, [], `
###############
#.............#
#..P.......P..#
#.....rrr.....#
#.....rBr.....#
#.....rrr.....#
#..P...r...P..#
#......r......#
#.o....r......#
#......<......#
###############`),
  });
  // 名人の館: 進めなくても物語は終わる、腕だめしの場所。H は試練の石像(左上から DATA.TRIALS の順)
  RAW.hall = { name: '名人の館', th: 'hall', bgm: 'town', at: 'hall', chests: [], npcs: [{ x: 7, y: 9, d: 0, look: 'king', fn: 'record' }], rows: `
###############
#P..P.....P..P#
#......r......#
#.H.H..H..H.H.#
#......r......#
#......r......#
#.H.H..r..H.H.#
#......H......#
#..P.......P..#
#......r......#
#.o....r......#
###P...r...P###
######.<.######
###############` };
  // ---- 世界: 卓のように東南西北、中央に火山
  const N = 58, C = 29, RAD = 20, rad = d => d * Math.PI / 180, pos = (d, r = RAD) => [Math.round(C + r * Math.cos(rad(d))), Math.round(C + r * Math.sin(rad(d)))];
  const PLACE = { east: pos(-6), tower: pos(38), south: pos(90), wood: pos(134), west: pos(180), volcano: [C, C], castle: [C, 8], hall: pos(-20) };
  const PLACES = {
    east: { to: 'east', mark: 'town', name: '東の都' }, tower: { to: 'tower1', mark: 'tower', name: '白の塔' }, south: { to: 'south', mark: 'port', name: '南の港' }, wood: { to: 'forest1', mark: 'wood', name: '發の森' },
    west: { to: 'west', mark: 'fort', name: '西の砦' }, volcano: { to: 'volcano1', mark: 'volcano', name: '中の火山' }, castle: { to: 'castle1', mark: 'castle', name: '魔王城' }, hall: { to: 'hall', mark: 'hall', name: '名人の館' },
  };
  const h2 = (x, y) => { let n = (x * 374761393 + y * 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967295; };
  const noise = (x, y, s) => { const a = x / s, b = y / s, i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, m = (p, q, t) => p + (q - p) * t * t * (3 - 2 * t); return m(m(h2(i, j), h2(i + 1, j), u), m(h2(i, j + 1), h2(i + 1, j + 1), u), v); };
  let base = null; const GATE = {};
  function world(flags) {
    if (!base) {
      const g = []; for (let y = 0; y < N; y++) { g.push([]); for (let x = 0; x < N; x++) {
        const dx = x - C, dy = y - C, r = Math.hypot(dx, dy), n = noise(x, y, 5) * 4 - 2; let a = Math.atan2(dy, dx) * 180 / Math.PI; if (a < -90) a += 360; let c = '~', e = 9;
        if (a > -30 && a < 205) e = Math.min(r - 13.5 + n * .5, 26 - r + n * .6, (a + 30) * r / 57, (205 - a) * r / 57);
        else e = -1;
        e = Math.max(e, 8.6 - r + n * .5, 6 - Math.hypot(dx, y - 8) + n * .4);
        if (e > 0) { c = e < 1 ? ',' : '.'; const f = noise(x + 40, y + 9, 4), m = noise(x + 90, y + 70, 5); if (c === '.') { if (m > .68) c = '^'; else if (f > .6) c = 'f'; else if (h2(x, y) > .965) c = 'F'; } }
        if (Math.abs(a - 62) * r / 57 < 1.3 && r > 12) c = '~';                       // 東と南を分ける川
        if (Math.abs(a - 156) * r / 57 < 1.1 && r > 12 && c !== '~') c = '^';          // 森と砦を分ける山
        g[y].push(c);
      } }
      const road = (x, y, c = '=') => { g[y][x] = c; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) if (g[y + j][x + i] === '^') { const a = Math.atan2(y + j - C, x + i - C) * 180 / Math.PI; if (Math.abs(a - 156) > 4.5) g[y + j][x + i] = '.'; } };
      let [px, py] = PLACE.east; road(px, py);
      for (let d = -6; d <= 180; d += .5) { const [x, y] = pos(d); while (px !== x || py !== y) { if (px !== x) px += Math.sign(x - px); else py += Math.sign(y - py); road(px, py, g[py][px] === '~' ? 'b' : '='); } }
      for (let d = -6; d >= -20; d -= .5) { const [x, y] = pos(d); if (g[y][x] !== '=') road(x, y); if (px !== x && py !== y && d < -6) road(px, y); px = x; py = y; }
      for (let x = C - RAD; x <= C; x++) road(x, C, g[C][x] === '~' ? 'b' : '=');
      for (let y = 8; y <= C; y++) road(C, y, g[y][C] === '~' ? 'B' : '=');
      const br = []; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (g[y][x] === 'b' && x > C && y > C) br.push([x, y]);
      GATE.guard = br[0];
      for (let d = 150; d < 162; d += .5) { const [x, y] = pos(d); if (Math.abs(d - 156) < .3 && !GATE.thorn) GATE.thorn = [x, y]; }
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (g[y][x] === '=' && Math.abs(Math.atan2(y - C, x - C) * 180 / Math.PI - 156) * RAD / 57 < 1.2 && Math.hypot(x - C, y - C) > 13) g[y][x] = 'x';
      base = g;
    }
    const g = base.map(r => r.slice());
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { if (g[y][x] === 'B') g[y][x] = flags.haku && flags.hatsu && flags.chun ? 'b' : '~'; if (g[y][x] === 'x' && flags.hatsu) g[y][x] = '='; }
    const npcs = flags.haku ? [] : [{ x: GATE.guard[0], y: GATE.guard[1], d: 1, look: 'guard', say: () => ['番兵「この先は あぶない。王さまの ゆるしがなければ 通せないぞ。', '白の塔の 宝珠を取りもどせば、王さまも みとめてくださるだろう」'] }];
    return { id: 'world', name: '', th: 'field', bgm: 'field', g, w: N, h: N, npcs, chests: [], mobs: null };
  }
  function get(id, flags = {}) {
    if (id === 'world') return world(flags);
    const m = RAW[id], g = m.rows.trim().split('\n').map(r => [...r]), at = {}; const stones = [], chests = []; let bossAt = null;
    g.forEach((r, y) => r.forEach((c, x) => { if ('<>'.includes(c)) at[c] = [x, y]; if (c === 'C') chests.push({ x, y, key: id + ':' + chests.length, loot: m.chests[chests.length] }); if (c === 'H') stones.push([x, y]); if (c === 'B') { bossAt = [x, y]; r[x] = m.th === 'forest' || m.th === 'volcano' ? '.' : 'r'; } }));
    const spots = (m.spots || []).map(([x, y, job, loot], i) => { g[y][x] = 'Q'; return { x, y, job, loot, key: id + ':s' + i }; });
    let gate = null; if (m.town) g.forEach((r, y) => r.forEach((c, x) => { if (c === '=' && (y === 0 || y === g.length - 1)) gate = [x, y]; }));
    return { ...m, id, g, w: g[0].length, h: g.length, npcs: m.npcs || [], chests, spots, stones, stairs: at, bossAt, gate };
  }
  const SOLID = new Set([...'~^#RWPwx']);
  const region = (x, y) => { let a = Math.atan2(y - C, x - C) * 180 / Math.PI, r = Math.hypot(x - C, y - C); if (y < 15 && Math.abs(x - C) < 9) return 'castle'; if (r < 11) return 'volcano'; if (a < -90) a += 360; return a < 62 ? 'east' : a < 156 ? 'south' : 'west'; };
  return { get, RAW, PLACE, PLACES, SOLID, region, N, GATE };
})();
if (typeof module !== 'undefined') module.exports = MAPS;
