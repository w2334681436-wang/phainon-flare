// The array order also preserves the six existing checkpoint effects.
export const traits = [
  ['风堇', '每次变身为神厄，立即恢复 35% 最大生命。', '天空', '晨昏缝补', '82e1ed', '续航'],
  ['刻律德菈', '招式伤害提高 24%，对焚风造成的架势伤害同步提高。', '律法', '王车易位', '92b9ff', '强攻'],
  ['白厄', '神厄持续 25 秒。变身时额外获得 2 点毁伤。', '负世', '逐日之火', 'ffd06a', '变身'],
  ['那刻夏', '小技能冷却缩短 28%。完美闪避立刻重置三项冷却。', '理性', '逆证之枝', '78e6be', '冷却'],
  ['丹恒·腾荒', '生命上限提高 60 点，受到的战斗伤害降低 12%。', '大地', '不朽龙垣', 'd1d68e', '守护'],
  ['缇宝', '闪避上限增至 3 次，充能缩至 1.54 秒。突进斩伤害提高 50%。', '门径', '千门启程', 'ff998c', '机动'],
  [
    '万敌',
    '每场征战首次受到致命伤时，回复 50% 最大生命，获得 3 秒无敌。',
    '纷争',
    '不死狮心',
    'ffa375',
    '复生',
  ],
  ['遐蝶', '敌人生命低于 40% 时，对其造成的招式伤害提高 55%。', '死亡', '冥河终渡', 'de9cff', '终结'],
  ['阿格莱雅', '每次命中叠加 2% 招式伤害，最高 30%。连击中断时清空。', '浪漫', '金丝成织', 'ffdd93', '连击'],
  ['海瑟音', '陨石爆炸伤害提高 45%。神厄的金色剑气伤害提高 35%。', '海洋', '潮汐回响', '79d7ff', '范围'],
  [
    '赛飞儿',
    '完美闪避后 5 秒内招式伤害提高 45%，并立即返还 1 次闪避。',
    '诡计',
    '贼星疾影',
    'e5afff',
    '闪避',
  ],
  [
    '长夜月',
    '拼刀判定窗口延长 35%。地面拼刀胜出时，重置三项技能冷却。',
    '岁月',
    '镜中余刻',
    'b4b2ff',
    '拼刀',
  ],
];
const emblems = [
  'M22 74Q6 58 18 26L45 48L50 13L55 48L82 26Q94 58 78 74L53 61L50 86L47 61ZM14 40L38 58L23 62M86 40L62 58L77 62M42 71Q50 37 58 71',
  'M50 12V80M28 82H72M20 32H80L69 23M20 32L31 23M30 33L15 60Q30 72 45 60ZM70 33L55 60Q70 72 85 60ZM15 60H45M55 60H85M44 22L50 12L56 22L50 32Z',
  'M50 8L56 39L86 20L64 48L92 54L61 59L76 84L53 65L50 92L47 65L24 84L39 59L8 54L36 48L14 20L44 39ZM50 40L57 52L50 64L43 52Z',
  'M50 87V43L39 29V13M50 58L73 37L75 21M29 71L50 61L74 73M21 34L50 58L81 63M59 21L39 52L24 49M24 20L37 27M69 79L82 64L81 55M16 28L24 20M48 40L53 21M46 75L36 81',
  'M16 21L35 42L30 19L50 35L70 19L65 42L84 21L70 54L68 69L50 87L32 69L30 54ZM31 50L44 57L37 59ZM69 50L56 57L63 59ZM43 69L50 76L57 69M50 37L55 47L50 55L45 47Z',
  'M30 83V39Q49 4 70 39V83M16 83V41L29 27M84 83V41L71 27M42 82V46L50 34L58 46V82M9 83H91M20 66H33M67 66H80M50 11V23M39 61L50 52L61 61L50 70Z',
  'M50 11L61 24L81 19L75 41L88 50L70 72L50 89L30 72L12 50L25 41L19 19L39 24ZM25 35L36 65L50 76L64 65L75 35L58 46L50 26L42 46ZM32 49L42 54L37 54ZM68 49L58 54L63 54ZM43 62H57L50 69Z',
  'M50 55Q32 19 11 20Q13 51 32 52Q11 64 24 84Q40 83 50 60Q60 83 76 84Q89 64 68 52Q87 51 89 20Q68 19 50 55ZM23 35L41 54L28 70M77 35L59 54L72 70M50 68V35L42 24M50 35L58 24',
  'M50 86Q23 70 18 28Q43 33 50 60Q57 33 82 28Q77 70 50 86ZM50 86Q52 36 10 53M50 86Q48 36 90 53M50 12Q28 39 50 64Q72 39 50 12ZM22 70Q50 45 78 70',
  'M10 65Q41 68 44 37Q49 15 74 26Q47 29 66 47L85 60Q60 44 48 64T13 73M20 77Q44 90 61 69Q70 60 86 70M18 53L23 41L28 53L23 60ZM74 13L77 22L86 25L77 28L74 37L71 28L62 25L71 22Z',
  'M12 18L39 34L50 28L61 34L88 18L79 47L84 58L50 81L16 58L21 47ZM20 46Q51 40 45 60Q28 62 20 46ZM80 46Q49 40 55 60Q72 62 80 46ZM50 32L55 40L50 50L45 40ZM46 67L50 70L54 67',
  'M65 13A38 38 0 1 0 88 62Q69 79 48 63Q25 40 65 13ZM65 24L70 42L85 47L70 52L65 70L60 52L45 47L60 42ZM17 20L20 27L27 30L20 33L17 40L14 33L7 30L14 27Z',
];
const ticks = Array.from(
  { length: 36 },
  (_, i) => '<path d="M50 0v' + (i % 3 ? 2 : 5) + '" transform="rotate(' + 10 * i + ' 50 50)"/>',
).join('');
export function symbol(id) {
  return (
    '<svg viewBox="-4 -4 108 108" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><g stroke-width=".65" opacity=".68"><circle cx="50" cy="50" r="47"/><circle cx="50" cy="50" r="43"/>' +
    ticks +
    '</g><path d="' +
    emblems[id] +
    '" stroke-width="2.15" fill="currentColor" fill-opacity=".086"/></svg>'
  );
}
export function cards(g, changed = -1) {
  let round = g.boons.length;
  let body =
    '<section class="overlay draw'+(changed<0?' arriving':'')+'"><header><div>黄金裔的赐福</div><small>第 ' +
    (round + 1) +
    ' / 2 轮　 ·　 选择一张，恢复全部生命</small></header><div class="hand">';
  g.choices.forEach((id, i) => {
    const [name, desc, domain, title, c, tag] = traits[id],
      used = g.swaps[i];
    body +=
      '<article data-index="' +
      i +
      '" style="--tone:#' +
      c +
      '" class="' +
      (changed < 0 || changed === i ? 'deal' : '') +
      '"><button class="oracle" data-a="boon' +
      id +
      '"><span class="num">0' +
      (i + 1) +
      '　✦　' +
      domain +
      '</span>' +
      symbol(id) +
      '<strong>' +
      name +
      '</strong><b>' +
      title +
      '　·　' +
      tag +
      '</b><span class="copy">' +
      desc +
      '</span></button><button class="reroll" data-a="redraw' +
      i +
      '" ' +
      (used ? 'disabled' : '') +
      '>' +
      (used ? '已刷新' : '↻　刷新　1 / 1') +
      '</button></article>';
  });
  return (
    body +
    '</div><footer>' +
    (round ? '已获　' + traits[g.boons[0]][0] + ' · ' + traits[g.boons[0]][3] + '　　　' : '') +
    '每张可单独刷新一次</footer></section>'
  );
}
export function deal(g) {
  const deck = traits.map((_, i) => i).filter((i) => !g.boons.includes(i));
  for (let i = deck.length - 1; i > 0; i--) {
    let j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  g.choices = deck.splice(0, 3);
  g.reserve = deck;
  g.swaps = [false, false, false];
}

export function compendium() {
  return (
    '<details class="compendium"><summary>黄金裔赐福一览　·　12</summary><div class="library-grid">' +
    traits
      .map(
        ([name, desc, domain, title, c], i) =>
          '<div style="color:#' +
          c +
          '">' +
          symbol(i) +
          '<section><b>' +
          name +
          '　·　' +
          domain +
          '</b><p>' +
          desc +
          '</p></section></div>',
      )
      .join('') +
    '</div></details>'
  );
}
