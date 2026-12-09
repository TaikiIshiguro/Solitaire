// トランプのSVG生成
// 'normal'  : 通常サイズ用（四隅のインデックス＋中央のピップ配置）
// 'compact' : 小さいカード用（大きな数字とマークで判別しやすくする）

import { RANK_LABEL, isRed } from './cards.js';

const RED = '#c41f2b';
const BLACK = '#1b1b1f';
const FONT = 'Georgia, &quot;Times New Roman&quot;, serif';

const L = 62, M = 100, R = 138;
const PIPS = {
  2: [[M, 62], [M, 218]],
  3: [[M, 62], [M, 140], [M, 218]],
  4: [[L, 62], [R, 62], [L, 218], [R, 218]],
  5: [[L, 62], [R, 62], [M, 140], [L, 218], [R, 218]],
  6: [[L, 62], [R, 62], [L, 140], [R, 140], [L, 218], [R, 218]],
  7: [[L, 62], [R, 62], [M, 101], [L, 140], [R, 140], [L, 218], [R, 218]],
  8: [[L, 62], [R, 62], [M, 101], [L, 140], [R, 140], [M, 179], [L, 218], [R, 218]],
  9: [[L, 62], [R, 62], [L, 114], [R, 114], [M, 140], [L, 166], [R, 166], [L, 218], [R, 218]],
  10: [[L, 62], [R, 62], [M, 88], [L, 114], [R, 114], [L, 166], [R, 166], [M, 192], [L, 218], [R, 218]],
};

function suitUse(suit, cx, cy, size, color, flip = false) {
  const x = cx - size / 2, y = cy - size / 2;
  const tf = flip ? ` transform="rotate(180 ${cx} ${cy})"` : '';
  return `<use href="#suit-${suit}" x="${x}" y="${y}" width="${size}" height="${size}" fill="${color}"${tf}/>`;
}

function frame() {
  return '<rect x="1.5" y="1.5" width="197" height="277" rx="15" fill="#fffdf6" stroke="#b8b09e" stroke-width="2"/>';
}

function rankText(label, x, y, size, color, anchor = 'middle', extra = '') {
  return `<text x="${x}" y="${y}" font-size="${size}" font-family="${FONT}" font-weight="700" text-anchor="${anchor}" fill="${color}"${extra}>${label}</text>`;
}

function normalFace(card) {
  const color = isRed(card) ? RED : BLACK;
  const label = RANK_LABEL[card.rank];
  const corner =
    rankText(label, 24, 40, label === '10' ? 30 : 34, color, 'middle', label === '10' ? ' letter-spacing="-2"' : '') +
    suitUse(card.suit, 24, 60, 24, color);
  let body = '';
  if (card.rank === 1) {
    body = suitUse(card.suit, 100, 140, card.suit === 'S' ? 96 : 80, color);
  } else if (card.rank <= 10) {
    body = PIPS[card.rank].map(([x, y]) => suitUse(card.suit, x, y, 36, color, y > 140)).join('');
  } else {
    const tint = isRed(card) ? '#fbe8e4' : '#e7eaf5';
    body =
      `<rect x="42" y="36" width="116" height="208" rx="10" fill="${tint}" stroke="${color}" stroke-width="2.5"/>` +
      `<rect x="48" y="42" width="104" height="196" rx="7" fill="none" stroke="#d2a537" stroke-width="2"/>` +
      faceEmblem(card.rank, 100, 76) +
      suitUse(card.suit, 100, 214, 30, color, true) +
      rankText(label, 100, 176, 92, color);
  }
  return (
    frame() +
    corner +
    `<g transform="rotate(180 100 140)">${corner}</g>` +
    body
  );
}

/** 絵札の飾り（オリジナルの簡易紋章） */
function faceEmblem(rank, cx, cy) {
  const gold = '#d2a537';
  if (rank === 13) {
    // 王冠
    return `<path d="M${cx - 26} ${cy + 12}l-4-26 15 13 15-19 15 19 15-13-4 26z" fill="${gold}" stroke="#8a6a1a" stroke-width="2"/>`;
  }
  if (rank === 12) {
    // ティアラ
    return `<path d="M${cx - 26} ${cy + 10}q26-34 52 0z" fill="${gold}" stroke="#8a6a1a" stroke-width="2"/>` +
      `<circle cx="${cx}" cy="${cy - 8}" r="6" fill="#fff" stroke="#8a6a1a" stroke-width="2"/>`;
  }
  // 羽根飾り
  return `<path d="M${cx - 18} ${cy + 12}c4-22 20-34 36-34-8 10-14 22-16 34z" fill="${gold}" stroke="#8a6a1a" stroke-width="2"/>`;
}

function compactFace(card) {
  const color = isRed(card) ? RED : BLACK;
  const label = RANK_LABEL[card.rank];
  const ten = label === '10';
  let s = frame();
  s += rankText(label, 12, 92, ten ? 86 : 96, color, 'start', ten ? ' textLength="112" lengthAdjust="spacingAndGlyphs"' : '');
  s += suitUse(card.suit, ten ? 162 : 152, 50, ten ? 48 : 60, color);
  if (card.rank > 10) {
    const tint = isRed(card) ? '#fbe8e4' : '#e7eaf5';
    s += `<rect x="26" y="118" width="148" height="146" rx="12" fill="${tint}" stroke="${color}" stroke-width="3"/>`;
    s += `<rect x="33" y="125" width="134" height="132" rx="8" fill="none" stroke="#d2a537" stroke-width="3"/>`;
    s += suitUse(card.suit, 100, 192, 92, color);
  } else {
    s += suitUse(card.suit, 100, 190, 118, color);
  }
  return s;
}

function backFace() {
  return (
    '<rect x="1.5" y="1.5" width="197" height="277" rx="15" fill="#fbf8f0" stroke="#b8b09e" stroke-width="2"/>' +
    '<rect x="12" y="12" width="176" height="256" rx="9" fill="url(#back-pat)"/>' +
    '<rect x="12" y="12" width="176" height="256" rx="9" fill="none" stroke="#14306e" stroke-width="3"/>' +
    '<rect x="19" y="19" width="162" height="242" rx="6" fill="none" stroke="#e0bc5e" stroke-width="2"/>'
  );
}

const cache = new Map();

/** カードのSVG文字列を返す（faceUp を考慮） */
export function cardSvg(card, variant = 'normal') {
  const key = card.faceUp ? `${variant}:${card.suit}${card.rank}` : 'back';
  let svg = cache.get(key);
  if (!svg) {
    const inner = !card.faceUp ? backFace() : variant === 'compact' ? compactFace(card) : normalFace(card);
    svg = `<svg viewBox="0 0 200 280" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${inner}</svg>`;
    cache.set(key, svg);
  }
  return { key, svg };
}

/** カードの読み上げ用ラベル */
export function cardLabel(card) {
  if (!card.faceUp) return '裏向きのカード';
  const names = { S: 'スペード', H: 'ハート', D: 'ダイヤ', C: 'クラブ' };
  return `${names[card.suit]}の${RANK_LABEL[card.rank]}`;
}
