import { Game } from '../core/game.js';
import { makeDeck } from '../core/cards.js';

export class Spider extends Game {
  static id = 'spider';
  static nameEn = 'Spider';
  static nameJa = 'スパイダー';
  static icon = 'S';
  static options = [
    {
      key: 'suits', label: 'マークの種類', def: '1',
      choices: [
        { value: '1', label: '1種（♠のみ）', short: '1種' },
        { value: '2', label: '2種（♠♥）', short: '2種' },
        { value: '4', label: '4種', short: '4種' },
      ],
    },
  ];

  createCards() {
    if (this.opts.suits === '1') return makeDeck(['S'], 8);
    if (this.opts.suits === '2') return makeDeck(['S', 'H'], 4);
    return makeDeck(undefined, 2);
  }

  setup(deck) {
    this.stock = this.addPile('stock', 'stock');
    for (let k = 0; k < 8; k++) this.addPile('f' + k, 'foundation', { noSlot: k > 0, label: k === 0 ? 'K' : '' });
    for (let k = 0; k < 10; k++) {
      const t = this.addPile('t' + k, 'tableau');
      this.deal(deck, t, k < 4 ? 5 : 4, false);
      this.deal(deck, t, 1, true);
    }
    this.deal(deck, this.stock, deck.length, false);
  }

  layout(W, H) {
    this.fit(W, H, 10, 3.6, { gap: 0.08 });
    const y2 = this.oy + this.ch + Math.max(this.gap * 1.5, 8);
    this.place(this.stock, this.colX(9), this.oy);
    this.foundations.forEach((f, k) => this.place(f, this.colX(0) + k * Math.round(this.cw * 0.32), this.oy));
    this.tableaus.forEach((t, k) =>
      this.place(t, this.colX(k), y2, { dy: this.fanUp(), ddy: Math.round(this.ch * 0.08) }));
  }

  pileBadge(p) {
    if (p === this.stock && p.cards.length) return `あと${p.cards.length / 10}回`;
    return null;
  }

  isRun(cards, i) {
    if (!cards[i] || !cards[i].faceUp) return false;
    for (let j = i; j < cards.length - 1; j++) {
      const a = cards[j], b = cards[j + 1];
      if (!b.faceUp || a.suit !== b.suit || a.rank !== b.rank + 1) return false;
    }
    return true;
  }

  canDrag(p, i) { return p.kind === 'tableau' && this.isRun(p.cards, i); }

  canDrop(p, i, t) {
    if (t.kind !== 'tableau') return false;
    const top = this.top(t);
    return !top || top.rank === p.cards[i].rank + 1;
  }

  targetOrder(p, i) {
    const c = p.cards[i];
    const ts = this.tableaus.filter((t) => t !== p);
    const same = ts.filter((t) => this.top(t) && this.top(t).suit === c.suit);
    const other = ts.filter((t) => this.top(t) && this.top(t).suit !== c.suit);
    const empty = i === 0 ? [] : ts.filter((t) => !t.cards.length);
    return [...same, ...other, ...empty];
  }

  tap(p) {
    if (p !== this.stock || !this.stock.cards.length) return false;
    if (this.tableaus.some((t) => !t.cards.length)) {
      this.notify('空いている列があるときは配れません');
      return false;
    }
    for (const t of this.tableaus) this.moveCards(this.stock, this.stock.cards.length - 1, t, true);
    return true;
  }

  normalize() {
    for (const t of this.tableaus) {
      const top = this.top(t);
      if (top && !top.faceUp) top.faceUp = true;
    }
  }

  /** K→A がそろった列を、列に重ねた後で上がりの場へ移す（A から1枚ずつ） */
  followUp() {
    for (const t of this.tableaus) {
      const n = t.cards.length;
      if (n >= 13 && t.cards[n - 13].rank === 13 && this.isRun(t.cards, n - 13)) {
        const f = this.foundations.find((f) => !f.cards.length);
        for (let k = 0; k < 13; k++) this.moveCards(t, t.cards.length - 1, f);
        return true;
      }
    }
    return false;
  }

  isWon() { return this.foundations.every((f) => f.cards.length === 13); }

  progress() {
    return [this.cardCount(this.foundations), -this.faceDownCount(this.tableaus), -this.stock.cards.length];
  }
}
