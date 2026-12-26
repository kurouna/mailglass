// スクリーンショット撮影用: 作業中の拡張機能のファイルを window.name に入れて Gmail へ持ち込むページを配信する
// 使い方は同じフォルダの README.md を参照 (実行: node tools/screenshot/serve.js)
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 8767;
const ROOT = path.join(__dirname, '..', '..');
const read = (...p) => fs.readFileSync(path.join(ROOT, ...p), 'utf8');

http
  .createServer((req, res) => {
    const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
    if (url.pathname !== '/') return res.writeHead(404).end();
    const lang = url.searchParams.get('lang') === 'en' ? 'en' : 'ja';
    const data = JSON.stringify({
      gmx: true,
      lang,
      defaults: read('defaults.js'),
      content: read('content.js'),
      css: read('modern.css'),
      msgs: read('_locales', lang, 'messages.json'),
      setup: read('tools', 'screenshot', 'setup.js'),
    });
    // </script> で途切れないよう < をエスケープする
    const literal = JSON.stringify(data).replace(/</g, '\\u003c');
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(`<!doctype html><meta charset="utf-8"><title>prep</title><script>window.name = ${literal}; document.title = 'ready ${lang}';</script>`);
  })
  .listen(PORT, '127.0.0.1', () => console.log(`http://127.0.0.1:${PORT}/?lang=ja`));
