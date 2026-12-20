// 設定画面。変更は即座に chrome.storage.sync へ保存する。
// manifest の name は言語ファイル (_locales) を指しているので、表示名は i18n から読む
const APP_NAME = chrome.i18n.getMessage('appName');
const status = document.getElementById('status');

document.title = `${APP_NAME} の設定`;
document.getElementById('appName').textContent = APP_NAME;
if (/Mac|iPhone|iPad/.test(navigator.platform)) {
  for (const el of document.querySelectorAll('.kbd')) el.textContent = '⌘K';
}

function read(el) {
  if (el.type === 'checkbox') return el.checked;
  if (el.type === 'number') {
    const n = Math.min(60, Math.max(1, Math.round(Number(el.value)) || 1));
    el.value = n; // 範囲外の入力は直して見せる
    return n;
  }
  return el.value.trim();
}

function write(el, value) {
  if (el.type === 'checkbox') el.checked = !!value;
  else el.value = value;
}

chrome.storage.sync.get(GMX_DEFAULTS, (s) => {
  for (const key of Object.keys(GMX_DEFAULTS)) {
    const el = document.getElementById(key);
    write(el, s[key]);
    el.addEventListener('change', () => chrome.storage.sync.set({ [key]: read(el) }));
  }
  document.documentElement.style.setProperty('--accent', s.accent);
});

function showLastCheck({ lastCheck, lastError, lastCount }) {
  if (!lastCheck) return;
  const time = new Date(lastCheck).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  status.textContent = lastError
    ? `${time} 取得失敗: ${lastError} (Gmail にログインしているか確認してください)`
    : `${time} 確認済み・未読 ${lastCount ?? 0} 件`;
}

chrome.storage.local.get(['lastCheck', 'lastError', 'lastCount'], showLastCheck);
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.lastCheck) chrome.storage.local.get(['lastCheck', 'lastError', 'lastCount'], showLastCheck);
  if (area === 'sync' && changes.accent) document.documentElement.style.setProperty('--accent', changes.accent.newValue);
});

document.getElementById('test').addEventListener('click', () => {
  chrome.runtime.sendMessage({ type: 'gmx-test' }, () => {
    status.textContent = 'テスト通知を送りました (Gmail のタブにもポップアップが出ます)';
  });
});

document.getElementById('check').addEventListener('click', () => {
  status.textContent = '確認中…';
  chrome.runtime.sendMessage({ type: 'gmx-check' }, (res) => {
    if (!res) status.textContent = '応答がありません。拡張機能を再読み込みしてください';
  });
});
