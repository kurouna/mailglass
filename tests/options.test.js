// 設定画面を実際の Chrome で動かすテスト
const assert = require('node:assert/strict');
const { after, before, describe, test } = require('node:test');
const { fakeChrome, launch } = require('./helpers/browser');

// ページごとに独立しているので並列に動かす
describe('options.js', { concurrency: 6 }, () => {
  let browser;
  before(async () => (browser = await launch()));
  after(() => browser?.close());

  async function open(t, sync) {
    const page = await browser.newPage(t);
    await page.init(fakeChrome('ja', sync));
    await page.goto('/options.html');
    return page;
  }
  const change = (id, value) => {
    const el = document.getElementById(id);
    if (el.type === 'checkbox') el.checked = value;
    else el.value = value;
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return [el.type === 'checkbox' ? el.checked : el.value, __store.sync[id]];
  };

  test('範囲外や不正な入力は直して保存し、入力欄にも見せる', async (t) => {
    const page = await open(t);
    assert.deepEqual(await page.run(change, 'intervalMin', '500'), ['60', 60]);
    assert.deepEqual(await page.run(change, 'accounts', '0, abc, 2,2'), ['0,2', '0,2']);
    assert.deepEqual(await page.run(change, 'accounts', 'abc'), ['0', '0']);
  });

  test('別の端末やタブでの変更を入力欄に反映する', async (t) => {
    const page = await open(t);
    const r = await page.run(() => {
      __setStore('sync', { avatars: false, intervalMin: 7, accent: '#ff0000' });
      const v = (id) => document.getElementById(id);
      return [v('avatars').checked, v('intervalMin').value, v('accent').value, document.documentElement.style.getPropertyValue('--accent')];
    });
    assert.deepEqual(r, [false, '7', '#ff0000', '#ff0000']);
  });

  test('入力の途中の欄は、外からの変更で書き換えない', async (t) => {
    const page = await open(t);
    const r = await page.run(() => {
      const el = document.getElementById('accounts');
      el.focus();
      el.value = '0,1';
      __setStore('sync', { accounts: '3' });
      return el.value;
    });
    assert.equal(r, '0,1');
  });

  test('効かない設定は操作できないようにする', async (t) => {
    const page = await open(t, { uiEnabled: false });
    const off = (ids) => ids.map((id) => document.getElementById(id).disabled);
    assert.deepEqual(await page.run(off, ['avatars', 'palette', 'threadButtons', 'popoutReply', 'accent', 'toasts']), [true, true, true, false, false, false]);
    await page.run(change, 'uiEnabled', true);
    await page.run(change, 'notifyEnabled', false);
    assert.deepEqual(await page.run(off, ['avatars', 'threadButtons', 'toasts', 'intervalMin', 'notifyEnabled']), [false, false, true, true, false]);
  });

  test('「今すぐ確認」は応答があるまで押せず、失敗したら知らせる', async (t) => {
    const page = await open(t);
    const r = await page.run(() => {
      const btn = document.getElementById('check');
      btn.click();
      btn.click();
      const during = [btn.disabled, __sent.length];
      window.__lastError = { message: 'no receiver' };
      __sent[0].cb(undefined);
      return { during, after: btn.disabled, reads: __lastErrorReads, status: document.getElementById('status').textContent };
    });
    assert.deepEqual(r.during, [true, 1]);
    assert.equal(r.after, false);
    assert.ok(r.reads > 0);
    assert.match(r.status, /応答がありません/);
  });

  test('「テスト通知」が失敗したときに、送ったと表示しない', async (t) => {
    const page = await open(t);
    const r = await page.run(() => {
      document.getElementById('test').click();
      window.__lastError = { message: 'no receiver' };
      __sent[0].cb(undefined);
      return document.getElementById('status').textContent;
    });
    assert.match(r, /応答がありません/);
  });
});
