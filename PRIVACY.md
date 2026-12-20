# プライバシーポリシー / Privacy Policy

[日本語](#日本語) | [English](#english)

---

## 日本語

最終更新日: 2026 年 12 月 20 日

Chrome 拡張機能「Mailglass for Gmail」(以下「本拡張機能」) が扱う情報と、その取り扱いについて説明します。

### 要点

- 本拡張機能は、メールの内容を含むいかなる情報も、開発者や第三者のサーバーに送信しません。
- 開発者は、利用者の情報を収集・保存・閲覧できません。
- 広告、トラッキング、アクセス解析は一切使用していません。

### 本拡張機能が扱う情報

#### 1. Gmail の画面

本拡張機能は、`https://mail.google.com/` で開いた Gmail の画面の見た目を整えるために、画面上の要素 (差出人名・メールアドレス、件名、ラベル名など) をブラウザ内で読み取ります。読み取った情報は、次の目的にだけ使います。

- 差出人の頭文字アバターと、その色を決める
- コマンドパレットにフォルダやラベルを表示する
- 返信や下書きを作成ウィンドウで開く

これらの処理はすべて利用者のブラウザの中で行われ、情報を保存したり外部に送信したりすることはありません。

#### 2. 新着メールの確認

新着通知の機能では、利用者がすでにログインしている Google アカウントの Cookie を使って、Gmail の未読メールのフィード (`https://mail.google.com/mail/u/N/feed/atom`) を Google から直接読み込みます。取得した未読メールの差出人・件名・本文の抜粋は、次の目的にだけ使います。

- ツールバーのアイコンに未読数を表示する
- 新着メールをデスクトップ通知や画面内のポップアップで知らせる

本拡張機能は、パスワードや OAuth のトークンを扱いません。通信先は Google (`mail.google.com`) だけです。

#### 3. ブラウザ内に保存する情報

本拡張機能は、Chrome の拡張機能用ストレージ (`chrome.storage`) に次の情報だけを保存します。メールの本文、件名、差出人は保存しません。

| 情報 | 保存先 | 目的 |
|---|---|---|
| 設定 (アクセントカラー、各機能のオン・オフ、確認の間隔、確認するアカウント番号など) | `chrome.storage.sync` | 設定を保つため。Chrome の同期をオンにしている場合は、Google アカウントを通じて利用者のほかの端末と同期されます |
| 通知済みのメールの識別子 (アカウントごとに最大 300 件) | `chrome.storage.local` | 同じメールを二度通知しないため |
| 最後に確認した日時、未読数、エラーの内容 | `chrome.storage.local` | 設定画面に確認の状況を表示するため |
| テーマ (ライト / ダーク) と設定の控え、ラベル一覧の開閉状態 | `chrome.storage.local` | Gmail を開いた直後の表示のちらつきを防ぐため |

これらの情報は、本拡張機能をアンインストールすると Chrome によって削除されます。

### 第三者への提供

本拡張機能は、利用者の情報を販売したり、第三者に提供・共有したりしません。また、本拡張機能の目的 (Gmail の見た目の改善と新着メールの通知) 以外には使用しません。

### 権限について

| 権限 | 使う目的 |
|---|---|
| `https://mail.google.com/*` | Gmail の画面に見た目の変更を当てるため、および未読メールのフィードを読み込むため |
| `alarms` | 新着メールを定期的に確認するため |
| `notifications` | 新着メールをデスクトップ通知で知らせるため |
| `storage` | 上記の設定と情報を保存するため |

### このポリシーの変更

本ポリシーを変更する場合は、このページを更新し、最終更新日を改めます。

### お問い合わせ

本ポリシーに関するお問い合わせは、GitHub の [Issues](https://github.com/kurouna/mailglass/issues) からお寄せください。

---

## English

Last updated: December 20, 2026

This policy explains what information the Chrome extension "Mailglass for Gmail" (the "Extension") handles and how.

### Summary

- The Extension does not send any information, including the content of your mail, to the developer or to any third-party server.
- The developer cannot collect, store or view your information.
- The Extension uses no ads, tracking or analytics.

### Information the Extension handles

#### 1. The Gmail page

To restyle Gmail opened at `https://mail.google.com/`, the Extension reads elements on the page (such as sender names and addresses, subjects and label names) inside your browser. This information is used only to:

- choose the initial and color of each sender's avatar
- list folders and labels in the command palette
- open replies and drafts in a compose window

All of this happens inside your browser. The information is neither stored nor sent anywhere.

#### 2. Checking for new mail

For new mail notifications, the Extension reads Gmail's unread mail feed (`https://mail.google.com/mail/u/N/feed/atom`) directly from Google, using the cookies of the Google account you are already signed in to. The sender, subject and snippet of unread mail in the feed are used only to:

- show the unread count on the toolbar icon
- notify you of new mail with a desktop notification or an in-page popup

The Extension does not handle passwords or OAuth tokens. The only server it communicates with is Google (`mail.google.com`).

#### 3. Information stored in your browser

The Extension stores only the following in Chrome's extension storage (`chrome.storage`). It does not store the body, subject or sender of any message.

| Information | Where | Why |
|---|---|---|
| Settings (accent color, feature toggles, check interval, account numbers to check, etc.) | `chrome.storage.sync` | To keep your settings. If Chrome sync is on, they are synced to your other devices through your Google account |
| Identifiers of messages already notified (up to 300 per account) | `chrome.storage.local` | To avoid notifying you of the same message twice |
| Time of the last check, unread count, and error details | `chrome.storage.local` | To show the check status on the options page |
| Theme (light/dark), a copy of the settings, and whether the label list is open | `chrome.storage.local` | To avoid flicker right after Gmail opens |

Chrome deletes this information when you uninstall the Extension.

### Sharing with third parties

The Extension does not sell, transfer or share your information with third parties, and does not use it for any purpose other than its single purpose: improving the look of Gmail and notifying you of new mail.

### Permissions

| Permission | Purpose |
|---|---|
| `https://mail.google.com/*` | To apply the restyling to Gmail and to read the unread mail feed |
| `alarms` | To check for new mail periodically |
| `notifications` | To notify you of new mail with desktop notifications |
| `storage` | To store the settings and information listed above |

### Changes to this policy

If this policy changes, this page will be updated along with the "Last updated" date.

### Contact

For questions about this policy, please open an issue on [GitHub](https://github.com/kurouna/mailglass/issues).
