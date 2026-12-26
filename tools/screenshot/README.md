# スクリーンショットの撮影

ログイン済みの Gmail で作業中の拡張機能を動かし、画面の個人情報をダミーに差し替えて撮ります。拡張機能のインストールは不要です。書き換えるのは表示中の DOM だけで、再読み込みすると元に戻ります。

## 手順

1. サーバーを動かす: `node tools/screenshot/serve.js`
2. 拡張機能が入っていないブラウザで Gmail にログインし、表示領域を 1280×800 にする
3. `http://127.0.0.1:8767/?lang=ja` (英語版は `?lang=en`) を開き、タイトルが `ready ja` になるのを待つ
4. **同じタブ**のアドレスバー (またはブラウザ操作ツールの移動) で `https://mail.google.com/mail/u/0/#all` を開く。リンクやスクリプトで移動すると `window.name` が消える
5. コンソールで起動コードを実行する

   ```js
   (0, eval)(trustedTypes.createPolicy('boot' + Date.now(), { createScript: (s) => s }).createScript(JSON.parse(window.name).setup));
   await __shot.open();
   await __shot.dummy();
   ```

6. `__shot.dummy()` の結果が `textLeaks: []`、`photos: 0`、`size: '1280x800'` であることを確かめて撮る
7. `docs/` に 24 ビット PNG (アルファなし) で保存し、**保存した画像を目で見て**、本物の名前・アドレス・メールが写っていないことを確かめる

## 場面ごとの補足

- **英語版:** 先に Gmail の設定で表示言語を English (US) に変え、撮り終えたら日本語に戻す
- **返信のポップアップ:** `__shot.open()` の後に返信ボタンを押し、開いてから `__shot.dummy()` と `__shot.reply()` を実行する。撮った後は下書きを破棄する
- **全体の画面 (`screenshot-main`):** 先に Gmail の設定で閲覧ウィンドウを「受信トレイの右」にする。`__shot.dummy()` の後に `await __shot.toast()` で新着のポップアップを出し、8 秒以内に撮る。撮り終えたら閲覧ウィンドウを元に戻す
- **コマンドパレット:** 閲覧ウィンドウは同じく「受信トレイの右」。`__shot.dummy()` の後に `await __shot.palette()` で開く (本物の文字が残っていると例外になる。Gmail は一覧をいつでも描き直すので、撮った直後にも `__shot.check()` を見る)。候補にラベル名が出ることがあるので注意する
- **設定を変えて撮る:** 起動コードの前に `window.__gmxOverride = { accent: '#7c3aed' }` のように指定する
