// 設定の既定値。background / content / options で共有する。
const GMX_DEFAULTS = {
  uiEnabled: true, // 見た目の変更を有効にする
  accent: '#2563eb',
  avatars: true, // 一覧に差出人アバターを出す
  declutter: true, // すっきり表示 (サイドパネルやフッターなど、使う機会の少ない部品を隠す)
  motion: true, // 選択の移動や表示の切り替えをアニメーションさせる
  hideLogo: false, // ヘッダーの Gmail ロゴを隠す
  hideApps: true, // ヘッダーの Google アプリ (9 つの点) を隠す
  hideGemini: false, // ヘッダーの Gemini ボタンを隠す
  palette: true, // Ctrl+K のコマンドパレット
  popoutReply: true, // 返信・転送の入力欄をインラインではなくポップアップで開く
  threadButtons: true, // 開いているメールの右上に、返信・転送・スヌーズなどのボタンを 1 段にまとめて固定する
  toasts: true, // Gmail のページ内に新着トーストを出す
  notifyEnabled: true, // 新着を確認してデスクトップ通知を出す
  intervalMin: 1, // 新着確認の間隔 (分)
  sticky: false, // デスクトップ通知を閉じるまで表示し続ける
  accounts: '0', // 確認するアカウント番号 (/mail/u/N/ の N)。カンマ区切り
};

// アカウント番号の指定 ("0,1") を配列にする。番号でないものは無視し、何も残らなければ 0 とする
function parseAccounts(text) {
  const list = String(text)
    .split(',')
    .map((s) => s.trim())
    .filter((s) => /^\d+$/.test(s));
  return list.length ? [...new Set(list)] : ['0'];
}

function isMac() {
  return /Mac|iPhone|iPad/.test(navigator.platform);
}

// 以前の版にあって今は使わない設定。更新時に消す
const GMX_OBSOLETE = ['uiColors', 'density'];
