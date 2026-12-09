import { Game } from '../core/game.js';

/** 台札と ±1 で繋がるか */
export function isNeighbor(a, b, wrap) {
  const d = Math.abs(a.rank - b.rank);
  return d === 1 || (wrap && d === 12);
}

export class TriPeaks extends Game {
  static id = 'tripeaks';
  static nameEn = 'TriPeaks';
  static nameJa = 'トライピークス';
  static icon = 'C';
  static options = [
    {
      key: 'wrap', label: 'AとKのつながり', def: 'on',
      choices: [
        { value: 'on', label: 'あり（K→A、A→Kも可）', short: 'A-K連結あり' },
        { value: 'off', label: 'なし', short: 'A-K連結なし' },
      ],
    },
  ];

  setup(deck) {
    // row0: 3, row1: 6, row2: 9, row3: 10
    this.rows = [[], [], [], []];
    const counts = [3, 6, 9, 10];
    counts.forEach((n, r) => {
      for (let k = 0; k < n; k++) {
        const p = this.addPile(`t${r}_${k}`, 'slot', { r, k, noSlot: true });
        this.deal(deck, p, 1, r === 3);
        this.rows[r].push(p);
      }
    });
    // 覆っているカード
    for (const p of this.rows[0]) p.children = [this.rows[1][2 * p.k], this.rows[1][2 * p.k + 1]];
    for (const p of this.rows[1]) {
      const peak = Math.floor(p.k / 2);
      p.children = [this.rows[2][p.k + peak], this.rows[2][p.k + peak + 1]];
    }
    for (const p of this.rows[2]) p.children = [this.rows[3][p.k], this.rows[3][p.k + 1]];
    for (const p of this.rows[3]) p.children = [];

    this.stock = this.addPile('stock', 'stock', { label: '✕' });
    this.waste = this.addPile('waste', 'waste');
    this.deal(deck, this.waste, 1, true);
    this.deal(deck, this.stock, deck.length, false);
  }

  get slots() { return this.rows.flat(); }
  get wrap() { return this.opts.wrap === 'on'; }

  layout(W, H) {
    this.fit(W, H, 10, 3.65, { gap: 0.05 });
    const s = this.cw + this.gap;
    const vy = this.ch * 0.5;
    const xr = (r, k) => {
      if (r === 3) return k;
      if (r === 2) return k + 0.5;
      if (r === 1) return k + Math.floor(k / 2) + 1;
      return 3 * k + 1.5;
    };
    for (const p of this.slots) this.place(p, this.ox + xr(p.r, p.k) * s, this.oy + p.r * vy);
    const by = this.oy + 3 * vy + this.ch + Math.max(this.gap * 2, 10);
    this.place(this.stock, W / 2 - this.cw - this.gap * 2, by);
    this.place(this.waste, W / 2 + this.gap * 2, by);
  }

  pileBadge(p) { return p === this.stock && p.cards.length ? `${p.cards.length}` : null; }

  isFree(p) { return p.cards.length > 0 && p.children.every((c) => !c.cards.length); }
  playable(p) {
    const w = this.top(this.waste);
    return p.kind === 'slot' && this.isFree(p) && (!w || isNeighbor(p.cards[0], w, this.wrap));
  }

  canDrag(p, i) { return p.kind === 'slot' && this.isTop(p, i) && this.isFree(p); }
  canDrop(p, i, t) { return t === this.waste && this.playable(p); }
  findTarget(p, i) { return this.canDrop(p, i, this.waste) ? this.waste : null; }

  tap(p) {
    if (p === this.stock && p.cards.length) {
      this.moveCards(p, p.cards.length - 1, this.waste, true);
      return true;
    }
    return false;
  }

  normalize() {
    for (const p of this.slots) if (this.isFree(p)) p.cards[0].faceUp = true;
  }

  isWon() { return this.slots.every((p) => !p.cards.length); }
  isStuck() { return !this.stock.cards.length && !this.slots.some((p) => this.playable(p)); }
}
