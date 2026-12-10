import { Game } from '../core/game.js';
import { makeDeck } from '../core/cards.js';

// 標準ルールでは10を使わない（A〜9の合計180が15の倍数になり、すべて取り除ける）
const TOTAL = 48;

export class FourLeaf extends Game {
  static id = 'fourleaf';
  static nameEn = 'Four Leaf Clover';
  static nameJa = '四葉のクローバー';
  static icon = 'C';
  static options = [
    {
      key: 'face', label: '絵札の取り除き方', def: 'four',
      choices: [
        { value: 'four', label: '同じ絵札4枚（J×4・Q×4・K×4）', short: '同じ絵札4枚' },
        { value: 'jqk', label: 'J・Q・K を1枚ずつ', short: 'J・Q・K各1枚' },
      ],
    },
  ];

  createCards() {
    return makeDeck().filter((c) => c.rank !== 10);
  }

  setup(deck) {
    this.grid = [];
    for (let k = 0; k < 16; k++) {
      const p = this.addPile('g' + k, 'slot', { k, r: Math.floor(k / 4), c: k % 4 });
      this.deal(deck, p, 1, true);
      this.grid.push(p);
    }
    this.stock = this.addPile('stock', 'stock', { label: '✕' });
    this.discard = this.addPile('discard', 'discard');
    this.deal(deck, this.stock, deck.length, false);
  }

  layout(W, H) {
    this.fit(W, H, 5, 4.4, { gap: 0.12 });
    const step = this.ch + this.gap;
    for (const p of this.grid) this.place(p, this.colX(p.c), this.oy + p.r * step);
    this.place(this.stock, this.colX(4), this.oy);
    this.place(this.discard, this.colX(4), this.oy + 2 * step);
  }

  pileBadge(p) {
    if (p === this.stock) return `${p.cards.length}`;
    if (p === this.discard && p.cards.length) return `${p.cards.length}`;
    return null;
  }

  sumIs15(cards) {
    return cards.every((c) => c.rank <= 10) && cards.reduce((a, c) => a + c.rank, 0) === 15;
  }
  faceGroupDone(cards) {
    if (!cards.every((c) => c.rank > 10)) return false;
    const ranks = new Set(cards.map((c) => c.rank));
    if (this.opts.face === 'four') return cards.length === 4 && ranks.size === 1;
    return cards.length === 3 && ranks.size === 3;
  }
  /** 選択がこのまま完成し得るか */
  partialOk(cards) {
    const nums = cards.filter((c) => c.rank <= 10), faces = cards.filter((c) => c.rank > 10);
    if (nums.length && faces.length) return false;
    if (nums.length) return nums.reduce((a, c) => a + c.rank, 0) <= 15;
    const ranks = new Set(faces.map((c) => c.rank));
    return this.opts.face === 'four' ? ranks.size === 1 : ranks.size === faces.length;
  }

  removeSelected() {
    for (const c of this.sel) {
      const p = this.pileOf(c);
      this.moveCards(p, 0, this.discard);
    }
    this.sel = [];
  }

  /** 取り除いた後、空いた場所へ山札から1枚ずつ補充 */
  followUp() {
    let moved = false;
    for (const p of this.grid) {
      if (!p.cards.length && this.stock.cards.length) {
        this.moveCards(this.stock, this.stock.cards.length - 1, p, true);
        moved = true;
      }
    }
    return moved;
  }

  canDrag() { return false; }
  findTarget() { return null; }

  tap(p, i) {
    if (p.kind !== 'slot' || i < 0) return this.clearSelection() ? 'ui' : false;
    const c = p.cards[0];
    if (this.sel.includes(c)) {
      this.sel = this.sel.filter((x) => x !== c);
      return 'ui';
    }
    const next = [...this.sel, c];
    this.sel = this.partialOk(next) ? next : [c];
    if (this.sumIs15(this.sel) || this.faceGroupDone(this.sel)) {
      this.removeSelected();
      return true;
    }
    return 'ui';
  }

  isWon() { return this.discard.cards.length === TOTAL; }

  isStuck() {
    if (this.isWon()) return false;
    const cards = this.grid.filter((p) => p.cards.length).map((p) => p.cards[0]);
    // 数札の部分和で 15 が作れるか
    let reach = 1; // ビット k = 合計 k が作れる
    for (const c of cards) if (c.rank <= 10) reach |= (reach << c.rank) & 0xffff;
    if (reach & (1 << 15)) return false;
    const faces = cards.filter((c) => c.rank > 10);
    if (this.opts.face === 'four') {
      for (const r of [11, 12, 13]) if (faces.filter((c) => c.rank === r).length >= 4) return false;
    } else if (new Set(faces.map((c) => c.rank)).size === 3) return false;
    return true;
  }
}
