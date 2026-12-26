// Gmail のページ内で動く撮影用スクリプト (README.md の起動コードから呼ばれる)。
// 拡張機能を偽の chrome.* で動かし、画面の個人情報をダミーに差し替える。変えるのは表示中の DOM だけ
(() => {
  const d = JSON.parse(window.name);
  window.name = '';
  const ja = d.lang === 'ja';
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const shown = (el) => el.getClientRects().length > 0;

  // ---- 拡張機能を動かす ----
  const msgs = JSON.parse(d.msgs);
  const getMessage = (key, subs) =>
    (msgs[key]?.message || '').replace(/\$(\w+)\$/g, (m, n) => {
      const p = msgs[key].placeholders?.[n.toLowerCase()];
      return p ? p.content.replace(/\$(\d)/g, (_, i) => (subs || [])[i - 1] ?? '') : m;
    });
  const noop = () => {};
  let deliver = noop; // content.js が登録した、新着を受け取る関数
  window.chrome = {
    i18n: { getMessage },
    runtime: { id: 'fake', sendMessage: (m, cb) => cb?.(null), onMessage: { addListener: (f) => (deliver = f) } },
    storage: {
      // __gmxOverride に設定を入れておくと、既定値の代わりに使う (例: { accent: '#7c3aed' })
      sync: { get: (def, cb) => cb({ ...def, ...window.__gmxOverride }), set: noop },
      local: { get: (k, cb) => cb({}), set: noop },
      onChanged: { addListener: noop },
    },
  };
  const style = document.createElement('style');
  style.id = 'gmx-css';
  style.textContent = d.css;
  document.head.append(style);
  const policy = trustedTypes.createPolicy('gmx-shot-' + Date.now(), { createScript: (s) => s });
  const run = (code) => (0, eval)(policy.createScript(code));
  run(d.defaults + '\n;window.GMX_DEFAULTS = GMX_DEFAULTS;');
  run(d.content);

  // ---- ダミーデータ: 差出人, アドレス, 件名, 本文の冒頭, 日時, 未読。開いているメールは 2 件目になる ----
  const MAIL = ja
    ? [
        ['佐藤 美咲', 'misaki.sato@example.com', '来週の定例ミーティングの議題', '議題案をまとめました。追加したい項目があれば金曜までに教えてください。', '10:42', 1],
        ['田中 健', 'ken.tanaka@example.com', 'Re: デザインレビューのフィードバック', 'ありがとうございます。カードの余白と角丸を調整した版を共有します。', '9:15', 0],
        ['Northwind ストア', 'order@northwind.example', 'ご注文の商品を発送しました', 'ご注文番号 NW-20418 の商品を本日発送しました。お届け予定日は 12 月 22 日です。', '8:03', 1],
        ['山本 さくら', 'sakura.y@example.com', '旅行の写真を共有します', '先週末の写真をアルバムにまとめました。気に入ったものがあれば教えてね。', '12月19日', 0],
        ['Acme Cloud', 'noreply@acme.example', '11 月の利用レポート', '今月の利用状況をお知らせします。ストレージの使用量は前月比 4% 減でした。', '12月19日', 0],
        ['鈴木 一郎', 'ichiro.suzuki@example.com', 'ランチの件', '明日 12 時に駅前の新しいお店はどうでしょう？ 予約しておきます。', '12月18日', 0],
        ['高橋 由美', 'yumi.takahashi@example.com', '資料ありがとうございました', '拝見しました。2 点だけ確認させてください。1. スケジュールについて…', '12月18日', 0],
        ['Contoso Airlines', 'info@contoso.example', 'オンラインチェックインのご案内', '12 月 28 日 羽田 → 那覇 便のオンラインチェックインを開始しました。', '12月17日', 0],
        ['伊藤 翔', 'sho.ito@example.com', '勉強会のスライド', 'スライドを共有します。当日はデモもする予定です。よろしくお願いします。', '12月17日', 0],
        ['渡辺 真理', 'mari.watanabe@example.com', '年末の大掃除の予定', '今年は 27 日の午後に事務所の大掃除を行います。参加できる方は返信を…', '12月16日', 0],
        ['Fabrikam Weekly', 'news@fabrikam.example', '今週のおすすめ記事', '冬休みに読みたい技術書 5 選 / CSS の新機能まとめ / ほか', '12月15日', 0],
        ['中村 優', 'yu.nakamura@example.com', 'Re: 見積もりのご相談', 'お世話になっております。先日のお見積もりについて、追加で 1 点ご相談が…', '12月14日', 0],
      ]
    : [
        ['Emily Carter', 'emily.carter@example.com', "Agenda for next week's team meeting", 'I put together a draft agenda. Let me know by Friday if you want to add anything.', '10:42 AM', 1],
        ['James Miller', 'james.miller@example.com', 'Re: Feedback on the design review', "Thanks! I've shared an updated version with adjusted card spacing and corners.", '9:15 AM', 0],
        ['Northwind Store', 'order@northwind.example', 'Your order has shipped', 'Your order NW-20418 shipped today. Estimated delivery: December 22.', '8:03 AM', 1],
        ['Sophie Turner', 'sophie.t@example.com', 'Sharing the trip photos', "I put last weekend's photos into an album. Tell me which ones you like!", 'Dec 19', 0],
        ['Acme Cloud', 'noreply@acme.example', 'Your November usage report', 'Here is your usage summary. Storage use was down 4% from last month.', 'Dec 19', 0],
        ['Daniel Brooks', 'daniel.brooks@example.com', 'Lunch tomorrow?', 'How about the new place near the station at noon? I can book a table.', 'Dec 18', 0],
        ['Olivia Wright', 'olivia.wright@example.com', 'Thanks for the slides', 'I went through them. Just two quick questions: 1. About the schedule…', 'Dec 18', 0],
        ['Contoso Airlines', 'info@contoso.example', 'Online check-in is now open', 'Online check-in for your December 28 flight to Honolulu is now open.', 'Dec 17', 0],
        ['Ryan Cooper', 'ryan.cooper@example.com', 'Slides for the study session', "Here are my slides. I'll also do a short demo on the day.", 'Dec 17', 0],
        ['Grace Lee', 'grace.lee@example.com', 'Year-end office cleanup', "We'll clean up the office on the afternoon of the 27th. Reply if you can join…", 'Dec 16', 0],
        ['Fabrikam Weekly', 'news@fabrikam.example', "This week's picks", "5 tech books for the winter break / What's new in CSS / and more", 'Dec 15', 0],
        ['Noah Davis', 'noah.davis@example.com', 'Re: Quote request', 'Thanks for the quote the other day. I have one more question about…', 'Dec 14', 0],
      ];
  // 本文。配列は箇条書きになる
  const BODY = ja
    ? [
        '皆さま',
        'デザインレビューでのフィードバックをありがとうございました。いただいたご意見をもとに、次の点を調整しました。',
        ['カードの余白を 16px にそろえました', '角丸を少し小さくして、引き締まった印象にしました', 'ダークテーマの背景色を一段暗くしました'],
        '調整後の画面は来週の定例でお見せします。気になる点があれば、それまでにコメントをいただけると助かります。',
        'よろしくお願いいたします。',
        '田中 健',
      ]
    : [
        'Hi all,',
        'Thanks for the feedback in the design review. Based on your comments, I made the following changes:',
        ['Set the card padding to 16px everywhere', 'Made the corners slightly smaller for a tighter look', 'Darkened the dark theme background by one step'],
        "I'll show the updated screens at next week's sync. If anything stands out, please leave a comment before then.",
        'Thanks,',
        'James Miller',
      ];
  const REPLY = ja
    ? ['田中さん', '', 'ご共有ありがとうございます。調整後の画面、とても見やすくなりましたね。', '', '定例の前に、ダークテーマの配色だけ一緒に確認させてください。木曜の午後はいかがでしょうか。', '', 'よろしくお願いします。']
    : ['Hi James,', '', 'Thanks for sharing. The updated screens look much cleaner.', '', 'Before the weekly sync, could we go over the dark theme colors together? Would Thursday afternoon work for you?', '', 'Best,'];
  const NEW_MAIL = ja
    ? { from: '小林 彩', email: 'aya.kobayashi@example.com', title: '来週の打ち合わせの日程', summary: '火曜日の 14 時からでいかがでしょうか。会議室は押さえておきます。', messageId: '' }
    : { from: 'Hannah Kim', email: 'hannah.kim@example.com', title: 'Meeting time next week', summary: "How about Tuesday at 2 PM? I'll book the meeting room.", messageId: '' };
  const TIME = ja ? '9:15 (3 時間前)' : '9:15 AM (3 hours ago)';
  const COUNT = ja ? '1–50 / 1,284 行' : '1–50 of 1,284';

  const text = (el, t) => el?.replaceChildren(document.createTextNode(t));
  const make = (tag, attrs, ...kids) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) el.setAttribute(k, v);
    el.append(...kids);
    return el;
  };
  const hide = (el) => el.style.setProperty('display', 'none', 'important');
  const visibleRows = () => [...document.querySelectorAll('tr.zA')].filter(shown);

  const visibleSubject = () => [...document.querySelectorAll('h2.hP')].find(shown);

  // 差し替える前の本物の文字列。差し替え後の画面に残っていないかを調べるのに使う
  const real = new Set();
  const remember = (t) => {
    t = t?.trim();
    // 「自分」は Gmail 自体の表記、MAIL は差し替え済みのダミーなので除く
    if (t && t.length > 1 && !/^(自分|me)$/.test(t) && !MAIL.flat().includes(t)) real.add(t);
  };

  // 既読で下書きではないメールを 1 通開く (未読を開くと既読になってしまうため)
  const open = async () => {
    const row = visibleRows().filter((r) => !r.matches('.zE') && !r.querySelector('.yW .boq') && r.querySelector('.yW [email]'))[1];
    if (!row) return 'no read mail in the list';
    const cell = row.cells[4] || row;
    const r = cell.getBoundingClientRect();
    for (const type of ['mousedown', 'mouseup', 'click'])
      cell.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, clientX: r.x + 9, clientY: r.y + 9, view: window }));
    await wait(4500);
    // 一覧の読み込み中に押すと、並びが変わって下書きが開くことがある。中身は触らず × で閉じて、やり直す
    if ([...document.querySelectorAll('[role=dialog] [g_editable="true"]')].some(shown)) return 'a compose window opened: close it with × and retry';
    return visibleSubject() ? 'opened' : 'not opened';
  };

  const dummyList = () => {
    const opened = document.querySelector('tr.zA.aps, tr.zA[data-gmx-open], tr.zA.btb');
    const second = visibleRows()[1];
    if (opened && second && opened !== second) second.parentElement.insertBefore(opened, second);
    visibleRows().forEach((row, i) => {
      row.querySelectorAll('[email]').forEach((e) => [e.getAttribute('email'), e.getAttribute('name')].forEach(remember));
      remember(row.querySelector('.bog')?.textContent);
      const [name, email, subject, snippet, date, isUnread] = MAIL[i % MAIL.length];
      const unread = !!isUnread && row !== opened;
      row.classList.toggle('zE', unread);
      row.classList.toggle('yO', !unread);
      text(row.querySelector('td.yX .afn'), `${name}, ${subject}, ${date}, ${snippet}`);
      const who = make('span', { class: unread ? 'zF' : 'yP', email, name, translate: 'no' }, name);
      row.querySelector('.yW')?.replaceChildren(make('span', { class: 'bA4' }, who));
      row.querySelectorAll('.yi, .brd, .aZo, .by1').forEach((el) => el.remove());
      row.querySelectorAll('td.yX img, td.yX .y3, td.yX .aeS').forEach(hide);
      text(row.querySelector('.bog'), subject);
      row.querySelector('.y2')?.replaceChildren(make('span', { class: 'Zt' }, '\u00a0-\u00a0'), snippet);
      const when = row.querySelector('td.xW > span');
      if (when) {
        when.setAttribute('title', date);
        when.setAttribute('aria-label', date);
        when.replaceChildren(make('span', null, date));
      }
      row.querySelector('td.yf')?.replaceChildren();
      row.removeAttribute('aria-label');
    });
  };

  const dummyThread = () => {
    const [name, email, subject] = MAIL[1];
    const title = document.querySelector('h2.hP');
    const box = title?.closest('.iY') || title?.closest('.nH');
    if (!box) return;
    remember(title.textContent);
    text(title, subject);
    for (const el of box.querySelectorAll('.gD')) {
      [el.getAttribute('email'), el.getAttribute('name')].forEach(remember);
      el.setAttribute('email', email);
      el.setAttribute('name', name);
      el.replaceChildren(make('span', null, name));
    }
    box.querySelectorAll('.go').forEach((el) => text(el, `<${email}>`));
    // 差出人と、返信欄の自分の写真。拡張機能が頭文字の丸に置き換えるよう、写真なしの画像にする
    document.querySelectorAll('img.ajn').forEach((img) => {
      img.setAttribute('jid', email);
      img.removeAttribute('srcset');
      img.src = 'https://www.gstatic.com/images/branding/product/1x/avatar_square_blue_40dp.png?profile_mask';
    });
    box.querySelectorAll('.g3').forEach((el) => {
      el.setAttribute('title', TIME);
      text(el, TIME);
    });
    const body = box.querySelector('.a3s');
    const para = { style: 'margin:0 0 14px' };
    body?.replaceChildren(
      ...BODY.map((b) =>
        Array.isArray(b)
          ? make('ul', { style: 'margin:0 0 14px; padding-left:20px' }, ...b.map((t) => make('li', null, t)))
          : make('div', para, b),
      ),
    );
    // 件名・本文・末尾のボタン以外 (AI による概要、スヌーズの帯、添付、ラベルなど) は中身が本物なので消す
    box.querySelectorAll('.aQH, .hI').forEach((el) => el.remove());
    const keep = [title, body?.closest('[role=listitem]'), ...box.querySelectorAll('.amn')].filter(Boolean);
    const strip = (parent) => {
      for (const c of [...parent.children]) {
        if (keep.includes(c)) continue;
        if (keep.some((k) => c.contains(k))) strip(c);
        else if (c.offsetHeight && !c.matches('.gmx-tail')) hide(c);
      }
    };
    strip(box);
  };

  const dummyChrome = () => {
    const account = [...document.querySelectorAll('header[role=banner] a[aria-label*="@"]')].map((a) => a.getAttribute('aria-label')).join(' ');
    remember(account.match(/[\w.+-]+@[\w.-]+/)?.[0]);
    remember(account.match(/[:：]\s*(.+?)\s*[(（]/)?.[1]);
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="32" fill="#7c6ff0"/>' +
      '<text x="32" y="42" font-size="28" font-family="sans-serif" fill="#fff" text-anchor="middle">Y</text></svg>';
    document.querySelectorAll('header[role=banner] img.gb_4, header[role=banner] img.gb_2').forEach((img) => {
      img.removeAttribute('srcset');
      img.src = 'data:image/svg+xml,' + encodeURIComponent(svg);
    });
    document.querySelectorAll('.Dj').forEach((el) => shown(el) && text(el, COUNT));
    // 日本語入力の「あ」ボタンは英語版の画面に出さない
    if (!ja)
      document
        .querySelectorAll('[aria-label*="nput tool"], [data-tooltip*="nput tool"]')
        .forEach((el) => el.style.setProperty('visibility', 'hidden', 'important'));
  };

  // ポップアウトした返信の作成ウィンドウ
  const reply = () => {
    const dlg = [...document.querySelectorAll('[role=dialog]')].find((w) => shown(w) && w.querySelector('[g_editable="true"]'));
    if (!dlg) return 'no compose window';
    const [name, email, subject] = MAIL[1];
    for (const el of dlg.querySelectorAll('span, div')) {
      const own = [...el.childNodes].filter((n) => n.nodeType === 3);
      const t = own.map((n) => n.textContent).join('').trim();
      const to = /^Re: /.test(t) ? subject : /@/.test(t) ? `${name} (${email})` : null;
      if (to) own.forEach((n, i) => (n.textContent = i ? '' : to));
    }
    // 閉じた状態の宛先は「名前 (ドメイン)」という表記で、@ を含まない
    dlg.querySelectorAll('.oL span').forEach((e) => !e.children.length && text(e, `${name} (${email.split('@')[1]})`));
    dlg.querySelectorAll('[email]').forEach((e) => e.setAttribute('email', email));
    const input = dlg.querySelector('input[name=subjectbox]');
    if (input) input.value = subject;
    // 本文は署名 (本物のアドレス入り) ごと置き換える
    const ed = dlg.querySelector('[g_editable="true"]');
    ed.focus();
    document.execCommand('selectAll');
    document.execCommand('insertText', false, REPLY.join('\n'));
    ed.blur();
    return 'ok';
  };

  // 本物の文字列や画像が画面に残っていないか調べる。空でも、最後は必ず画像を目で見て確かめる
  const check = () => {
    const inView = (el) => {
      const r = el.getBoundingClientRect();
      return r.width > 8 && r.height > 2 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth;
    };
    const texts = new Set();
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      if (n.textContent.trim() && !el.closest('style, script') && inView(el) && el.checkVisibility({ visibilityProperty: true })) texts.add(n.textContent.trim());
    }
    return {
      textLeaks: [...texts].filter((t) => [...real].some((r) => t.includes(r))),
      photos: [...document.images].filter((i) => inView(i) && i.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && /googleusercontent/.test(i.src)).length,
      size: `${innerWidth}x${innerHeight}`,
    };
  };

  // 撮る直前の確認。本物が残っていたら例外にして、続けて撮影させない
  const ready = () => {
    document.getAnimations().forEach((a) => {
      try {
        if (!a.effect?.target?.closest('.gmx-toast')) a.finish(); // 新着のポップアップは残り時間が終わると閉じる
      } catch {} // 無限に続くアニメーションは終わらせられない
    });
    const result = check();
    if (result.textLeaks.length || result.photos) throw new Error('real data on screen: ' + JSON.stringify(result));
    return result;
  };

  const dummy = async () => {
    dummyChrome();
    dummyList();
    dummyThread();
    let scroller = visibleRows()[0]?.parentElement;
    while (scroller && !/auto|scroll/.test(getComputedStyle(scroller).overflowY)) scroller = scroller.parentElement;
    if (scroller) scroller.scrollTop = 0;
    const pane = document.querySelector('h2.hP')?.closest('.Nu');
    if (pane) pane.scrollTop = 0;
    await wait(900);
    return ready();
  };

  // 新着のポップアップを出し、表示の途中 (残り時間のバーが少し減ったところ) で止める
  const toast = async () => {
    deliver({ type: 'gmx-new-mail', test: true, entries: [NEW_MAIL] }, null, noop);
    const el = document.querySelector('.gmx-toast');
    await wait(300);
    el.dispatchEvent(new MouseEvent('mouseenter')); // 残り時間を止める
    // 描画が間引かれているとアニメーションが進まないので、時刻を直接決める
    el.getAnimations({ subtree: true }).forEach((a) => {
      if (a.animationName !== 'gmx-countdown') return a.finish();
      a.pause();
      a.currentTime = 1200;
    });
    dummyList();
    return ready();
  };

  const palette = async () => {
    dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }));
    await wait(600);
    dummyList(); // 待つ間に Gmail が一覧を描き直すことがある
    await wait(500); // 描き直された行に頭文字の丸が付くのを待つ
    return ready();
  };

  window.__shot = { open, dummy, toast, palette, reply, check, lang: d.lang };
  return 'ready ' + d.lang;
})();
