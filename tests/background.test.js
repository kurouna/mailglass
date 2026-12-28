// background.js を偽の chrome.* と fetch で動かすテスト
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const ev = () => ({ list: [], addListener(f) { this.list.push(f); } });
const plain = (v) => JSON.parse(JSON.stringify(v));

function load({ sync = {}, local = {}, feed = '', status = 200, tabs = [] } = {}) {
  const store = { sync, local };
  const log = { notified: [], cleared: [], badge: '', color: '', fetched: [], alarms: new Set(), tabs: [], focused: [], options: 0, removed: [] };
  const area = (name) => ({
    get: async (keys) => {
      if (typeof keys === 'string') return keys in store[name] ? { [keys]: store[name][keys] } : {};
      return { ...keys, ...Object.fromEntries(Object.entries(store[name]).filter(([k]) => k in keys)) };
    },
    set: async (v) => void Object.assign(store[name], v),
    remove: async (keys) => void log.removed.push(...keys),
  });
  const ctx = {
    console, URL, setTimeout,
    // 通知の ID が時刻だけに頼っていないかを見るため、時計を止める
    Date: class extends Date { static now() { return 1700000000000; } },
    fetch: async (url) => {
      log.fetched.push(url);
      await ctx.beforeReply?.();
      return { status, ok: status >= 200 && status < 300, text: async () => ctx.feed };
    },
    feed,
    chrome: {
      i18n: { getMessage: (k, s) => [k, ...(s || [])].join(' ') },
      storage: { sync: area('sync'), local: area('local'), onChanged: ev() },
      alarms: { clear: async (name) => log.alarms.delete(name), create: (name) => void log.alarms.add(name), onAlarm: ev() },
      action: {
        setBadgeText: async ({ text }) => void (log.badge = text),
        getBadgeText: async () => log.badge,
        setBadgeBackgroundColor: async ({ color }) => void (log.color = color),
        setTitle: async () => {},
        onClicked: ev(),
      },
      tabs: {
        query: async () => tabs,
        sendMessage: async () => ({ shown: true }),
        update: async (id, o) => void log.tabs.push({ id, ...o }),
        create: async (o) => void log.tabs.push({ created: true, ...o }),
      },
      windows: { get: async () => ({ focused: true }), update: async (id) => void log.focused.push(id) },
      notifications: { create: (id, o) => log.notified.push({ id, ...o }), clear: (id) => log.cleared.push(id), onClicked: ev() },
      runtime: { onInstalled: ev(), onStartup: ev(), onMessage: ev(), openOptionsPage: () => log.options++ },
    },
  };
  ctx.importScripts = (f) => vm.runInContext(read(f), ctx);
  vm.createContext(ctx);
  vm.runInContext(read('background.js'), ctx);
  return { ctx, log, store };
}

const entry = (id, { title = `件名${id}`, link = `https://mail.google.com/mail/u/0?message_id=${id}&amp;view=conv`, name = '田中' } = {}) =>
  `<entry><title>${title}</title><summary>概要</summary><link rel="alternate" href="${link}" type="text/html"/><id>tag:${id}</id><author><name>${name}</name><email>a@example.com</email></author></entry>`;
const feedOf = (entries, count = entries.length) =>
  `<?xml version="1.0"?><feed version="0.3"><title>Gmail</title><fullcount>${count}</fullcount>${entries.join('')}</feed>`;

test('フィードから件数と各メールの内容を読む', () => {
  const { ctx } = load();
  const r = plain(ctx.parseFeed(feedOf([entry('a1', { title: 'A &amp; B &quot;C&quot;' }), entry('b2', { title: '', name: '' })], 42)));
  assert.equal(r.count, 42);
  assert.deepEqual(r.entries[0], { id: 'tag:a1', title: 'A & B "C"', summary: '概要', from: '田中', email: 'a@example.com', messageId: 'a1' });
  assert.equal(r.entries[1].title, '');
  assert.equal(r.entries[1].from, 'a@example.com');
});

test('文字参照を 1 回だけ戻す', () => {
  const { ctx } = load();
  assert.equal(ctx.decodeEntities('&#x1F600; &#12354; &lt;b&gt; &apos;'), "😀 あ <b> '");
  assert.equal(ctx.decodeEntities('&amp;lt;'), '&lt;');
  assert.equal(ctx.decodeEntities('&#38;lt; &#x26;amp;'), '&lt; &amp;');
});

test('範囲外の文字参照があっても、フィード全体の解析は失敗しない', () => {
  const { ctx } = load();
  const r = ctx.parseFeed(feedOf([entry('a1', { title: '壊れた&#99999999;参照&#xFFFFFFFF;' }), entry('b2')]));
  assert.equal(r.entries.length, 2);
  assert.equal(r.entries[0].title, '壊れた&#99999999;参照&#xFFFFFFFF;');
});

test('アカウント番号の指定を読む', () => {
  const { ctx } = load();
  assert.deepEqual(plain(ctx.parseAccounts('0, 1,1, abc,')), ['0', '1']);
  assert.deepEqual(plain(ctx.parseAccounts('abc')), ['0']);
});

test('初回は通知せず、次からは新しいメールだけ通知する', async () => {
  const { ctx, log } = load({ feed: feedOf([entry('a1')]) });
  await ctx.checkAll();
  assert.equal(log.notified.length, 0);
  ctx.feed = feedOf([entry('b2'), entry('a1')]);
  await ctx.checkAll();
  await ctx.checkAll();
  assert.deepEqual(log.notified.map((n) => n.message), ['件名b2']);
  assert.equal(log.badge, '2');
});

test('多すぎる新着はまとめ、通知の ID は重ならない', async () => {
  // message_id が取れないメールが混ざっても、通知が上書きされない
  const many = Array.from({ length: 8 }, (_, i) => entry(`a${i}`, { link: 'https://mail.google.com/mail/' }));
  const { ctx, log } = load({ feed: feedOf(many), local: { seen_0: [] } });
  await ctx.checkAll();
  assert.equal(log.notified.length, 6);
  assert.match(log.notified[5].message, /moreNewMail 3/);
  assert.equal(new Set(log.notified.map((n) => n.id)).size, 6);
});

test('Gmail を見ている間にトーストが出たら、デスクトップ通知は出さない', async () => {
  const { ctx, log } = load({ feed: feedOf([entry('a1')]), local: { seen_0: [] }, tabs: [{ id: 1, active: true, windowId: 1 }] });
  await ctx.checkAll();
  assert.equal(log.notified.length, 0);
});

test('未ログイン (401 とログイン画面の HTML) はエラーとして示す', async () => {
  for (const o of [{ status: 401 }, { feed: '<html>login</html>' }]) {
    const { ctx, log } = load(o);
    const r = await ctx.checkAll();
    assert.equal(r.ok, false);
    assert.match(r.error, /errNotSignedIn/);
    assert.equal(log.badge, '!');
  }
});

test('確認中に新着の確認をオフにしたら、バッジを残さない', async () => {
  const { ctx, log, store } = load({ feed: feedOf([entry('a1')]) });
  ctx.beforeReply = async () => {
    store.sync.notifyEnabled = false;
    await ctx.setupAlarm();
  };
  await ctx.checkAll();
  assert.equal(log.badge, '');
});

test('確認中にアカウントの指定を変えたら、新しい指定でも確認する', async () => {
  const { ctx, log, store } = load({ feed: feedOf([]) });
  ctx.beforeReply = async () => {
    ctx.beforeReply = null;
    store.sync.accounts = '1';
    await ctx.setupAlarm();
  };
  await ctx.checkAll();
  await new Promise((r) => setTimeout(r, 20));
  assert.ok(log.fetched.some((u) => u.includes('/u/1/')));
});

test('確認中にアクセントカラーを変えたら、バッジも新しい色にする', async () => {
  const { ctx, log, store } = load({ feed: feedOf([entry('a1')]) });
  ctx.beforeReply = async () => void (store.sync.accent = '#ff0000');
  await ctx.checkAll();
  assert.equal(log.color, '#ff0000');
});

test('新着の確認をすばやくオン・オフしても、オフの間にアラームを残さない', async () => {
  const { ctx, log, store } = load({ feed: feedOf([]) });
  store.sync.notifyEnabled = true;
  const on = ctx.setupAlarm();
  store.sync.notifyEnabled = false;
  await Promise.all([on, ctx.setupAlarm()]);
  assert.equal(log.alarms.size, 0);
  store.sync.notifyEnabled = true;
  await ctx.setupAlarm();
  assert.equal(log.alarms.size, 1);
});

const tick = () => new Promise((r) => setTimeout(r, 20));
const GMAIL = 'https://mail.google.com/mail/u/0/';
const clickNotice = async (id, tabs = []) => {
  const { ctx, log } = load({ tabs });
  ctx.chrome.notifications.onClicked.list[0](id);
  await tick();
  return plain(log);
};

test('通知を押すと、開いている Gmail のタブでメールを開く', async () => {
  const log = await clickNotice('gmx|0|abc1|1700|0', [{ id: 7, windowId: 3, url: `${GMAIL}#inbox` }]);
  assert.deepEqual(log.tabs, [{ id: 7, url: `${GMAIL}#all/abc1`, active: true }]);
  assert.deepEqual([log.focused, log.cleared], [[3], ['gmx|0|abc1|1700|0']]);
});

test('通知を押したとき、Gmail のタブがなければ新しいタブで開く', async () => {
  assert.deepEqual((await clickNotice('gmx|0|abc1|1700|0')).tabs, [{ created: true, url: `${GMAIL}#all/abc1` }]);
  // まとめの通知にはメールの ID がない
  assert.deepEqual((await clickNotice('gmx|0||1700|more')).tabs, [{ created: true, url: `${GMAIL}#inbox` }]);
});

test('通知を押したとき、URL の ? より後を変えて Gmail を読み込み直さない', async () => {
  const log = await clickNotice('gmx|0|abc1|1700|0', [{ id: 7, windowId: 3, url: `${GMAIL}?tab=rm&ogbl#inbox` }]);
  assert.equal(log.tabs[0].url, `${GMAIL}?tab=rm&ogbl#all/abc1`);
});

test('通知を押したとき、別ウィンドウで開いた作成画面やメールを置き換えない', async () => {
  const popouts = [`${GMAIL}popout?ver=1&search=inbox&cvid=1`, `${GMAIL}?ui=2&view=btop&ver=1`].map((url, i) => ({ id: i, windowId: i, url }));
  assert.deepEqual((await clickNotice('gmx|0|abc1|1700|0', popouts)).tabs, [{ created: true, url: `${GMAIL}#all/abc1` }]);
  assert.equal((await clickNotice('gmx|0|abc1|1700|0', [...popouts, { id: 7, windowId: 3, url: `${GMAIL}#inbox` }])).tabs[0].id, 7);
});

test('テスト通知とほかの通知は、押してもタブを開かない', async () => {
  const log = await clickNotice('gmx|test||1700');
  assert.deepEqual([log.tabs, log.cleared], [[], ['gmx|test||1700']]);
  assert.deepEqual((await clickNotice('other')).cleared, []);
});

test('アクセントカラーを変えたらバッジの色も変えるが、エラーの赤は残す', async () => {
  for (const [badge, color] of [['3', '#00ff00'], ['!', '#b91c1c']]) {
    const { ctx, log } = load();
    Object.assign(log, { badge, color: '#b91c1c' });
    ctx.chrome.storage.onChanged.list[0]({ accent: { newValue: '#00ff00' } }, 'sync');
    await tick();
    assert.equal(log.color, color);
  }
});

test('設定画面からの依頼に応答する', async () => {
  const { ctx, log } = load({ feed: feedOf([entry('a1')]), sync: { notifyEnabled: false } });
  const ask = (type) => new Promise((r) => assert.equal(ctx.chrome.runtime.onMessage.list[0]({ type }, null, r), true));
  assert.deepEqual(plain(await ask('gmx-check')), { ok: true, count: 1, error: '' });
  assert.equal(log.badge, ''); // 新着の確認がオフなら、手動で確認してもバッジは出さない
  assert.deepEqual(plain(await ask('gmx-test')), { ok: true });
  assert.match(log.notified[0].id, /^gmx\|test\|/);
  assert.equal(ctx.chrome.runtime.onMessage.list[0]({ type: 'gmx-options' }), false);
  assert.equal(log.options, 1);
});

test('未読が 100 件以上ならバッジを 99+ にする', async () => {
  const { ctx, log } = load({ feed: feedOf([entry('a1')], 100) });
  await ctx.checkAll();
  assert.equal(log.badge, '99+');
});
