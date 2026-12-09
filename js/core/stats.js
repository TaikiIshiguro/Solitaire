// 勝率・設定の保存（ブラウザの localStorage のみ。外部送信は行わない）

const KEY = 'solitaireCollection.v1';

function load() {
  try {
    const s = localStorage.getItem(KEY);
    const d = s ? JSON.parse(s) : {};
    return {
      stats: d.stats || {},
      settings: d.settings || {},
      prefs: d.prefs || {},
      inProgress: d.inProgress || null,
    };
  } catch {
    return { stats: {}, settings: {}, prefs: {}, inProgress: null };
  }
}

const data = load();

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    // 保存できない環境（プライベートモード等）ではメモリ上のみで動作
  }
}

export const store = {
  getSettings(gameId, defaults) {
    return { ...defaults, ...(data.settings[gameId] || {}) };
  },
  setSettings(gameId, opts) {
    data.settings[gameId] = { ...opts };
    save();
  },
  getPref(key, def) {
    return key in data.prefs ? data.prefs[key] : def;
  },
  setPref(key, value) {
    data.prefs[key] = value;
    save();
  },

  /** 1手目を動かした時点で呼ぶ */
  beginPlay(game, ruleKey) {
    data.inProgress = { game, ruleKey };
    save();
  },
  /** プレイ結果を確定。戻り値はそのルール区分の統計 */
  endPlay(won, seconds) {
    const ip = data.inProgress;
    if (!ip) return null;
    data.inProgress = null;
    const g = (data.stats[ip.game] ||= {});
    const e = (g[ip.ruleKey] ||= { played: 0, won: 0, bestTime: null });
    e.played++;
    if (won) {
      e.won++;
      if (seconds != null && (e.bestTime == null || seconds < e.bestTime)) e.bestTime = seconds;
    }
    save();
    return { ...e };
  },
  /** 前回途中で閉じたゲームを敗北として計上 */
  recoverAbandoned() {
    if (data.inProgress) this.endPlay(false);
  },

  getStats(gameId) {
    return data.stats[gameId] || {};
  },
  totals(gameId) {
    let played = 0, won = 0;
    for (const e of Object.values(this.getStats(gameId))) {
      played += e.played;
      won += e.won;
    }
    return { played, won };
  },
  reset(gameId) {
    if (gameId) delete data.stats[gameId];
    else data.stats = {};
    save();
  },
};

export function formatRate(won, played) {
  if (!played) return '—';
  return `${Math.round((won / played) * 1000) / 10}%`;
}

export function formatTime(sec) {
  if (sec == null) return '—';
  const m = Math.floor(sec / 60), s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}
