import { Game, isAltSeq } from '../core/game.js';
import { isRed } from '../core/cards.js';

export class Klondike extends Game {
  static id = 'klondike';
  static nameEn = 'Klondike';
  static nameJa = 'クロンダイク';
  static icon = 'S';
  static autoFoundation = true;
  static options = [
    {
      key: 'draw', label: '山札のめくり枚数', def: '1',
      choices: [
        { value: '1', label: '1枚ずつ', short: '1枚めくり' },
        { value: '3', label: '3枚ずつ', short: '3枚めくり' },
      ],
    },
    {
      key: 'passes', label: '山札の周回', def: 'inf',
      choices: [
        { value: 'inf', label: '無制限', short: '周回無制限' },
        { value: '3', label: '3回まで', short: '3周まで' },
        { value: '1', label: '1回のみ', short: '1周のみ' },
      ],
    },
  ];

  setup(deck) {
    this.stock = this.addPile('stock', 'stock');
    this.waste = this.addPile('waste', 'waste');
    for (let k = 0; k < 4; k++) this.addPile('f' + k, 'foundation', { label: 'A' });
    for (let k = 0; k < 7; k++) {
      const t = this.addPile('t' + k, 'tableau', { label: 'K' });
      this.deal(deck, t, k, false);
      this.deal(deck, t, 1, true);
    }
    this.deal(deck, this.stock, deck.length, false);
    this.redeals = 0;
  }

  get drawN() { return Number(this.opts.draw); }
  get maxRedeals() { return this.opts.passes === 'inf' ? Infinity : Number(this.opts.passes) - 1; }

  layout(W, H) {
    this.fit(W, H, 7, 3.3);
    const y2 = this.oy + this.ch + Math.max(this.gap, 8);
    this.place(this.stock, this.colX(0), this.oy);
    this.place(this.waste, this.colX(1), this.oy, { dx: Math.round(this.cw * 0.28), fanLast: this.drawN === 3 ? 3 : 1 });
    this.foundations.forEach((f, k) => this.place(f, this.colX(3 + k), this.oy));
    this.tableaus.forEach((t, k) => this.place(t, this.colX(k), y2, { dy: this.fanUp(), ddy: this.fanDown() }));
  }

  slotLabel(p) {
    if (p === this.stock) return this.redeals < this.maxRedeals || this.maxRedeals === Infinity ? '↻' : '✕';
    return p.label || '';
  }
  pileBadge(p) {
    if (p === this.stock && this.maxRedeals !== Infinity) return `残り${Math.max(0, this.maxRedeals - this.redeals + 1)}周`;
    return null;
  }

  tap(p) {
    if (p !== this.stock) return false;
    if (this.stock.cards.length) {
      const n = Math.min(this.drawN, this.stock.cards.length);
      for (let k = 0; k < n; k++) this.moveCards(this.stock, this.stock.cards.length - 1, this.waste, true);
      return true;
    }
    if (this.waste.cards.length && this.redeals < this.maxRedeals) {
      this.stock.cards = this.waste.cards.reverse().map((c) => ((c.faceUp = false), c));
      this.waste.cards = [];
      this.redeals++;
      return true;
    }
    return false;
  }

  canDrag(p, i) {
    if (p.kind === 'waste' || p.kind === 'foundation') return this.isTop(p, i);
    if (p.kind === 'tableau') return isAltSeq(p.cards, i);
    return false;
  }

  canDrop(p, i, t) {
    const c = p.cards[i];
    const n = p.cards.length - i;
    if (t.kind === 'foundation') {
      if (n !== 1) return false;
      const top = this.top(t);
      return top ? top.suit === c.suit && c.rank === top.rank + 1 : c.rank === 1;
    }
    if (t.kind === 'tableau') {
      const top = this.top(t);
      if (!top) return c.rank === 13;
      return top.faceUp && isRed(top) !== isRed(c) && top.rank === c.rank + 1;
    }
    return false;
  }

  normalize() {
    for (const t of this.tableaus) {
      const top = this.top(t);
      if (top && !top.faceUp) top.faceUp = true;
    }
  }

  isWon() { return this.foundations.every((f) => f.cards.length === 13); }

  canAutoComplete() {
    return !this.stock.cards.length && !this.waste.cards.length &&
      this.tableaus.every((t) => t.cards.every((c) => c.faceUp)) && !this.isWon();
  }

  progress() {
    return [
      this.cardCount(this.foundations),
      -this.faceDownCount(this.tableaus),
      -(this.stock.cards.length + this.waste.cards.length),
    ];
  }
  // 周回無制限なら周回数は局面の違いにならない
  searchKey() { return this.maxRedeals === Infinity ? '' : String(this.redeals); }

  saveExtra() { return { redeals: this.redeals }; }
  loadExtra(e) { this.redeals = e.redeals; }
}
