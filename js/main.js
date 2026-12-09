// 起動・画面切り替え（URLハッシュによるルーティング）

import { store } from './core/stats.js';
import { gameById } from './games/index.js';
import { showHome } from './ui/home.js';
import { showStats } from './ui/statsView.js';
import { showGame } from './ui/gameView.js';

const root = document.getElementById('app');
let current = null;

function route() {
  current?.destroy();
  current = null;
  const path = location.hash.replace(/^#\/?/, '');
  if (!path) {
    current = showHome(root);
    document.title = 'Solitaire Collection';
  } else if (path === 'stats') {
    current = showStats(root);
    document.title = '勝率 — Solitaire Collection';
  } else {
    const G = gameById(path);
    if (!G) {
      location.replace('#/');
      return;
    }
    current = showGame(root, G);
    document.title = `${G.nameJa} — Solitaire Collection`;
  }
  window.scrollTo(0, 0);
}

// 前回、プレイ途中でページを閉じたゲームは敗北として計上
store.recoverAbandoned();
window.addEventListener('hashchange', route);
route();
