// ゲーム画面

import { Table } from '../core/table.js';
import { shuffle } from '../core/cards.js';
import { store, formatRate, formatTime } from '../core/stats.js';
import { ruleKey, ruleLabel, defaultOptions, sanitizeOptions } from '../games/index.js';
import { modal, confirmDialog, toast } from './dialogs.js';
import { RULES, COMMON_HELP } from './rulesText.js';

const ICONS = {
  new: '<path d="M7 4h8l4 4v12H7z"/><path d="M15 4v4h4"/><path d="M13 11v6M10 14h6"/>',
  restart: '<path d="M4 12a8 8 0 1 0 3-6.2"/><path d="M4 4v5h5"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
  auto: '<path d="m6 17 6-6 6 6"/><path d="m6 11 6-6 6 6"/>',
  rules: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
  help: '<circle cx="12" cy="12" r="9.5"/><path d="M9.5 9.3a2.6 2.6 0 1 1 3.6 2.4c-.8.4-1.1.9-1.1 1.8v.6"/><circle cx="12" cy="17.3" r=".6"/>',
};
const icon = (k) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[k]}</svg>`;

export function showGame(root, G) {
  let opts = sanitizeOptions(G, store.getSettings(G.id, defaultOptions(G)));
  let game = null;
  let dealIds = null;
  let startTime = 0;
  let elapsed = 0;
  let tick = null;

  const el = document.createElement('div');
  el.className = 'screen game-screen';
  el.innerHTML = `
    <header class="topbar">
      <button class="btn back" data-act="back" aria-label="トップへ戻る">‹ トップ</button>
      <div class="title"><b>${G.nameEn}</b><span>${G.nameJa}</span><small class="rule"></small></div>
      <div class="info"><span class="time">0:00</span><span class="moves">0手</span></div>
    </header>
    <main class="board felt" aria-label="ゲーム盤"></main>
    <nav class="toolbar" aria-label="ゲーム操作">
      <button class="tool" data-act="new">${icon('new')}<span>新しいゲーム</span></button>
      <button class="tool" data-act="restart">${icon('restart')}<span>やり直し</span></button>
      <button class="tool" data-act="undo">${icon('undo')}<span>元に戻す</span></button>
      <button class="tool auto" data-act="auto" hidden>${icon('auto')}<span>自動完成</span></button>
      <button class="tool" data-act="rules">${icon('rules')}<span>ルール設定</span></button>
      <button class="tool" data-act="help">${icon('help')}<span>ルール説明</span></button>
    </nav>`;
  root.appendChild(el);

  const $ = (s) => el.querySelector(s);
  const board = $('.board');
  const playing = () => table.started && !table.won;

  const table = new Table(board, {
    onChange: updateUi,
    onFirstMove() {
      store.beginPlay(G.id, ruleKey(G, opts));
      startTime = Date.now();
      elapsed = 0;
      tick = setInterval(updateTime, 1000);
    },
    onWin,
    onGameOver,
    onMessage: toast,
  });
  table.autoFoundation = store.getPref('autoFoundation', true);

  if (new URLSearchParams(location.search).has('debug')) window.__sc = { table, get game() { return game; } };

  function stopTimer() {
    clearInterval(tick);
    tick = null;
    if (startTime) elapsed = Math.round((Date.now() - startTime) / 1000);
  }
  function updateTime() {
    const s = startTime && tick ? Math.round((Date.now() - startTime) / 1000) : elapsed;
    $('.time').textContent = formatTime(s);
  }
  function updateUi() {
    $('.moves').textContent = `${table.moves}手`;
    $('.rule').textContent = ruleLabel(G, opts);
    $('[data-act=undo]').disabled = !table.undoStack.length || table.won;
    $('[data-act=auto]').hidden = !(game && game.canAutoComplete() && !table.won);
    updateTime();
  }

  /** 進行中のゲームを敗北として確定 */
  function abandon() {
    if (playing()) store.endPlay(false);
    stopTimer();
  }

  function newGame(sameDeal = false) {
    abandon();
    startTime = 0;
    elapsed = 0;
    game = new G(opts);
    let deck = game.createCards();
    if (sameDeal && dealIds) {
      const byId = new Map(deck.map((c) => [c.id, c]));
      deck = dealIds.map((id) => byId.get(id));
    } else {
      shuffle(deck);
      dealIds = deck.map((c) => c.id);
    }
    game.setup(deck);
    table.start(game);
    updateUi();
  }

  async function onWin() {
    stopTimer();
    const st = store.endPlay(true, elapsed);
    updateUi();
    await new Promise((r) => setTimeout(r, 900));
    if (!el.isConnected) return;
    const rateText = st ? `${formatRate(st.won, st.played)}（${st.won}勝 / ${st.played}戦）` : '—';
    const v = await modal({
      title: 'クリア！',
      className: 'win',
      content: `
        <div class="win-badge" aria-hidden="true">★</div>
        <dl class="win-stats">
          <dt>タイム</dt><dd>${formatTime(elapsed)}</dd>
          <dt>手数</dt><dd>${table.moves}手</dd>
          <dt>このルールの勝率</dt><dd>${rateText}</dd>
          <dt>最短タイム</dt><dd>${formatTime(st && st.bestTime)}</dd>
        </dl>
        <p class="rule-note">${G.nameJa}（${ruleLabel(G, opts)}）</p>`,
      buttons: [
        { label: 'トップへ', value: 'home' },
        { label: '新しいゲーム', value: 'new', primary: true },
      ],
      dismissValue: null,
    });
    if (v === 'new') newGame();
    else if (v === 'home') location.hash = '#/';
  }

  /** 元に戻さない限りクリアできない状態になったとき（記録はまだ確定しない） */
  async function onGameOver() {
    if (document.querySelector('.modal-back')) return;
    const v = await modal({
      title: 'ゲームオーバー',
      className: 'gameover',
      content: `
        <p>これ以上クリアに近づく手がありません。</p>
        <p class="note">「元に戻す」で前の状態に戻って、続きをプレイすることもできます。新しいゲームを始めると、このゲームは負けとして記録されます。</p>`,
      buttons: [
        { label: '盤面を見る', value: null },
        { label: '元に戻す', value: 'undo' },
        { label: '新しいゲーム', value: 'new', primary: true },
      ],
    });
    if (v === 'undo') table.undo();
    else if (v === 'new') newGame();
  }

  async function confirmAbandon(action) {
    if (!playing()) return true;
    return confirmDialog(action, '現在のゲームは負けとして記録されます。よろしいですか？', action);
  }

  async function openRules() {
    const form = document.createElement('form');
    form.className = 'rule-form';
    form.addEventListener('submit', (e) => e.preventDefault());
    let html = '';
    if (!G.options.length) html += '<p class="note">このゲームにはルール設定はありません。</p>';
    for (const o of G.options) {
      html += `<fieldset><legend>${o.label}</legend>` +
        o.choices.map((c) => `<label class="radio"><input type="radio" name="${o.key}" value="${c.value}" ${opts[o.key] === c.value ? 'checked' : ''}><span>${c.label}</span></label>`).join('') +
        '</fieldset>';
    }
    if (G.autoFoundation) {
      html += `<fieldset><legend>操作の補助</legend><label class="check"><input type="checkbox" name="autoFoundation" ${table.autoFoundation ? 'checked' : ''}><span>確定した札を自動で組札へ移動する</span></label></fieldset>`;
    }
    if (G.options.length && playing()) html += '<p class="note warn">ルールを変更すると新しいゲームが始まり、現在のゲームは負けとして記録されます。</p>';
    form.innerHTML = html;

    const v = await modal({
      title: `ルール設定 — ${G.nameJa}`,
      content: form,
      buttons: [
        { label: 'キャンセル', value: null },
        { label: '適用', value: 'ok', primary: true },
      ],
    });
    if (v !== 'ok') return;
    const fd = new FormData(form);
    if (G.autoFoundation) {
      table.autoFoundation = fd.get('autoFoundation') === 'on';
      store.setPref('autoFoundation', table.autoFoundation);
    }
    const next = { ...opts };
    for (const o of G.options) next[o.key] = fd.get(o.key);
    if (ruleKey(G, next) !== ruleKey(G, opts)) {
      opts = next;
      store.setSettings(G.id, opts);
      dealIds = null;
      newGame();
      toast(`ルール：${ruleLabel(G, opts)}`);
    }
  }

  function openHelp() {
    modal({
      title: `${G.nameJa}（${G.nameEn}）のルール`,
      content: `<div class="rules-text">${RULES[G.id]}${COMMON_HELP}</div>`,
      className: 'help',
    });
  }

  el.querySelector('.topbar').addEventListener('click', async (e) => {
    if (!e.target.closest('[data-act=back]')) return;
    if (await confirmAbandon('トップへ戻る')) location.hash = '#/';
  });
  el.querySelector('.toolbar').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act]');
    if (!b || b.disabled) return;
    switch (b.dataset.act) {
      case 'new':
        if (await confirmAbandon('新しいゲーム')) newGame();
        break;
      case 'restart':
        if (await confirmAbandon('やり直し')) newGame(true);
        break;
      case 'undo':
        table.undo();
        break;
      case 'auto':
        table.autoComplete();
        break;
      case 'rules':
        openRules();
        break;
      case 'help':
        openHelp();
        break;
    }
  });
  const onKey = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !document.querySelector('.modal-back')) {
      e.preventDefault();
      table.undo();
    }
  };
  document.addEventListener('keydown', onKey);

  newGame();

  return {
    destroy() {
      abandon();
      table.destroy();
      document.removeEventListener('keydown', onKey);
      document.querySelectorAll('.modal-back').forEach((m) => m.remove());
      el.remove();
    },
  };
}
