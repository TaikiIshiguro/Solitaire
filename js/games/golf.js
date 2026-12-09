import { Game } from '../core/game.js';
import { isNeighbor } from './tripeaks.js';

export class Golf extends Game {
  static id = 'golf';
  static nameEn = 'Golf';
  static nameJa = 'ゴルフ';
  static icon = 'C';
  static options = [
    {
      key: 'wrap', label: 'AとKのつながり', def: 'off',
      choices: [
        { value: 'off', label: 'なし', short: 'A-K連結なし' },
        { value: 'on', label: 'あり（K→A、A→Kも可）', short: 'A-K連結あり' },
      ],
    },
  ];

  setup(deck) {
    for (let k = 0; k < 7; k++) this.deal(deck, this.addPile('t' + k, 'tableau'), 5, true);
    this.stock = this.addPile('stock', 'stock', { label: '✕' });
    this.waste = this.addPile('waste', 'waste');
    this.deal(deck, this.waste, 1, true);
    this.deal(deck, this.stock, deck.length, false);
  }

  get wrap() { return this.opts.wrap === 'on'; }

  layout(W, H) {
    this.fit(W, H, 7, 3.75);
    const dy = this.fanUp();
    this.tableaus.forEach((t, k) => this.place(t, this.colX(k), this.oy, { dy }));
    const by = this.oy + this.ch + 4 * dy + Math.max(this.gap * 2, 12);
    this.place(this.stock, W / 2 - this.cw - this.gap * 2, by);
    this.place(this.waste, W / 2 + this.gap * 2, by);
  }

  pileBadge(p) { return p === this.stock && p.cards.length ? `${p.cards.length}` : null; }

  playable(t) {
    const c = this.top(t), w = this.top(this.waste);
    return !!c && t.kind === 'tableau' && (!w || isNeighbor(c, w, this.wrap));
  }
  canDrag(p, i) { return p.kind === 'tableau' && this.isTop(p, i); }
  canDrop(p, i, t) { return t === this.waste && this.playable(p); }
  findTarget(p, i) { return this.canDrop(p, i, this.waste) ? this.waste : null; }

  tap(p) {
    if (p === this.stock && p.cards.length) {
      this.moveCards(p, p.cards.length - 1, this.waste, true);
      return true;
    }
    return false;
  }

  isWon() { return this.tableaus.every((t) => !t.cards.length); }
  isStuck() { return !this.stock.cards.length && !this.tableaus.some((t) => this.playable(t)); }
}
