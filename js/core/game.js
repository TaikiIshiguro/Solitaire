// ゲーム共通基底クラス
// 各ゲームはこれを継承し、setup / layout / canDrag / canDrop / tap / isWon などを実装する。

import { makeDeck, isRed } from './cards.js';

const GAP = 0.14;

export class Game {
  /** ルール設定の定義: [{ key, label, choices: [{ value, label, short }], def }] */
  static options = [];
  /** 「組札へ自動移動」設定を持つか */
  static autoFoundation = false;

  constructor(opts) {
    this.opts = opts;
    this.piles = [];
    this.sel = [];
    this.notify = () => {};
    this.cw = 60;
    this.ch = 84;
  }

  // ---------- 初期化 ----------
  /** ゲームで使うカード一式（シャッフル前） */
  createCards() {
    return makeDeck();
  }

  addPile(id, kind, extra = {}) {
    const p = { id, kind, cards: [], x: 0, y: 0, dx: 0, dy: 0, ddx: 0, ddy: 0, ...extra };
    this.piles.push(p);
    return p;
  }

  /** deck の末尾から n 枚を pile に配る */
  deal(deck, pile, n, faceUp) {
    for (let k = 0; k < n; k++) {
      const c = deck.pop();
      c.faceUp = faceUp;
      pile.cards.push(c);
    }
  }

  // ---------- 参照 ----------
  get foundations() { return this.piles.filter((p) => p.kind === 'foundation'); }
  get tableaus() { return this.piles.filter((p) => p.kind === 'tableau'); }
  get cells() { return this.piles.filter((p) => p.kind === 'cell'); }
  top(p) { return p.cards[p.cards.length - 1]; }
  isTop(p, i) { return i >= 0 && i === p.cards.length - 1; }
  pileOf(card) { return this.piles.find((p) => p.cards.includes(card)); }

  // ---------- 操作 ----------
  moveCards(from, i, to, faceUp) {
    const cs = from.cards.splice(i);
    if (faceUp !== undefined) cs.forEach((c) => (c.faceUp = faceUp));
    to.cards.push(...cs);
  }

  canDrag() { return false; }
  canDrop() { return false; }
  drop(p, i, t) { this.moveCards(p, i, t); }
  /** タップ時の独自処理。true=状態変更あり（Undo対象）, 'ui'=選択のみ変更, false=何もしない */
  tap() { return false; }
  /** 操作後の整形（表返しなど）。Table が状態変更後に呼ぶ */
  normalize() {}
  isWon() { return false; }
  /** 手詰まり判定（判定できるゲームのみ） */
  isStuck() { return false; }
  canAutoComplete() { return false; }
  saveExtra() { return null; }
  loadExtra() {}
  slotLabel(p) { return p.label || ''; }
  pileBadge() { return null; }
  dealOrigin() { return this.piles.find((p) => p.kind === 'stock') || null; }

  // ---------- 選択（ペア除去系） ----------
  isSelected(c) { return this.sel.includes(c); }
  clearSelection() {
    const had = this.sel.length > 0;
    this.sel = [];
    return had;
  }

  // ---------- タップでの自動移動先 ----------
  targetOrder(p, i) {
    const ts = this.tableaus.filter((t) => t !== p);
    const nonEmpty = ts.filter((t) => t.cards.length);
    // 列の一番下から動かす場合、空き列へ移しても意味がないので除外
    const empty = p.kind === 'tableau' && i === 0 ? [] : ts.filter((t) => !t.cards.length);
    return [...this.foundations, ...nonEmpty, ...empty, ...this.cells];
  }
  findTarget(p, i) {
    return this.targetOrder(p, i).find((t) => t !== p && this.canDrop(p, i, t)) || null;
  }

  // ---------- 組札への自動移動 ----------
  relRank(card) { return card.rank; }
  autoSources() {
    return this.piles.filter((p) => ['tableau', 'waste', 'cell', 'reserve'].includes(p.kind));
  }
  /** 安全な（今後の手を妨げない）カードか：反対色の組札が rank-1 以上まで進んでいれば安全 */
  isSafe(card) {
    const r = this.relRank(card);
    if (r <= 2) return true;
    const prog = {};
    for (const f of this.foundations) {
      const t = this.top(f);
      if (t) prog[t.suit] = Math.max(prog[t.suit] || 0, this.relRank(t));
    }
    const opp = isRed(card) ? ['S', 'C'] : ['H', 'D'];
    return opp.every((s) => (prog[s] || 0) >= r - 1);
  }
  autoFoundationStep(safeOnly) {
    for (const s of this.autoSources()) {
      const i = s.cards.length - 1;
      if (i < 0 || !s.cards[i].faceUp) continue;
      if (safeOnly && !this.isSafe(s.cards[i])) continue;
      for (const f of this.foundations) {
        if (this.canDrop(s, i, f)) {
          this.drop(s, i, f);
          this.normalize();
          return true;
        }
      }
    }
    return false;
  }

  // ---------- レイアウト補助 ----------
  /** 横 cols 枚、縦 rows 枚ぶん（カード高さ単位）が収まるカード幅を決める */
  fit(W, H, cols, rows, { gap = GAP, max = 120 } = {}) {
    const pad = Math.round(Math.max(6, Math.min(16, W * 0.02)));
    let cw = (W - 2 * pad) / (cols + (cols - 1) * gap);
    cw = Math.min(cw, (H - 2 * pad) / (rows * 1.4), max);
    cw = Math.max(20, Math.floor(cw));
    this.cw = cw;
    this.ch = Math.round(cw * 1.4);
    this.gap = Math.round(cw * gap);
    this.pad = pad;
    const totalW = cols * cw + (cols - 1) * this.gap;
    this.ox = Math.round((W - totalW) / 2);
    this.oy = pad;
    return cw;
  }
  get compact() { return this.cw < 70; }
  colX(k) { return this.ox + k * (this.cw + this.gap); }
  fanUp() { return Math.round(this.ch * (this.compact ? 0.36 : 0.25)); }
  fanDown() { return Math.round(this.ch * (this.compact ? 0.1 : 0.11)); }
  place(p, x, y, extra = {}) {
    Object.assign(p, { x: Math.round(x), y: Math.round(y) }, extra);
  }
}

/** 色違い・降順に並んでいるか（i 番目から最後まで） */
export function isAltSeq(cards, i, rankOk = (a, b) => a.rank === b.rank + 1) {
  for (let j = i; j < cards.length - 1; j++) {
    const a = cards[j], b = cards[j + 1];
    if (!a.faceUp || !b.faceUp || isRed(a) === isRed(b) || !rankOk(a, b)) return false;
  }
  return cards[i] && cards[i].faceUp;
}
