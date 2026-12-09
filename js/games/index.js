// ゲーム一覧とルール区分キー

import { Klondike } from './klondike.js';
import { FreeCell } from './freecell.js';
import { Spider } from './spider.js';
import { Pyramid } from './pyramid.js';
import { TriPeaks } from './tripeaks.js';
import { Couple } from './couple.js';
import { Canfield } from './canfield.js';
import { Golf } from './golf.js';
import { FourLeaf } from './fourleaf.js';

export const GAMES = [Klondike, FreeCell, Spider, Pyramid, TriPeaks, Couple, Canfield, Golf, FourLeaf];

export const gameById = (id) => GAMES.find((G) => G.id === id) || null;

export function defaultOptions(G) {
  const o = {};
  for (const opt of G.options) o[opt.key] = opt.def;
  return o;
}

/** 保存済み設定のうち、現在の選択肢に存在する値だけを採用 */
export function sanitizeOptions(G, opts) {
  const o = defaultOptions(G);
  for (const opt of G.options) {
    if (opt.choices.some((c) => c.value === opts[opt.key])) o[opt.key] = opts[opt.key];
  }
  return o;
}

export function ruleKey(G, opts) {
  if (!G.options.length) return 'standard';
  return G.options.map((o) => `${o.key}=${opts[o.key]}`).join(',');
}

export function ruleLabel(G, keyOrOpts) {
  if (!G.options.length) return '標準ルール';
  let opts = keyOrOpts;
  if (typeof keyOrOpts === 'string') {
    opts = {};
    for (const part of keyOrOpts.split(',')) {
      const [k, v] = part.split('=');
      opts[k] = v;
    }
  }
  return G.options
    .map((o) => {
      const c = o.choices.find((c) => c.value === opts[o.key]);
      return c ? c.short : '?';
    })
    .join('・');
}

/** 統計表示用に、ルール区分を定義順に並べる */
export function allRuleKeys(G) {
  let combos = [{}];
  for (const o of G.options) {
    const next = [];
    for (const base of combos) for (const c of o.choices) next.push({ ...base, [o.key]: c.value });
    combos = next;
  }
  return combos.map((c) => ruleKey(G, c));
}
