# Chrome ウェブストア登録用の文面

Chrome ウェブストアのデベロッパー ダッシュボードに入力する内容です。説明文はストアでは書式なしのテキストとして表示されるので、コードブロックの中身をそのまま貼り付けてください。

パッケージには英語 (`_locales/en`、既定) と日本語 (`_locales/ja`) の言語ファイルが入っています。そのためダッシュボードの「ストアの掲載情報」では言語を切り替えて、日本語と英語の説明文とスクリーンショットをそれぞれ入力できます。ストアでは、利用者のブラウザの言語に合わせてどちらかが表示されます。

## ストアの掲載情報

### 名前

```
Mailglass for Gmail
```

(言語ファイルの `appName` が使われます。日本語・英語とも同じ名前です)

### 概要 (132 文字以内)

言語ファイルの `appDescription` が使われるので、ダッシュボードでの入力は不要です。

日本語 (`_locales/ja/messages.json`):

```
返信・転送をポップアップで開き、返信・転送・アーカイブ・削除・スヌーズのボタンを常に表示。Gmail の見た目と使い勝手を今風に整えます。
```

英語 (`_locales/en/messages.json`):

```
Replies and forwards open in a popup. Reply, Forward, Archive, Delete and Snooze stay in view. A cleaner, modern look for Gmail.
```

### カテゴリ

仕事効率化 (Productivity) › コミュニケーション (Communication)

### 言語

既定の言語は英語です (manifest.json の `default_locale`)。日本語・英語以外のブラウザでも拡張機能の画面が英語で出るように、1.1.0 で日本語から英語に変えました。日本語の掲載情報は、ダッシュボードの言語の切り替えで日本語を選んで入力します。

### 説明 (日本語)

```
ブラウザ版 Gmail の使い勝手と見た目を良くする拡張機能です。

・返信、転送がポップアップで開く
・返信、転送、アーカイブ、削除、スヌーズのボタンをいつでも押せる
・見た目も操作も、今どきの UI に

Gmail の画面はそのまま使い、見た目を上書きするだけなので、Gmail の機能はすべてそのまま使えます。設定から、いつでも Gmail 本来の見た目に戻せます。

■ 1. 返信、転送がポップアップで開く

返信、全員に返信、転送を押すと、スレッドの下の入力欄ではなく、広い作成ウィンドウが自動で開きます。保存した返信の下書きも作成ウィンドウで開きます。

■ 2. 返信、転送、アーカイブ、削除、スヌーズのボタンを常に表示

Gmail ではスレッドの末尾や一覧、メニューの中に分かれている転送、アーカイブ、削除、スヌーズを、返信や印刷などのボタンと一緒にメールの右上へ 1 段にまとめました。長いメールをスクロールしても上端に残るので、いつでもすぐに押せます。宛先が複数のメールでは「全員に返信」も出ます。スレッドの末尾の「返信」「転送」の横にも、アーカイブとスヌーズを足しました。

■ 3. 見た目と使い勝手を今風に

・カード型のレイアウト
左のナビ、メール一覧、本文を、それぞれ角丸のカードとして浮かせて表示します。

・ライト / ダーク対応
Gmail のテーマ (ライト、ダーク、暗い画像テーマ) を自動で判定して配色を切り替えます。

・差出人アバター
一覧の各行に、差出人ごとに色の決まった頭文字アバターを表示します。

・見やすい一覧
差出人、件名、本文の抜粋に文字の大きさと太さで段差を付け、未読や開いているメールがひと目で分かるようにしました。

・アニメーション
フォルダやメールを選ぶと、選択表示が次の項目へ滑らかに移ります。OS で視差効果を減らしている場合は動きません。

・すっきり表示
サイドパネルやフッターなど、使う機会の少ない部品を隠してメールに集中できます。

・コマンドパレット
Ctrl+K (Mac は ⌘K) で、フォルダ、ラベル、メール検索をキーボードだけで選べます。

・新着メールの通知
未読数をツールバーのアイコンに表示し、新着メールを画面内のポップアップかデスクトップ通知で知らせます。クリックするとそのメールを開きます。

・アクセントカラー
ボタンや選択中の項目の色を好きな色に変えられます。

・Gmail の設定画面も見やすく
全般、ラベル、フィルタなどの設定画面も、ピル型のタブや余白を整えた表で見やすくします。

■ プライバシー

メールの内容を含め、いかなる情報も開発者や第三者のサーバーに送信しません。新着メールの確認は、ログイン中の Google アカウントで Gmail のフィードを Google から直接読み込むだけで、パスワードや OAuth は使いません。広告やアクセス解析もありません。

■ ご注意

・Google Chrome 125 以降が必要です。
・Gmail の表示言語は日本語か英語を推奨します。
・拡張機能の画面は日本語と英語に対応しています (ブラウザの表示言語に合わせて切り替わります)。
・Gmail の画面の作りに依存しているため、Gmail 側の更新で見た目が一部崩れることがあります。
・Gmail は Google LLC の商標です。この拡張機能は Google とは関係のない非公式のツールです。

ソースコード: https://github.com/kurouna/mailglass
```

### 説明 (English)

```
Mailglass for Gmail makes the Gmail web app easier to use and better to look at.

- Replies and forwards open in a popup
- Reply, Forward, Archive, Delete and Snooze are always within reach
- A modern look and smoother interface throughout

Gmail itself stays as it is. The extension only changes how it looks, so every Gmail feature keeps working, and you can switch back to Gmail's original look at any time.

1. REPLIES AND FORWARDS OPEN IN A POPUP

Reply, Reply all and Forward open in a roomy compose window instead of the inline box below the thread. Saved reply drafts open there too.

2. REPLY, FORWARD, ARCHIVE, DELETE AND SNOOZE ALWAYS IN VIEW

Gmail spreads Forward, Archive, Delete and Snooze across the end of the thread, the message list and menus. Mailglass puts them in one row at the top right of the message, together with Reply, Print and the rest. The row stays in place while you scroll, so the buttons are always one click away. Reply all also appears when there are several recipients. Archive and Snooze also sit next to Reply and Forward at the end of the thread.

3. A MODERN, EASIER INTERFACE

- Card layout: the navigation, the message list and the reading pane float as separate rounded cards.
- Light and dark: detects Gmail's theme (light, dark or a dark image theme) and switches colors to match.
- Sender avatars: each row gets an initial avatar with a color fixed per sender.
- Easier-to-read list: sender, subject and snippet differ in size and weight, so unread and open messages stand out.
- Motion: the highlight slides smoothly to the folder or message you select. Off when your OS is set to reduce motion.
- Declutter: hides parts you rarely use, such as the side panel and the footer.
- Command palette: press Ctrl+K (Cmd+K on Mac) to jump to folders and labels or search mail from the keyboard.
- New mail notifications: shows the unread count on the toolbar icon and notifies you of new mail with an in-page popup or a desktop notification. Click it to open the message.
- Accent color: pick your own color for buttons and selected items.
- Gmail settings: the General, Labels, Filters and other settings tabs get pill tabs and cleaner tables.

PRIVACY

The extension sends no information, including the content of your mail, to the developer or to any third party. New mail is read from Gmail's feed directly from Google with the account you are already signed in to. No passwords, no OAuth, no ads and no analytics.

NOTES

- Requires Google Chrome 125 or later.
- Gmail displayed in Japanese or English is recommended. The extension's own interface follows your browser language (Japanese or English).
- The styling depends on how the Gmail page is built, so a Gmail update may break parts of the look.
- Gmail is a trademark of Google LLC. This is an unofficial extension and is not affiliated with Google.

Source code: https://github.com/kurouna/mailglass
```

### 画像

| 種類 | サイズ | 用意するもの |
|---|---|---|
| ストアのアイコン | 128×128 | `docs/store-icon.png` (`icons/128.png` と同じ。元は `docs/store-icon.svg`。elec シリーズ共通の「E」バッジ入り) |
| スクリーンショット | 1280×800 または 640×400 (1〜5 枚) | この順に並べます。日本語 `docs/screenshot-reply.png`、`docs/screenshot-buttons.png`、`docs/screenshot-main.png`、`docs/screenshot-palette.png`。英語 `docs/screenshot-reply-en.png`、`docs/screenshot-buttons-en.png`、`docs/screenshot-main-en.png`、`docs/screenshot-palette-en.png` (どれも 1280×800) |
| プロモーション用タイル (小) | 440×280 | 日本語 `docs/promo/small-ja.png`、英語 `docs/promo/small-en.png` |
| マーキー プロモーション タイル | 1400×560 | 日本語 `docs/promo/marquee-ja.png`、英語 `docs/promo/marquee-en.png` |

## プライバシーへの取り組み (Privacy practices タブ)

### 単一用途の説明

```
Gmail のウェブ版の見た目と使い勝手を改善し、新着メールを通知します。
```

```
Improves the look and usability of the Gmail web app and notifies the user of new mail.
```

### 権限が必要な理由

| 権限 | 理由 (日本語) | Justification (English) |
|---|---|---|
| `alarms` | 新着メールを一定の間隔 (既定は 1 分) で確認するためのタイマーに使います。 | Used as a timer to check for new mail at a regular interval (every minute by default). |
| `notifications` | 新着メールの差出人と件名をデスクトップ通知で知らせるために使います。 | Used to show desktop notifications with the sender and subject of new mail. |
| `storage` | 設定、通知済みのメールの識別子 (同じメールを二度通知しないため)、最後に確認した日時を保存するために使います。 | Used to store the settings, the identifiers of messages already notified (to avoid duplicate notifications), and the time of the last check. |
| ホスト権限 `https://mail.google.com/*` | Gmail の画面に CSS とスクリプトを当てて見た目を変えるため、およびログイン中のアカウントの未読メールのフィード (https://mail.google.com/mail/u/N/feed/atom) を読み込んで新着を確認するために使います。Gmail 以外のサイトにはアクセスしません。 | Used to apply CSS and scripts that restyle the Gmail page, and to read the unread mail feed of the signed-in account (https://mail.google.com/mail/u/N/feed/atom) to check for new mail. No other site is accessed. |

### リモートコード

「いいえ、リモートコードを使用していません」を選びます。すべてのスクリプトは拡張機能のパッケージに含まれています。

### データの使用

収集するデータの種類として、次にチェックを入れます (ブラウザ内で処理するだけで外部には送りませんが、ストアの定義では拡張機能が扱うデータとして申告が必要です)。

- **個人的なコミュニケーション** (Personal communications): 新着通知のために、未読メールの差出人、件名、本文の抜粋を読み込むため
- **ウェブサイトのコンテンツ** (Website content): Gmail の画面の差出人名やラベル名を読み取って表示を整えるため

次の 3 つの宣言すべてにチェックを入れます。

- 承認されている用途以外で、ユーザーデータを第三者に販売または転送しません
- 拡張機能の単一用途と関係のない目的で、ユーザーデータを使用または転送しません
- 信用力の判断や融資の目的で、ユーザーデータを使用または転送しません

### プライバシー ポリシーの URL

```
https://github.com/kurouna/mailglass/blob/main/PRIVACY.md
```
