// ヘッドレス Chrome で実物の content.js / options.js を動かすための道具。依存パッケージは使わない。
// Chrome が見つからないときは CHROME_PATH で場所を指定する
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.join(__dirname, '..', '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };

const chromePath = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].find((p) => p && fs.existsSync(p));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function launch() {
  if (!chromePath) throw new Error('Chrome not found. Set CHROME_PATH.');
  const server = http.createServer((req, res) => {
    const name = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (name.startsWith('/mail/')) return res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end('<!doctype html><title>mail</title>');
    const file = path.join(ROOT, name);
    if (!file.startsWith(ROOT) || !fs.existsSync(file)) return res.writeHead(404).end();
    res.writeHead(200, { 'Content-Type': `${TYPES[path.extname(file)] || 'text/plain'}; charset=utf-8` }).end(fs.readFileSync(file));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const origin = `http://127.0.0.1:${server.address().port}`;

  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'mailglass-test-'));
  const args = ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--window-size=1280,800', 'about:blank'];
  if (process.env.CI) args.unshift('--no-sandbox');
  const proc = spawn(chromePath, args, { stdio: ['ignore', 'ignore', 'pipe'] });
  const wsUrl = await new Promise((resolve, reject) => {
    let log = '';
    const timer = setTimeout(() => reject(new Error(`Chrome did not start\n${log}`)), 20000);
    proc.stderr.on('data', (d) => {
      log += d;
      const m = log.match(/DevTools listening on (ws:\S+)/);
      if (m) {
        clearTimeout(timer);
        resolve(m[1]);
      }
    });
  });

  const ws = new WebSocket(wsUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  let seq = 0;
  const pending = new Map();
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    const p = pending.get(m.id);
    if (!p) return;
    pending.delete(m.id);
    if (m.error) p.reject(new Error(m.error.message));
    else p.resolve(m.result);
  });
  const send = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      pending.set(++seq, { resolve, reject });
      ws.send(JSON.stringify({ id: seq, method, params, sessionId }));
    });

  // t はテストのコンテキスト。テストが終わったらページを閉じる
  async function newPage(t) {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    t.after(() => send('Target.closeTarget', { targetId }));
    const call = (method, params) => send(method, params, sessionId);
    await call('Page.enable');
    // 並列に開いたページも、前面でフォーカスがあるものとして動かす
    await call('Emulation.setFocusEmulationEnabled', { enabled: true });
    const evaluate = async (expression) => {
      const r = await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    };
    return {
      // 関数をページの中で実行する。引数と戻り値は JSON にできるものだけ
      run: (fn, ...a) => evaluate(`(${fn})(...${JSON.stringify(a)})`),
      eval: evaluate,
      // 本物のマウス操作。フォーカスの移動など、ブラウザの既定の動作も起きる
      async click(x, y) {
        for (const type of ['mousePressed', 'mouseReleased']) await call('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
      },
      init: (source) => call('Page.addScriptToEvaluateOnNewDocument', { source }),
      async goto(url) {
        await call('Page.navigate', { url: origin + url });
        const until = Date.now() + 10000;
        while (Date.now() < until) {
          if (await evaluate(`location.pathname !== 'blank' && document.readyState === 'complete'`)) return;
          await sleep(20);
        }
        throw new Error(`timeout: ${url}`);
      },
    };
  }

  async function close() {
    const exited = new Promise((r) => proc.once('exit', r));
    send('Browser.close').catch(() => {});
    await Promise.race([exited, sleep(5000)]);
    if (proc.exitCode === null) proc.kill();
    ws.close();
    server.close();
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }

  return { newPage, close };
}

// ページの中で chrome.* の代わりをするもの。window.__sent などに呼び出しを記録する
function fakeChrome(lang, sync = {}, local = {}) {
  const msgs = fs.readFileSync(path.join(ROOT, '_locales', lang, 'messages.json'), 'utf8');
  return `(() => {
    const msgs = ${msgs};
    const store = { sync: ${JSON.stringify(sync)}, local: ${JSON.stringify(local)} };
    const changed = [];
    const area = (name) => ({
      get(keys, cb) {
        const def = typeof keys === 'string' ? { [keys]: undefined } : Array.isArray(keys) ? Object.fromEntries(keys.map((k) => [k, undefined])) : keys;
        const out = {};
        for (const k of Object.keys(def)) { const v = k in store[name] ? store[name][k] : def[k]; if (v !== undefined) out[k] = v; }
        cb(out);
      },
      set(values) { __setStore(name, values); },
    });
    window.__store = store;
    // ほかの端末や別のタブでの変更も、これで再現する
    window.__setStore = (name, values) => {
      const changes = {};
      for (const [k, v] of Object.entries(values)) { changes[k] = { oldValue: store[name][k], newValue: v }; store[name][k] = v; }
      for (const f of changed) f(changes, name);
    };
    window.__sent = [];
    window.__onMessage = [];
    window.__lastErrorReads = 0;
    window.chrome = {
      i18n: { getMessage: (key, subs) => {
        if (!chrome.runtime.id) throw new Error('Extension context invalidated.');
        const e = msgs[key];
        if (!e) return '';
        return e.message.replace(/\\$(\\w+)\\$/g, (m, n) => { const p = e.placeholders?.[n.toLowerCase()]; return p ? p.content.replace(/\\$(\\d)/g, (_, i) => [subs].flat()[i - 1] ?? '') : m; });
      } },
      runtime: {
        id: 'test',
        get lastError() { window.__lastErrorReads++; return window.__lastError; },
        sendMessage: (msg, cb) => { __sent.push({ msg, cb }); },
        onMessage: { addListener: (f) => __onMessage.push(f) },
      },
      storage: { sync: area('sync'), local: area('local'), onChanged: { addListener: (f) => changed.push(f) } },
    };
  })();`;
}

module.exports = { ROOT, launch, fakeChrome, sleep };
