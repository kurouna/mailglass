// Gmail のページ内で動く部分。
//  - 設定と Gmail のテーマ (ライト/ダーク) に応じて <html> にクラスを付ける (見た目は modern.css)
//  - 一覧の行に差出人アバター用の属性を付ける
//  - 新着メールのトーストを表示する
//  - Ctrl+K (Mac は ⌘K) のコマンドパレットを提供する
//  - 返信・転送の入力欄をインラインではなくポップアップで開く
//  - 開いているメールの右上に、返信・転送・アーカイブ・削除・スヌーズなどのボタンを 1 段にまとめて固定する
// Gmail は Trusted Types を強制しているため innerHTML は使わず、DOM API だけで組み立てる。
(() => {
  if (document.contentType !== 'text/html') return;

  const root = document.documentElement;
  const SVG = 'http://www.w3.org/2000/svg';
  const IS_MAC = isMac();
  const account = (location.pathname.match(/\/mail\/u\/(\d+)/) || [])[1] || '0';
  let settings = { ...GMX_DEFAULTS };

  // 拡張機能を更新・再読み込みすると、このスクリプトは残ったまま chrome.* が使えなくなる
  const alive = () => !!chrome.runtime?.id;

  // 画面の文言は言語ファイル (_locales) から読む。ブラウザの表示言語が日本語なら日本語、それ以外は英語。
  // 拡張機能を再読み込みした後の古いスクリプトでは chrome.i18n が例外を投げるので、キー名で代用する。
  // Chrome は開いたままのタブに新しいスクリプトを入れないので、更新後もタブを再読み込みするまで古いほうが動き続ける。
  // その間に描き直す部品の文言は、起動時に読んでおく (THREAD_ACTIONS、HEADER_LABEL)
  const t = (key, ...subs) => {
    try {
      return chrome.i18n.getMessage(key, subs) || key;
    } catch {
      return key;
    }
  };

  // ---------- 小さな道具 ----------

  function h(tag, props, ...children) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (k === 'class') el.className = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v);
    }
    for (const c of children) if (c != null) el.append(c);
    return el;
  }

  const ICONS = {
    inbox:
      'M22 12h-6l-2 3h-4l-2-3H2 M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z',
    star: 'M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z',
    clock: 'M12 6v6l4 2 M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z',
    send: 'M22 2 11 13 M22 2l-7 20-4-9-9-4 20-7z',
    file: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z M14 2v6h6',
    mail: 'M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z M22 6l-10 7L2 6',
    alert:
      'M12 9v4 M12 17h.01 M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z',
    trash: 'M3 6h18 M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6 M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2',
    tag: 'M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z M7 7h.01',
    pen: 'M12 20h9 M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z',
    search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z M21 21l-4.35-4.35',
    clip: 'M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48',
    sliders: 'M4 21v-7 M4 10V3 M12 21v-9 M12 8V3 M20 21v-5 M20 12V3 M1 14h6 M9 8h6 M17 16h6',
    close: 'M18 6 6 18 M6 6l12 12',
    layout: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z M9 3v18 M9 9h12',
  };

  // Gmail のボタンと並べて置くものは、Gmail と同じ絵にする (Google の Material Symbols 20px、Apache-2.0)
  const GMAIL_ICONS = {
    replyAll:
      'M306-300 96-510l210-210 51 51-159 159 159 159-51 51Zm438 90v-144q0-50-35-85t-85-35H426l123 123-51 51-210-210 210-210 51 51-123 123h198q80 0 136 56t56 136v144h-72Z',
    // Material Symbols の forward は二重矢印なので、Gmail と同じになるよう reply を左右反転したもの
    forward:
      'M216-210v-144q0-50 35-85t85-35h342l-123 123 51 51 210-210-210-210-51 51 123 123H336q-80 0-136 56t-56 136v144h72Z',
    archive:
      'm480-276 144-144-51-51-57 57v-150h-72v150l-57-57-51 51 144 144ZM216-624v408h528v-408H216Zm0 480q-29.7 0-50.85-21.15Q144-186.3 144-216v-474q0-14 5.25-27T165-741l54-54q11-11 23.94-16 12.94-5 27.06-5h420q14.12 0 27.06 5T741-795l54 54q10.5 11 15.75 24t5.25 27v474q0 29.7-21.15 50.85Q773.7-144 744-144H216Zm6-552h516l-48-48H270l-48 48Zm258 276Z',
    delete:
      'M312-144q-29.7 0-50.85-21.15Q240-186.3 240-216v-480h-48v-72h192v-48h192v48h192v72h-48v479.57Q720-186 698.85-165T648-144H312Zm336-552H312v480h336v-480ZM384-288h72v-336h-72v336Zm120 0h72v-336h-72v336ZM312-696v480-480Z',
    snooze:
      'm614-310 51-51-149-149v-210h-72v240l170 170ZM480-96q-79.38 0-149.19-30T208.5-208.5Q156-261 126-330.96t-30-149.5Q96-560 126-630q30-70 82.5-122t122.46-82q69.96-30 149.5-30t149.55 30.24q70 30.24 121.79 82.08 51.78 51.84 81.99 121.92Q864-559.68 864-480q0 79.38-30 149.19T752-208.5Q700-156 629.87-126T480-96Zm0-384Zm.48 312q129.47 0 220.5-91.5Q792-351 792-480.48q0-129.47-91.02-220.5Q609.95-792 480.48-792 351-792 259.5-700.98 168-609.95 168-480.48 168-351 259.5-259.5T480.48-168Z',
  };

  function svgIcon(viewBox, cls, d) {
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('viewBox', viewBox);
    svg.setAttribute('class', cls);
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(SVG, 'path');
    path.setAttribute('d', d);
    svg.append(path);
    return svg;
  }

  const icon = (name) => svgIcon('0 0 24 24', 'gmx-icon', ICONS[name] || ICONS.mail);
  const gmailIcon = (name) => svgIcon('0 -960 960 960', 'gmx-gicon', GMAIL_ICONS[name]);

  // 差出人ごとに決まる頭文字と色相
  function identity(name, email) {
    const label = (name || email || '?').trim().replace(/^[\s"'“「『【(\[]+/, '');
    let hash = 0;
    for (const c of email || label) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
    return { initial: [...label][0] || '?', hue: String(hash % 360) };
  }

  // ---------- 設定の反映 ----------

  // OS の「視差効果を減らす」のときは、設定に関係なく動きの演出を付けない
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

  function apply(s) {
    settings = s;
    root.classList.toggle('gmx-on', !!s.uiEnabled);
    root.classList.toggle('gmx-avatars', !!s.uiEnabled && !!s.avatars);
    root.classList.toggle('gmx-palette-on', !!s.uiEnabled && !!s.palette);
    root.classList.toggle('gmx-clean', !!s.uiEnabled && !!s.declutter);
    root.classList.toggle('gmx-motion', !!s.uiEnabled && !!s.motion && !reduceMotion.matches);
    root.classList.toggle('gmx-hide-logo', !!s.uiEnabled && !!s.hideLogo);
    root.classList.toggle('gmx-hide-apps', !!s.uiEnabled && !!s.hideApps);
    root.classList.toggle('gmx-hide-gemini', !!s.uiEnabled && !!s.hideGemini);
    const accent = /^#[0-9a-f]{6}$/i.test(s.accent || '') ? s.accent : GMX_DEFAULTS.accent;
    root.style.setProperty('--gmx-accent', accent);
    // 明るいアクセントカラーでもボタンの文字が読めるよう、白か黒かを選ぶ
    const light = luminance(accent) > 0.45;
    root.style.setProperty('--gmx-on-accent', light ? '#111318' : '#fff');
    root.style.setProperty('--gmx-on-accent-invert', light ? '0' : '1');
    scan();
  }

  // 相対輝度 (WCAG の式)
  function luminance(hex) {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  // ---------- テーマ (Gmail のテーマに合わせる) ----------
  // Gmail はテーマに合わせてヘッダーの文字色を変える (ライトは黒系、ダークや暗い画像テーマは白系)。
  // body の色は変わらず、背景はこちらで上書きしているので、ヘッダーの文字色の明るさで判定する。
  // 起動直後のちらつきを避けるため、前回の結果を覚えておいて先に当てる。

  let dark = null;

  function setDark(value) {
    if (value === dark) return;
    dark = value;
    root.classList.toggle('gmx-dark', value);
  }

  function detectTheme() {
    const header = document.querySelector('header[role="banner"]');
    if (!header) return;
    const [r, g, b] = (getComputedStyle(header).color.match(/[\d.]+/g) || []).map(Number);
    if (r == null) return;
    const value = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 > 0.6;
    if (value !== dark && alive()) chrome.storage.local.set({ gmxDark: value });
    setDark(value);
  }

  // ---------- 一覧のアバター ----------

  function scanRows() {
    if (!settings.uiEnabled || !settings.avatars) return;
    for (const row of document.querySelectorAll('tr.zA')) {
      const who = row.querySelector('.yW [email]');
      const cell = row.querySelector('td.oZ-x3');
      if (!who || !cell) continue;
      const { initial, hue } = identity(who.getAttribute('name'), who.getAttribute('email'));
      // 値が同じなら書き込まない (自分の変更で MutationObserver を回し続けないため)
      if (cell.dataset.gmxI !== initial) cell.dataset.gmxI = initial;
      if (cell.style.getPropertyValue('--gmx-h') !== hue) cell.style.setProperty('--gmx-h', hue);
    }
  }

  // ---------- 返信を自動でポップアップにする ----------
  // Gmail のポップアップ返信は、インラインの入力欄 (td.I5) を作ってから「返信をポップアウト」(.SB)
  // で移す仕組みなので、インライン欄を作らずに済ませることはできない。そこで:
  //  1. 返信・全員に返信・転送の操作 (クリックかショートカット r / a / f) を capture で先に検知し、
  //     <html> に gmx-popping を付けて、その間に出るインライン欄を CSS で見えなくする
  //  2. その直後に出たインライン欄だけをポップアウトする
  //  3. 保存済みの返信の下書きがあるスレッドを開いたときも、Gmail はインライン欄で出すので同じく移す。
  //     「スレッドを開いた」ことは、件名 (h2.hP) の描き直しと一覧の行のクリックで知る
  //     (分割表示では URL が変わらないため)。
  //     移すのは自分で開いたときだけ。削除やアーカイブのあとに Gmail が自動で次のスレッドへ移ったときは移さない。
  // 作成ウィンドウを × (保存して閉じる) で閉じると、下書きがインライン欄としてスレッドに戻るが、
  // そのときは返信の操作もスレッドの切り替えもしていないのでポップアウトしない (閉じてもすぐ開き直さない)。

  // 返信の操作のあと、インライン欄が出るのを待つ時間。初めての返信は Gmail の読み込みで 1〜3 秒以上かかることがある。
  // スレッドを開いたとき (下書きの有無を見るだけ) は短くして、× で閉じた直後の下書きを開き直さないようにする
  const INTENT_MS = 3000;
  const REPLY_INTENT_MS = 8000;
  // Gmail のボタンの名前。返信ボタンのツールチップには、後ろにショートカットの表記 (U+202A で始まる) が付くことがある
  const NAMES = { reply: '返信|Reply', replyAll: '全員に返信|Reply all', forward: '転送|Forward', archive: 'アーカイブ|Archive', delete: '削除|Delete', snooze: 'スヌーズ|Snooze' };
  const named = (...keys) => new RegExp(`^(${keys.map((k) => NAMES[k]).join('|')})$`);
  const REPLY_LABEL = new RegExp(`^(${NAMES.reply}|${NAMES.replyAll}|${NAMES.forward})(?=$|\\s*[(\\u202a])`);
  let replyIntentUntil = 0;
  let intentTimer = 0;
  let intentPoll = 0;
  const OPENED_MS = 10000; // スレッドを開く操作をしてから、表示されるまで待つ時間
  let openedUntil = 0; // スレッドを開く操作をして、まだ表示されていない間だけ、その期限
  let intentIsOpen = false; // いまの待ち時間が、返信の操作ではなくスレッドを開いたことによるものか
  let intentThread = null; // 待ち時間を始めたスレッド。自動で別のスレッドに移ったら待つのをやめる
  let reuseKept = false; // 前からある下書きも、Gmail がフォーカスを移したら (使い回したら) 移してよいか

  function startReplyIntent(ms = INTENT_MS) {
    if (!settings.popoutReply) return;
    const again = !intentIsOpen && Date.now() < replyIntentUntil; // 返信のダブルクリックなど
    intentIsOpen = ms === INTENT_MS;
    if (!intentIsOpen) {
      if (!again) keepDrafts();
      reuseKept = true;
    }
    intentThread = threadId(shownThread);
    replyIntentUntil = Date.now() + ms;
    root.classList.add('gmx-popping');
    clearTimeout(intentTimer);
    intentTimer = setTimeout(endReplyIntent, ms);
    // 入力欄が出たらすぐに移したいので、待っている間は MutationObserver とは別に 100ms ごとに見る
    if (!intentPoll) intentPoll = setInterval(popoutReplies, 100);
  }

  function endReplyIntent() {
    replyIntentUntil = 0;
    intentIsOpen = false;
    reuseKept = false;
    clearTimeout(intentTimer);
    clearInterval(intentPoll);
    intentPoll = 0;
    root.classList.remove('gmx-popping');
  }

  // いま出ている下書き (× で閉じてインラインに戻ったもの) に印を付け、操作に関係なく移さないようにする。
  // 別のスレッドへ切り替える間も画面に残るし、返信の操作で新しく出る入力欄とも区別できないため。
  // 同じメールにもう一度返信すると Gmail は前の下書きを使い回すので、そのときだけは移す (reuseKept)
  function keepDrafts() {
    for (const cell of document.querySelectorAll('td.I5')) if (!cell.closest('[role="dialog"]')) cell.dataset.gmxKept = '';
  }

  function markOpened() {
    endReplyIntent();
    openedUntil = Date.now() + OPENED_MS;
    keepDrafts();
  }

  // 開いたあとに別の操作 (削除など) をしたら、次に出るスレッドは自分で開いたものとはみなさない
  function forgetOpened() {
    openedUntil = 0;
    reuseKept = false;
    if (intentIsOpen) endReplyIntent();
  }

  // 返信の入力欄を待つのもやめる
  function cancelIntents() {
    forgetOpened();
    endReplyIntent();
  }

  // スレッドを開く操作と、開いたことを取り消す操作を見分ける。返信の検知より先に登録しておく
  const CONTROL = '[role="button"], [role="menuitem"], [role="menu"], [role="link"], [role*="dialog"], button, a, li, td.bq4, td.I5';
  const onControl = (target) => target instanceof Element && !!target.closest(CONTROL);
  let pressedRow = null;
  addEventListener(
    'mousedown',
    (e) => {
      pressedRow = null;
      // press() が送る操作 (ポップアウトのボタン) は、自分の操作ではないので除く
      if (e.button !== 0 || pressing || !onControl(e.target)) return;
      if (isReplyTrigger(e.target)) forgetOpened();
      else cancelIntents();
    },
    true,
  );
  // 行をラベルなどへドラッグしたときは、開いたことにしない
  addEventListener(
    'mouseup',
    (e) => {
      if (pressedRow && !pressing && !pressedRow.contains(e.target)) cancelIntents();
      pressedRow = null;
    },
    true,
  );
  addEventListener(
    'keydown',
    (e) => {
      if (e.isComposing || ['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return;
      // 本文欄からの送信 (Ctrl+Enter) と破棄 (Ctrl+Shift+D) のあとも、次のスレッドへ移ることがある。Esc は作成画面を閉じる
      if (e.key === 'Escape' || ((e.ctrlKey || e.metaKey) && (e.key === 'Enter' || (e.shiftKey && e.key.toLowerCase() === 'd')))) return cancelIntents();
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target;
      if (target instanceof Element && target.closest('input, textarea, select, [contenteditable="true"]')) return;
      const control = onControl(target);
      if ((e.key === 'Enter' || e.key === 'o') && !control) markOpened();
      else if (control && (e.key === 'Enter' || e.key === ' ') && !isReplyTrigger(target)) cancelIntents();
      // 移動のキー (j、n、矢印など) も含む。返信の入力欄は、待っている間に文字を打っても移したいので、やめない
      else if (control || e.key !== ' ') forgetOpened();
    },
    true,
  );

  // 新着のポップアップとデスクトップ通知は、URL を #all/<メッセージ ID> にしてスレッドを開く
  const NOTICE_HASH = /#all\/[0-9a-f]+$/i;
  // 再読み込みや「戻る」で同じ URL を開き直したときは除く
  if (NOTICE_HASH.test(location.href) && performance.getEntriesByType('navigation')[0]?.type === 'navigate') openedUntil = Infinity;
  addEventListener('hashchange', (e) => {
    if (NOTICE_HASH.test(e.newURL)) markOpened();
  });

  function isReplyTrigger(target) {
    const el = target instanceof Element && target.closest('[role="button"], [role="menuitem"], [role="link"], button, .ams');
    // 作成欄の中のボタン (返信の種類など) と、一覧の行 (件名も role="link") は除く
    if (!el || el.closest('[role="dialog"], td.I5, tr.zA')) return false;
    const label = (el.getAttribute('aria-label') || el.getAttribute('data-tooltip') || el.textContent || '').trim();
    return REPLY_LABEL.test(label);
  }

  addEventListener(
    'mousedown',
    (e) => {
      if (e.button === 0 && isReplyTrigger(e.target)) startReplyIntent(REPLY_INTENT_MS);
    },
    true,
  );
  addEventListener(
    'keydown',
    (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      const target = e.target;
      if (target instanceof Element && target.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (e.key === 'Enter' || e.key === ' ') {
        if (isReplyTrigger(target)) startReplyIntent(REPLY_INTENT_MS); // フォーカスした返信ボタンをキーで押した場合
      } else if (!e.shiftKey && ['r', 'a', 'f'].includes(e.key) && shownThread?.isConnected) {
        // Gmail のショートカット (スレッド表示中のみ)。分割表示では URL が変わらないので、件名の有無で見る
        startReplyIntent(REPLY_INTENT_MS);
      }
    },
    true,
  );

  // 一覧の行をクリックしてスレッドを開くとき (チェックボックス・スター・行の操作ボタンは除く)。
  // スレッドの ID の変化を待つより早く、下書きのインライン欄を隠し始められる
  addEventListener(
    'mousedown',
    (e) => {
      const target = e.target;
      if (e.button !== 0 || !(target instanceof Element)) return;
      const row = target.closest('tr.zA');
      if (!row || target.closest('td.oZ-x3, td.apU, td.bq4, [role="checkbox"], [role="button"]')) return;
      if (e.ctrlKey || e.metaKey || e.shiftKey) return; // 選択や別ウィンドウで開く操作
      pressedRow = row;
      markOpened();
      startReplyIntent();
    },
    true,
  );

  // スレッドの件名 (h2.hP) が描き直されたら、スレッドを開いた (開き直した) とみなす。
  // ID ではなく要素で見るのは、同じスレッドを一覧から開き直したときや、読み込みが遅くて
  // 行のクリックから 3 秒以上かかったときも拾うため。× で閉じただけでは件名は描き直されない。
  let shownThread = null;

  const threadId = (h2) => h2?.getAttribute('data-legacy-thread-id') || h2?.textContent || null;

  function watchThread() {
    const h2 = [...document.querySelectorAll('h2.hP')].find((el) => el.offsetParent) || null;
    if (h2 === shownThread) return;
    shownThread = h2;
    root.classList.toggle('gmx-thread', !!h2);
    if (!h2) return;
    if (Date.now() < openedUntil) {
      openedUntil = 0; // 1 回の操作で移すのは、開いたスレッドだけ
      startReplyIntent(); // 保存済みの下書きがあればポップアップへ
    } else if (threadId(h2) !== intentThread) endReplyIntent();
  }

  function popoutReplies() {
    watchThread(); // 別のスレッドに移っていたら、その下書きは移さない
    if (!settings.popoutReply || Date.now() > replyIntentUntil) return;
    for (const btn of document.querySelectorAll('td.I5 .SB[role="button"]')) {
      // 隠れている複製や、処理中のボタンは押さない
      if (!btn.offsetWidth || btn.dataset.gmxPopped || btn.closest('[role="dialog"]')) continue;
      const kept = btn.closest('td.I5[data-gmx-kept]');
      if (kept && !(reuseKept && kept.contains(document.activeElement))) continue;
      btn.dataset.gmxPopped = '1';
      tryPopout(btn, 0);
    }
  }

  // 入力欄が出た直後はボタンがまだ反応しないことがあるので、少し間をおいて数回まで押し直す。
  // それでもインラインのままなら諦めて、隠していたインライン欄を見せる。
  function tryPopout(btn, attempt) {
    // ポップアップに移った (ボタンが消えた、または作成ウィンドウ側に移った)
    if (!btn.isConnected || !btn.offsetWidth || btn.closest('[role="dialog"]')) return endReplyIntent();
    if (attempt >= 4) return endReplyIntent();
    press(btn);
    setTimeout(() => tryPopout(btn, attempt + 1), 120 * (attempt + 1));
  }

  // Gmail のボタンは mousedown / mouseup に反応するので、click() だけでなく一連のマウス操作を送る
  let pressing = false;

  function press(el) {
    pressing = true;
    try {
      for (const type of ['mousedown', 'mouseup', 'click']) {
        el.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, view: window, button: 0 }));
      }
    } finally {
      pressing = false;
    }
  }

  // ---------- 開いているメールの行の目印 (枠を滑らせるアニメーション用) ----------
  // 枠は CSS のアンカー配置で行に追従させる。Gmail は開いている行の印 (.aps) を一度外してから
  // 次の行に付けるため、.aps をそのまま追うとアンカーが一瞬なくなり、枠が滑らずに飛ぶ。
  // そこで最後に開いた行に data-gmx-open を付け、次の行が開くまで残しておく。
  // Gmail は表示していないフォルダの一覧も DOM に残すので、見えている一覧の行だけを対象にする。

  let openRow = null;
  let openRowTimer = 0;

  function markOpenRow() {
    const row = [...document.querySelectorAll('.Nr.Nm > .Nu tr.zA.aps')].find((r) => r.offsetParent);
    if (row) {
      clearTimeout(openRowTimer);
      openRowTimer = 0;
      if (row === openRow) return;
      openRow?.removeAttribute('data-gmx-open');
      row.setAttribute('data-gmx-open', '');
      openRow = row;
    } else if (openRow && !openRowTimer) {
      // 本当にメールを閉じたときだけ、少し待ってから枠を消す
      openRowTimer = setTimeout(() => {
        openRowTimer = 0;
        if (![...document.querySelectorAll('.Nr.Nm > .Nu tr.zA.aps')].some((r) => r.offsetParent)) {
          openRow?.removeAttribute('data-gmx-open');
          openRow = null;
        }
      }, 300);
    }
  }

  // ---------- スレッドの差出人アバター ----------
  // 写真のない差出人は Gmail が人型の既定画像 (profile_mask) を出すので、一覧と同じ頭文字と色にする。
  // 色相は一覧と同じくメールアドレスから決まるので、一覧とスレッドで同じ人は同じ色になる。
  // 後から写真が読み込まれたら (src が変わったら) 目印を外して写真を見せる。

  function scanThreadAvatars() {
    for (const img of document.querySelectorAll('.aCi img.ajn')) {
      const box = img.closest('.aCi');
      const isDefault = settings.uiEnabled && settings.avatars && /profile_mask/.test(img.src);
      if (!isDefault) {
        if (box.dataset.gmxI) {
          delete box.dataset.gmxI;
          box.style.removeProperty('--gmx-h');
        }
        continue;
      }
      const email = img.getAttribute('jid') || '';
      const who = img.closest('[role="listitem"]')?.querySelector(`.gD[email="${CSS.escape(email)}"]`);
      const { initial, hue } = identity(who?.getAttribute('name') || img.dataset.name, email);
      if (box.dataset.gmxI !== initial) box.dataset.gmxI = initial;
      if (box.style.getPropertyValue('--gmx-h') !== hue) box.style.setProperty('--gmx-h', hue);
    }
  }

  // src が変わっただけでは MutationObserver に届かないので、画像の読み込みで知る (load は window までは届かない)
  document.addEventListener(
    'load',
    (e) => {
      if (e.target instanceof Element && e.target.matches('.aCi img.ajn')) scanThreadAvatars();
    },
    true,
  );

  // ---------- メール右上のボタンを 1 段にまとめて固定する ----------
  // Gmail は件名の右 (印刷・別ウィンドウなど .hj) と差出人の行の右 (返信など td.acX) の 2 段にボタンを分けていて、
  // 転送はスレッドの末尾、アーカイブ・削除・スヌーズは一覧の行か「その他」メニューにしかない。そこで最後のメールの差出人の行に
  // 「全員に返信・転送・アーカイブ・削除・スヌーズ」と .hj のボタンの写しを足し、.hj は隠す。行の固定は CSS (position: sticky)。
  // 押すと Gmail 自身のボタンを押すだけなので、返信・転送は自動ポップアップにもそのままつながる。
  // 押す先のボタンが見つからない操作は出さない (全員に返信は宛先が複数のときだけ出る)。
  // 返信や転送を書いている間 (インラインでもポップアップでも)、Gmail は末尾の「転送」などを DOM から外すので、代わりに
  // 差出人の行の「その他」メニューから選ぶ。

  const THREAD_ACTIONS = [
    {
      id: 'replyAll',
      label: t('btnReplyAll'),
      name: named('replyAll'),
      find: (box) => pill(box, named('replyAll')) || (replyAllThread === shownThread ? messageMenu(box) : null),
    },
    { id: 'forward', label: t('btnForward'), name: named('forward'), find: (box) => pill(box, named('forward')) || messageMenu(box) },
    { id: 'archive', label: t('btnArchive'), row: true, tail: true, find: () => rowButton(named('archive')) },
    // 返信の近くにあると押し間違えやすいので、スレッドの末尾には足さない
    { id: 'delete', label: t('btnDelete'), row: true, find: () => (inTrash() ? null : rowButton(named('delete'))) },
    { id: 'snooze', label: t('btnSnooze'), row: true, tail: true, find: () => rowButton(named('snooze')) },
  ];
  const REPLY_BUTTON = named('reply', 'replyAll');
  const MORE = /^(その他|More)/;
  let replyAllThread = null; // 末尾に「全員に返信」が出ていたスレッドの件名

  // 全画面表示のツールバーのボタンは、名前が title にしかない
  const nameOf = (el) => (el.getAttribute('data-tooltip') || el.getAttribute('aria-label') || el.title || '').trim();

  // スレッド末尾の「全員に返信」「転送」(.ams)
  function pill(box, label) {
    return [...box.querySelectorAll('.ams')].find((el) => el.offsetWidth && label.test(el.textContent.trim())) || null;
  }

  // 最後に開いているメールの、差出人の行のボタンの並び
  const actionCell = (box) => [...box.querySelectorAll('td.gH.acX')].filter((el) => el.offsetWidth).pop() || null;

  const hasInline = (box) => [...box.querySelectorAll('td.I5')].some((el) => el.offsetWidth && !el.closest('[role="dialog"]'));

  // 末尾のボタンが出ていないときの、差出人の行の「その他」ボタン
  function messageMenu(box) {
    if ([...box.querySelectorAll('.amn .ams')].some((el) => el.offsetWidth)) return null;
    return [...(actionCell(box)?.querySelectorAll('button') || [])].find((b) => MORE.test(nameOf(b))) || null;
  }

  // 件名の右の Gmail のボタン
  const subjectTools = () =>
    [...(shownThread?.closest('.byY')?.querySelectorAll('.hj button') || [])].filter((b) => nameOf(b) && b.querySelector('svg'));

  function toolbarButton(label) {
    return (
      [...document.querySelectorAll('.G-atb [data-tooltip], .G-atb [aria-label], .G-atb [title]')].find(
        (el) => el.offsetParent && label.test(nameOf(el)),
      ) || null
    );
  }

  // ゴミ箱の中での削除は、完全な削除になるおそれがあるので出さない
  const inTrash = () => /^#(trash\b|(search|advanced-search)\/.*(in(:|%3A)|subset=)trash\b)/i.test(location.hash);

  // アーカイブ・削除・スヌーズの押し先。分割表示では、開いているメールの行にあるボタンを使う。ツールバーの操作は、
  // 一覧でほかのメールにチェックが入っているとそちらに効くので、一覧が見えている間は使わない。
  // 全画面表示では一覧がなく、ツールバーが開いているメールに効く
  function rowButton(label) {
    const rows = [...document.querySelectorAll('tr.zA')].filter((r) => r.offsetParent);
    if (!rows.length) return toolbarButton(label);
    const row = rows.find((r) => r.matches('.aps'));
    return [...(row?.querySelectorAll('li[data-tooltip]') || [])].find((el) => label.test(nameOf(el))) || null;
  }

  const visibleMenus = () => [...document.querySelectorAll('[role="menu"]')].filter((m) => m.offsetParent);

  // Gmail のボタンを押し、開いたメニューを渡す (2 秒待っても開かなければ null)。
  // 初めて開くときは Gmail の読み込みで 0.3 秒ほどかかる
  function openMenu(source, done) {
    const before = new Set(visibleMenus());
    const poll = (attempt) => {
      const menu = visibleMenus().find((m) => !before.has(m));
      if (!menu && attempt < 80) setTimeout(() => poll(attempt + 1), 25);
      else done(menu || null);
    };
    press(source);
    poll(0);
  }

  // Gmail はスヌーズの期間のメニューを押し先の近くに出すので、押したボタンの下 (入りきらなければ上) へ移す
  function placeMenu(menu, btn) {
    const b = btn.getBoundingClientRect();
    const m = menu.getBoundingClientRect();
    menu.style.left = `${Math.max(8, Math.min(b.left, innerWidth - m.width - 8))}px`;
    const below = b.bottom + 4;
    menu.style.top = `${below + m.height + 8 <= innerHeight ? below : Math.max(8, b.top - m.height - 4)}px`;
  }

  // スレッド末尾のボタンを押すと Gmail はスレッドを末尾まで送るので、
  // 作成ウィンドウに移ったら (インラインに残らなかったら) 読んでいた位置に戻す
  function keepScroll(box) {
    if (!settings.popoutReply) return;
    const thread = shownThread;
    let scroller = box;
    while (scroller && !/(auto|scroll)/.test(getComputedStyle(scroller).overflowY)) scroller = scroller.parentElement;
    if (!scroller) return;
    const top = scroller.scrollTop;
    const check = () => {
      if (root.classList.contains('gmx-popping')) return setTimeout(check, 100);
      // 待っている間に別のメールへ移っていたら、そちらの位置は動かさない
      const same = shownThread === thread && thread?.isConnected;
      if (same && !hasInline(box)) scroller.scrollTop = top;
    };
    setTimeout(check, 100);
  }

  // ダブルクリックの 2 回目は無視する。1 回目のアーカイブや削除で次のメールが開いてそれも片付けたり、1 回目で末尾のボタンが外れると、2 回目が「その他」メニューから
  // もう一度転送したり、開きかけのメニューを閉じたりするため
  const REPEAT_MS = 600;
  let lastAction = -REPEAT_MS;

  function runThreadAction(action, btn) {
    if (performance.now() - lastAction < REPEAT_MS) return;
    lastAction = performance.now();
    const box = btn.closest('.iY') || btn.closest('[role="main"]');
    const target = box && action.find(box);
    if (!target) return;
    if (action.row) {
      // 行のボタンは隠れているので、カーソルが乗ったことにしてから押す (スヌーズのメニューの位置が決まらず画面の左上に出るため)。
      // 押した後は、行がカーソルの乗った表示のまま残らないようにする
      target.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, view: window }));
      const leave = () => target.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, view: window, relatedTarget: document.body }));
      if (action.id === 'snooze') {
        openMenu(target, (menu) => {
          leave();
          if (menu) placeMenu(menu, btn);
        });
      } else {
        press(target);
        leave();
      }
      return;
    }
    keepScroll(box);
    if (action.name.test(target.textContent.trim())) press(target);
    else {
      // 「その他」メニュー。項目が見つからなければ、開いたままにして選んでもらう
      openMenu(target, (menu) => {
        const item = [...(menu?.querySelectorAll('[role="menuitem"]') || [])].find((el) => el.offsetWidth && action.name.test(el.textContent.trim()));
        if (item) press(item);
      });
    }
  }

  function threadButton(id, label, iconEl, onclick) {
    return h('button', { type: 'button', 'data-gmx-act': id, title: label, 'aria-label': label, onclick }, iconEl);
  }

  // スレッド末尾の「返信」「転送」の並びにも、アーカイブとスヌーズを足す
  function ensureTailButtons(box) {
    const last = box && [...box.querySelectorAll('.amn .ams')].filter((el) => el.offsetWidth).pop();
    for (const old of document.querySelectorAll('.gmx-tail')) if (!last || old.parentElement !== last.parentElement) old.remove();
    if (!last) return;
    let prev = last;
    for (const action of THREAD_ACTIONS.filter((a) => a.tail)) {
      let btn = last.parentElement.querySelector(`.gmx-tail[data-gmx-act="${action.id}"]`);
      if (!btn) {
        btn = h('button', { type: 'button', class: 'gmx-tail', 'data-gmx-act': action.id, onclick: () => runThreadAction(action, btn) }, gmailIcon(action.id), action.label);
        prev.after(btn);
      }
      prev = btn;
      const hide = !action.find(box);
      if (btn.hidden !== hide) btn.hidden = hide;
    }
  }

  function ensureThreadButtons() {
    const on = settings.uiEnabled && settings.threadButtons;
    const box = (on && shownThread?.closest('.iY')) || null;
    ensureTailButtons(box);
    const cell = box && actionCell(box);
    const reply = cell && [...cell.children].find((el) => [...el.querySelectorAll('button')].some((b) => REPLY_BUTTON.test(nameOf(b))));
    for (const old of document.querySelectorAll('.gmx-tbtns')) if (!reply || old.parentElement !== cell) old.remove();
    root.classList.toggle('gmx-onerow', !!reply);
    if (!reply) return;

    // 翻訳のボタンは後から出ることがあるので、顔ぶれが変わったら作り直す
    const tools = subjectTools();
    const sig = tools.map(nameOf).join('|');
    let group = cell.querySelector('.gmx-tbtns');
    if (group?.dataset.sig !== sig) {
      group?.remove();
      group = h('div', { class: 'gmx-tbtns', 'data-sig': sig });
      // 差出人の行はクリックするとメールが畳まれるので、ボタンの操作を行に伝えない
      for (const type of ['mousedown', 'mouseup', 'click', 'keydown']) group.addEventListener(type, (e) => e.stopPropagation());
      for (const action of THREAD_ACTIONS) {
        const btn = threadButton(action.id, action.label, gmailIcon(action.id), () => runThreadAction(action, btn));
        group.append(btn);
      }
      for (const tool of tools) {
        // Gmail が描き直すと要素が入れ替わるので、押すときに探し直す
        const name = nameOf(tool);
        const run = () => {
          const now = subjectTools().find((b) => nameOf(b) === name);
          if (now) press(now);
        };
        group.append(threadButton('tool', name, tool.querySelector('svg').cloneNode(true), run));
      }
      reply.after(group);
    }
    if (pill(box, named('replyAll'))) replyAllThread = shownThread;
    const nativeReplyAll = [...reply.querySelectorAll('button')].some((b) => named('replyAll').test(nameOf(b)));
    for (const action of THREAD_ACTIONS) {
      const btn = group.querySelector(`[data-gmx-act="${action.id}"]`);
      const hide = !action.find(box) || (action.id === 'replyAll' && nativeReplyAll);
      if (btn.hidden !== hide) btn.hidden = hide;
    }
  }

  // ---------- ヘッダーの「Mailglass for Gmail の設定」ボタン ----------
  // Gmail の設定 (歯車) の左に置く。歯車が見つからないときは何もしない (Gmail の作りが変わっても壊れない)。
  // 見た目を戻す (uiEnabled オフ) ときも設定を開けるよう、ボタンは常に出す。

  const HEADER_LABEL = t('settingsTitle', t('appName'));

  function ensureHeaderButton() {
    if (document.getElementById('gmx-hbtn')) return;
    const gear = document.querySelector('header[role="banner"] a.FH[role="button"]')?.parentElement;
    if (!gear?.parentElement) return;
    const btn = h(
      'button',
      {
        id: 'gmx-hbtn',
        type: 'button',
        class: 'gmx-hbtn',
        'aria-label': HEADER_LABEL,
        title: HEADER_LABEL,
        onclick: () => alive() && chrome.runtime.sendMessage({ type: 'gmx-options' }),
      },
      icon('layout'),
    );
    gear.before(btn);
  }

  addEventListener('hashchange', ensureThreadButtons); // ゴミ箱かどうかは URL で決まる

  function scan() {
    ensureHeaderButton();
    detectTheme();
    scanRows();
    scanThreadAvatars();
    markOpenRow();
    watchThread();
    ensureThreadButtons();
    popoutReplies();
  }

  let scanTimer = 0;
  // head への <style> 追加 (テーマ切り替え) も拾えるよう、文書全体を見る
  // 変化が続いている間も 80ms ごとには見る (変化が途切れるのを待つと、Gmail が読み込み中の間ずっと後回しになる)
  new MutationObserver(() => {
    if (scanTimer) return;
    scanTimer = setTimeout(() => {
      scanTimer = 0;
      scan();
    }, 80);
  }).observe(root, { childList: true, subtree: true });

  // ---------- 左ナビのラベル一覧の開閉 (すっきり表示) ----------
  // ラベル一覧 (.nM の 2 つ目の .yJ) は普段は畳んでおき、見出し「ラベル」(.aAw) のクリックで開閉する。
  // 開閉の状態はブラウザに覚えておく。見出しの「+」(ラベルの作成) は Gmail にそのまま任せる。

  chrome.storage.local.get('labelsOpen', (o) => {
    if (alive()) root.classList.toggle('gmx-labels-open', !!o.labelsOpen);
  });

  addEventListener(
    'click',
    (e) => {
      if (!root.classList.contains('gmx-clean')) return;
      const head = e.target instanceof Element && e.target.closest('.aeN .nM > .aAw');
      if (!head || e.target.closest('[role="button"], button')) return;
      const open = root.classList.toggle('gmx-labels-open');
      if (alive()) chrome.storage.local.set({ labelsOpen: open });
    },
    true,
  );

  // ---------- トースト ----------

  const TOAST_LIFE_MS = 8000;
  const MAX_TOASTS = 4;
  let toastHost = null;

  function showToast(entry) {
    if (!toastHost || !toastHost.isConnected) {
      toastHost = h('div', { class: 'gmx-toasts', role: 'status', 'aria-live': 'polite' });
      document.body.append(toastHost);
    }
    while (toastHost.children.length >= MAX_TOASTS) toastHost.firstElementChild.remove();

    const { initial, hue } = identity(entry.from, entry.email);
    // カーソルやキーボードのフォーカスがある間は残り時間を止める (CSS の残り時間バーも同じ条件で止まる)
    let remaining = TOAST_LIFE_MS;
    let startedAt = Date.now();
    let timer = 0;
    let closed = false;
    const pause = () => {
      if (!timer) return;
      clearTimeout(timer);
      timer = 0;
      remaining -= Date.now() - startedAt;
    };
    const resume = () => {
      if (timer || closed || toast.matches(':hover, :focus-within')) return;
      startedAt = Date.now();
      timer = setTimeout(dismiss, Math.max(0, remaining));
    };
    const open = () => {
      if (closed) return; // 消えかけの間の操作
      if (entry.messageId) location.hash = `#all/${entry.messageId}`;
      dismiss();
    };
    const dismiss = () => {
      closed = true;
      clearTimeout(timer);
      toast.classList.add('gmx-leaving');
      setTimeout(() => toast.remove(), 240);
    };
    const toast = h(
      'div',
      {
        class: 'gmx-toast',
        style: `--gmx-h:${hue};--gmx-life:${TOAST_LIFE_MS}ms`,
        tabindex: '0',
        onclick: open,
        onkeydown: (e) => {
          // 閉じるボタンの上での操作は、そのボタンに任せる
          if (e.target !== toast || (e.key !== 'Enter' && e.key !== ' ')) return;
          e.preventDefault();
          e.stopPropagation(); // Gmail のショートカットに流さない
          open();
        },
        onmouseenter: pause,
        onmouseleave: resume,
        onfocusin: pause,
        onfocusout: resume,
      },
      h('div', { class: 'gmx-avatar', 'aria-hidden': 'true' }, initial),
      h(
        'div',
        { class: 'gmx-toast-body' },
        h('div', { class: 'gmx-toast-from' }, h('b', null, entry.from || t('newMail')), t('newBadge')),
        h('div', { class: 'gmx-toast-title' }, entry.title || t('noSubject')),
        entry.summary ? h('div', { class: 'gmx-toast-summary' }, entry.summary) : null,
      ),
      h(
        'button',
        {
          class: 'gmx-toast-close',
          type: 'button',
          'aria-label': t('close'),
          onclick: (e) => {
            e.stopPropagation();
            dismiss();
          },
        },
        icon('close'),
      ),
      h('div', { class: 'gmx-toast-bar' }),
    );
    toastHost.append(toast);
    resume();
  }

  // ---------- コマンドパレット ----------

  // keys は表示名のほかに当てる検索語。表示の言語によらず、日本語と英語のどちらでも見つかるようにする
  const COMMANDS = [
    { label: t('cmdCompose'), icon: 'pen', keys: 'compose new 作成 新規', run: compose },
    { label: t('cmdInbox'), icon: 'inbox', keys: 'inbox 受信', hash: '#inbox' },
    { label: t('cmdStarred'), icon: 'star', keys: 'starred スター', hash: '#starred' },
    { label: t('cmdSnoozed'), icon: 'clock', keys: 'snoozed スヌーズ', hash: '#snoozed' },
    { label: t('cmdSent'), icon: 'send', keys: 'sent 送信', hash: '#sent' },
    { label: t('cmdDrafts'), icon: 'file', keys: 'drafts 下書き', hash: '#drafts' },
    { label: t('cmdAll'), icon: 'mail', keys: 'all mail すべて', hash: '#all' },
    { label: t('cmdSpam'), icon: 'alert', keys: 'spam 迷惑', hash: '#spam' },
    { label: t('cmdTrash'), icon: 'trash', keys: 'trash bin ゴミ箱', hash: '#trash' },
    { label: t('cmdUnread'), icon: 'mail', keys: 'unread 未読', hash: '#search/is%3Aunread' },
    { label: t('cmdAttachments'), icon: 'clip', keys: 'attachment 添付', hash: '#search/has%3Aattachment' },
    { label: t('cmdGmailSettings'), icon: 'sliders', keys: 'settings 設定', hash: '#settings/general' },
    {
      label: t('cmdExtSettings'),
      icon: 'sliders',
      keys: 'options extension mailglass 拡張 設定',
      run: () => alive() && chrome.runtime.sendMessage({ type: 'gmx-options' }),
    },
  ];

  function compose() {
    const btn = document.querySelector('.T-I.T-I-KE.L3');
    if (btn) press(btn); // Gmail のボタンは click だけでは反応しない
  }

  // 左ナビに出ているユーザーのラベルを拾う
  function labelCommands() {
    const seen = new Set();
    const list = [];
    for (const a of document.querySelectorAll('.aeN a[href*="#label/"]')) {
      const href = a.getAttribute('href');
      const hash = href.slice(href.indexOf('#'));
      const label = a.textContent.trim();
      if (!label || seen.has(hash)) continue;
      seen.add(hash);
      list.push({ label, icon: 'tag', keys: '', hash, hint: t('hintLabel') });
    }
    return list;
  }

  let overlay = null;
  let returnFocus = null;

  function closePalette() {
    if (!overlay) return;
    overlay.remove();
    overlay = null;
    returnFocus?.focus?.();
    returnFocus = null;
  }

  function openPalette() {
    returnFocus = document.activeElement;
    const all = [...COMMANDS, ...labelCommands()];
    let items = [];
    let selected = 0;
    let pointer = ''; // カーソルの位置。一覧が開いたり送られたりしただけで、動いていないカーソルに選択を取られないように覚えておく

    const list = h('div', { class: 'gmx-palette-list', role: 'listbox', id: 'gmx-palette-list' });
    const input = h('input', {
      class: 'gmx-palette-input',
      type: 'text',
      role: 'combobox',
      'aria-expanded': 'true',
      'aria-controls': 'gmx-palette-list',
      'aria-autocomplete': 'list',
      placeholder: t('palettePlaceholder'),
      'aria-label': t('paletteLabel'),
      spellcheck: 'false',
    });

    const run = (item) => {
      closePalette();
      if (item.run) item.run();
      else if (item.hash) location.hash = item.hash;
    };

    const select = (index) => {
      if (!items.length) return input.removeAttribute('aria-activedescendant');
      selected = (index + items.length) % items.length;
      list.querySelectorAll('.gmx-item').forEach((el, i) => {
        el.setAttribute('aria-selected', String(i === selected));
        if (i === selected) {
          el.scrollIntoView({ block: 'nearest' });
          input.setAttribute('aria-activedescendant', el.id);
        }
      });
    };

    const render = () => {
      const words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
      items = all.filter((c) => words.every((w) => `${c.label} ${c.keys}`.toLowerCase().includes(w)));
      if (words.length) {
        items.push({
          label: t('paletteSearchMail', input.value.trim()),
          icon: 'search',
          hash: `#search/${encodeURIComponent(input.value.trim())}`,
          hint: 'Enter',
        });
      }
      list.replaceChildren(
        ...items.map((item, i) =>
          h(
            'div',
            {
              class: 'gmx-item',
              role: 'option',
              id: `gmx-opt-${i}`,
              onclick: () => run(item),
              onmousemove: (e) => {
                const at = `${e.clientX},${e.clientY}`;
                if (pointer && at !== pointer && i !== selected) select(i);
                pointer = at;
              },
            },
            icon(item.icon),
            h('span', { class: 'gmx-item-label' }, item.label),
            item.hint ? h('span', { class: 'gmx-item-hint' }, item.hint) : null,
          ),
        ),
      );
      if (!items.length) list.append(h('div', { class: 'gmx-empty' }, t('paletteEmpty')));
      select(0);
    };

    input.addEventListener('input', render);
    input.addEventListener('keydown', (e) => {
      // 変換中の Enter や矢印は IME が使うので拾わない
      if (e.isComposing) return;
      if (e.key === 'ArrowDown' || (e.key === 'Tab' && !e.shiftKey)) select(selected + 1);
      else if (e.key === 'ArrowUp' || (e.key === 'Tab' && e.shiftKey)) select(selected - 1);
      else if (e.key === 'Enter') items[selected] && run(items[selected]);
      else if (e.key === 'Escape') closePalette();
      else return;
      e.preventDefault();
    });

    const key = (k, text) => h('span', null, h('span', { class: 'gmx-kbd' }, k), text);
    overlay = h(
      'div',
      {
        class: 'gmx-overlay',
        onmousedown: (e) => {
          // 入力欄からフォーカスが外れると、Esc が効かず、キー入力が Gmail のショートカットに流れてしまう
          if (e.target !== input) e.preventDefault();
          if (e.target === overlay) closePalette();
        },
      },
      h(
        'div',
        { class: 'gmx-palette', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('paletteLabel') },
        h('div', { class: 'gmx-palette-head' }, icon('search'), input),
        list,
        h('div', { class: 'gmx-palette-foot' }, key('↑↓', t('keyMove')), key('Enter', t('keySelect')), key('Esc', t('close'))),
      ),
    );
    // Gmail のキーボードショートカットに入力が流れないようにする
    for (const type of ['keydown', 'keypress', 'keyup']) {
      overlay.addEventListener(type, (e) => e.stopPropagation());
    }
    document.body.append(overlay);
    render();
    input.focus();
  }

  function isEditable(el) {
    return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
  }

  function onKeydown(e) {
    if (!alive()) return window.removeEventListener('keydown', onKeydown, true);
    if (!settings.uiEnabled || !settings.palette) return;
    const mod = IS_MAC ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey;
    if (!mod || e.shiftKey || e.altKey || e.key?.toLowerCase() !== 'k') return;
    // 作成画面の Ctrl+K (リンク挿入) など、入力中の操作は Gmail に任せる
    if (!overlay && isEditable(e.target)) return;
    e.preventDefault();
    e.stopPropagation();
    if (overlay) closePalette();
    else openPalette();
  }

  window.addEventListener('keydown', onKeydown, true);

  // ---------- 起動 ----------

  root.style.setProperty('--gmx-kbd', IS_MAC ? '"⌘K"' : '"Ctrl K"');

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg?.type !== 'gmx-new-mail') return false;
    // 別アカウントの新着は出さない。テスト通知はアカウントを問わず出す
    const mine = msg.test || String(msg.account) === account;
    // 見えていないタブに出しても気づけないので、その場合はデスクトップ通知に任せる
    // ページができる前 (document_start の直後) も出せない
    const shown = mine && !!settings.toasts && !!document.body && (msg.test || document.visibilityState === 'visible');
    if (shown) for (const entry of msg.entries || []) showToast(entry);
    sendResponse({ shown });
    return false;
  });

  // 起動直後のちらつきを避けるため、前回の設定とテーマ (このブラウザに控えたもの) を先に当てる。
  // 既定値では当てない (見た目をオフにしている人に一瞬モダン表示が出てしまうため)。
  // 本当の設定 (sync) が届いたらそちらで上書きし、次回のために控えておく。
  let synced = false;

  function applySynced(s) {
    synced = true;
    apply(s);
    if (alive()) chrome.storage.local.set({ gmxSettings: s });
  }

  chrome.storage.local.get(['gmxDark', 'gmxSettings'], (r) => {
    if (dark === null && r.gmxDark != null) setDark(r.gmxDark);
    if (!synced && r.gmxSettings) apply({ ...GMX_DEFAULTS, ...r.gmxSettings });
  });
  chrome.storage.sync.get(GMX_DEFAULTS, applySynced);
  chrome.storage.onChanged.addListener((_changes, area) => {
    if (area === 'sync' && alive()) chrome.storage.sync.get(GMX_DEFAULTS, applySynced);
  });
  reduceMotion.addEventListener('change', () => synced && apply(settings));
})();
