// ファイルどうしの食い違いを見つけるテスト
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const ja = JSON.parse(read('_locales/ja/messages.json'));
const en = JSON.parse(read('_locales/en/messages.json'));
const defaults = vm.runInNewContext(`${read('defaults.js')}; GMX_DEFAULTS`);
const html = read('options.html');

test('文言のキーとプレースホルダは日本語と英語で同じ', () => {
  assert.deepEqual(Object.keys(ja).sort(), Object.keys(en).sort());
  const used = (m) => [...new Set(m.message.match(/\$\w+\$/g) || [])].sort();
  for (const key of Object.keys(ja)) {
    assert.deepEqual(ja[key].placeholders, en[key].placeholders, key);
    assert.deepEqual(used(ja[key]), used(en[key]), key);
    assert.equal(used(ja[key]).length, Object.keys(ja[key].placeholders || {}).length, key);
  }
});

test('ストアの概要は 132 文字以内', () => {
  for (const m of [ja, en]) assert.ok([...m.appDescription.message].length <= 132);
});

test('使う文言は言語ファイルにあり、使わない文言は残っていない', () => {
  const keys = new Set([...html.matchAll(/data-i18n="(\w+)"/g)].map((m) => m[1]));
  for (const f of ['background.js', 'content.js', 'options.js']) for (const m of read(f).matchAll(/\b(?:t|getMessage)\('(\w+)'/g)) keys.add(m[1]);
  for (const m of read('manifest.json').matchAll(/__MSG_(\w+)__/g)) keys.add(m[1]);
  assert.deepEqual([...keys].sort(), Object.keys(ja).sort());
});

test('設定のキーと設定画面の入力欄が一致する', () => {
  const ids = [...html.matchAll(/<input[^>]*\bid="(\w+)"/g)].map((m) => m[1]);
  assert.deepEqual(ids.sort(), Object.keys(defaults).sort());
});

test('ソースに見えない制御文字を直接書かない', () => {
  const files = ['background.js', 'content.js', 'defaults.js', 'options.js', 'modern.css', 'options.html', 'tools/check-gmail.js'];
  for (const f of files) assert.doesNotMatch(read(f), /[\u200b-\u200f\u202a-\u202e\u2060-\u2069]/, f);
});
