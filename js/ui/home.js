// トップ画面

import { GAMES } from '../games/index.js';
import { store, formatRate } from '../core/stats.js';
import { cardSvg } from '../core/cardSvg.js';

export function suitIcon(suit, cls = 'suit-icon') {
  const color = suit === 'H' || suit === 'D' ? '#c41f2b' : '#1b1b1f';
  return `<svg class="${cls}" viewBox="0 0 100 100" aria-hidden="true"><use href="#suit-${suit}" fill="${color}"/></svg>`;
}

export function showHome(root) {
  const el = document.createElement('div');
  el.className = 'screen home felt';
  const fan = [
    { suit: 'S', rank: 1 }, { suit: 'H', rank: 13 }, { suit: 'D', rank: 12 }, { suit: 'C', rank: 11 },
  ].map((c, k) => `<div class="hero-card" style="--k:${k - 1.5}">${cardSvg({ ...c, faceUp: true }).svg}</div>`).join('');

  const tiles = GAMES.map((G) => {
    const { played, won } = store.totals(G.id);
    const rate = played ? `勝率 ${formatRate(won, played)}（${won}/${played}）` : '未プレイ';
    return `
      <a class="tile" href="#/${G.id}">
        <span class="tile-corner">${suitIcon(G.icon)}</span>
        <span class="tile-en">${G.nameEn}</span>
        <span class="tile-ja">${G.nameJa}</span>
        <span class="tile-rate">${rate}</span>
      </a>`;
  }).join('');

  el.innerHTML = `
    <div class="home-inner">
      <header class="hero">
        <div class="hero-fan" aria-hidden="true">${fan}</div>
        <h1>Solitaire Collection</h1>
        <p class="sub">ソリティア コレクション</p>
      </header>
      <nav class="tiles" aria-label="ゲームを選ぶ">${tiles}</nav>
      <div class="home-actions">
        <a class="btn big" href="#/stats">${suitIcon('D', 'btn-icon')}勝率を見る</a>
      </div>
      <footer class="home-foot">記録はこの端末のブラウザ内にのみ保存され、外部には送信されません。</footer>
    </div>`;
  root.appendChild(el);
  return { destroy() { el.remove(); } };
}
