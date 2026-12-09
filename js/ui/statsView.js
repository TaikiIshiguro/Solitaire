// 勝率画面

import { GAMES, ruleLabel, allRuleKeys } from '../games/index.js';
import { store, formatRate, formatTime } from '../core/stats.js';
import { confirmDialog } from './dialogs.js';
import { suitIcon } from './home.js';

export function showStats(root) {
  const el = document.createElement('div');
  el.className = 'screen stats felt';
  root.appendChild(el);

  function render() {
    const sections = GAMES.map((G) => {
      const st = store.getStats(G.id);
      const keys = allRuleKeys(G);
      for (const k of Object.keys(st)) if (!keys.includes(k)) keys.push(k);
      const rows = keys.map((k) => {
        const e = st[k] || { played: 0, won: 0, bestTime: null };
        return `<tr class="${e.played ? '' : 'none'}">
          <th scope="row">${ruleLabel(G, k)}</th>
          <td>${e.played}</td><td>${e.won}</td>
          <td class="rate">${formatRate(e.won, e.played)}</td>
          <td>${formatTime(e.bestTime)}</td></tr>`;
      }).join('');
      const t = store.totals(G.id);
      return `
        <section class="stat-card">
          <div class="stat-head">
            ${suitIcon(G.icon)}
            <div class="stat-title"><b>${G.nameEn}</b><span>${G.nameJa}</span></div>
            <div class="stat-total">${formatRate(t.won, t.played)}<small>${t.won}勝 / ${t.played}戦</small></div>
          </div>
          <div class="table-wrap"><table>
            <thead><tr><th scope="col">ルール</th><th scope="col">プレイ</th><th scope="col">勝利</th><th scope="col">勝率</th><th scope="col">最短</th></tr></thead>
            <tbody>${rows}</tbody>
          </table></div>
          <div class="stat-actions"><button class="btn small" data-reset="${G.id}" ${t.played ? '' : 'disabled'}>この記録をリセット</button></div>
        </section>`;
    }).join('');

    el.innerHTML = `
      <header class="topbar">
        <a class="btn back" href="#/" aria-label="トップへ戻る">‹ トップ</a>
        <div class="title"><b>Statistics</b><span>勝率</span></div>
        <div class="spacer"></div>
      </header>
      <div class="stats-scroll">
        <div class="stats-inner">
          ${sections}
          <div class="home-actions"><button class="btn danger" data-reset="*">すべての記録をリセット</button></div>
        </div>
      </div>`;
  }
  render();

  el.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-reset]');
    if (!b) return;
    const id = b.dataset.reset;
    const G = GAMES.find((g) => g.id === id);
    const what = G ? `${G.nameJa}の記録` : 'すべてのゲームの記録';
    if (await confirmDialog('記録のリセット', `${what}を消去します。元に戻せません。よろしいですか？`, 'リセット', true)) {
      store.reset(G ? id : undefined);
      render();
    }
  });

  return { destroy() { el.remove(); } };
}
