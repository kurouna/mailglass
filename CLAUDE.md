# Mailglass for Gmail

Gmail の見た目と操作を変える Chrome 拡張機能 (MV3)。素の JS と CSS で、ビルドも依存パッケージもない。機能、設定、ファイルの役割は `README.md` を参照。

## 進め方

- 報告と質問は日本語で行う。
- コミットとプッシュは、そのつど指示されたときだけ行う。`main` に直接コミットする。
- コミットメッセージは `type(scope): English / 日本語`。本文も 1 行ごとに英語と日本語を併記する。角括弧と絶対パスは使わない。
- 公開リポジトリなので、個人情報、ローカルの絶対パス、実際のメールの内容を書かない。
- スクリーンショットは必ずダミーデータで撮る (`tools/screenshot/README.md`)。保存した画像を目で見て、本物の名前やメールが写っていないことを確かめる。
- ほかの拡張機能は機能の参考にとどめ、コードは写さない。
- ストアへの登録と審査の提出は所有者が行う。

## 変更するとき

- **設定を足す:** `defaults.js`、`options.html` (要素の id はキー名と同じ)、`_locales` の ja と en、`content.js` の `apply()`、README 2 つの表をそろえる。`options.html` に要素が 1 つでも欠けると、設定画面全体が止まる。廃止したキーは `GMX_OBSOLETE` に入れる。親の設定がオフだと効かないものは `options.js` の `DEPENDS` に足す。
- **文言:** `_locales` と README は、必ず日本語と英語の両方を直す。
- **Gmail の部品を隠す・使う:** `tools/check-gmail.js` の `ITEMS` にも足す。
- **機能や権限を変える:** `docs/store-listing.md` と `PRIVACY.md` も見直す。`appDescription` は 132 文字以内。

## Gmail の画面で気をつけること

- Trusted Types のため `innerHTML` は使えない。`h()` と `icon()` で組み立てる。
- Gmail のボタンは `click()` だけでは反応しない。`press()` (mousedown → mouseup → click) を使う。
- 一覧の行のスヌーズは、先に `mouseover` を送らないとメニューが画面の左上に出る。
- 一覧の上のツールバーは、開いているメールではなく、チェックした行に効くことがある。一覧が見えている間は、開いているメールの行のボタンを使う。
- 自分で足すクラスは、テスト用も含めて `gmx-` を付ける。短い名前は Gmail のクラスとぶつかる。
- Gmail は非表示の一覧やスレッドを DOM に残す。要素は見えているものに絞る。
- 分割表示ではメールを開いても URL が変わらないことがある。スレッドの切り替わりは `h2.hP` で判定する。
- Gmail の DOM は絶えず変わる。監視はスロットルのままにし、デバウンスにしない (処理が何秒も始まらなくなる)。値が同じなら DOM に書かない (自分の変更で監視が回り続ける)。
- 幅と行の高さは Gmail の JS が決める。CSS で幅や横の余白を変えない。
- ダークテーマでも、メールの本文の領域は白地のまま。
- Gmail は部品をいつでも描き直す。押す先の要素は変数に持ち続けず、押すときに探し直す。
- 返信や転送を書いている間、末尾の「返信」「転送」は DOM から外れる。
- 拡張機能の更新後も、開いたままのタブでは古い `content.js` が動き続ける (新しいものは入らない)。`chrome.*` が要らない機能は止めず、起動後に使う文言は起動時に読んでおく。
- ボタンは日本語と英語の `aria-label` やツールチップで探している。片方だけ直さない。
- よく使うボタンを、カーソルを乗せたときだけ表示する作りにしない。

## 動作確認

まず自動テストを通す。依存パッケージはなく、画面側はヘッドレス Chrome で実物のコードを動かす (場所は `CHROME_PATH` でも指定できる)。

```sh
node --test "tests/*.test.js"
```

不具合を直すときは、先に失敗するテストを書く。`tests/content.test.js` の Gmail の画面は一部を写したものなので、テストが通っても実際の Gmail で確かめる。

1. `chrome://extensions` で拡張機能を再読み込みし、**Gmail のタブも再読み込みする**。古いタブでは `chrome.*` が使えず、ボタンを押しても何も起きない。
2. 画面を目で見て確かめる。要素が `display: none` でも、同じ絵が隣の要素に残っていることがある。
3. `tools/check-gmail.js` を Gmail のコンソールで実行し、NG がないことを確かめる。

確認中に作った下書きは破棄する。メールの送信、削除、アーカイブ、スヌーズは実行しない。

## リリース

1. `manifest.json` の `version` を上げ、`README.md` と `README.en.md` の変更履歴に書く。
2. コミットしてタグ `vX.Y.Z` を付け、タグも一緒にプッシュする。
3. タグから zip を作る (`dist/` は git に入れない)。拡張機能のファイルを増やしたら、このコマンドにも足す。

   ```sh
   git -c core.autocrlf=false archive --format=zip -o dist/mailglass-for-gmail-X.Y.Z.zip vX.Y.Z manifest.json background.js content.js defaults.js modern.css options.html options.js icons _locales
   ```

ドキュメントだけの変更では、版を上げず、zip も作り直さない。
