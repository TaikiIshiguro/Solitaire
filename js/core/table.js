// 盤面：描画・入力（ドラッグ&ドロップ／タップ）・Undo・自動移動

import { cardSvg, cardLabel } from './cardSvg.js';

const DRAG_THRESHOLD = 6;
const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export class Table {
  /**
   * @param {HTMLElement} el 盤面要素
   * @param {object} hooks { onChange, onFirstMove, onWin, onMessage }
   */
  constructor(el, hooks) {
    this.el = el;
    this.hooks = hooks;
    this.game = null;
    this.cardEls = new Map();
    this.slotEls = new Map();
    this.badgeEls = new Map();
    this.pos = new Map();
    this.press = null;
    this.autoFoundation = true;
    this.timers = new Set();

    this.onDown = this.onDown.bind(this);
    this.onMove = this.onMove.bind(this);
    this.onUp = this.onUp.bind(this);
    el.addEventListener('pointerdown', this.onDown);
    window.addEventListener('pointermove', this.onMove);
    window.addEventListener('pointerup', this.onUp);
    window.addEventListener('pointercancel', this.onUp);
    el.addEventListener('contextmenu', (e) => e.preventDefault());

    this.ro = new ResizeObserver(() => this.relayout());
    this.ro.observe(el);
  }

  destroy() {
    this.ro.disconnect();
    window.removeEventListener('pointermove', this.onMove);
    window.removeEventListener('pointerup', this.onUp);
    window.removeEventListener('pointercancel', this.onUp);
    this.clearTimers();
  }

  later(fn, ms) {
    const t = setTimeout(() => {
      this.timers.delete(t);
      fn();
    }, ms);
    this.timers.add(t);
    return t;
  }
  clearTimers() {
    for (const t of this.timers) clearTimeout(t);
    this.timers.clear();
  }

  // ---------- ゲーム開始 ----------
  start(game) {
    this.clearTimers();
    this.game = game;
    game.notify = (msg) => this.hooks.onMessage?.(msg);
    this.undoStack = [];
    this.moves = 0;
    this.started = false;
    this.won = false;
    this.stuckShown = false;
    this.busy = false;
    this.press = null;
    this.el.classList.remove('celebrate');
    this.el.innerHTML = '';
    this.cardEls.clear();
    this.slotEls.clear();
    this.badgeEls.clear();
    this.pos.clear();

    for (const p of game.piles) {
      const s = document.createElement('div');
      s.className = 'slot' + (p.noSlot ? ' ghost' : '');
      s.dataset.pile = p.id;
      s.innerHTML = '<span></span>';
      this.el.appendChild(s);
      this.slotEls.set(p.id, s);
      const b = document.createElement('div');
      b.className = 'badge';
      this.el.appendChild(b);
      this.badgeEls.set(p.id, b);
    }
    for (const p of game.piles) {
      for (const c of p.cards) {
        const e = document.createElement('div');
        e.className = 'card';
        e.dataset.id = c.id;
        this.el.appendChild(e);
        this.cardEls.set(c.id, e);
      }
    }
    this.layoutGame();
    this.dealAnimation();
    this.hooks.onChange?.();
  }

  dealAnimation() {
    const g = this.game;
    const origin = g.dealOrigin();
    const ox = origin ? origin.x : (this.W - g.cw) / 2;
    const oy = origin ? origin.y : -g.ch * 1.2;
    this.el.classList.add('instant');
    for (const e of this.cardEls.values()) {
      e.style.transform = `translate(${ox}px, ${oy}px)`;
      e.style.zIndex = 1;
    }
    void this.el.offsetWidth;
    this.el.classList.remove('instant');
    if (reduceMotion()) {
      this.render();
      return;
    }
    let k = 0;
    const delayed = [];
    for (const p of g.piles) {
      if (p === origin) continue;
      for (const c of p.cards) {
        const e = this.cardEls.get(c.id);
        e.style.transitionDelay = `${Math.min(k++ * 14, 900)}ms`;
        delayed.push(e);
      }
    }
    this.render();
    setTimeout(() => delayed.forEach((e) => (e.style.transitionDelay = '')), 1300);
  }

  // ---------- レイアウト ----------
  layoutGame() {
    this.W = this.el.clientWidth;
    this.H = this.el.clientHeight;
    if (!this.W || !this.H || !this.game) return false;
    const g = this.game;
    g.layout(this.W, this.H);
    this.el.style.setProperty('--cw', g.cw + 'px');
    this.el.style.setProperty('--ch', g.ch + 'px');
    this.variant = g.cw < 70 ? 'compact' : 'normal';
    this.el.classList.toggle('compact', this.variant === 'compact');
    return true;
  }

  relayout() {
    if (!this.game) return;
    if (this.el.clientWidth === this.W && this.el.clientHeight === this.H) return;
    if (!this.layoutGame()) return;
    this.el.classList.add('instant');
    this.render();
    void this.el.offsetWidth;
    this.el.classList.remove('instant');
  }

  /** パイル内の各カードの座標を計算 */
  pilePositions(p) {
    const g = this.game;
    const n = p.cards.length;
    const fanFrom = p.fanLast ? Math.max(0, n - p.fanLast) : 0;
    const offs = [];
    let ox = 0, oy = 0;
    for (let i = 0; i < n; i++) {
      if (i > 0 && i > fanFrom) {
        const prev = p.cards[i - 1];
        ox += prev.faceUp ? p.dx : p.ddx;
        oy += prev.faceUp ? p.dy : p.ddy;
      }
      offs.push([ox, oy]);
    }
    // 縦方向にはみ出す場合は重なり間隔を圧縮
    if (oy > 0) {
      const avail = this.H - p.y - g.ch - (g.pad || 6);
      if (oy > avail && avail > 0) {
        const k = avail / oy;
        for (const o of offs) o[1] *= k;
      }
    }
    return offs.map(([x, y]) => [Math.round(p.x + x), Math.round(p.y + y)]);
  }

  render() {
    const g = this.game;
    if (!g || !this.W) return;
    g.piles.forEach((p, pi) => {
      const s = this.slotEls.get(p.id);
      s.style.transform = `translate(${p.x}px, ${p.y}px)`;
      s.style.display = p.hidden ? 'none' : '';
      s.firstChild.textContent = g.slotLabel(p);
      const positions = this.pilePositions(p);
      const b = this.badgeEls.get(p.id);
      const badge = g.pileBadge(p);
      if (badge != null && !p.hidden) {
        const by = (positions.length ? positions[positions.length - 1][1] : p.y) + g.ch;
        b.textContent = badge;
        b.style.display = '';
        b.style.transform = `translate(${p.x + g.cw / 2}px, ${by}px) translate(-50%, ${p.badgeBelow ? '25%' : '-60%'})`;
      } else {
        b.style.display = 'none';
      }

      p.cards.forEach((c, i) => {
        const e = this.cardEls.get(c.id);
        const [x, y] = positions[i];
        this.pos.set(c.id, { x, y });
        e.style.transform = `translate(${x}px, ${y}px)`;
        const { key, svg } = cardSvg(c, this.variant);
        if (e.dataset.face !== key) {
          e.innerHTML = svg;
          e.dataset.face = key;
          e.setAttribute('aria-label', cardLabel(c));
        }
        e.classList.remove('drag');
        e.classList.toggle('sel', g.isSelected(c));
        e.style.display = p.hidden ? 'none' : '';
        const z = pi * 140 + i + 10;
        if (e.dataset.pile !== p.id && e.dataset.pile) {
          // 移動中は手前に表示し、移動完了後に本来の重なり順へ
          e.style.zIndex = 5000 + i;
          this.later(() => {
            if (e.dataset.pile === p.id && !e.classList.contains('drag')) e.style.zIndex = z;
          }, 260);
        } else if (!e.classList.contains('drag')) {
          e.style.zIndex = z;
        }
        e.dataset.pile = p.id;
      });
    });
  }

  // ---------- 状態管理 ----------
  snapshot() {
    const g = this.game;
    return {
      piles: g.piles.map((p) => p.cards.map((c) => [c, c.faceUp])),
      extra: g.saveExtra(),
      moves: this.moves,
    };
  }
  restore(s) {
    const g = this.game;
    g.piles.forEach((p, i) => {
      p.cards = s.piles[i].map(([c, f]) => {
        c.faceUp = f;
        return c;
      });
    });
    g.loadExtra(s.extra);
    g.clearSelection();
    this.moves = s.moves;
  }

  /** fn を実行し、状態が変わったら Undo 履歴に積む */
  commit(fn) {
    const snap = this.snapshot();
    const r = fn();
    if (r === true) {
      this.undoStack.push(snap);
      this.moves++;
      this.game.normalize();
      if (!this.started) {
        this.started = true;
        this.hooks.onFirstMove?.();
      }
      this.render();
      this.afterChange();
    } else if (r === 'ui') {
      this.render();
    }
    return r;
  }

  afterChange() {
    const g = this.game;
    if (g.isWon()) {
      this.win();
      return;
    }
    this.hooks.onChange?.();
    if (this.autoFoundation && g.constructor.autoFoundation) {
      this.later(() => this.autoStep(), 200);
    }
    if (g.isStuck()) {
      if (!this.stuckShown) this.hooks.onMessage?.('これ以上動かせる手がありません');
      this.stuckShown = true;
    } else {
      this.stuckShown = false;
    }
  }

  autoStep() {
    if (this.won || this.busy) return;
    if (this.press && this.press.drag) {
      this.later(() => this.autoStep(), 200);
      return;
    }
    if (this.game.autoFoundationStep(true)) {
      this.render();
      this.afterChange();
    }
  }

  undo() {
    if (this.won || this.busy || !this.undoStack.length) return;
    this.clearTimers();
    this.restore(this.undoStack.pop());
    this.render();
    this.stuckShown = false;
    this.hooks.onChange?.();
  }

  /** すべてのカードを組札へ順に送る */
  autoComplete() {
    const g = this.game;
    if (this.won || this.busy || !g.canAutoComplete()) return;
    this.clearTimers();
    this.undoStack.push(this.snapshot());
    this.moves++;
    this.busy = true;
    const step = () => {
      if (g.autoFoundationStep(false)) {
        this.render();
        this.later(step, reduceMotion() ? 10 : 70);
      } else {
        this.busy = false;
        this.render();
        this.afterChange();
      }
    };
    step();
  }

  win() {
    this.won = true;
    this.clearTimers();
    this.hooks.onChange?.();
    if (!reduceMotion()) {
      for (const e of this.cardEls.values()) {
        e.style.setProperty('--d', `${Math.round(Math.random() * 500)}ms`);
      }
      this.el.classList.add('celebrate');
    }
    this.hooks.onWin?.();
  }

  // ---------- 入力 ----------
  locate(cardId) {
    for (const p of this.game.piles) {
      const i = p.cards.findIndex((c) => c.id === cardId);
      if (i >= 0) return { pile: p, i };
    }
    return null;
  }

  /** アニメーション中の見た目ではなく、論理上の配置で当たり判定する */
  hitTest(clientX, clientY) {
    const g = this.game;
    const r = this.el.getBoundingClientRect();
    const x = clientX - r.left, y = clientY - r.top;
    const inside = (px, py) => x >= px && x < px + g.cw && y >= py && y < py + g.ch;
    let best = null, bestZ = -1;
    g.piles.forEach((p, pi) => {
      if (p.hidden) return;
      p.cards.forEach((c, i) => {
        const pos = this.pos.get(c.id);
        const z = pi * 140 + i + 10;
        if (pos && z > bestZ && inside(pos.x, pos.y)) {
          best = { pile: p, i };
          bestZ = z;
        }
      });
      if (!p.noSlot && bestZ < 0 && inside(p.x, p.y)) best = { pile: p, i: -1 };
    });
    return best;
  }

  onDown(e) {
    if (!this.game || this.won || this.busy || this.press) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const hit = this.hitTest(e.clientX, e.clientY);
    if (!hit) {
      if (this.game.clearSelection()) this.render();
      return;
    }
    e.preventDefault();
    const { pile, i } = hit;
    this.press = {
      pile, i,
      x: e.clientX, y: e.clientY,
      id: e.pointerId,
      drag: false,
      canDrag: i >= 0 && this.game.canDrag(pile, i),
    };
  }

  onMove(e) {
    const pr = this.press;
    if (!pr || e.pointerId !== pr.id) return;
    const dx = e.clientX - pr.x, dy = e.clientY - pr.y;
    if (!pr.drag) {
      if (!pr.canDrag || Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
      this.startDrag(pr);
    }
    e.preventDefault();
    // タッチ時は指でカードが隠れないよう少し上に表示
    const lift = e.pointerType === 'touch' ? -Math.min(24, this.game.ch * 0.25) : 0;
    pr.dx = dx;
    pr.dy = dy + lift;
    pr.els.forEach((el, k) => {
      const b = pr.base[k];
      el.style.transform = `translate(${b.x + pr.dx}px, ${b.y + pr.dy}px)`;
    });
  }

  startDrag(pr) {
    pr.drag = true;
    this.game.clearSelection();
    const cards = pr.pile.cards.slice(pr.i);
    pr.els = cards.map((c) => this.cardEls.get(c.id));
    pr.base = cards.map((c) => this.pos.get(c.id));
    pr.els.forEach((el, k) => {
      el.classList.add('drag');
      el.classList.remove('sel');
      el.style.zIndex = 10000 + k;
    });
  }

  onUp(e) {
    const pr = this.press;
    if (!pr || e.pointerId !== pr.id) return;
    this.press = null;
    if (pr.drag) {
      if (e.type === 'pointercancel') {
        this.render();
        return;
      }
      this.dropDragged(pr);
    } else if (e.type !== 'pointercancel') {
      this.tap(pr.pile, pr.i);
    }
  }

  dropDragged(pr) {
    const g = this.game;
    const b = pr.base[0];
    const r = { x: b.x + pr.dx, y: b.y + pr.dy, w: g.cw, h: g.ch };
    let best = null, bestA = 0;
    for (const t of g.piles) {
      if (t === pr.pile || t.hidden || !g.canDrop(pr.pile, pr.i, t)) continue;
      const top = g.top(t);
      const tp = top ? this.pos.get(top.id) : { x: t.x, y: t.y };
      const ox = Math.min(r.x + r.w, tp.x + g.cw) - Math.max(r.x, tp.x);
      const oy = Math.min(r.y + r.h, tp.y + g.ch) - Math.max(r.y, tp.y);
      const a = ox > 0 && oy > 0 ? ox * oy : 0;
      if (a > bestA) {
        bestA = a;
        best = t;
      }
    }
    if (best) {
      this.commit(() => {
        g.drop(pr.pile, pr.i, best);
        return true;
      });
    } else {
      this.render();
    }
  }

  tap(pile, i) {
    const g = this.game;
    const r = this.commit(() => g.tap(pile, i));
    if (r) return;
    if (i >= 0 && g.canDrag(pile, i)) {
      const t = g.findTarget(pile, i);
      if (t) {
        this.commit(() => {
          g.drop(pile, i, t);
          return true;
        });
        return;
      }
    }
    if (i >= 0 && pile.cards[i].faceUp) this.shake(pile.cards[i]);
  }

  shake(card) {
    const e = this.cardEls.get(card.id);
    if (!e) return;
    e.classList.remove('shake');
    void e.offsetWidth;
    e.classList.add('shake');
    this.later(() => e.classList.remove('shake'), 350);
  }
}
