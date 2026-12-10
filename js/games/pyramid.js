import { Game } from '../core/game.js';

export class Pyramid extends Game {
  static id = 'pyramid';
  static nameEn = 'Pyramid';
  static nameJa = 'ピラミッド';
  static icon = 'D';
  static options = [
    {
      key: 'passes', label: '山札の周回', def: '1',
      choices: [
        { value: '1', label: '1回のみ', short: '1周のみ' },
        { value: '3', label: '3回まで', short: '3周まで' },
        { value: 'inf', label: '無制限', short: '周回無制限' },
      ],
    },
  ];

  setup(deck) {
    this.slots = [];
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c <= r; c++) {
        const p = this.addPile(`p${r}_${c}`, 'slot', { r, c, noSlot: true });
        this.deal(deck, p, 1, true);
        this.slots.push(p);
      }
    }
    this.stock = this.addPile('stock', 'stock');
    this.waste = this.addPile('waste', 'waste');
    this.discard = this.addPile('discard', 'discard', { label: '' });
    this.deal(deck, this.stock, deck.length, false);
    this.recycles = 0;
    this.pending = null;
  }

  get maxRecycles() { return this.opts.passes === 'inf' ? Infinity : Number(this.opts.passes) - 1; }

  slotAt(r, c) { return this.slots[(r * (r + 1)) / 2 + c]; }

  layout(W, H) {
    this.fit(W, H, 7, 4.15, { gap: 0.1 });
    const step = this.cw + this.gap;
    const cx = W / 2;
    for (const p of this.slots) {
      this.place(p, cx - this.cw / 2 - (p.r * step) / 2 + p.c * step, this.oy + p.r * this.ch * 0.5);
    }
    this.place(this.stock, this.colX(0), this.oy);
    this.place(this.waste, this.colX(1), this.oy);
    this.place(this.discard, this.colX(6), this.oy);
  }

  slotLabel(p) {
    if (p === this.stock) return this.recycles < this.maxRecycles ? '↻' : '✕';
    return '';
  }
  pileBadge(p) {
    if (p === this.stock && this.maxRecycles !== Infinity) return `残り${Math.max(0, this.maxRecycles - this.recycles + 1)}周`;
    return null;
  }

  isFree(p) {
    if (!p.cards.length) return false;
    if (p.kind === 'waste') return true;
    if (p.kind !== 'slot') return false;
    if (p.r === 6) return true;
    return !this.slotAt(p.r + 1, p.c).cards.length && !this.slotAt(p.r + 1, p.c + 1).cards.length;
  }
  available(p, i) { return this.isTop(p, i) && this.isFree(p); }
  freeCards() { return this.piles.filter((p) => this.isFree(p)).map((p) => this.top(p)); }

  canDrag(p, i) { return this.available(p, i); }
  canDrop(p, i, t) {
    const c = p.cards[i];
    if (t === this.discard) return c.rank === 13;
    const top = this.top(t);
    return !!top && this.isFree(t) && top.rank + c.rank === 13;
  }
  /** ペアは一度相手のカードに重ねてから、後続処理で捨て札へ移す */
  drop(p, i, t) {
    this.sel = [];
    this.moveCards(p, i, t);
    if (t !== this.discard) this.pending = t.id;
  }
  followUp() {
    if (!this.pending) return false;
    const t = this.piles.find((p) => p.id === this.pending);
    this.pending = null;
    this.moveCards(t, t.cards.length - 2, this.discard);
    return true;
  }
  findTarget() { return null; }

  tap(p, i) {
    if (p === this.stock) {
      this.sel = [];
      if (this.stock.cards.length) {
        this.moveCards(this.stock, this.stock.cards.length - 1, this.waste, true);
        return true;
      }
      if (this.waste.cards.length && this.recycles < this.maxRecycles) {
        this.stock.cards = this.waste.cards.reverse().map((c) => ((c.faceUp = false), c));
        this.waste.cards = [];
        this.recycles++;
        return true;
      }
      return false;
    }
    if (!this.available(p, i)) return this.clearSelection() ? 'ui' : false;
    const c = p.cards[i];
    if (c.rank === 13) {
      this.drop(p, i, this.discard);
      return true;
    }
    const s = this.sel[0];
    if (s === c) {
      this.sel = [];
      return 'ui';
    }
    if (s && s.rank + c.rank === 13) {
      const sp = this.pileOf(s);
      this.drop(p, i, sp);
      return true;
    }
    this.sel = [c];
    return 'ui';
  }

  isWon() { return this.slots.every((p) => !p.cards.length); }

  isStuck() {
    const free = this.freeCards();
    if (free.some((c) => c.rank === 13)) return false;
    for (let a = 0; a < free.length; a++)
      for (let b = a + 1; b < free.length; b++) if (free[a].rank + free[b].rank === 13) return false;
    if (this.stock.cards.length) return false;
    return !(this.waste.cards.length && this.recycles < this.maxRecycles);
  }

  saveExtra() { return { recycles: this.recycles, pending: this.pending }; }
  loadExtra(e) {
    this.recycles = e.recycles;
    this.pending = e.pending;
  }
}
