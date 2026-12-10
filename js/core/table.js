// 盤面：描画・入力（ドラッグ&ドロップ／タップ）・Undo・自動移動
//
// モーションについて
// - カードの移動は CSS transition（MOVE_MS = style.css の .card の transition と同じ値）で動かす。
// - 1回の操作で複数のカードが別々に動く場合（山札から1枚ずつ配る等）は、
//   game.moveLog の順に transition-delay をずらして1枚ずつ動かす。
// - 操作の結果として自動で続く処理（スパイダーの完成列を上がりへ移す等）は
//   game.followUp() で表し、前のモーションが終わってから順に実行する。
// - モーション中でも操作できる。新しい操作が来たら、保留中の後続処理を
//   即座に確定させてから処理する。

import { cardSvg, cardLabel } from './cardSvg.js';

const DRAG_THRESHOLD = 6;
export const MOVE_MS = 220;
const STAGGER_MS = 90;
const STAGGER_TOTAL_MAX = 900;

export class Table {
  /**
   * @param {HTMLElement} el 盤面要素
   * @param {object} hooks { onChange, onFirstMove, onWin, onMessage, onGameOver }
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
    this.motionMs = MOVE_MS;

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
    this.game = null;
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
    this.pendingChain = false;
    this.autoCompleting = false;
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
    game.takeMoveLog();
    this.layoutGame();
    this.dealAnimation();
    this.hooks.onChange?.();
  }

  /** 山札（なければ画面上部）から1枚ずつ配る */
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
    const order = [];
    for (const p of g.piles) {
      if (p !== origin) order.push(...p.cards.map((c) => [c]));
    }
    this.render(order, 22, 1300);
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
    this.render([]);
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

  /**
   * 盤面を現在の状態に合わせて描画する。
   * @param {object[][]} [groups] 動かす順のカードグループ（省略時は game.moveLog）
   * @param {number} [stagger] グループ間の遅延(ms)
   * @param {number} [maxTotal] 遅延合計の上限(ms)
   */
  render(groups, stagger = STAGGER_MS, maxTotal = STAGGER_TOTAL_MAX) {
    const g = this.game;
    if (!g || !this.W) return;
    const log = groups || g.takeMoveLog();
    const step = log.length > 1 ? Math.min(stagger, maxTotal / (log.length - 1)) : 0;
    const delayOf = new Map();
    log.forEach((grp, k) => grp.forEach((c) => delayOf.set(c, Math.round(k * step))));
    let maxDelay = 0;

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
        const delay = delayOf.get(c) || 0;
        maxDelay = Math.max(maxDelay, delay);
        e.style.transitionDelay = delay ? `${delay}ms` : '';
        e.style.transform = `translate(${x}px, ${y}px)`;
        const { key, svg } = cardSvg(c, this.variant);
        if (e.dataset.face !== key) {
          // 順番待ちのカードは、動き出すときに表裏を切り替える
          const ftoken = (e._fToken = (e._fToken || 0) + 1);
          const apply = () => {
            if (e._fToken !== ftoken) return;
            e.innerHTML = svg;
            e.dataset.face = key;
            e.setAttribute('aria-label', cardLabel(c));
          };
          if (delay && e.dataset.face) setTimeout(apply, delay);
          else apply();
        } else {
          e._fToken = (e._fToken || 0) + 1; // 保留中の切り替えを取り消す
        }
        e.classList.remove('drag');
        e.classList.toggle('sel', g.isSelected(c));
        e.style.display = p.hidden ? 'none' : '';
        const z = pi * 140 + i + 10;
        if (e.dataset.pile && e.dataset.pile !== p.id) {
          // 移動中は手前に表示し、移動完了後に本来の重なり順へ
          e.style.zIndex = 5000 + delay / 10 + i;
          const token = (e._zToken = (e._zToken || 0) + 1);
          setTimeout(() => {
            if (e._zToken === token && !e.classList.contains('drag')) e.style.zIndex = z;
          }, delay + MOVE_MS + 30);
        } else if (!e.classList.contains('drag')) {
          e._zToken = (e._zToken || 0) + 1;
          e.style.zIndex = z;
        }
        e.dataset.pile = p.id;
      });
    });
    this.motionMs = MOVE_MS + maxDelay;
  }

  // ---------- 状態管理 ----------
  snapshot() {
    const s = this.game.saveState();
    s.moves = this.moves;
    return s;
  }

  /** fn を実行し、状態が変わったら Undo 履歴に積む */
  commit(fn) {
    this.flush();
    if (this.won) return false;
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
      this.hooks.onChange?.();
      this.scheduleChain();
    } else if (r === 'ui') {
      this.render();
    }
    return r;
  }

  /** モーション終了後に後続処理（followUp）を順に実行する */
  scheduleChain() {
    this.pendingChain = true;
    this.later(() => this.runChain(), this.motionMs + 30);
  }

  runChain() {
    const g = this.game;
    if (!g || !this.pendingChain) return;
    if (this.press) {
      this.later(() => this.runChain(), 150);
      return;
    }
    if (g.followUp()) {
      g.normalize();
      this.render();
      this.hooks.onChange?.();
      this.later(() => this.runChain(), this.motionMs + 30);
      return;
    }
    this.pendingChain = false;
    this.afterChange();
  }

  /** 保留中の後続処理を即座に確定させる（モーション中に次の操作が来たとき） */
  flush() {
    if (this.autoCompleting) {
      this.autoCompleting = false;
      this.pendingChain = true;
    }
    if (!this.pendingChain) return;
    const g = this.game;
    while (g.followUp()) g.normalize();
    this.pendingChain = false;
    this.render();
    if (g.isWon()) this.win();
    else this.hooks.onChange?.();
  }

  /** 一連の動きが終わった後：勝利判定・組札への自動移動・手詰まり判定 */
  afterChange() {
    const g = this.game;
    if (g.isWon()) {
      this.win();
      return;
    }
    this.hooks.onChange?.();
    if (this.autoFoundation && g.constructor.autoFoundation && g.autoFoundationStep(true)) {
      this.render();
      this.hooks.onChange?.();
      this.scheduleChain();
      return;
    }
    this.later(() => this.checkGameOver(), 0);
  }

  checkGameOver() {
    const g = this.game;
    if (!g || this.won || this.pendingChain || this.press) return;
    if (g.isStuck()) {
      if (!this.stuckShown) {
        this.stuckShown = true;
        this.hooks.onGameOver?.();
      }
    } else {
      this.stuckShown = false;
    }
  }

  undo() {
    if (this.won || !this.undoStack.length) return;
    this.clearTimers();
    this.pendingChain = false;
    this.autoCompleting = false;
    const s = this.undoStack.pop();
    this.game.loadState(s);
    this.moves = s.moves;
    this.game.takeMoveLog();
    this.render([]);
    this.stuckShown = false;
    this.hooks.onChange?.();
  }

  /** すべてのカードを組札へ順に送る */
  autoComplete() {
    const g = this.game;
    this.flush();
    if (this.won || !g.canAutoComplete()) return;
    this.undoStack.push(this.snapshot());
    this.moves++;
    this.autoCompleting = true;
    const step = () => {
      if (!this.autoCompleting) return;
      if (g.autoFoundationStep(false)) {
        this.render();
        this.later(step, 110);
      } else {
        this.autoCompleting = false;
        this.pendingChain = true;
        this.later(() => this.runChain(), this.motionMs);
      }
    };
    step();
  }

  win() {
    this.won = true;
    this.pendingChain = false;
    this.autoCompleting = false;
    this.clearTimers();
    this.hooks.onChange?.();
    for (const e of this.cardEls.values()) {
      e.style.setProperty('--d', `${MOVE_MS + Math.round(Math.random() * 500)}ms`);
    }
    this.el.classList.add('celebrate');
    this.hooks.onWin?.();
  }

  // ---------- 入力 ----------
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
    if (!this.game || this.won || this.press) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    // 保留中の後続処理を確定させてから当たり判定する
    this.flush();
    if (this.won) return;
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
    // 移動途中のカードもつかめるよう、見た目の現在位置から動かし始める
    const br = this.el.getBoundingClientRect();
    pr.base = pr.els.map((el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left - br.left, y: r.top - br.top };
    });
    pr.els.forEach((el, k) => {
      el.classList.add('drag');
      el.classList.remove('sel');
      el.style.transitionDelay = '';
      el.style.zIndex = 10000 + k;
      el.style.transform = `translate(${pr.base[k].x}px, ${pr.base[k].y}px)`;
    });
  }

  onUp(e) {
    const pr = this.press;
    if (!pr || e.pointerId !== pr.id) return;
    this.press = null;
    if (pr.drag) {
      if (e.type === 'pointercancel') {
        this.render([]);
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
      this.render([]);
    }
  }

  tap(pile, i) {
    const g = this.game;
    const r = this.commit(() => g.tap(pile, i));
    if (r || this.won) return;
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
    if (i >= 0 && pile.cards[i] && pile.cards[i].faceUp) this.shake(pile.cards[i]);
  }

  shake(card) {
    const e = this.cardEls.get(card.id);
    if (!e) return;
    e.classList.remove('shake');
    void e.offsetWidth;
    e.classList.add('shake');
    setTimeout(() => e.classList.remove('shake'), 350);
  }
}
