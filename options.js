// 設定画面。変更は即座に chrome.storage.sync へ保存する。
// manifest の name は言語ファイル (_locales) を指しているので、表示名は i18n から読む
const APP_NAME = chrome.i18n.getMessage('appName');
const t = (key, ...subs) => chrome.i18n.getMessage(key, subs) || key;
const status = document.getElementById('status');

// 文言は言語ファイルから入れる (ブラウザの表示言語が日本語なら日本語、それ以外は英語)
document.documentElement.lang = t('htmlLang');
for (const el of document.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
document.title = t('settingsTitle', APP_NAME);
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
    ? t('statusError', time, lastError)
    : t('statusOk', time, String(lastCount ?? 0));
}

chrome.storage.local.get(['lastCheck', 'lastError', 'lastCount'], showLastCheck);
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.lastCheck) chrome.storage.local.get(['lastCheck', 'lastError', 'lastCount'], showLastCheck);
  if (area === 'sync' && changes.accent) document.documentElement.style.setProperty('--accent', changes.accent.newValue);
});

document.getElementById('test').addEventListener('click', () => {
  chrome.runtime.sendMessage({ type: 'gmx-test' }, () => {
    status.textContent = t('statusTestSent');
  });
});

document.getElementById('check').addEventListener('click', () => {
  status.textContent = t('statusChecking');
  chrome.runtime.sendMessage({ type: 'gmx-check' }, (res) => {
    if (!res) status.textContent = t('statusNoResponse');
  });
});
