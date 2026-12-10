import { Game } from '../core/game.js';

export class Couple extends Game {
  static id = 'couple';
  static nameEn = 'Couple';
  static nameJa = 'カップル';
  static icon = 'H';
  static options = [
    {
      key: 'adj', label: '隣り合う判定', def: '8',
      choices: [
        { value: '8', label: '縦・横・斜め（8方向）', short: '8方向' },
        { value: '4', label: '縦・横のみ（4方向）', short: '4方向' },
      ],
    },
  ];

  setup(deck) {
    this.grid = [];
    for (let k = 0; k < 25; k++) {
      const p = this.addPile('g' + k, 'slot', { k, r: Math.floor(k / 5), c: k % 5 });
      this.deal(deck, p, 1, true);
      this.grid.push(p);
    }
    this.stock = this.addPile('stock', 'stock', { label: '詰' });
    this.discard = this.addPile('discard', 'discard');
    this.deal(deck, this.stock, deck.length, false);
    this.pending = null;
  }

  layout(W, H) {
    this.fit(W, H, 6, 5.45, { gap: 0.1 });
    const step = this.ch + this.gap;
    for (const p of this.grid) this.place(p, this.colX(p.c), this.oy + p.r * step);
    this.place(this.stock, this.colX(5), this.oy);
    this.place(this.discard, this.colX(5), this.oy + 2 * step);
  }

  pileBadge(p) {
    if (p === this.stock) return this.canConsolidate() ? '詰める' : `${p.cards.length}`;
    if (p === this.discard && p.cards.length) return `${p.cards.length / 2}組`;
    return null;
  }

  adjacent(a, b) {
    const dr = Math.abs(a.r - b.r), dc = Math.abs(a.c - b.c);
    if (a === b) return false;
    return this.opts.adj === '4' ? dr + dc === 1 : dr <= 1 && dc <= 1;
  }
  pairable(a, b) {
    return a.cards.length && b.cards.length && this.adjacent(a, b) && a.cards[0].rank === b.cards[0].rank;
  }

  canConsolidate() {
    const firstEmpty = this.grid.findIndex((p) => !p.cards.length);
    if (firstEmpty < 0) return false;
    if (this.stock.cards.length) return true;
    return this.grid.slice(firstEmpty).some((p) => p.cards.length);
  }

  /** 残りのカードを左上から順に詰め（1枚ずつ）、空いた場所に山札から補充する */
  consolidate() {
    const src = this.grid.filter((p) => p.cards.length);
    src.forEach((p, k) => {
      if (p !== this.grid[k]) this.moveCards(p, 0, this.grid[k]);
    });
    for (let k = src.length; k < 25 && this.stock.cards.length; k++) {
      this.moveCards(this.stock, this.stock.cards.length - 1, this.grid[k], true);
    }
  }

  canDrag(p, i) { return p.kind === 'slot' && i === 0; }
  canDrop(p, i, t) { return t.kind === 'slot' && this.pairable(p, t); }
  /** ペアは一度相手のカードに重ねてから、後続処理で捨て札へ移す */
  drop(p, i, t) {
    this.sel = [];
    this.moveCards(p, 0, t);
    this.pending = t.id;
  }
  followUp() {
    if (!this.pending) return false;
    const t = this.piles.find((p) => p.id === this.pending);
    this.pending = null;
    this.moveCards(t, 0, this.discard);
    return true;
  }
  saveExtra() { return { pending: this.pending }; }
  loadExtra(e) { this.pending = e.pending; }
  findTarget() { return null; }

  tap(p, i) {
    if (p === this.stock) {
      this.sel = [];
      if (!this.canConsolidate()) return false;
      this.consolidate();
      return true;
    }
    if (p.kind !== 'slot' || i < 0) return this.clearSelection() ? 'ui' : false;
    const c = p.cards[0];
    const s = this.sel[0];
    if (s === c) {
      this.sel = [];
      return 'ui';
    }
    if (s && this.pairable(this.pileOf(s), p)) {
      this.drop(p, 0, this.pileOf(s));
      return true;
    }
    this.sel = [c];
    return 'ui';
  }

  hasPair() {
    for (const a of this.grid) for (const b of this.grid) if (this.pairable(a, b)) return true;
    return false;
  }

  isWon() { return this.discard.cards.length === 52; }
  isStuck() { return !this.isWon() && !this.hasPair() && !this.canConsolidate(); }
}
