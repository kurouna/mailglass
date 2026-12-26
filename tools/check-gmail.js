/*
 * Mailglass for Gmail: すっきり表示などの CSS が今の Gmail に効いているかを確かめるスクリプト
 * Checks whether Mailglass's hiding rules still match the current Gmail page.
 *
 * 使い方 / Usage:
 *   1. 拡張機能を入れた Chrome で Gmail を開く (確かめたい設定はオンにしておく)
 *      Open Gmail with the extension enabled (turn on the settings you want to check).
 *   2. DevTools のコンソールにこのファイルの中身を貼り付けて実行する
 *      Paste this file into the DevTools console and run it.
 *   3. 結果の表を見る。NG は Gmail 側の作りが変わって効かなくなった可能性がある
 *      Read the table. NG means Gmail's markup probably changed.
 *
 * 状態 / Status:
 *   OK   … 対象が見つかり、意図どおりの見た目になっている / found and styled as intended
 *   NG   … 対象はあるのに効いていない、または隣の部品が見えたまま / present but not hidden, or leftovers visible
 *   SKIP … 設定がオフ、または今の画面に対象がない / setting is off, or nothing to check on this screen
 *
 * スレッドや作成画面の項目は、その画面を開いた状態で実行すると確かめられる。
 * Thread and compose items are checked only while those views are open.
 * このスクリプトはページの表示を変えず、読み取るだけ。 / This script only reads the page.
 */
(() => {
  const root = document.documentElement;

  // name: 項目名 / cls: 必要な設定のクラス / sel: Mailglass が効かせる対象 / probe: Gmail 側の元の部品
  // prop と value: 効いているときの計算値 / slot: ヘッダーの部品なら、ボタンの周り (マーク等) も隠れているか見る
  const ITEMS = [
    { name: 'Side panel / サイドパネル', cls: 'gmx-clean', sel: ".bAw:has([role='complementary'])", probe: "[role='complementary']", prop: 'display', value: 'none' },
    { name: 'Footer / フッター (一覧)', cls: 'gmx-clean', sel: "[role='main'] [role='contentinfo']", probe: "[role='main'] [role='contentinfo']", prop: 'display', value: 'none' },
    { name: 'Footer / フッター (本文側)', cls: 'gmx-clean', sel: '.apa :is(.apc, .apO)', probe: '.apa', prop: 'display', value: 'none' },
    { name: 'Support button / サポート', cls: 'gmx-clean', sel: "header :is([aria-label='サポート'], [aria-label='Support'])", probe: "header :is([aria-label*='サポート'], [aria-label*='Support'])", prop: 'display', value: 'none', slot: true },
    { name: 'Important mark / 重要マーク', cls: 'gmx-clean', sel: 'tr.zA:not(:hover) td.WA', probe: 'tr.zA', prop: 'opacity', value: '0' },
    { name: 'Toolbar / ツールバー', cls: 'gmx-clean', sel: '.G-atb .T-I', probe: '.G-atb', prop: 'opacity', value: '0.72', skipIf: 'gmx-thread' },
    { name: '"Inbox" chip / 受信トレイのラベル', cls: 'gmx-clean', sel: "tr.zA .ar.as:has(> .at:is([title='受信トレイ'], [title='Inbox']))", probe: "tr.zA .at:is([title='受信トレイ'], [title='Inbox'])", prop: 'display', value: 'none' },
    { name: 'Unread counts / 未読数 (受信トレイ以外)', cls: 'gmx-clean', sel: ".aeN .TO:not(:has(a[href$='#inbox'])) .bsU", probe: '.aeN .bsU', prop: 'display', value: 'none' },
    { name: 'Pager / ページ送り', cls: 'gmx-clean', sel: '.Dj', probe: '.Dj', prop: 'fontSize', value: '12px' },
    { name: 'Folded labels / ラベル一覧を畳む', cls: 'gmx-clean', sel: '.aeN .nM > .aAw + .yJ:not(:has(.TO.nZ))', probe: '.aeN .aAw', prop: 'height', value: '0px', skipIf: 'gmx-labels-open' },
    { name: 'Compose AI box / 作成・返信欄の Gemini 欄', cls: 'gmx-clean', sel: ".LUPmie:has(:is([aria-label*='内容を説明'], [aria-label*='変更内容を記述'], [aria-label*='Describe']))", probe: ":is([role='dialog'], td.I5) :is([aria-label*='内容を説明'], [aria-label*='変更内容を記述'], [aria-label*='Describe'])", prop: 'display', value: 'none' },
    { name: 'Gmail logo / ロゴ', cls: 'gmx-hide-logo', sel: "header a[aria-label='Gmail']", probe: "header a[href*='#inbox']", prop: 'display', value: 'none', slot: true },
    { name: 'Google apps / Google アプリ', cls: 'gmx-hide-apps', sel: "header :is(a[aria-label='Google アプリ'], a[aria-label='Google apps'])", probe: "header a[href*='/about/products'], header a[aria-label*='Google アプリ'], header a[aria-label*='Google apps']", prop: 'display', value: 'none', slot: true },
    { name: 'Gemini button / Gemini ボタン', cls: 'gmx-hide-gemini', sel: "header button[aria-label*='Gemini']", probe: "header button[aria-label*='Gemini']", prop: 'display', value: 'none', slot: true },
    // メール右上に 1 段にまとめたボタン。display: none なら、押す先の Gmail のボタンが見つかっていない
    { name: 'Subject tools / 件名の右のボタン (1 段にまとめる)', cls: 'gmx-onerow', sel: '.byY .hj', probe: '.byY .hj', prop: 'display', value: 'none' },
    { name: 'Pinned header / 差出人の行の固定', cls: 'gmx-onerow', sel: ".hx [role='listitem'] .gE.iv.gt", probe: ".hx [role='listitem']", prop: 'position', value: 'sticky' },
    { name: 'Forward button / 右上の転送', cls: 'gmx-onerow', sel: ".gmx-tbtns [data-gmx-act='forward']", probe: '.gmx-tbtns', prop: 'display', value: 'grid' },
    { name: 'Archive button / 右上のアーカイブ', cls: 'gmx-onerow', sel: ".gmx-tbtns [data-gmx-act='archive']", probe: '.gmx-tbtns', prop: 'display', value: 'grid' },
    { name: 'Delete button / 右上の削除 (ゴミ箱では出ない)', cls: 'gmx-onerow', sel: ".gmx-tbtns [data-gmx-act='delete']", probe: '.gmx-tbtns', prop: 'display', value: 'grid' },
    { name: 'Snooze button / 右上のスヌーズ', cls: 'gmx-onerow', sel: ".gmx-tbtns [data-gmx-act='snooze']", probe: '.gmx-tbtns', prop: 'display', value: 'grid' },
    { name: 'Archive and Snooze at the end / 末尾のアーカイブとスヌーズ', cls: 'gmx-thread', sel: '.gmx-tail:not([hidden])', probe: '.gmx-onerow .amn .ams', prop: 'display', value: 'flex' },
  ];

  const CONTROLS = 'button, a, [role="button"]';
  // 画面に何かが描かれている要素か (画像、背景、塗り、文字)。余白だけの枠は数えない
  function painted(el) {
    const r = el.getBoundingClientRect();
    if (!el.getClientRects().length || r.width < 1 || r.height < 1) return false;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || Number(cs.opacity) === 0) return false;
    if (el.matches('svg, img, canvas, video')) return true;
    if (cs.backgroundImage !== 'none' || cs.maskImage !== 'none' || cs.webkitMaskImage !== 'none') return true;
    if (cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent') return true;
    return [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent.trim());
  }

  // 枠の中で、対象の外側に描かれたまま残っている部品 (例: ボタンの隣に描かれた Gemini のマーク)
  function leftovers(target) {
    const slot = slotOf(target);
    return [slot, ...slot.querySelectorAll('*')].filter((e) => !target.contains(e) && !e.contains(target) && painted(e));
  }

  // ボタンを含み、ほかの操作部品を含まないいちばん外側の要素 (ボタンの「枠」)。
  // マークなどがボタンの外に描かれていても、この枠の中に何も描かれていなければ OK とする
  function slotOf(el) {
    let slot = el;
    const own = (e) => e.querySelectorAll(CONTROLS).length + (e.matches(CONTROLS) ? 1 : 0);
    while (slot.parentElement && slot.parentElement !== document.body && own(slot.parentElement) === own(el)) {
      slot = slot.parentElement;
    }
    return slot;
  }

  const rows = ITEMS.map((it) => {
    const row = { item: it.name, status: 'SKIP', detail: '' };
    if (!root.classList.contains(it.cls)) return { ...row, detail: `setting off / 設定がオフ (${it.cls})` };
    if (it.skipIf && root.classList.contains(it.skipIf)) return { ...row, detail: `opened by user / 開いている (${it.skipIf})` };
    const probes = document.querySelectorAll(it.probe);
    const targets = [...document.querySelectorAll(it.sel)];
    if (!probes.length && !targets.length) return { ...row, detail: 'not on this screen / この画面にない' };
    if (!targets.length) return { ...row, status: 'NG', detail: `Gmail part found (${probes.length}) but selector matched 0 / 部品はあるが対象が見つからない` };
    const bad = targets.filter((el) => getComputedStyle(el)[it.prop] !== it.value);
    if (bad.length) {
      return { ...row, status: 'NG', detail: `${bad.length}/${targets.length} not applied / 効いていない (${it.prop}: ${getComputedStyle(bad[0])[it.prop]})` };
    }
    if (it.slot) {
      const left = targets.flatMap(leftovers);
      if (left.length) return { ...row, status: 'NG', detail: 'hidden, but parts around it are still visible / 本体は隠れたが周りの部品が見えている' };
    }
    return { ...row, status: 'OK', detail: `${targets.length} matched / 件` };
  });

  console.table(rows);
  const ng = rows.filter((r) => r.status === 'NG').length;
  console.log(ng ? `Mailglass check: ${ng} NG` : 'Mailglass check: no NG / NG なし');
  return rows;
})();
