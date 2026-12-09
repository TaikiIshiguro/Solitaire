// カード・デッキの生成とシャッフル

export const SUITS = ['S', 'H', 'D', 'C'];
export const RANK_LABEL = [null, 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const SUIT_NAME = { S: 'スペード', H: 'ハート', D: 'ダイヤ', C: 'クラブ' };

export const isRed = (card) => card.suit === 'H' || card.suit === 'D';

/** 指定スートを copies 組ぶん含むデッキを生成（裏向き） */
export function makeDeck(suits = SUITS, copies = 1) {
  const cards = [];
  for (let k = 0; k < copies; k++) {
    for (const s of suits) {
      for (let r = 1; r <= 13; r++) {
        cards.push({ id: `${s}${r}_${k}`, suit: s, rank: r, faceUp: false });
      }
    }
  }
  return cards;
}

/** 0 以上 n 未満の一様乱数（暗号論的乱数を使用） */
function randInt(n) {
  const limit = Math.floor(0x100000000 / n) * n;
  const buf = new Uint32Array(1);
  let x;
  do {
    crypto.getRandomValues(buf);
    x = buf[0];
  } while (x >= limit);
  return x % n;
}

/** Fisher–Yates シャッフル（破壊的） */
export function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randInt(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
