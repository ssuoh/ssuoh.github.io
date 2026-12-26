// ゲームのデータ: 条件・職業・魔法・道具・装備・敵・出現表
// 題名と公開先。変えるときは ここと index.html の<title>、manifest.webmanifest を直す
const INFO = { title: 'ドラドラクエスト', url: 'https://ssuoh.github.io/dora-dora-quest/', tag: 'ドラドラクエスト', stat: 'doradora' }; // stat: GoatCounter の Account name。空なら アクセス解析をしない
const DATA = (() => {
  const hasYaku = (x, f) => x.res.ym > 0 || x.res.yaku.some(y => f(y[0]));
  // kind: 'win' はあがりの内容で判定、'end' は局の終わりに判定して固定ダメージ
  const CONDS = {
    win: { name: 'あがる', desc: 'どんな手でもあがればよい', kind: 'win', test: () => true },
    riichi: { name: 'リーチしてあがる', desc: 'リーチをかけてあがる', kind: 'win', test: x => x.riichi },
    tsumo: { name: 'ツモであがる', desc: '自分で引いてあがる', kind: 'win', test: x => x.tsumo },
    ron: { name: 'ロンであがる', desc: '敵の捨て牌であがる', kind: 'win', test: x => !x.tsumo },
    closed: { name: '鳴かずにあがる', desc: 'ポンやチーをせずにあがる', kind: 'win', test: x => !x.open },
    open: { name: '鳴いてあがる', desc: 'ポンやチーをしてからあがる', kind: 'win', test: x => x.open },
    tanyao: { name: 'タンヤオであがる', desc: '2から8の数牌だけの手', kind: 'win', test: x => hasYaku(x, n => n === 'タンヤオ') },
    yakuhai: { name: '役牌であがる', desc: '白・發・中、東、自分の風のどれかを3枚そろえる', kind: 'win', test: x => hasYaku(x, n => /^(役牌|場風|自風)/.test(n)) },
    fast: { name: '8巡以内にあがる', desc: '8巡目までにあがる', kind: 'win', test: x => x.turn <= 8 },
    dora: { name: 'ドラ1枚以上であがる', desc: 'ドラか赤ドラか裏ドラを1枚以上使う', kind: 'win', test: x => x.dora >= 1 || x.res.ym > 0 },
    han2: { name: '2翻以上であがる', desc: '合計2翻以上の手', kind: 'win', test: x => x.res.han >= 2 },
    han3: { name: '3翻以上であがる', desc: '合計3翻以上の手', kind: 'win', test: x => x.res.han >= 3 },
    mangan: { name: '満貫以上であがる', desc: '8000点級の大きな手', kind: 'win', test: x => !!x.res.label },
    some: { name: '染め手であがる', desc: 'ホンイツかチンイツ', kind: 'win', test: x => hasYaku(x, n => n === 'ホンイツ' || n === 'チンイツ') },
    nodeal: { name: 'この局 振り込まない', desc: '敵にロンされずに局を終えると固定ダメージ', kind: 'end' },
    tenpai: { name: '終わりにテンパイ', desc: '局の終わりにテンパイかあがりなら固定ダメージ', kind: 'end' },
    // ここから下は 名人の館の試練だけで使う。aim は おすすめの牌の選び方
    t_some: { name: '染め手であがる', desc: 'ホンイツかチンイツ。1色の数牌と字牌だけでそろえる', kind: 'win', trial: 1, aim: 'flush', test: x => hasYaku(x, n => n === 'ホンイツ' || n === 'チンイツ') },
    t_toitoi: { name: 'トイトイであがる', desc: '同じ牌3枚の組を4つ。ポンしてもよい', kind: 'win', trial: 1, aim: 'trip', test: x => hasYaku(x, n => n === 'トイトイ') },
    t_chiitoi: { name: '七対子であがる', desc: '同じ牌2枚の組を7つ。鳴くとできない', kind: 'win', trial: 1, aim: 'pairs', test: x => hasYaku(x, n => n === '七対子') },
    t_line: { name: '三色か一通であがる', desc: '三色同順か一気通貫', kind: 'win', trial: 1, aim: 'line', test: x => hasYaku(x, n => n === '三色同順' || n === '一気通貫') },
    t_ippatsu: { name: '一発であがる', desc: 'リーチのあと1巡以内にあがる', kind: 'win', trial: 1, test: x => hasYaku(x, n => n === '一発') },
    t_haneman: { name: '跳満以上であがる', desc: '合計6翻以上', kind: 'win', trial: 1, test: x => x.res.ym > 0 || x.res.han >= 6 },
    t_anko: { name: '三暗刻か小三元か三槓子', desc: 'どれか1つがつけばよい', kind: 'win', trial: 1, aim: 'trip', closed: 1, test: x => hasYaku(x, n => ['三暗刻', '小三元', '三槓子'].includes(n)) },
    t_chin: { name: 'チンイツであがる', desc: '1色の数牌だけでそろえる。字牌は使えない', kind: 'win', trial: 1, aim: 'flush1', test: x => hasYaku(x, n => n === 'チンイツ') },
    t_baiman: { name: '倍満以上であがる', desc: '合計8翻以上', kind: 'win', trial: 1, test: x => x.res.ym > 0 || x.res.han >= 8 },
    t_riichi2: { name: 'リーチして3翻以上', desc: 'リーチをかけて 合計3翻以上であがる', kind: 'win', trial: 1, closed: 1, test: x => x.riichi && (x.res.ym > 0 || x.res.han >= 3) },
    t_quiet3: { name: '鳴かずに3翻以上', desc: 'ポンやチーをせず 合計3翻以上であがる', kind: 'win', trial: 1, closed: 1, test: x => !x.open && (x.res.ym > 0 || x.res.han >= 3) },
    t_dora3: { name: 'ドラ2枚以上であがる', desc: 'ドラ、赤ドラ、裏ドラを 合わせて2枚以上使う', kind: 'win', trial: 1, test: x => x.dora >= 2 || x.res.ym > 0 },
    t_open2: { name: '鳴いて2翻以上', desc: 'ポンやチーをしてから 合計2翻以上であがる', kind: 'win', trial: 1, aim: 'flush', test: x => x.open && x.res.han >= 2 },
    t_yakuman: { name: '役満であがる', desc: '国士無双、四暗刻、大三元など。数え役満でもよい', kind: 'win', trial: 1, aim: 'limit', test: x => x.res.ym > 0 || x.res.han >= 13 },
  };
  // 職の試練: その職の1人だけで挑み、突破すると いちばん強い魔法を身につける
  const JOBTRIALS = {
    hero: { cond: 't_riichi2', hands: 6 }, warrior: { cond: 'mangan', hands: 8 }, cleric: { cond: 't_quiet3', hands: 7 }, mage: { cond: 't_dora3', hands: 8 },
    thief: { cond: 't_open2', hands: 6 }, seer: { cond: 't_line', hands: 10 }, jester: { cond: 't_toitoi', hands: 8 },
  };
  // 名人の館の試練。hands は制限の局数
  const TRIALS = [
    { id: 'some', cond: 't_some', star: 1, hands: 8, title: '染め物師', loot: ['item', 'jocha', 2] },
    { id: 'chiitoi', cond: 't_chiitoi', star: 1, hands: 8, title: '七つの対', loot: ['item', 'ame', 2] },
    { id: 'ippatsu', cond: 't_ippatsu', star: 1, hands: 8, title: '一発屋', loot: ['item', 'suzu', 2] },
    { id: 'haneman', cond: 't_haneman', star: 2, hands: 8, title: '跳ねる者', loot: ['gold', 1500] },
    { id: 'line', cond: 't_line', star: 2, hands: 8, title: '形の匠', loot: ['gear', 'c3'] },
    { id: 'toitoi', cond: 't_toitoi', star: 2, hands: 8, title: '刻む者', loot: ['gear', 'c4'] },
    { id: 'baiman', cond: 't_baiman', star: 3, hands: 8, title: '倍満王', loot: ['gear', 'c5'] },
    { id: 'anko', cond: 't_anko', star: 3, hands: 8, title: '闇を刻む者', loot: ['gear', 'c6'] },
    { id: 'chin', cond: 't_chin', star: 4, hands: 8, title: '清一色の達人', loot: ['gear', 'c7'] },
    { id: 'yakuman', cond: 't_yakuman', star: 5, hands: 8, title: '役満の覇者', loot: ['gear', 'c8'] },
  ];
  const YAKUMAN = ['天和', '地和', '国士無双', '四暗刻', '大三元', '字一色', '緑一色', '清老頭', '小四喜', '大四喜', '四槓子', '九蓮宝燈', '数え役満'];
  // 場所のしきたり。job の仲間がいるか、guard のお守りを着けていれば防げる
  const RULES = {
    quiet: { name: '静寂', desc: '鳴いてあがると ダメージが0.7倍', job: 'thief', guard: 'k1', in: ['足音さえ ひびく 静けさだ……。', 'ここでは 鳴いてあがると ダメージが0.7倍になる。\n盗賊の仲間か「しのび足袋」が あれば防げる。'] },
    fog: { name: '迷いの霧', desc: '打ち手の運が 半分になる', job: 'seer', guard: 'k2', in: ['深い霧で 牌の流れが 見えない……。', 'ここでは 打ち手の運が 半分になる。\n占い師の仲間か「霧はらいの灯」が あれば防げる。'] },
    heat: { name: '熱気', desc: '局が終わるたび 全員のHPが6%へる', job: 'mage', guard: 'k3', in: ['息をするだけで のどが焼けそうだ……。', 'ここでは 局が終わるたび 全員のHPが6%へる。\n魔法使いの仲間が いれば全員、「氷の首かざり」なら 着けた人が防げる。'] },
    even: { name: '五分の卓', desc: '運の補正も「天運のツモ」も ない。おたがい 同じ条件で打つ', in: ['月だけが 卓を てらしている。', 'ここでは 運の補正も「天運のツモ」も はたらかない。\nおたがいに 同じ条件で 打つ。'] },
    dark: { name: '闇', desc: '必殺技のメーターが 半分しか たまらない', job: 'cleric', guard: 'k4', in: ['闇が 気力を すいとっていく……。', 'ここでは 必殺技のメーターが 半分しか たまらない。\n僧侶の仲間か「夜明けの鈴」が あれば防げる。'] },
  };

  const JOBS = {
    hero: { name: '勇者', base: [34, 8, 10, 6, 8], grow: [9, 2.2, 2.0, 1.5, .9], gear: 'blade', armor: 'heavy',
      trait: 'リーチのあがりが 1.35倍', gain: 'リーチする、リーチ中の敵に危ない牌を切る', ult: '天運のツモ', ultDesc: '次のツモが必ず手を進める牌になる。テンパイならあがり牌',
      spells: [['iyashi', 1], ['hikiyose', 3], ['ooiyashi', 9], ['erabi', 12], ['fukutsu', 14, 1]] },
    warrior: { name: '戦士', base: [42, 4, 12, 8, 5], grow: [11, 1.3, 2.3, 1.8, .6], gear: 'blade', armor: 'heavy',
      trait: '満貫以上のあがりが 1.5倍', gain: 'ダメージを受ける', ult: '豪腕うち', ultDesc: 'この局のあがりは条件を無視して 威力2倍',
      spells: [['kiai', 1], ['kabau', 4], ['fumikomi', 12], ['daikiai', 14, 1]] },
    cleric: { name: '僧侶', base: [30, 12, 8, 6, 8], grow: [7.5, 3, 1.6, 1.4, .9], gear: 'staff', armor: 'light',
      trait: '打ち手のとき 受けるダメージが 0.7倍', gain: '振り込まずに局を終える', ult: '白き聖域', ultDesc: 'この局は振り込んでも無傷。さらに全員を回復',
      spells: [['iyashi', 1], ['mamori', 2], ['yomigaeri', 6], ['minna', 8], ['toki', 12], ['daiminna', 14, 1]] },
    mage: { name: '魔法使い', base: [26, 14, 9, 4, 7], grow: [6.5, 3.4, 2.0, 1.1, .8], gear: 'staff', armor: 'light',
      trait: 'ドラ1枚ごとに ダメージ+20%', gain: 'ドラを持っている、魔法を使う', ult: 'ドラ流星', ultDesc: 'ドラを3種類ふやす',
      spells: [['irogae', 1], ['zurashi', 2], ['tomoshi', 7], ['utsushi', 12], ['somekae', 14, 1]] },
    thief: { name: '盗賊', base: [31, 7, 10, 5, 11], grow: [8, 2, 1.9, 1.3, 1.1], gear: 'blade', armor: 'light',
      trait: '鳴いたあがりが 1.45倍', gain: 'ポンやチーをする', ult: 'ぬすみ見', ultDesc: '敵1体の手牌を見て 1枚とりかえる',
      spells: [['kawa', 1], ['kemuri', 4], ['kagenui', 12], ['hayate', 14, 1]] },
    seer: { name: '占い師', base: [28, 12, 8, 5, 12], grow: [7, 3, 1.7, 1.2, 1.2], gear: 'staff', armor: 'light',
      trait: '次のツモ牌が いつも見える', gain: '毎巡 少しずつ', ult: '運命がえ', ultDesc: '敵1体の条件を 3つの候補から選びなおす',
      spells: [['senri', 1], ['yama', 2], ['hikiyose', 7], ['mitsu', 12], ['sadame', 14, 1]] },
    jester: { name: '遊び人', base: [31, 8, 9, 5, 14], grow: [8, 2.2, 1.8, 1.2, 1.5], gear: 'any', armor: 'light',
      trait: '配牌が とても良いか、ふつうのどちらか', gain: '毎巡 気まぐれ', ult: '大ばくち', ultDesc: '何が起きるかは お楽しみ',
      spells: [['hikinaoshi', 1], ['odori', 5], ['nedari', 12], ['warai', 14, 1]] },
  };

  // when: pre=局のあいだ hand=自分の番 map=移動中 / t: 対象の種類
  const SPELLS = {
    iyashi: { name: 'イヤシ牌', mp: 4, when: ['pre', 'hand', 'map'], t: 'ally', heal: 40, desc: '1人のHPを40ほど回復' },
    ooiyashi: { name: '大イヤシ牌', mp: 9, when: ['pre', 'hand', 'map'], t: 'ally', heal: 120, desc: '1人のHPを120ほど回復' },
    minna: { name: 'ミナイヤシ', mp: 14, when: ['pre', 'hand', 'map'], t: 'none', healAll: 70, desc: '全員のHPを70ほど回復' },
    yomigaeri: { name: 'ヨミガエリ', mp: 12, when: ['pre', 'map'], t: 'dead', desc: '倒れた1人を HP半分で起こす' },
    hikiyose: { name: 'ヒキヨセ', mp: 5, when: ['hand'], t: 'none', desc: '4巡のあいだ ツモがとても良くなる' },
    kiai: { name: 'キアイ', mp: 3, when: ['hand'], t: 'none', per: 1, desc: 'この局のダメージが 1.4倍' },
    kabau: { name: 'カバウ', mp: 3, when: ['hand'], t: 'none', per: 1, desc: 'この局 敵のツモは自分だけが半分で受ける' },
    mamori: { name: 'マモリ札', mp: 5, when: ['hand'], t: 'none', per: 1, desc: 'この局 敵のロンを1回だけ無効にする' },
    irogae: { name: 'イロガエ', mp: 4, when: ['hand'], t: 'suit', per: 2, desc: '数牌1枚の色を変える(1局2回まで)' },
    zurashi: { name: 'ズラシ', mp: 3, when: ['hand'], t: 'num', per: 2, desc: '数牌1枚の数字を1つずらす(1局2回まで)' },
    tomoshi: { name: 'ドラトモシ', mp: 8, when: ['hand'], t: 'none', per: 1, desc: 'ドラを1種類ふやす' },
    kawa: { name: 'カワヒロイ', mp: 5, when: ['hand'], t: 'river', per: 1, desc: '河の牌1枚と 手牌1枚をとりかえる(1局1回)' },
    kemuri: { name: 'ケムリ', mp: 4, when: ['pre'], t: 'none', desc: '必ず逃げられる(ボス以外)' },
    senri: { name: 'センリガン', mp: 3, when: ['hand'], t: 'none', per: 1, desc: 'この局 敵の向聴数と待ちが見える' },
    yama: { name: 'ヤマクズシ', mp: 2, when: ['hand'], t: 'none', desc: '見えている次のツモ牌を 別の牌に変える' },
    hikinaoshi: { name: 'ヒキナオシ', mp: 5, when: ['hand'], t: 'none', per: 1, desc: '6巡目まで。鳴いていない手牌を全部引き直す' },
    odori: { name: 'ヘンナオドリ', mp: 6, when: ['hand'], t: 'none', per: 1, desc: 'この局 敵がぼんやりして打ち方が下手になる' },
    // ここから 旅の後半で身につける「選びなおす力」
    erabi: { name: 'エラビナオシ', mp: 8, when: ['hand'], t: 'none', per: 1, desc: '手に合わない牌3枚を 引き直す' },
    fukutsu: { name: 'フクツ', mp: 12, when: ['hand'], t: 'none', per: 1, desc: 'この局 だれもHPが1より下がらない' },
    fumikomi: { name: 'フミコミ', mp: 6, when: ['hand'], t: 'none', per: 1, desc: 'この局 条件をはずしても ダメージが0.9倍ですむ' },
    daikiai: { name: '大キアイ', mp: 10, when: ['hand'], t: 'none', per: 1, desc: 'この局のダメージが 1.6倍' },
    toki: { name: 'リーチトキ', mp: 10, when: ['hand'], t: 'none', per: 1, desc: '敵のリーチを すべて取り消す' },
    daiminna: { name: '大ミナイヤシ', mp: 22, when: ['pre', 'hand', 'map'], t: 'none', healAll: 150, desc: '全員のHPを150ほど回復' },
    utsushi: { name: 'ドラウツシ', mp: 12, when: ['hand'], t: 'none', per: 1, desc: '最初のドラを 手にいちばん多い牌へ 変える' },
    somekae: { name: 'ソメカエ', mp: 14, when: ['hand'], t: 'none', per: 1, desc: '数牌3枚までを いちばん多い色に 染めかえる' },
    kagenui: { name: 'カゲヌイ', mp: 8, when: ['hand'], t: 'none', per: 1, desc: 'この局 敵は鳴けず、新しくリーチもできない' },
    hayate: { name: 'ハヤテ鳴き', mp: 10, when: ['hand'], t: 'none', per: 1, desc: 'この局 鳴いたあがりが さらに1.5倍' },
    mitsu: { name: 'ミツノミチ', mp: 6, when: ['hand'], t: 'next', desc: '3枚の中から 次のツモ牌を選ぶ' },
    sadame: { name: 'サダメカエ', mp: 14, when: ['hand'], t: 'none', per: 1, desc: 'この局 あがれば どの敵の条件も満たしたことになる' },
    nedari: { name: 'モウイッカイ', mp: 10, when: ['hand'], t: 'none', per: 1, desc: '鳴いていない手牌を引き直す。悪くなったら もとにもどる' },
    warai: { name: 'オオワライ', mp: 14, when: ['hand'], t: 'none', per: 1, desc: 'ほかの仲間のメーターが30たまり、敵がぼんやりする' },
  };

  const ITEMS = {
    cha: { name: '回復茶', price: 60, heal: 45, t: 'ally', desc: '1人のHPを45回復' },
    jocha: { name: '極上茶', price: 260, heal: 140, t: 'ally', desc: '1人のHPを140回復' },
    ame: { name: '魔力あめ', price: 180, mp: 25, t: 'ally', desc: '1人のMPを25回復' },
    suzu: { name: '気つけの鈴', price: 300, revive: .5, t: 'dead', desc: '倒れた1人を HP半分で起こす' },
    kaze: { name: '帰り風', price: 80, t: 'warp', desc: '行ったことのある町へ飛ぶ' },
    // 1つずつしか手に入らない切り札。店では売っていない
    kagami: { name: '守りの宝鏡', t: 'hand', once: 1, desc: '次の1局 敵のあがりで 傷つかない。1回だけ' },
    ten: { name: '天の配牌', t: 'hand', once: 1, desc: '次の1局 はじめから テンパイしている。1回だけ' },
    namida: { name: '竜のなみだ', t: 'all', once: 1, desc: '全員が起きあがり HP・MP・必殺が 満タンになる。1回だけ' },
  };

  const G = (id, name, slot, kind, tier, price, o) => ({ id, name, slot, kind, tier, price, ...o });
  const GEAR = [
    G('b1', '竹の棒', 'w', 'blade', 0, 60, { atk: 3 }), G('b2', '索子の剣', 'w', 'blade', 1, 260, { atk: 8 }),
    G('b3', '海鳴りの刀', 'w', 'blade', 2, 900, { atk: 15 }), G('b4', '砦の大剣', 'w', 'blade', 3, 2200, { atk: 23 }),
    G('b5', '国士の剣', 'w', 'blade', 4, 0, { atk: 33 }),
    G('s1', '点棒の杖', 'w', 'staff', 0, 60, { atk: 3 }), G('s2', '筒子の杖', 'w', 'staff', 1, 240, { atk: 7, luk: 1 }),
    G('s3', '珊瑚の杖', 'w', 'staff', 2, 850, { atk: 14, luk: 2 }), G('s4', '陽炎の杖', 'w', 'staff', 3, 2100, { atk: 21, luk: 3 }),
    G('s5', '九蓮の杖', 'w', 'staff', 4, 0, { atk: 30, luk: 5 }),
    G('a1', '旅の服', 'a', 'light', 0, 50, { def: 3 }), G('a2', '厚手のころも', 'a', 'light', 1, 220, { def: 8 }),
    G('a3', '潮風のマント', 'a', 'light', 2, 780, { def: 15 }), G('a4', '砂よけの法衣', 'a', 'light', 3, 1900, { def: 23 }),
    G('h1', '皮のよろい', 'a', 'heavy', 0, 80, { def: 5 }), G('h2', '牌がさねの鎧', 'a', 'heavy', 1, 300, { def: 11 }),
    G('h3', '甲羅の鎧', 'a', 'heavy', 2, 950, { def: 19 }), G('h4', '砦の鉄鎧', 'a', 'heavy', 3, 2300, { def: 28 }),
    G('c1', '赤五のお守り', 'c', 'any', 1, 300, { luk: 4, desc: '運+4' }), G('c2', '身がわり人形', 'c', 'any', 1, 350, { ronCut: .8, desc: 'ロンのダメージ 0.8倍' }),
    G('c3', '四つ葉の点棒', 'c', 'any', 2, 1100, { rare: 1, luk: 9, desc: '運+9' }), G('c4', '気合のはちまき', 'c', 'any', 2, 1000, { rare: 1, meter: 1.5, desc: 'メーターが 1.5倍たまる' }),
    G('k1', 'しのび足袋', 'c', 'any', 1, 180, { luk: 1, desc: '運+1 「静寂」を防ぐ' }), G('k2', '霧はらいの灯', 'c', 'any', 2, 600, { luk: 3, desc: '運+3 「迷いの霧」を防ぐ' }),
    G('k3', '氷の首かざり', 'c', 'any', 3, 1200, { def: 4, desc: '守+4 「熱気」を防ぐ' }), G('k4', '夜明けの鈴', 'c', 'any', 3, 1500, { luk: 6, desc: '運+6 「闇」を防ぐ' }),
    G('c7', '名人の扇', 'c', 'any', 4, 0, { atkMul: 1.2, luk: 6, desc: 'ダメージ 1.2倍 運+6' }), G('c8', '雀聖の証', 'c', 'any', 4, 0, { atkMul: 1.25, luk: 15, desc: 'ダメージ 1.25倍 運+15' }),
    G('c5', '嶺上の花かざり', 'c', 'any', 3, 2600, { rare: 1, luk: 15, desc: '運+15' }), G('c6', '満貫の帯', 'c', 'any', 3, 2600, { rare: 1, atkMul: 1.12, desc: 'ダメージ 1.12倍' }),
  ];
  const gear = Object.fromEntries(GEAR.map(g => [g.id, g]));

  // lk: ツモが良くなる確率, sk: 打牌の正確さ, ri: リーチ率, nk: 鳴き率, gd: 守り
  const E = (id, name, hp, atk, def, exp, gold, conds, o = {}) => {
    const e = { id, name, hp, atk, def, exp, gold, conds, lk: 0, sk: .6, ri: .6, nk: .3, gd: .2, ...o };
    e.lk = Math.min(.6, e.lk * 1.6 + .12 + Math.min(.12, atk / 200)); e.sk = Math.min(.98, e.sk + .15); e.atk = Math.round(atk * 1.45); e.gold = Math.round(gold * 2.2); e.hp = Math.round(hp * (o.boss ? .78 : .6)); e.exp = Math.round(exp * 1.35); // 全体の強さはここで調整
    return e;
  };
  const ENEMIES = Object.fromEntries([
    E('koro', 'ハイコロ', 16, 5, 2, 5, 22, ['win'], { sk: .35 }),
    E('mushi', '点棒ムシ', 18, 5, 2, 6, 26, ['win', 'closed'], { sk: .4 }),
    E('tori', 'チーチー鳥', 16, 6, 2, 6, 26, ['fast', 'open', 'ron'], { sk: .45, nk: .7 }),
    E('obake', 'シロオバケ', 38, 8, 4, 11, 45, ['riichi', 'closed'], { sk: .5 }),
    E('dice', 'サイコロ兄弟', 40, 9, 4, 11, 48, ['ron', 'tsumo'], { sk: .5 }),
    E('sekizo', '石牌の像', 50, 9, 8, 13, 55, ['tenpai', 'riichi'], { sk: .55, gd: .6 }),
    E('kurage', '筒子クラゲ', 50, 13, 7, 26, 90, ['tanyao', 'tsumo'], { sk: .55 }),
    E('kani', 'フリテンガニ', 56, 14, 12, 28, 96, ['nodeal', 'ron'], { sk: .55, gd: .5 }),
    E('take', '竹の武者', 62, 16, 10, 30, 110, ['open', 'ron'], { sk: .65, nk: .6 }),
    E('kinoko', 'ハツダケ', 56, 15, 9, 30, 105, ['yakuhai', 'open'], { sk: .6 }),
    E('fukuro', '巡目フクロウ', 58, 17, 9, 31, 112, ['fast', 'closed'], { sk: .7, lk: .1 }),
    E('sasori', 'リーサソリ', 130, 22, 15, 60, 170, ['nodeal', 'riichi'], { sk: .7, ri: .95, lk: .1 }),
    E('hone', '骨の雀士', 136, 23, 14, 62, 180, ['han2', 'closed'], { sk: .8, lk: .1 }),
    E('hinotama', 'ドラ火の玉', 118, 25, 14, 72, 200, ['dora', 'tsumo'], { sk: .7, lk: .12 }),
    E('komori', '赤ウーコウモリ', 116, 26, 14, 70, 195, ['closed', 'ron'], { sk: .75, lk: .12 }),
    E('golem', '溶岩ゴーレム', 150, 27, 26, 82, 240, ['han2', 'tenpai'], { sk: .65, gd: .5, lk: .1 }),
    E('kage', '影の雀士', 215, 33, 24, 150, 330, ['han2', 'riichi'], { sk: .9, lk: .15 }),
    E('kishi', '牌の騎士', 235, 34, 34, 155, 340, ['tenpai', 'nodeal'], { sk: .8, gd: .5, lk: .15 }),
    E('oni', '闇牌の鬼', 260, 37, 26, 170, 380, ['han3', 'dora'], { sk: .8, ri: .9, lk: .18 }),
    E('b_haku', '白塔の主 ハクオウ', 120, 10, 6, 60, 250, [], { boss: 1, sk: .7, lk: .1, phases: [[1, 'riichi'], [.5, 'han2']] }),
    E('b_hatsu', '緑樹の主 リョクジュ', 250, 18, 12, 150, 650, [], { boss: 1, sk: .75, lk: .14, nk: .7, phases: [[1, 'dora'], [.5, 'han2']] }),
    E('b_chun', '炎竜 チュンロン', 480, 29, 20, 380, 1500, [], { boss: 1, sk: .85, lk: .18, ri: .95, phases: [[1, 'han2'], [.62, 'closed'], [.3, 'han3']], extraDora: 1 }),
    E('b_tenho', '魔王テンホウ', 1160, 44, 26, 0, 0, [], { boss: 1, pro: 1, sk: .95, lk: .22, ri: .95, phases: [[1, 'nodeal'], [.68, 'han3'], [.32, 'mangan']], extraDora: 1 }),
    // 火山のあと、もとの主の場所にあらわれる 隠れた強敵。最強の武器を守る
    E('g_kuren', '九蓮の番人', 900, 40, 22, 300, 900, [], { boss: 1, pro: 1, sk: .9, lk: .2, ri: .9, phases: [[1, 'closed'], [.66, 'some'], [.3, 'han3']], extraDora: 1 }),
    E('g_kokushi', '国士の番人', 960, 42, 26, 320, 1000, [], { boss: 1, pro: 1, sk: .92, lk: .2, ri: .95, phases: [[1, 'riichi'], [.66, 'nodeal'], [.3, 'mangan']], extraDora: 1 }),
    // 裏面「夜の卓」
    E('n_fukuro', '宵のフクロウ', 130, 44, 20, 130, 300, ['fast', 'closed', 'ron'], { sk: .9, lk: .15 }),
    E('n_kage', '月影の雀士', 150, 46, 22, 140, 320, ['han2', 'riichi'], { sk: .92, lk: .16 }),
    E('n_kishi', '夜牌の騎士', 160, 47, 26, 145, 330, ['tenpai', 'nodeal'], { sk: .85, gd: .5, lk: .15 }),
    E('n_oni', '丑三つの鬼', 170, 50, 24, 155, 360, ['han3', 'dora'], { sk: .88, ri: .9, lk: .18 }),
    E('y_haku', '夜のハクオウ', 400, 58, 22, 380, 1500, [], { boss: 1, pro: 1, sk: .95, lk: .2, ri: .95, phases: [[1, 'riichi'], [.66, 'closed'], [.33, 'han3']] }),
    E('y_hatsu', '夜のリョクジュ', 420, 62, 22, 410, 1700, [], { boss: 1, pro: 1, sk: .95, lk: .21, ri: .9, phases: [[1, 'dora'], [.66, 'han3'], [.33, 'nodeal']], extraDora: 1 }),
    E('y_chun', '夜のチュンロン', 420, 60, 24, 440, 1900, [], { boss: 1, pro: 1, sk: .95, lk: .22, ri: .98, phases: [[1, 'han3'], [.62, 'closed'], [.3, 'mangan']], extraDora: 2 }),
    E('y_tenho', '影のテンホウ', 460, 68, 24, 470, 2100, [], { boss: 1, pro: 1, sk: .97, lk: .23, ri: .95, phases: [[1, 'nodeal'], [.68, 'mangan'], [.32, 'han3']], extraDora: 1 }),
    E('y_haru', '夜の主 ハル', 300, 78, 18, 0, 0, [], { boss: 1, pro: 1, sk: 1, lk: 0, ri: .97, phases: [[1, 'riichi'], [.75, 'dora'], [.5, 'han3'], [.2, 'win']], extraDora: 1 }),
  ].map(e => [e.id, e]));
  ENEMIES.t_ishi = { id: 't_ishi', name: '試練の石像', hp: 100, atk: 10, def: 0, exp: 0, gold: 0, conds: ['win'], seal: 1, lk: .05, sk: .6, ri: .4, nk: .2, gd: .2 };

  // 出現する敵の組
  const TROOPS = {
    east: [['koro'], ['koro', 'mushi'], ['tori'], ['mushi'], ['koro', 'tori']],
    tower: [['obake'], ['dice', 'dice'], ['sekizo'], ['obake', 'dice'], ['obake', 'mushi', 'mushi']],
    south: [['kurage'], ['kani'], ['kurage', 'kurage'], ['kurage', 'kani']],
    forest: [['take'], ['kinoko', 'kinoko'], ['fukuro'], ['take', 'fukuro'], ['kinoko', 'take']],
    west: [['sasori'], ['hone'], ['sasori', 'hone']],
    volcano: [['hinotama', 'hinotama'], ['golem'], ['komori', 'hinotama'], ['komori'], ['golem', 'komori']],
    night: [['n_kage'], ['n_kishi'], ['n_oni'], ['n_fukuro', 'n_fukuro'], ['n_kage', 'n_fukuro']],
    castle: [['kage'], ['kishi'], ['oni'], ['kage', 'kishi'], ['kage', 'kage']],
  };
  // RTAだけの決まり: 旅支度を2つえらぶ。早く勝つと「いきおい」がつき、経験値とお金が増える
  const BOONS = [
    { id: 'shoes', name: '韋駄天のくつ', desc: '歩く速さが 1.5倍' },
    { id: 'gold', name: '千両箱', desc: '所持金 +1500点で 始まる' },
    { id: 'scroll', name: '修行の巻物', desc: '仲間も みんな レベル5で 始まる' },
    { id: 'ruby', name: '赤い宝玉', desc: 'ドラが 毎局1種類ふえる。敵のあがりにも のる' },
    { id: 'bag', name: '薬師のかばん', desc: '回復茶+6、極上茶+4、気つけの鈴+2' },
    { id: 'band', name: '不屈のはちまき', desc: '休んでも「いきおい」が 2つまで のこる' },
  ];
  const NERVE = { max: 5, rate: .25, hands: 2, bossHp: 1.35, bossAtk: 1.15 }; // 1つにつき +25%。2局以内に勝つか主に勝つと1つふえる。主は手ごわく、読む打ち手になる
  const need = L => Math.round(8 * L ** 1.5);
  const MAXLV = 25;
  return { CONDS, TRIALS, JOBTRIALS, YAKUMAN, RULES, JOBS, SPELLS, ITEMS, GEAR, gear, ENEMIES, TROOPS, BOONS, NERVE, need, MAXLV };
})();
if (typeof module !== 'undefined') module.exports = DATA;
