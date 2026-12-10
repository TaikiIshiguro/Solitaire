// 絵札（J・Q・K）の人物画（オリジナル）
// 伝統的なトランプと同じく、上半身像を上下対称に配置する。
// 座標はカード全体 200×280 の viewBox 上。上半分（y=30〜140）を描き、180度回転して下半分に複製する。

const INK = '#222';
const SKIN = '#f7dcb8';
const GOLD = '#e8b830';
const GOLD_DARK = '#b8860b';
const RED = '#c62d2d';
const BLUE = '#2c4a8c';
const BLACK = '#26262c';
const GREEN = '#2e7d4f';
const STEEL = '#dfe5ea';

/** マークごとの配色（マント・胸飾り・胸飾りの線・髪） */
const PALETTE = {
  H: { robe: RED, chest: GOLD, stripe: BLUE, hair: '#e3b33a', hairDark: '#a87b1c', band: RED, gem: BLUE, mark: '#c41f2b' },
  S: { robe: BLUE, chest: RED, stripe: GOLD, hair: '#7a4e24', hairDark: '#4e3015', band: BLUE, gem: RED, mark: '#1b1b1f' },
  D: { robe: GOLD, chest: BLUE, stripe: RED, hair: '#b8612a', hairDark: '#7e3c12', band: RED, gem: BLUE, mark: '#c41f2b' },
  C: { robe: BLACK, chest: GOLD, stripe: RED, hair: '#4a2e14', hairDark: '#2e1c0a', band: BLUE, gem: RED, mark: '#1b1b1f' },
};

const s = (w = 1.2) => `stroke="${INK}" stroke-width="${w}"`;

// ---------- 体・顔 ----------
function robe(c) {
  return (
    `<path d="M38 140 L38 118 Q44 102 70 98 L130 98 Q156 102 162 118 L162 140 Z" fill="${c.robe}" ${s(1.5)}/>` +
    `<path d="M82 104 L118 104 L114 140 L86 140 Z" fill="${c.chest}" ${s()}/>` +
    `<path d="M86 114 L114 114 M85 124 L115 124 M85 134 L115 134" stroke="${c.stripe}" stroke-width="2.4"/>`
  );
}
/** 白い毛皮の襟（K）／ひだ襟（J） */
function collar(ticks) {
  return (
    `<path d="M64 99 Q100 116 136 99 L132 108 Q100 124 68 108 Z" fill="#fff" ${s()}/>` +
    (ticks
      ? `<path d="M78 108 l0 4 M92 113 l0 4 M108 113 l0 4 M122 108 l0 4" stroke="${INK}" stroke-width="2"/>`
      : `<path d="M74 104 q4 6 8 7 M88 109 q4 6 8 6 M104 109 q4 6 8 5 M118 106 q4 5 8 4" fill="none" stroke="${INK}" stroke-width=".9"/>`)
  );
}
/** 真珠の首飾り（Q） */
function necklace() {
  let d = `<path d="M82 102 Q100 116 118 102" fill="none" stroke="${GOLD_DARK}" stroke-width="1.5"/>`;
  for (let k = 0; k <= 6; k++) {
    const t = k / 6;
    const x = (1 - t) * (1 - t) * 82 + 2 * (1 - t) * t * 100 + t * t * 118;
    const y = (1 - t) * (1 - t) * 102 + 2 * (1 - t) * t * 116 + t * t * 102;
    d += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.6" fill="#fff" ${s(0.8)}/>`;
  }
  return d;
}
function face(rank) {
  let d = `<ellipse cx="100" cy="72" rx="15" ry="17" fill="${SKIN}" ${s()}/>`;
  d += `<path d="M90 68 q3 -2 6 0 M104 68 q3 -2 6 0" fill="none" ${s()}/>`;
  d += `<circle cx="93" cy="71" r="1.4" fill="${INK}"/><circle cx="107" cy="71" r="1.4" fill="${INK}"/>`;
  d += `<path d="M100 70 L97.5 79 L101 80" fill="none" ${s(1.1)}/>`;
  if (rank === 12) {
    d += `<path d="M89 67 l-2 -2 M111 67 l2 -2" ${s(1)}/>`; // まつげ
    d += `<path d="M95.5 85.5 Q100 83 104.5 85.5 Q100 89 95.5 85.5 Z" fill="#c0392b" ${s(0.8)}/>`;
  } else if (rank === 11) {
    d += `<path d="M95.5 85.5 Q100 88 104.5 85.5" fill="none" ${s(1.1)}/>`;
  }
  return d;
}
function beard(c) {
  return (
    `<path d="M84 80 Q86 104 100 113 Q114 104 116 80 Q108 91 100 91 Q92 91 84 80Z" fill="${c.hair}" ${s()}/>` +
    `<path d="M92 96 Q96 104 100 106 M108 96 Q104 104 100 106" fill="none" stroke="${c.hairDark}" stroke-width="1"/>` +
    `<path d="M89 85 Q95 80 100 83 Q105 80 111 85 Q105 87.5 100 86 Q95 87.5 89 85Z" fill="${c.hairDark}" ${s(1)}/>`
  );
}
function hair(rank, c) {
  if (rank === 12) {
    // 肩まで流れる長い髪
    return `<path d="M86 58 Q70 76 74 112 L88 106 Q84 86 88 66 Z M114 58 Q130 76 126 112 L112 106 Q116 86 112 66 Z" fill="${c.hair}" ${s()}/>` +
      `<path d="M80 80 Q78 94 81 106 M120 80 Q122 94 119 106" fill="none" stroke="${c.hairDark}" stroke-width="1"/>`;
  }
  if (rank === 11) {
    // 肩上の巻き毛
    return `<path d="M84 58 Q72 76 78 98 Q84 100 88 94 L88 74 Z M116 58 Q128 76 122 98 Q116 100 112 94 L112 74 Z" fill="${c.hair}" ${s()}/>` +
      `<path d="M78 86 q4 2 6 -2 M122 86 q-4 2 -6 -2" fill="none" stroke="${c.hairDark}" stroke-width="1"/>`;
  }
  return `<path d="M83 60 Q75 78 81 95 L88 80 Z M117 60 Q125 78 119 95 L112 80 Z" fill="${c.hair}" ${s(1)}/>`;
}

// ---------- かぶり物 ----------
function headwear(rank, c) {
  const balls = (pts) => pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.3" fill="${GOLD}" ${s(0.8)}/>`).join('');
  if (rank === 13) {
    return `<path d="M81 58 L78 38 L89 47 L94 33 L100 44 L106 33 L111 47 L122 38 L119 58 Z" fill="${GOLD}" ${s()}/>` +
      `<rect x="81" y="52" width="38" height="7" fill="${c.band}" ${s(1)}/>` +
      `<circle cx="90" cy="55.5" r="2" fill="#fff"/><circle cx="100" cy="55.5" r="2" fill="${c.gem}"/><circle cx="110" cy="55.5" r="2" fill="#fff"/>` +
      balls([[78, 38], [94, 33], [106, 33], [122, 38]]);
  }
  if (rank === 12) {
    return `<path d="M84 59 L84 48 Q88 42 92 46 Q96 36 100 34 Q104 36 108 46 Q112 42 116 48 L116 59 Z" fill="${GOLD}" ${s()}/>` +
      `<rect x="84" y="53" width="32" height="6" fill="${c.band}" ${s(1)}/>` +
      `<circle cx="100" cy="44" r="3" fill="${c.gem}" ${s(0.8)}/>` +
      `<circle cx="92" cy="56" r="1.6" fill="#fff"/><circle cx="100" cy="56" r="1.6" fill="#fff"/><circle cx="108" cy="56" r="1.6" fill="#fff"/>` +
      balls([[100, 33]]);
  }
  // J：つばのある帽子と羽根飾り
  return `<path d="M80 58 Q78 40 100 38 Q122 40 120 58 Z" fill="${c.stripe}" ${s()}/>` +
    `<path d="M76 60 Q100 52 124 60 L124 56 Q100 48 76 56 Z" fill="${c.chest}" ${s(1)}/>` +
    `<path d="M106 42 Q112 32 124 34 Q118 38 112 46 Z" fill="#fff" ${s(1)}/>` +
    `<circle cx="104" cy="46" r="2.4" fill="${c.chest}" ${s(0.8)}/>`;
}

// ---------- 持ち物 ----------
const hand = () => `<ellipse cx="127" cy="119" rx="6.5" ry="5" fill="${SKIN}" ${s(1)}/>`;
const shaft = (color = GOLD_DARK, w = 4) => `<path d="M135 38 L126 130" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;

/** 体より奥に描くもの（剣は頭の後ろ） */
function propBack(rank, suit) {
  if (rank === 13 && suit === 'H') {
    return `<path d="M136 30 L141 31 L124 128 L119 127 Z" fill="${STEEL}" ${s()}/>` +
      `<path d="M130 78 L136 31" stroke="#9aa5ae" stroke-width="1"/>`;
  }
  return '';
}
/** 体より手前に描くもの */
function propFront(rank, suit, c) {
  if (rank === 13) {
    if (suit === 'H') return `<path d="M112 121 L133 125" stroke="${GOLD_DARK}" stroke-width="5" stroke-linecap="round"/>`;
    if (suit === 'S') {
      // 笏
      return shaft() + `<circle cx="135.5" cy="35" r="5.5" fill="${GOLD}" ${s(1)}/>` +
        `<path d="M135.5 26 L135.5 32 M132.5 29 L138.5 29" ${s(1.6)}/>` + hand();
    }
    if (suit === 'D') {
      // 斧
      return shaft('#7a4e24') +
        `<path d="M134 40 Q152 30 157 50 Q148 56 132 52 Z" fill="${STEEL}" ${s()}/>` + hand();
    }
    // 宝珠
    return `<circle cx="132" cy="106" r="10" fill="${GOLD}" ${s()}/>` +
      `<path d="M122 106 L142 106 M132 96 Q138 106 132 116" fill="none" stroke="${GOLD_DARK}" stroke-width="1.2"/>` +
      `<path d="M132 96 L132 88 M128.5 91.5 L135.5 91.5" ${s(1.8)}/>` + hand();
  }
  if (rank === 12) {
    if (suit === 'S') {
      // 細い笏
      return shaft(GOLD_DARK, 3) + `<path d="M135 30 L139 37 L135 44 L131 37 Z" fill="${GOLD}" ${s(1)}/>` + hand();
    }
    // 花
    const petal = suit === 'C' ? '#f2f2f2' : suit === 'D' ? '#e8742c' : RED;
    let d = `<path d="M134 50 Q128 86 126 122" fill="none" stroke="${GREEN}" stroke-width="2.6"/>`;
    d += `<path d="M130 80 Q118 74 116 64 Q128 66 130 80 Z M129 96 Q142 92 146 82 Q134 82 129 96 Z" fill="${GREEN}" ${s(0.8)}/>`;
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 - Math.PI / 2;
      d += `<circle cx="${(134 + Math.cos(a) * 6).toFixed(1)}" cy="${(46 + Math.sin(a) * 6).toFixed(1)}" r="4.6" fill="${petal}" ${s(0.8)}/>`;
    }
    d += `<circle cx="134" cy="46" r="3" fill="${GOLD}" ${s(0.8)}/>`;
    return d + hand();
  }
  // J
  if (suit === 'H') {
    // 葉
    return `<path d="M127 118 Q116 74 142 34 Q150 80 127 118 Z" fill="${GREEN}" ${s()}/>` +
      `<path d="M127 116 Q130 76 142 38" fill="none" stroke="#1d5a36" stroke-width="1.2"/>` + hand();
  }
  if (suit === 'S') {
    // 槍
    return shaft('#7a4e24', 3.5) + `<path d="M136 30 L130.5 46 L140.5 47 Z" fill="${STEEL}" ${s()}/>` +
      `<path d="M130 48 L141 49" stroke="${c.robe === BLACK ? RED : c.chest}" stroke-width="3"/>` + hand();
  }
  if (suit === 'D') {
    // 斧槍
    return shaft('#7a4e24', 3.5) + `<path d="M136 30 L132 42 L139 43 Z" fill="${STEEL}" ${s()}/>` +
      `<path d="M134 46 Q150 40 152 58 Q144 60 132 56 Z" fill="${STEEL}" ${s()}/>` + hand();
  }
  // 矢
  return `<path d="M137 40 L126 126" stroke="#7a4e24" stroke-width="2.4"/>` +
    `<path d="M138 31 L132.5 44 L141.5 45 Z" fill="${STEEL}" ${s()}/>` +
    `<path d="M128 106 L120 100 L121 110 Z M129 110 L136 104 L135 114 Z" fill="${RED}" ${s(0.8)}/>` + hand();
}

function half(card) {
  const c = PALETTE[card.suit];
  const r = card.rank;
  return (
    `<rect x="38" y="30" width="124" height="110" fill="#fbf3df"/>` +
    propBack(r, card.suit) +
    robe(c) +
    (r === 12 ? necklace() : collar(r === 13)) +
    hair(r, c) +
    face(r) +
    (r === 13 ? beard(c) : '') +
    headwear(r, c) +
    propFront(r, card.suit, c) +
    `<use href="#suit-${card.suit}" x="44" y="36" width="17" height="17" fill="${c.mark}"/>`
  );
}

/** 絵札の中央部分（枠・上下の人物・中央線） */
export function courtBody(card) {
  const h = half(card);
  return (
    `<g>${h}</g><g transform="rotate(180 100 140)">${h}</g>` +
    `<rect x="38" y="30" width="124" height="220" fill="none" ${s(1.5)}/>` +
    `<line x1="38" y1="140" x2="162" y2="140" ${s(1.5)}/>`
  );
}
