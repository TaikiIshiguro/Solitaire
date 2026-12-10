import { Game, isAltSeq } from '../core/game.js';
import { isRed } from '../core/cards.js';

export class FreeCell extends Game {
  static id = 'freecell';
  static nameEn = 'FreeCell';
  static nameJa = 'フリーセル';
  static icon = 'H';
  static autoFoundation = true;
  static options = [];

  setup(deck) {
    for (let k = 0; k < 4; k++) this.addPile('c' + k, 'cell');
    for (let k = 0; k < 4; k++) this.addPile('f' + k, 'foundation', { label: 'A' });
    for (let k = 0; k < 8; k++) this.addPile('t' + k, 'tableau');
    const ts = this.tableaus;
    let k = 0;
    while (deck.length) this.deal(deck, ts[k++ % 8], 1, true);
  }

  dealOrigin() { return null; }

  layout(W, H) {
    this.fit(W, H, 8, 3.4, { gap: 0.1 });
    const y2 = this.oy + this.ch + Math.max(this.gap * 1.5, 8);
    this.cells.forEach((c, k) => this.place(c, this.colX(k), this.oy));
    this.foundations.forEach((f, k) => this.place(f, this.colX(4 + k), this.oy));
    this.tableaus.forEach((t, k) => this.place(t, this.colX(k), y2, { dy: this.fanUp() }));
  }

  canDrag(p, i) {
    if (p.kind === 'cell') return this.isTop(p, i);
    if (p.kind === 'tableau') return isAltSeq(p.cards, i);
    return false;
  }

  maxMove(target) {
    const free = this.cells.filter((c) => !c.cards.length).length;
    const empty = this.tableaus.filter((t) => !t.cards.length && t !== target).length;
    return (free + 1) * 2 ** empty;
  }

  canDrop(p, i, t) {
    const c = p.cards[i];
    const n = p.cards.length - i;
    if (t.kind === 'foundation') {
      if (n !== 1) return false;
      const top = this.top(t);
      return top ? top.suit === c.suit && c.rank === top.rank + 1 : c.rank === 1;
    }
    if (t.kind === 'cell') return n === 1 && !t.cards.length;
    if (t.kind === 'tableau') {
      if (n > this.maxMove(t)) return false;
      const top = this.top(t);
      if (!top) return true;
      return isRed(top) !== isRed(c) && top.rank === c.rank + 1;
    }
    return false;
  }

  isWon() { return this.foundations.every((f) => f.cards.length === 13); }

  progress() { return [this.cardCount(this.foundations)]; }
  // フリーセル・空き列の位置の違いは同一局面とみなす
  stateKey() {
    const ids = (p) => p.cards.map((c) => c.id).join(',');
    return [
      this.cells.map(ids).sort().join(';'),
      this.foundations.map(ids).join(';'),
      this.tableaus.map(ids).sort().join(';'),
    ].join('|');
  }

  canAutoComplete() {
    if (this.isWon()) return false;
    // 全列が上から下へ降順に並んでいれば、残りは順に組札へ送れる
    return this.tableaus.every((t) => t.cards.every((c, j) => j === 0 || t.cards[j - 1].rank > c.rank));
  }
}
