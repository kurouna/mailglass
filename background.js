// 新着メールの確認と通知。Gmail の Atom フィードをログイン済み Cookie で取得する。
importScripts('defaults.js');

// manifest の name は言語ファイル (_locales) を指しているので、表示名は i18n から読む
const APP_NAME = chrome.i18n.getMessage('appName');
const t = (key, ...subs) => chrome.i18n.getMessage(key, subs) || key;
const ALARM = 'gmx-check';
const MAX_SEEN = 300; // 通知済みとして覚えておく ID の数 (フィードは最大 20 件)
const MAX_NOTIFY = 5; // 一度に出す通知の上限。超えた分は 1 件にまとめる

async function getSettings() {
  return chrome.storage.sync.get(GMX_DEFAULTS);
}

async function clearBadge() {
  await chrome.action.setBadgeText({ text: '' });
  await chrome.action.setTitle({ title: APP_NAME });
}

// 続けて呼ばれても順番に済ませる (重なると、オフにした後で先の呼び出しがアラームを作ってしまう)
let setup = Promise.resolve();

function setupAlarm() {
  setup = setup.then(resetAlarm, resetAlarm);
  return setup;
}

async function resetAlarm() {
  const s = await getSettings();
  await chrome.alarms.clear(ALARM);
  if (!s.notifyEnabled) return clearBadge();
  chrome.alarms.create(ALARM, { periodInMinutes: Math.max(1, Number(s.intervalMin) || 1) });
  // アラームの初回は 1 周期後なので、今の状態はすぐ取りに行く。
  // 確認の途中なら、それは変更前の設定で動いているので、終わってからもう一度確認する
  if (running) running.then(() => checkAll());
  else checkAll();
}

// ---------- フィードの解析 (Service Worker には DOMParser がないので正規表現で読む) ----------

const ENTITIES = { lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' };

// 二重に解釈しないよう、1 回の置き換えで済ませる。範囲外の番号は例外になるので、元の文字のまま残す
function decodeEntities(text) {
  return text.replace(/&(?:#[xX]([0-9a-fA-F]+)|#(\d+)|(lt|gt|quot|apos|amp));/g, (all, hex, dec, name) => {
    if (name) return ENTITIES[name];
    const code = hex ? parseInt(hex, 16) : Number(dec);
    return code <= 0x10ffff ? String.fromCodePoint(code) : all;
  });
}

function tag(xml, name) {
  const m = xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`));
  return m ? decodeEntities(m[1].trim()) : '';
}

function parseFeed(xml) {
  const entries = [];
  for (const m of xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
    const body = m[1];
    const href = decodeEntities((body.match(/<link[^>]*href="([^"]*)"/) || [])[1] || '');
    const author = (body.match(/<author>([\s\S]*?)<\/author>/) || [])[1] || '';
    const email = tag(author, 'email');
    entries.push({
      id: tag(body, 'id'),
      title: tag(body, 'title'),
      summary: tag(body, 'summary'),
      from: tag(author, 'name') || email,
      email,
      messageId: (href.match(/[?&]message_id=([0-9a-f]+)/i) || [])[1] || '',
    });
  }
  const full = Number.parseInt(tag(xml, 'fullcount'), 10);
  return { count: Number.isFinite(full) ? full : entries.length, entries };
}

async function fetchFeed(account) {
  const res = await fetch(`https://mail.google.com/mail/u/${account}/feed/atom`, {
    credentials: 'include',
    cache: 'no-store',
  });
  if (res.status === 401) throw new Error(t('errNotSignedIn'));
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const xml = await res.text();
  // 未ログインだとログインページの HTML が返る
  if (!xml.includes('<feed')) throw new Error(t('errNotSignedIn'));
  return parseFeed(xml);
}

// ---------- 通知 ----------

// 開いている Gmail タブにメッセージを配る。
// 戻り値: フォーカス中のウィンドウの前面タブで、実際にトーストが表示されたかどうか。
async function sendToGmailTabs(message) {
  const tabs = await chrome.tabs.query({ url: 'https://mail.google.com/*' });
  let seen = false;
  for (const tab of tabs) {
    try {
      const res = await chrome.tabs.sendMessage(tab.id, message);
      if (res?.shown && tab.active && (await chrome.windows.get(tab.windowId)).focused) seen = true;
    } catch {
      // content script が入っていないタブ (拡張機能の読み込み前から開いていた等) は飛ばす
    }
  }
  return seen;
}

function notify(id, options, settings) {
  chrome.notifications.create(id, {
    type: 'basic',
    iconUrl: 'icons/128.png',
    requireInteraction: !!settings.sticky,
    ...options,
  });
}

async function checkAccount(account, settings) {
  const feed = await fetchFeed(account);
  const key = `seen_${account}`;
  const stored = (await chrome.storage.local.get(key))[key];
  const seen = new Set(stored || []);
  const fresh = feed.entries.filter((e) => e.id && !seen.has(e.id));

  // 初回 (stored がない) は既存の未読を通知せず、記録だけする
  if (stored && fresh.length) {
    const top = fresh.slice(0, MAX_NOTIFY);
    // Gmail を見ている最中でトーストが出たなら、デスクトップ通知は重ねない
    const shownInPage = await sendToGmailTabs({ type: 'gmx-new-mail', account, entries: top });
    if (!shownInPage) {
      // 同じ ID の通知は上書きされるので、messageId が取れなくても重ならないよう番号を付ける
      for (const [i, e] of top.entries()) {
        notify(
          `gmx|${account}|${e.messageId}|${Date.now()}|${i}`,
          { title: e.from || t('newMail'), message: e.title || t('noSubject'), contextMessage: e.summary.slice(0, 120) },
          settings,
        );
      }
      if (fresh.length > top.length) {
        notify(
          `gmx|${account}||${Date.now()}|more`,
          { title: t('newMail'), message: t('moreNewMail', String(fresh.length - top.length)) },
          settings,
        );
      }
    }
  }

  const merged = [...feed.entries.map((e) => e.id), ...(stored || [])];
  await chrome.storage.local.set({ [key]: [...new Set(merged)].slice(0, MAX_SEEN) });
  return feed.count;
}

let running = null;

// 手動の確認 (設定画面) とアラームが重なっても、同じ新着を二重に通知しないよう 1 本にまとめる
function checkAll(force = false) {
  running ??= runCheck(force).finally(() => (running = null));
  return running;
}

async function runCheck(force) {
  const s = await getSettings();
  if (!s.notifyEnabled && !force) return { ok: true, count: 0 };
  let total = 0;
  const errors = [];
  for (const account of parseAccounts(s.accounts)) {
    try {
      total += await checkAccount(account, s);
    } catch (e) {
      errors.push(`u/${account}: ${e.message}`);
    }
  }
  const error = errors.join(', ');
  // 新着の確認がオフのとき (手動の確認や、確認中にオフにしたとき) は、更新されないバッジを残さない
  const latest = await getSettings();
  if (latest.notifyEnabled) {
    await chrome.action.setBadgeBackgroundColor({ color: error ? '#b91c1c' : latest.accent });
    await chrome.action.setBadgeText({ text: error ? '!' : total > 99 ? '99+' : total ? String(total) : '' });
    await chrome.action.setTitle({ title: error ? t('actionTitleError', APP_NAME, error) : t('actionTitleUnread', APP_NAME, String(total)) });
  } else {
    await clearBadge();
  }
  await chrome.storage.local.set({ lastCheck: Date.now(), lastError: error, lastCount: total });
  return { ok: !error, count: total, error };
}

async function openMail(account, messageId) {
  const base = `https://mail.google.com/mail/u/${account}/`;
  const hash = messageId ? `#all/${messageId}` : '#inbox';
  const tabs = await chrome.tabs.query({ url: `${base}*` });
  // 別ウィンドウで開いた作成画面やメール (/popout、?view=btop) は、書きかけの内容ごと置き換えてしまうので使わない
  const tab = tabs.find((x) => {
    const u = new URL(x.url);
    return u.pathname === new URL(base).pathname && !u.searchParams.has('view');
  });
  if (tab) {
    // # より前 (?tab=rm など) を変えると Gmail 全体が読み込み直されるので、そのまま残す
    await chrome.tabs.update(tab.id, { url: tab.url.split('#')[0] + hash, active: true });
    await chrome.windows.update(tab.windowId, { focused: true });
  } else {
    await chrome.tabs.create({ url: base + hash });
  }
}

// ---------- イベント ----------

chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  if (reason === 'update') await chrome.storage.sync.remove(GMX_OBSOLETE);
  setupAlarm();
});
chrome.runtime.onStartup.addListener(setupAlarm);

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === ALARM) checkAll();
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'sync') return;
  if (changes.notifyEnabled || changes.intervalMin || changes.accounts) setupAlarm();
  else if (changes.accent) {
    // バッジの色だけ合わせる (確認エラーの赤い「!」は残す)
    chrome.action.getBadgeText({}).then((text) => {
      if (text !== '!') chrome.action.setBadgeBackgroundColor({ color: changes.accent.newValue || GMX_DEFAULTS.accent });
    });
  }
});

chrome.notifications.onClicked.addListener((id) => {
  const [prefix, account, messageId] = id.split('|');
  if (prefix !== 'gmx') return;
  chrome.notifications.clear(id);
  if (account !== 'test') openMail(account, messageId);
});

chrome.action.onClicked.addListener(() => chrome.runtime.openOptionsPage());

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  switch (msg?.type) {
    case 'gmx-check':
      checkAll(true).then(sendResponse);
      return true;
    case 'gmx-options':
      chrome.runtime.openOptionsPage();
      return false;
    case 'gmx-test':
      getSettings().then(async (s) => {
        await sendToGmailTabs({
          type: 'gmx-new-mail',
          test: true,
          entries: [
            {
              from: APP_NAME,
              email: 'test@example.com',
              title: t('testTitle'),
              summary: t('testSummary'),
              messageId: '',
            },
          ],
        });
        notify(`gmx|test||${Date.now()}`, { title: APP_NAME, message: t('testMessage') }, s);
        sendResponse({ ok: true });
      });
      return true;
    default:
      return false;
  }
});
