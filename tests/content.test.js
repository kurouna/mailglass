// content.js を、Gmail の DOM をまねたページで動かすテスト (実際の Chrome を使う)
const assert = require('node:assert/strict');
const { after, before, describe, test } = require('node:test');
const { fakeChrome, launch, sleep } = require('./helpers/browser');

// ページごとに独立しているので並列に動かす
describe('content.js', { concurrency: 6 }, () => {
  let browser;
  before(async () => (browser = await launch()));
  after(() => browser?.close());

  // Gmail の画面のうち、content.js が見る部分だけの写し
  function buildGmail() {
    const el = (html) => {
      const t = document.createElement('template');
      t.innerHTML = html;
      return t.content.firstElementChild;
    };
    window.__pressed = [];
    window.__thread = (name) =>
      el(`<div class="iY" style="height:2000px">
        <div class="byY"><h2 class="hP">${name}</h2><div class="hj"><button aria-label="すべて印刷"><svg></svg></button><button aria-label="新しいウィンドウで開く"><svg></svg></button></div></div>
        <div class="hx"><div role="listitem"><table class="gE iv gt"><tbody><tr>
          <td class="gH acX"><div><button aria-label="返信">r</button></div><div><button class="more" aria-label="その他のメッセージ オプション">m</button></div></td>
        </tr></tbody></table></div></div>
        <div class="amn"><span class="ams bkH" role="link">返信</span><span class="ams bkG" role="link">転送</span></div>
      </div>`);
    document.body.append(
      el(`<div>
        <header role="banner"><div><div><a class="FH" role="button">gear</a></div></div></header>
        <div class="aeN"><div class="nM"><div class="aAw"><span class="aAv">ラベル</span></div><div class="yJ"><a href="#label/Work%2FTokyo">Work/Tokyo</a></div></div></div>
        <div class="Nr Nm"><div class="Nu"><table><tbody>
          <tr class="zA aps"><td class="oZ-x3">c</td><td class="yX"><div class="yW"><span email="ken@example.com" name="【田中】 健">田中</span></div></td><td><li data-tooltip="アーカイブ" data-id="row-archive">a</li><li data-tooltip="削除" data-id="row-delete">d</li><li data-tooltip="スヌーズ" data-id="row-snooze">z</li></td></tr>
        </tbody></table></div></div>
        <div id="pane" class="Nu" style="height:300px;overflow-y:auto"></div>
      </div>`),
    );
    const pane = document.getElementById('pane');
    pane.append(__thread('件名 1'));
    document.addEventListener('click', (e) => {
      const b = e.target.closest('.hj button, .ams, .more, [role=menuitem], tr.zA li, .G-atb [data-tooltip]');
      if (b?.matches('.ams') && window.__removeTail) document.querySelector('.amn').remove(); // Gmail は返信や転送を始めると末尾のボタンを外す
      if (b) __pressed.push(b.dataset.id || b.getAttribute('aria-label') || b.textContent.trim());
    });
  }

  async function open(t, { sync = {}, local = {} } = {}) {
    const page = await browser.newPage(t);
    await page.init(fakeChrome('ja', sync, local));
    await page.goto('/mail/u/0/');
    await page.run(async (sources) => {
      window.__load = async () => {
        for (const s of sources) {
          const tag = Object.assign(document.createElement(/css$/.test(s) ? 'link' : 'script'), /css$/.test(s) ? { rel: 'stylesheet', href: s } : { src: s, async: false });
          await new Promise((r, j) => ((tag.onload = r), (tag.onerror = j), document.head.append(tag)));
        }
      };
    }, ['/modern.css', '/defaults.js', '/content.js']);
    return page;
  }
  async function gmail(t, o) {
    const page = await open(t, o);
    await page.run(buildGmail);
    await page.eval('__load()');
    await sleep(200);
    return page;
  }
  // スレッドを開いた直後は、下書きを探す間 (3 秒) gmx-popping が付く
  const settle = async (page) => {
    for (let i = 0; i < 100 && (await page.eval(`document.documentElement.classList.contains('gmx-popping')`)); i++) await sleep(100);
  };
  const key = (k, o = {}) => {
    (document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...o }));
  };
  const popping = `document.documentElement.classList.contains('gmx-popping')`;

  test('一覧の頭文字は、かっこや記号を飛ばして決める', async (t) => {
    const page = await gmail(t);
    assert.equal(await page.eval(`document.querySelector('td.oZ-x3').dataset.gmxI`), '田');
  });

  test('明るいアクセントカラーでは、ボタンの文字を黒にする', async (t) => {
    const page = await gmail(t, { sync: { accent: '#ffe066' } });
    const color = `document.documentElement.style.getPropertyValue('--gmx-on-accent')`;
    assert.equal(await page.eval(color), '#111318');
    await page.run(() => __setStore('sync', { accent: '#1d4ed8' }));
    assert.equal(await page.eval(color), '#fff');
  });

  test('Gmail が印刷などのボタンを描き直しても、右上のボタンは今あるほうを押す', async (t) => {
    const page = await gmail(t);
    const r = await page.run(async () => {
      const hj = document.querySelector('.hj');
      const copy = hj.cloneNode(true);
      copy.querySelectorAll('button').forEach((b, i) => (b.dataset.id = `new${i}`));
      hj.replaceWith(copy);
      await new Promise((r) => setTimeout(r, 200));
      document.querySelectorAll('.gmx-tbtns [data-gmx-act="tool"]')[1].click();
      return __pressed;
    });
    assert.deepEqual(r, ['new1']);
  });

  test('インラインの入力欄が開いていても、転送は「その他」メニューから押せる', async (t) => {
    const page = await gmail(t, { sync: { popoutReply: false } });
    const r = await page.run(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      // Gmail は入力欄を開くと末尾のボタンを DOM から外す
      document.querySelector('.amn').remove();
      document.querySelector('.hx').insertAdjacentHTML('beforeend', '<table><tbody><tr><td class="I5">draft</td></tr></tbody></table>');
      document.querySelector('.more').addEventListener('click', () =>
        setTimeout(() => document.body.insertAdjacentHTML('beforeend', '<div role="menu"><div role="menuitem">返信</div><div role="menuitem">転送</div></div>'), 60),
      );
      await wait(200);
      const btn = document.querySelector('.gmx-tbtns [data-gmx-act="forward"]');
      const hidden = btn.hidden;
      btn.click();
      await wait(300);
      return { hidden, pressed: __pressed };
    });
    assert.deepEqual(r, { hidden: false, pressed: ['その他のメッセージ オプション', '転送'] });
  });

  test('「全員に返信」も、出ていたスレッドではインラインの入力欄を開いた後まで残る', async (t) => {
    const page = await gmail(t, { sync: { popoutReply: false } });
    const r = await page.run(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const btn = () => document.querySelector('.gmx-tbtns [data-gmx-act="replyAll"]').hidden;
      const inline = () => {
        document.querySelector('.amn').remove();
        document.querySelector('.hx').insertAdjacentHTML('beforeend', '<table><tbody><tr><td class="I5">draft</td></tr></tbody></table>');
      };
      const out = [btn()];
      document.querySelector('.amn').insertAdjacentHTML('beforeend', '<span class="ams">全員に返信</span>');
      await wait(200);
      out.push(btn());
      inline();
      await wait(200);
      out.push(btn());
      document.getElementById('pane').replaceChildren(__thread('宛先が 1 人のメール'));
      inline();
      await wait(200);
      out.push(btn());
      return out;
    });
    assert.deepEqual(r, [true, false, false, true]);
  });

  test('転送をダブルクリックしても、転送は 1 回だけ', async (t) => {
    const page = await gmail(t);
    await settle(page);
    const r = await page.run(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      window.__removeTail = true;
      document.querySelector('.more').addEventListener('click', () =>
        document.body.insertAdjacentHTML('beforeend', '<div role="menu"><div role="menuitem">転送</div></div>'),
      );
      const btn = document.querySelector('.gmx-tbtns [data-gmx-act="forward"]');
      btn.click();
      await wait(150);
      btn.click();
      await wait(200);
      return __pressed;
    });
    assert.deepEqual(r, ['転送']);
  });

  test('アーカイブとスヌーズを右上と末尾に置き、開いているメールの行のボタンを押す', async (t) => {
    const page = await gmail(t);
    const r = await page.run(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const tail = [...document.querySelectorAll('.amn .gmx-tail')];
      const top = document.querySelector('.gmx-tbtns [data-gmx-act="archive"]');
      const names = [tail.map((b) => b.textContent), top.title, top.hidden];
      top.click();
      top.click(); // 続けて押しても、次に開いたメールまでアーカイブしない
      await wait(700);
      tail[0].click();
      return { names, pressed: __pressed };
    });
    assert.deepEqual(r, { names: [['アーカイブ', 'スヌーズ'], 'アーカイブ', false], pressed: ['row-archive', 'row-archive'] });
  });

  test('右上と末尾に足すボタンは、Gmail と同じ塗りつぶしのアイコンにする', async (t) => {
    const page = await gmail(t);
    const r = await page.run(() =>
      [...document.querySelectorAll('.gmx-tbtns [data-gmx-act]:not([data-gmx-act="tool"]) svg, .gmx-tail svg')].map((svg) => {
        const s = getComputedStyle(svg);
        return [svg.getAttribute('viewBox'), s.fill === s.color, s.stroke, s.width];
      }),
    );
    assert.equal(r.length, 7);
    for (const got of r) assert.deepEqual(got, ['0 -960 960 960', true, 'none', '20px']);
  });

  test('全画面表示のツールバーは、名前が title にしかなくても押せる', async (t) => {
    const page = await gmail(t);
    const r = await page.run(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      document.body.insertAdjacentHTML('afterbegin', '<div class="G-atb"><div role="button" title="アーカイブ">A</div><div role="button" title="削除">D</div></div>');
      const pressed = [];
      document.querySelector('.G-atb').addEventListener('click', (e) => pressed.push(e.target.title));
      document.querySelector('.Nr').remove();
      await wait(200);
      const btns = ['archive', 'delete'].map((id) => document.querySelector(`.gmx-tbtns [data-gmx-act="${id}"]`));
      const hidden = btns.map((b) => b.hidden);
      btns[0].click();
      await wait(700);
      btns[1].click();
      return { hidden, pressed };
    });
    assert.deepEqual(r, { hidden: [false, false], pressed: ['アーカイブ', '削除'] });
  });

  test('削除は右上のアーカイブとスヌーズの間だけに置き、続けて押しても 1 通しか消さない', async (t) => {
    const page = await gmail(t);
    const r = await page.run(() => {
      const ids = [...document.querySelectorAll('.gmx-tbtns [data-gmx-act]')].map((b) => b.dataset.gmxAct);
      const btn = document.querySelector('.gmx-tbtns [data-gmx-act="delete"]');
      btn?.click();
      btn?.click();
      return { ids: ids.slice(ids.indexOf('archive'), ids.indexOf('snooze') + 1), title: btn?.title, hidden: btn?.hidden, tail: document.querySelectorAll('.gmx-tail[data-gmx-act="delete"]').length, pressed: __pressed };
    });
    assert.deepEqual(r, { ids: ['archive', 'delete', 'snooze'], title: 'スレッドを削除', hidden: false, tail: 0, pressed: ['row-delete'] });
  });

  // ゴミ箱の中での削除は、完全な削除になるおそれがある
  for (const hash of ['#trash', '#trash/abc1', '#search/in%3Atrash', '#search/from%3Aken+in%3Atrash/abc1']) {
    test(`ゴミ箱を開いているときは、削除のボタンを出さない (${hash})`, async (t) => {
      const page = await gmail(t);
      const r = await page.run(async (hash) => {
        const btn = () => document.querySelector('.gmx-tbtns [data-gmx-act="delete"]');
        const before = btn()?.hidden;
        location.hash = hash;
        btn()?.click(); // 隠れる前に押しても消さない
        await new Promise((r) => setTimeout(r, 200));
        const inTrash = btn()?.hidden;
        location.hash = '#inbox';
        await new Promise((r) => setTimeout(r, 200));
        return { before, inTrash, after: btn()?.hidden, pressed: __pressed };
      }, hash);
      assert.deepEqual(r, { before: false, inTrash: true, after: false, pressed: [] });
    });
  }

  test('差出人の行が狭いときは、名前より先に日時を省略する', async (t) => {
    const page = await open(t);
    // 実際の Gmail の差出人の行の構造と、幅に関わる指定の写し
    await page.run(() => {
      document.documentElement.classList.add('gmx-on', 'gmx-onerow');
      const t = document.createElement('template');
      t.innerHTML = `<div class="hx"><div role="listitem"><div class="gE iv gt"><table style="display:block;border-spacing:0"><tbody style="display:block"><tr style="display:flex;white-space:nowrap">
        <td class="gF gK" style="display:block;width:100%;padding:0"><table class="cf ix" style="table-layout:fixed;width:100%;border-spacing:0"><tbody><tr><td class="c2" style="display:flex;padding:0">
          <h3 class="iw gFxsud"><span class="gD"></span></h3><h3 class="iw rapwed"><span class="go">&lt;james.miller@example.com&gt;</span></h3></td></tr></tbody></table></td>
        <td class="gH" style="display:flex;padding:0"><div class="gK" style="display:flex"><span class="g3" style="display:block"></span><div style="flex:none;width:40px">s</div></div></td>
        <td class="gH acX" style="display:flex;padding:0"><div style="flex:none;width:80px">b</div><div class="more" style="flex:none;width:40px">m</div></td>
      </tr></tbody></table></div></div></div>`;
      document.body.append(t.content);
      const css = document.createElement('style');
      css.textContent = '.iw { overflow: hidden; margin: 0; max-width: calc(100% - 8px); text-overflow: ellipsis }';
      document.head.prepend(css);
    });
    await page.eval('__load()');
    const measure = (width, name) =>
      page.run(
        (width, name) => {
          document.documentElement.classList.add('gmx-on', 'gmx-onerow');
          const row = document.querySelector('.gE');
          row.style.width = width + 'px';
          // 右上のボタン 6 個。スレッドのない画面では content.js が外すので、測る直前に足す
          row.querySelector('.gmx-tbtns')?.remove();
          row.querySelector('.more').insertAdjacentHTML('beforebegin', `<div class="gmx-tbtns">${'<button>i</button>'.repeat(6)}</div>`);
          row.querySelector('.gD').textContent = name;
          row.querySelector('.g3').textContent = '9:15 AM (3 hours ago)';
          // 1px 未満の不足でも「…」になるので、小数のまま比べる
          const cut = (el) => {
            const r = document.createRange();
            r.selectNodeContents(el);
            return r.getBoundingClientRect().width > el.getBoundingClientRect().width + 0.01;
          };
          const size = {
            name: cut(row.querySelector('.gFxsud')),
            email: cut(row.querySelector('.rapwed')),
            date: cut(row.querySelector('.g3')),
            dateWidth: row.querySelector('.g3').clientWidth,
            overflow: row.querySelector('.acX').getBoundingClientRect().right > row.getBoundingClientRect().right + 1,
          };
          row.style.width = 'max-content';
          return { ...size, natural: row.offsetWidth };
        },
        width,
        name,
      );
    const narrow = await measure(507, 'James Miller');
    assert.deepEqual([narrow.name, narrow.date, narrow.overflow], [false, true, false], '名前は切れず、日時が省略される');
    const long = await measure(507, 'Alexandria Montgomery-Featherstonehaugh');
    assert.ok(long.name && long.dateWidth >= 50 && !long.overflow, '長い名前でも、日時とボタンは残る ' + JSON.stringify(long));
    const wide = await measure(900, 'James Miller');
    assert.deepEqual([wide.name, wide.email, wide.date], [false, false, false], '広ければ何も省略しない');
    // Gmail はメールの幅を中身から決めるので、差出人の行が自分の幅を持たないと、短いメールで行が途中までになる
    assert.ok((await measure(0, 'James Miller')).natural > 500, '行の中身の幅が、メールの幅に反映される');
  });

  test('一覧が見えていて開いているメールの行がないときは、チェックした行に効くツールバーを使わない', async (t) => {
    const page = await gmail(t);
    const r = await page.run(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const hidden = () => [...document.querySelectorAll('.gmx-tbtns [data-gmx-act="archive"], .gmx-tbtns [data-gmx-act="delete"], .gmx-tbtns [data-gmx-act="snooze"], .gmx-tail')].map((b) => b.hidden);
      document.body.insertAdjacentHTML('afterbegin', '<div class="G-atb"><div data-tooltip="アーカイブ" data-id="bar-archive">A</div><div data-tooltip="削除" data-id="bar-delete">D</div><div data-tooltip="スヌーズ">S</div></div>');
      document.querySelector('tr.zA').classList.remove('aps');
      await wait(200);
      const split = hidden();
      document.querySelector('.Nr').remove(); // 全画面表示: ツールバーは開いているメールに効く
      await wait(200);
      const full = hidden();
      document.querySelector('.gmx-tbtns [data-gmx-act="archive"]').click();
      await wait(700);
      document.querySelector('.gmx-tbtns [data-gmx-act="delete"]')?.click();
      return { split, full, pressed: __pressed };
    });
    assert.deepEqual(r, { split: [true, true, true, true, true], full: [false, false, false, false, false], pressed: ['bar-archive', 'bar-delete'] });
  });

  test('転送を押した後に別のメールへ移っても、読んでいる位置を動かさない', async (t) => {
    const page = await gmail(t);
    await settle(page);
    await page.run(async () => {
      const pane = document.getElementById('pane');
      pane.scrollTop = 500;
      document.querySelector('.gmx-tbtns [data-gmx-act="forward"]').click();
      pane.replaceChildren(__thread('件名 2'));
      pane.scrollTop = 40;
    });
    await sleep(300);
    await settle(page);
    await sleep(200);
    assert.equal(await page.eval(`document.getElementById('pane').scrollTop`), 40);
  });

  test('転送がポップアップに移ったら、読んでいた位置に戻す', async (t) => {
    const page = await gmail(t);
    await settle(page);
    await page.run(() => {
      const pane = document.getElementById('pane');
      pane.scrollTop = 500;
      document.querySelector('.gmx-tbtns [data-gmx-act="forward"]').click();
      pane.scrollTop = 1700;
    });
    await settle(page);
    await sleep(200);
    assert.equal(await page.eval(`document.getElementById('pane').scrollTop`), 500);
  });

  // 保存済みの返信の下書きがある別のスレッドに切り替える。ポップアウトのボタンが押された回数を返す
  const showDraft = async (delay = 0) => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    let popped = 0;
    await wait(delay);
    const next = __thread('件名 2');
    next.querySelector('.hx').insertAdjacentHTML('beforeend', '<table><tbody><tr><td class="I5"><div class="SB" role="button" style="width:20px;height:20px">p</div></td></tr></tbody></table>');
    next.querySelector('.SB').addEventListener('click', (e) => {
      popped++;
      e.target.closest('table').remove();
    });
    document.getElementById('pane').replaceChildren(next);
    await wait(800);
    return popped;
  };
  const down = (sel) => document.querySelector(sel).dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }));
  const DELETE = '<div role="button" id="del">削除</div>';

  test('Gmail が自動で次のスレッドに移ったときは、下書きをポップアップしない', async (t) => {
    const page = await gmail(t);
    await settle(page);
    assert.equal(await page.run(showDraft), 0);
  });

  test('一覧の行をクリックした直後に削除して次へ移ったときも、下書きをポップアップしない', async (t) => {
    const page = await gmail(t);
    await page.run((html) => document.body.insertAdjacentHTML('beforeend', html), DELETE);
    await page.run(down, 'tr.zA .yX');
    await page.run(down, '#del');
    assert.equal(await page.run(showDraft), 0);
    await page.run(down, 'tr.zA .yX');
    await page.run(key, '#');
    assert.equal(await page.run(showDraft), 0);
  });

  test('一覧の行をクリックして開いた下書きは、読み込みが遅くてもポップアップする', async (t) => {
    const page = await gmail(t);
    await page.run(down, 'tr.zA .yX');
    assert.equal(await page.run(showDraft, 3500), 1);
  });

  for (const k of ['Enter', 'o']) {
    test(`${k} キーで開いた下書きはポップアップする`, async (t) => {
      const page = await gmail(t);
      await settle(page);
      await page.run(key, k);
      assert.equal(await page.run(showDraft), 1);
    });
  }

  const focusEditor = () => {
    document.body.insertAdjacentHTML('beforeend', '<div role="dialog"><div id="editor" contenteditable="true">x</div></div>');
    document.getElementById('editor').focus();
  };

  test('自分で開いた下書きをポップアップした後、自動で次へ移っても、次の下書きはポップアップしない', async (t) => {
    const page = await gmail(t);
    await page.run(down, 'tr.zA .yX');
    assert.equal(await page.run(showDraft), 1);
    assert.equal(await page.run(showDraft), 0); // 操作を検知できなくても、効くのは 1 回だけ
  });

  for (const [name, k, o] of [['破棄 (Ctrl+Shift+D)', 'D', { ctrlKey: true, shiftKey: true }], ['送信 (Ctrl+Enter)', 'Enter', { ctrlKey: true }]]) {
    test(`スレッドが切り替わらないクリックの後、本文欄から${name}して次へ移っても、下書きをポップアップしない`, async (t) => {
      const page = await gmail(t);
      await page.run(down, 'tr.zA .yX'); // すでに開いているスレッドの行
      await page.run(focusEditor);
      await page.run(key, k, o);
      assert.equal(await page.run(showDraft), 0);
    });
  }

  // × で閉じてインラインに戻った下書きを、いまのスレッドに置く
  const keepDraft = () => {
    window.__popped = [];
    window.__draft = (id) => {
      const t = document.createElement('template');
      t.innerHTML = `<div class="gA gt" id="${id}"><table><tbody><tr><td class="I5"><div class="gmx-edit" contenteditable="true">x</div><div class="SB" role="button" style="width:20px;height:20px">p</div></td></tr></tbody></table></div>`;
      const el = t.content.firstElementChild;
      el.querySelector('.SB').addEventListener('click', () => {
        __popped.push(id);
        el.remove();
      });
      document.querySelector('.hx').append(el);
      return el;
    };
    __draft('old');
  };
  const popped = async (page, ms = 500) => (await sleep(ms), page.eval('__popped'));
  const REPLY = 'td.acX button';

  for (const k of ['r', 'a', 'f']) {
    test(`× で閉じた下書きは、${k} キーを押しただけではポップアップせず、隠れもしない`, async (t) => {
      const page = await gmail(t);
      await settle(page);
      await page.run(keepDraft);
      await page.run(key, k);
      assert.deepEqual(await popped(page), []);
      assert.ok((await page.eval(`document.getElementById('old').offsetHeight`)) > 0);
    });
  }

  test('別の返信を始めたときは、新しい入力欄だけをポップアップする', async (t) => {
    const page = await gmail(t);
    await settle(page);
    await page.run(keepDraft);
    await page.run(down, REPLY);
    await page.run(() => void __draft('new'));
    assert.deepEqual(await popped(page), ['new']);
  });

  test('× で閉じた下書きでも、返信を押して Gmail がその欄を使ったときはポップアップする', async (t) => {
    const page = await gmail(t);
    await settle(page);
    await page.run(keepDraft);
    await page.run(down, 'tr.zA .yX'); // 開いているスレッドの行をクリックした後でも
    await page.run(down, REPLY);
    await page.run(() => document.querySelector('#old .gmx-edit').focus());
    assert.deepEqual(await popped(page), ['old']);
  });

  test('返信をダブルクリックしても、新しい入力欄をポップアップする', async (t) => {
    const page = await gmail(t);
    await settle(page);
    await page.run(() => (window.__popped = []));
    await page.run(keepDraft);
    await page.run(() => document.getElementById('old').remove());
    await page.run((sel) => {
      const press = () => document.querySelector(sel).dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }));
      press();
      __draft('new');
      press();
    }, REPLY);
    assert.deepEqual(await popped(page), ['new']);
  });

  // 返信の操作をしても入力欄が出なかった後で、別の操作をして次のスレッドへ移る
  for (const [name, act] of [
    ['# で削除し', (page) => page.run(key, '#')],
    ['削除のボタンを押し', (page) => page.run(down, '#del')],
    ['一覧の行を開いてから # で削除し', async (page) => (await page.run(down, 'tr.zA .yX'), page.run(key, '#'))],
  ]) {
    test(`返信の操作の直後に${name}て次へ移っても、下書きをポップアップしない`, async (t) => {
      const page = await gmail(t);
      await settle(page);
      await page.run((html) => document.body.insertAdjacentHTML('beforeend', html), DELETE);
      await page.run(key, 'r');
      await act(page);
      assert.equal(await page.run(showDraft), 0);
      assert.equal(await page.eval(popping), false);
    });
  }

  for (const [name, close] of [
    ['×', (page) => page.run(down, '[role="dialog"] [role="button"]')],
    ['Esc', (page) => page.run(key, 'Escape')],
  ]) {
    for (const [start, sel] of [['返信の操作', REPLY], ['開いている行のクリック', 'tr.zA .yX']]) {
      test(`${start}の直後に作成画面を${name}で閉じても、戻った下書きをポップアップしない`, async (t) => {
        const page = await gmail(t);
        await settle(page);
        await page.run(keepDraft);
        await page.run(() => document.getElementById('old').remove());
        await page.run(focusEditor);
        await page.run(() => document.getElementById('editor').insertAdjacentHTML('afterend', '<div role="button">×</div>'));
        await page.run(down, sel);
        await close(page);
        await page.run(() => void __draft('back'));
        assert.deepEqual(await popped(page), []);
      });
    }
  }

  // スレッドが切り替わらない操作をした後、自動で次へ移る
  for (const [name, act] of [
    ['メニューの項目を Enter で選んだ', async (page) => {
      await page.run(() => document.body.insertAdjacentHTML('beforeend', '<div role="menu" id="gmx-menu" tabindex="0">m</div>'));
      await page.run(() => document.getElementById('gmx-menu').focus());
      await page.run(key, 'Enter');
    }],
    ['開いている行をクリックし、ボタンを Space で押した', async (page) => {
      await page.run((html) => document.body.insertAdjacentHTML('beforeend', html), DELETE);
      await page.run(down, 'tr.zA .yX');
      await page.run(() => Object.assign(document.getElementById('del'), { tabIndex: 0 }).focus());
      await page.run(key, ' ');
    }],
    ['開いている行をラベルへドラッグした', async (page) => {
      await page.run(down, 'tr.zA .yX');
      await page.run(() => document.querySelector('.aAv').dispatchEvent(new MouseEvent('mouseup', { bubbles: true, button: 0 })));
    }],
    ['開いている行を Ctrl+クリックした', (page) => page.run(() => document.querySelector('tr.zA .yX').dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0, ctrlKey: true })))],
    ['件名が「Reply」で始まる行をクリックしてから # で削除した', async (page) => {
      await page.run(() => (document.querySelector('tr.zA .yX').innerHTML = '<div role="link" class="xS">Reply needed</div>'));
      await page.run(down, 'tr.zA .xS');
      await page.run(key, '#');
    }],
  ]) {
    test(`${name}後、自動で次へ移っても、下書きをポップアップしない`, async (t) => {
      const page = await gmail(t);
      await settle(page);
      await act(page);
      assert.equal(await page.run(showDraft), 0);
    });
  }

  test('件名が「Reply」で始まる行をクリックして開いた下書きは、ポップアップする', async (t) => {
    const page = await gmail(t);
    await page.run(() => (document.querySelector('tr.zA .yX').innerHTML = '<div role="link" class="xS">Reply needed</div>'));
    await page.run(down, 'tr.zA .xS');
    assert.equal(await page.run(showDraft), 1);
  });

  test('開いている行をクリックしてから時間がたって描き直されても、下書きをポップアップしない', async (t) => {
    const page = await gmail(t);
    await settle(page);
    await page.run(down, 'tr.zA .yX');
    await page.run(() => {
      const now = Date.now.bind(Date);
      Date.now = () => now() + 60000;
    });
    assert.equal(await page.run(showDraft), 0);
  });

  for (const [type, n] of [['navigate', 1], ['reload', 0], ['back_forward', 0]]) {
    test(`通知の URL のページは、${type} で開いたとき${n ? 'だけ' : 'は'}下書きをポップアップ${n ? 'する' : 'しない'}`, async (t) => {
      const page = await open(t);
      await page.run((type) => {
        performance.getEntriesByType = () => [{ type }];
        location.hash = '#all/abc1';
      }, type);
      await page.eval('__load()');
      await page.run(() => document.body.insertAdjacentHTML('beforeend', '<i></i>'));
      await page.run(buildGmail);
      // 最初に出るスレッドに下書きがある
      await page.run(() => document.getElementById('pane').replaceChildren());
      assert.equal(await page.run(showDraft), n);
    });
  }

  const focusDraft = () => document.querySelector('td.I5 .gmx-edit').focus();

  test('スレッドの中の別のメールを削除して、下書きにフォーカスが移っても、ポップアップしない', async (t) => {
    const page = await gmail(t);
    await settle(page);
    await page.run((html) => document.body.insertAdjacentHTML('beforeend', html), DELETE);
    await page.run(keepDraft);
    await page.run(down, '#del');
    await page.run(() => {
      // Gmail が残りのメールを描き直し、下書きにフォーカスを移す
      document.getElementById('old').remove();
      __draft('redrawn');
    });
    await page.run(focusDraft);
    assert.deepEqual(await popped(page), []);
  });

  for (const k of ['n', 'p', 'j', 'k', 'ArrowDown', 'ArrowUp', 'Tab']) {
    test(`${k} キーで下書きに移っても、ポップアップしない`, async (t) => {
      const page = await gmail(t);
      await settle(page);
      await page.run(keepDraft);
      // スレッドの中で下書きにフォーカスが移る。直前に返信のキーを押していても同じ
      for (const before of [null, 'r']) {
        if (before) await page.run(key, before);
        await page.run(key, k);
        await page.run(focusDraft);
        assert.deepEqual(await popped(page), []);
        await page.run(() => document.activeElement.blur());
      }
      // 下書きのある別のスレッドに移る。直前に、開いている行をクリックしていても同じ
      await page.run(down, 'tr.zA .yX');
      await page.run(key, k);
      assert.equal(await page.run(showDraft), 0);
    });
  }

  test('下書きに移ってから Enter や o を押しても、ポップアップしない', async (t) => {
    const page = await gmail(t);
    await settle(page);
    await page.run(keepDraft);
    for (const k of ['Enter', 'o']) {
      await page.run(key, 'n');
      await page.run(key, k);
      await page.run(focusDraft);
      assert.deepEqual(await popped(page), []);
      await page.run(() => document.activeElement.blur());
    }
  });

  test('新着のポップアップから開いたスレッドの下書きはポップアップする', async (t) => {
    const page = await gmail(t);
    await settle(page);
    await page.run(deliver, MAIL);
    await page.run(() => document.querySelector('.gmx-toast').click());
    assert.equal(await page.run(showDraft), 1);
  });

  test('URL が変わらない分割表示でも、ショートカットの返信を検知する', async (t) => {
    const page = await gmail(t);
    await settle(page);
    assert.equal(await page.eval('location.hash'), '');
    await page.run(key, 'f');
    assert.equal(await page.eval(popping), true);
  });

  test('メールを開いていないときは、ショートカットに反応しない', async (t) => {
    const page = await gmail(t);
    await page.run(() => document.getElementById('pane').replaceChildren());
    await sleep(200);
    await settle(page);
    await page.run(key, 'f');
    assert.equal(await page.eval(popping), false);
  });

  test('ツールチップの末尾にショートカットの表記が付いた返信ボタンも検知する', async (t) => {
    const page = await gmail(t);
    await settle(page);
    await page.run(() => {
      const b = document.querySelector('td.acX button');
      b.setAttribute('aria-label', '返信 \u202a(r)\u202c');
      b.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }));
    });
    assert.equal(await page.eval(popping), true);
  });

  test('拡張機能の更新後に残った古いタブでも、ボタンの文言が崩れない', async (t) => {
    const page = await gmail(t);
    const r = await page.run(async () => {
      chrome.runtime.id = undefined;
      document.getElementById('pane').replaceChildren(__thread('件名 2'));
      document.getElementById('gmx-hbtn').remove();
      await new Promise((r) => setTimeout(r, 200));
      const text = [[...document.querySelectorAll('.gmx-tail')].pop().textContent, document.querySelector('[data-gmx-act="forward"]').title, document.getElementById('gmx-hbtn').title];
      document.querySelector('.aAw').click();
      return { text, labels: document.documentElement.classList.contains('gmx-labels-open') };
    });
    assert.deepEqual(r, { text: ['スヌーズ', '転送', 'Mailglass for Gmail の設定'], labels: true });
  });

  const deliver = (entries) => {
    let res;
    __onMessage[0]({ type: 'gmx-new-mail', account: '0', entries }, null, (r) => (res = r));
    return res;
  };
  const MAIL = [{ from: '田中', email: 'a@example.com', title: '件名', summary: '', messageId: 'abc1' }];

  test('ページができる前に届いた新着は、表示したことにしない', async (t) => {
    const page = await open(t);
    await page.eval('__load()');
    await page.run(() => document.body.remove());
    assert.deepEqual(await page.run(deliver, MAIL), { shown: false });
  });

  test('新着のポップアップはキーボードでも開ける', async (t) => {
    const page = await gmail(t);
    assert.deepEqual(await page.run(deliver, MAIL), { shown: true });
    await page.run(() => document.querySelector('.gmx-toast').focus());
    await page.run(key, 'Enter');
    assert.equal(await page.eval('location.hash'), '#all/abc1');
    await sleep(400);
    assert.equal(await page.eval(`document.querySelectorAll('.gmx-toast').length`), 0);
  });

  test('消えかけの新着ポップアップは、もう一度押してもメールを開かない', async (t) => {
    const page = await gmail(t);
    await page.run(deliver, MAIL);
    const hash = await page.run(() => {
      const toast = document.querySelector('.gmx-toast');
      document.querySelector('.gmx-toast-close').click();
      toast.click();
      return location.hash;
    });
    assert.equal(hash, '');
  });

  test('新着のポップアップの閉じるボタンは、キーボードで押してもメールを開かない', async (t) => {
    const page = await gmail(t);
    await page.run(deliver, MAIL);
    await page.run(() => document.querySelector('.gmx-toast-close').focus());
    await page.run(key, 'Enter');
    assert.equal(await page.eval('location.hash'), '');
  });

  const palette = async (page) => {
    await page.run(key, 'k', { ctrlKey: true });
  };
  const selected = `[...document.querySelectorAll('.gmx-item')].findIndex((e) => e.getAttribute('aria-selected') === 'true')`;

  test('コマンドパレットは、空白で区切った語をすべて含むものを出す', async (t) => {
    const page = await gmail(t);
    await palette(page);
    const r = await page.run(() => {
      const input = document.querySelector('.gmx-palette-input');
      input.value = 'tokyo　work';
      input.dispatchEvent(new Event('input'));
      return [...document.querySelectorAll('.gmx-item-label')].map((e) => e.textContent);
    });
    assert.equal(r[0], 'Work/Tokyo');
  });

  test('開いた直後の、動いていないカーソルに選択を取られない', async (t) => {
    const page = await gmail(t);
    await palette(page);
    await page.run(key, 'ArrowDown');
    const move = (i, x) => document.querySelectorAll('.gmx-item')[i].dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: x, clientY: 200 }));
    await page.run(move, 5, 100); // 一覧がカーソルの下に現れただけ
    assert.equal(await page.eval(selected), 1);
    await page.run(move, 5, 102);
    assert.equal(await page.eval(selected), 5);
  });

  test('矢印キーで選んでいる間、動いていないカーソルに選択を取られない', async (t) => {
    const page = await gmail(t);
    await palette(page);
    const move = (i, x) => document.querySelectorAll('.gmx-item')[i].dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: x, clientY: 200 }));
    await page.run(move, 3, 100);
    await page.run(move, 3, 101);
    assert.equal(await page.eval(selected), 3);
    await page.run(key, 'ArrowDown');
    await page.run(move, 6, 101); // 一覧が送られて、同じ位置に別の項目が来た
    assert.equal(await page.eval(selected), 4);
    await page.run(move, 6, 105);
    assert.equal(await page.eval(selected), 6);
  });

  const isOpen = `!!document.querySelector('.gmx-overlay')`;
  const search = (text) => {
    const input = document.querySelector('.gmx-palette-input');
    input.value = text;
    input.dispatchEvent(new Event('input'));
  };
  // パレットを開く前にフォーカスがあったものの代わり
  const focusRow = () => {
    const el = Object.assign(document.createElement('div'), { id: 'gmx-before', tabIndex: 0 });
    document.body.append(el);
    el.focus();
  };

  test('コマンドパレットの Enter で、フォルダやラベルへ移り、メールを検索する', async (t) => {
    const page = await gmail(t);
    for (const [text, hash] of [['sent', '#sent'], ['tokyo', '#label/Work%2FTokyo'], ['  見積 & 50%  ', '#search/%E8%A6%8B%E7%A9%8D%20%26%2050%25']]) {
      await palette(page);
      await page.run(search, text);
      await page.run(key, 'Enter');
      assert.deepEqual([await page.eval('location.hash'), await page.eval(isOpen)], [hash, false]);
    }
  });

  test('コマンドパレットの項目をクリックして選べる', async (t) => {
    const page = await gmail(t);
    await palette(page);
    const [x, y] = await page.run(() => {
      const b = document.querySelectorAll('.gmx-item')[2].getBoundingClientRect();
      return [b.x + 60, b.y + b.height / 2];
    });
    await page.click(x, y);
    assert.deepEqual([await page.eval('location.hash'), await page.eval(isOpen)], ['#starred', false]);
  });

  test('コマンドパレットを Esc か背景のクリックで閉じると、元の場所にフォーカスを戻す', async (t) => {
    const page = await gmail(t);
    await page.run(focusRow);
    for (const close of [() => page.run(key, 'Escape'), async () => page.click(5, (await page.eval('innerHeight')) - 5), () => palette(page)]) {
      await palette(page);
      assert.equal(await page.eval(`document.activeElement.className`), 'gmx-palette-input');
      await close();
      assert.deepEqual([await page.eval(isOpen), await page.eval('document.activeElement.id')], [false, 'gmx-before']);
    }
  });

  test('コマンドパレットの余白を押しても、キー入力が Gmail に流れない', async (t) => {
    const page = await gmail(t);
    await palette(page);
    const [x, y] = await page.run(() => {
      const b = document.querySelector('.gmx-palette-foot').getBoundingClientRect();
      return [b.right - 20, b.y + b.height / 2];
    });
    await page.click(x, y);
    assert.equal(await page.eval(`document.activeElement.className`), 'gmx-palette-input');
    await page.run(() => {
      window.__leaked = 0;
      document.addEventListener('keydown', () => __leaked++);
    });
    await page.run(key, 'e');
    await page.run(key, 'Escape');
    assert.deepEqual([await page.eval('__leaked'), await page.eval(isOpen)], [0, false]);
  });

  test('変換中のキーは、コマンドパレットの操作にしない', async (t) => {
    const page = await gmail(t);
    await palette(page);
    for (const k of ['ArrowDown', 'Enter', 'Escape']) await page.run(key, k, { isComposing: true });
    assert.deepEqual([await page.eval(isOpen), await page.eval(selected), await page.eval('location.hash')], [true, 0, '']);
  });

  test('入力中と、設定がオフのときの Ctrl+K は Gmail に任せる', async (t) => {
    const page = await gmail(t);
    const pressK = () => {
      const e = new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true, cancelable: true });
      document.activeElement.dispatchEvent(e);
      return e.defaultPrevented;
    };
    for (const html of ['input', 'textarea', 'div']) {
      await page.run((tag) => {
        const el = document.createElement(tag);
        if (tag === 'div') el.contentEditable = 'true';
        document.body.append(el);
        el.focus();
      }, html);
      assert.deepEqual([await page.run(pressK), await page.eval(isOpen)], [false, false], html);
    }
    await page.run(() => document.activeElement.blur());
    await page.run(() => __setStore('sync', { palette: false }));
    assert.deepEqual([await page.run(pressK), await page.eval(isOpen)], [false, false]);
    await page.run(() => __setStore('sync', { palette: true }));
    assert.deepEqual([await page.run(pressK), await page.eval(isOpen)], [true, true]);
  });

  for (const [name, at, expected] of [
    ['下に入るときはボタンの下', { left: 300, top: 100 }, { left: 300, top: 134 }],
    ['下に入らないときはボタンの上', { left: 300, top: 700 }, { left: 300, top: 496 }],
    ['右端では画面の中に収まる位置', { left: 1200, top: 100 }, { left: 972, top: 134 }],
  ]) {
    test(`スヌーズのメニューは、${name}に出す`, async (t) => {
      const page = await gmail(t);
      const r = await page.run(async (at) => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const li = document.querySelector('[data-id="row-snooze"]');
        const log = [];
        for (const type of ['mouseover', 'mousedown', 'click', 'mouseout']) li.addEventListener(type, () => log.push(type));
        // Gmail は少し遅れて、押した要素の近くにメニューを出す
        li.addEventListener('click', () => setTimeout(() => {
          const menu = document.createElement('div');
          menu.setAttribute('role', 'menu');
          menu.style.cssText = 'position:absolute;left:0;top:0;width:300px;height:200px';
          document.body.append(menu);
          log.push('menu');
        }, 100));
        const btn = document.querySelector('.gmx-tbtns [data-gmx-act="snooze"]');
        btn.getBoundingClientRect = () => new DOMRect(at.left, at.top, 30, 30);
        btn.click();
        await wait(400);
        const b = document.querySelector('[role="menu"]').getBoundingClientRect();
        return { log, at: { left: b.left, top: b.top }, size: [innerWidth, innerHeight] };
      }, at);
      const [w, h] = r.size;
      assert.deepEqual(r.log, ['mouseover', 'mousedown', 'click', 'menu', 'mouseout']);
      if (at.left === 1200) expected.left = w - 308;
      assert.ok(at.top === 100 || at.top + 234 > h);
      assert.deepEqual(r.at, expected);
    });
  }

  test('Gmail のヘッダーの文字色に合わせて、ダークテーマを切り替えて控える', async (t) => {
    const page = await gmail(t);
    const state = `[document.documentElement.classList.contains('gmx-dark'), __store.local.gmxDark]`;
    assert.deepEqual(await page.eval(state), [false, false]);
    for (const [color, dark] of [['#e8eaed', true], ['#1f1f1f', false]]) {
      await page.run((c) => {
        const style = document.createElement('style'); // Gmail はテーマの切り替えで head に <style> を足す
        style.textContent = `header[role="banner"] { color: ${c}; }`;
        document.head.append(style);
      }, color);
      await sleep(200);
      assert.deepEqual(await page.eval(state), [dark, dark]);
    }
  });

  test('前回のテーマを、Gmail のヘッダーができる前に当てる', async (t) => {
    const page = await open(t, { local: { gmxDark: true } });
    await page.eval('__load()');
    assert.equal(await page.eval(`document.documentElement.classList.contains('gmx-dark')`), true);
  });

  test('スレッドの差出人は、写真がないときだけ一覧と同じ頭文字にする', async (t) => {
    const page = await gmail(t);
    await page.run(() => {
      const pixel = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
      const item = document.querySelector('[role="listitem"]');
      const box = Object.assign(document.createElement('div'), { className: 'aCi' });
      const img = Object.assign(document.createElement('img'), { className: 'ajn', src: `${pixel}#profile_mask2.png` });
      img.setAttribute('jid', 'ken@example.com');
      box.append(img);
      const who = Object.assign(document.createElement('span'), { className: 'gD' });
      who.setAttribute('email', 'ken@example.com');
      who.setAttribute('name', '【田中】 健');
      item.prepend(box, who);
      window.__photo = () => (img.src = pixel);
    });
    await sleep(200);
    const state = () => {
      const [box, cell] = ['.aCi', 'td.oZ-x3'].map((s) => document.querySelector(s));
      return [box.dataset.gmxI || '', box.style.getPropertyValue('--gmx-h') === cell.style.getPropertyValue('--gmx-h')];
    };
    assert.deepEqual(await page.run(state), ['田', true]);
    await page.eval('__photo()'); // src が変わるだけで、要素は増えない
    await sleep(200);
    assert.deepEqual(await page.run(state), ['', false]);
  });

  test('ほかのアカウントの新着は出さず、テスト通知はアカウントを問わず出す', async (t) => {
    const page = await gmail(t);
    const send = (msg) => {
      let res;
      __onMessage[0]({ type: 'gmx-new-mail', entries: [{ from: 'x', email: 'x@example.com', title: 't', summary: '', messageId: '' }], ...msg }, null, (r) => (res = r));
      return res.shown;
    };
    assert.deepEqual([await page.run(send, { account: '1' }), await page.run(send, { test: true })], [false, true]);
    await page.run(() => __setStore('sync', { toasts: false }));
    assert.equal(await page.run(send, { account: '0' }), false);
  });
});
