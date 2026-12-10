import { Game, isAltSeq } from '../core/game.js';
import { isRed, RANK_LABEL } from '../core/cards.js';

export class Canfield extends Game {
  static id = 'canfield';
  static nameEn = 'Canfield';
  static nameJa = 'キャンフィールド';
  static icon = 'D';
  static autoFoundation = true;
  static options = [
    {
      key: 'draw', label: '山札のめくり枚数', def: '3',
      choices: [
        { value: '3', label: '3枚ずつ', short: '3枚めくり' },
        { value: '1', label: '1枚ずつ', short: '1枚めくり' },
      ],
    },
    {
      key: 'passes', label: '山札の周回', def: 'inf',
      choices: [
        { value: 'inf', label: '無制限', short: '周回無制限' },
        { value: '1', label: '1回のみ', short: '1周のみ' },
      ],
    },
  ];

  setup(deck) {
    this.stock = this.addPile('stock', 'stock');
    this.waste = this.addPile('waste', 'waste');
    for (let k = 0; k < 4; k++) this.addPile('f' + k, 'foundation');
    this.reserve = this.addPile('reserve', 'reserve', { label: '', badgeBelow: true });
    for (let k = 0; k < 4; k++) this.addPile('t' + k, 'tableau');
    this.deal(deck, this.reserve, 12, false);
    this.deal(deck, this.reserve, 1, true);
    const f0 = this.foundations[0];
    this.deal(deck, f0, 1, true);
    this.base = f0.cards[0].rank;
    for (const t of this.tableaus) this.deal(deck, t, 1, true);
    this.deal(deck, this.stock, deck.length, false);
    this.redeals = 0;
  }

  get drawN() { return Number(this.opts.draw); }
  get maxRedeals() { return this.opts.passes === 'inf' ? Infinity : 0; }

  layout(W, H) {
    this.fit(W, H, 7, 3.3);
    const y2 = this.oy + this.ch + Math.max(this.gap, 8);
    this.place(this.stock, this.colX(0), this.oy);
    this.place(this.waste, this.colX(1), this.oy, { dx: Math.round(this.cw * 0.28), fanLast: this.drawN === 3 ? 3 : 1 });
    this.foundations.forEach((f, k) => this.place(f, this.colX(3 + k), this.oy));
    this.place(this.reserve, this.colX(0), y2, { ddy: Math.max(1, Math.round(this.ch * 0.025)) });
    this.tableaus.forEach((t, k) => this.place(t, this.colX(3 + k), y2, { dy: this.fanUp() }));
  }

  slotLabel(p) {
    if (p === this.stock) return this.redeals < this.maxRedeals ? '↻' : '✕';
    if (p.kind === 'foundation') return RANK_LABEL[this.base];
    return '';
  }
  pileBadge(p) {
    if (p === this.reserve) return `${p.cards.length}`;
    return null;
  }

  relRank(c) { return ((c.rank - this.base + 13) % 13) + 1; }
  /** a の上に b を置けるか（K の上に Q…、A の上に K も可） */
  downOk = (a, b) => (a.rank - b.rank + 13) % 13 === 1;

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
    if (p.kind === 'waste' || p.kind === 'reserve') return this.isTop(p, i);
    if (p.kind === 'tableau') return isAltSeq(p.cards, i, this.downOk);
    return false;
  }

  canDrop(p, i, t) {
    const c = p.cards[i];
    const n = p.cards.length - i;
    if (t.kind === 'foundation') {
      if (n !== 1) return false;
      const top = this.top(t);
      return top ? top.suit === c.suit && this.relRank(c) === this.relRank(top) + 1 : this.relRank(c) === 1;
    }
    if (t.kind === 'tableau') {
      const top = this.top(t);
      if (!top) return true;
      return isRed(top) !== isRed(c) && this.downOk(top, c);
    }
    return false;
  }

  normalize() {
    const r = this.top(this.reserve);
    if (r) r.faceUp = true;
  }

  /** 空いた列には、移動が終わってから予備札を自動補充 */
  followUp() {
    const t = this.tableaus.find((t) => !t.cards.length);
    if (!t || !this.reserve.cards.length) return false;
    this.moveCards(this.reserve, this.reserve.cards.length - 1, t, true);
    return true;
  }

  progress() {
    return [
      this.cardCount(this.foundations),
      -this.reserve.cards.length,
      -(this.stock.cards.length + this.waste.cards.length),
    ];
  }
  searchKey() { return this.maxRedeals === Infinity ? '' : String(this.redeals); }

  isWon() { return this.foundations.every((f) => f.cards.length === 13); }

  canAutoComplete() {
    if (this.isWon() || this.stock.cards.length || this.waste.cards.length || this.reserve.cards.length) return false;
    return this.tableaus.every((t) =>
      t.cards.every((c, j) => j === 0 || this.relRank(t.cards[j - 1]) > this.relRank(c)));
  }

  saveExtra() { return { redeals: this.redeals }; }
  loadExtra(e) { this.redeals = e.redeals; }
}
