# Solitaire Collection

9種類のソリティア（一人遊びのトランプゲーム）をブラウザで遊べる静的Webアプリです。
PC・スマートフォンの両方に対応し、マウスでもタッチでも操作できます。

## 収録ゲーム

| English | 日本語 |
|---|---|
| Klondike | クロンダイク |
| FreeCell | フリーセル |
| Spider | スパイダー |
| Pyramid | ピラミッド |
| TriPeaks | トライピークス |
| Couple | カップル |
| Canfield | キャンフィールド |
| Golf | ゴルフ |
| Four Leaf Clover | 四葉のクローバー |

## 主な機能

- 各ゲームの一般的なルール設定（例：スパイダーのマーク数、クロンダイクのめくり枚数）
- ゲーム・ルール区分ごとの勝率と最短クリアタイムの記録
- 各ゲームのルール説明
- ドラッグ&ドロップ／タップでの自動移動、元に戻す（Undo）、同じ配りでのやり直し
- 画面サイズに応じたカードの描き分け（小さい画面では数字とマークを大きく表示）

カードの配り方は完全にランダムです（クリアできない配りになることもあります）。

## 動作環境

最新版の Google Chrome / Microsoft Edge / Safari / Firefox（iOS・Android を含む）

## データの扱い

- 勝率・ルール設定はブラウザの Local Storage にのみ保存されます。
- 外部サーバーへの通信は一切行いません（Content Security Policy で外部への接続を禁止しています）。
- 外部のフォント・ライブラリ・アクセス解析は使用していません。
- ブラウザのサイトデータを削除すると記録も消去されます。

## ローカルでの起動

ES Modules を使用しているため、`index.html` を直接開くのではなく、ローカルのWebサーバー経由で開いてください。

```sh
# Python がある場合
python -m http.server 8000
# → http://localhost:8000/ を開く
```

ビルド工程はありません。

## GitHub Pages での公開

1. このリポジトリを GitHub に push します。
2. リポジトリの **Settings → Pages** を開きます。
3. **Source** を「Deploy from a branch」、ブランチを `main`、フォルダを `/ (root)` にして保存します。
4. 数分後、`https://<ユーザー名>.github.io/<リポジトリ名>/` で公開されます。

## 構成

```
index.html        エントリーポイント
favicon.svg       ファビコン
css/style.css     スタイル
js/main.js        起動・画面切り替え
js/core/          カード生成・SVG描画・盤面操作・記録保存
js/games/         各ゲームのルール実装
js/ui/            トップ画面・ゲーム画面・勝率画面・ダイアログ
```

トランプの画像はすべて SVG で描画しています（絵札を含めオリジナルデザイン）。

## ライセンス

[MIT License](LICENSE)
