# Mailglass for Gmail

[日本語](README.md) | English

[![X](https://img.shields.io/badge/X-elecxzy-black)](https://x.com/elecxzy)

A Chrome extension (Manifest V3) that makes the Gmail web app easier to use and better to look at.

- **Replies and forwards open in a popup**
- **Reply, Forward, Archive, Delete and Snooze are always in view**
- **A modern look and smoother interface throughout**

Gmail itself stays as it is. The extension only layers CSS and a little JavaScript on top, so every Gmail feature keeps working.

**[Get it on the Chrome Web Store](https://chromewebstore.google.com/detail/boampgidndhkemhcoiapkgphkinddhfa)**

![Replies open in a pop-out window instead of inline](docs/screenshot-reply-en.png)

![Reply, Forward, Archive, Delete, Snooze and other buttons always in view at the top right of the message](docs/screenshot-buttons-en.png)

![Three-pane card layout with a new mail popup](docs/screenshot-main-en.png)

![Command palette opened with Ctrl+K](docs/screenshot-palette-en.png)

<sub>All mail and names in the screenshots are dummy data.</sub>

## Features

- **Replies in a popup**: Reply, Reply all and Forward open in a compose window instead of the inline editor. Opening a thread with a saved reply draft also opens the draft in a compose window; when Gmail moves to the next thread by itself, for example after a delete, the draft stays inline (can be turned off).
- **Buttons always in view**: Reply, Forward, Archive, Delete, Snooze, Print and the rest sit in one row at the top right of the message. The row stays in place while you scroll, even in long messages. Reply all also appears when there are several recipients. Delete moves the whole conversation to Trash and is hidden while you are in Trash. Archive and Snooze are also added next to Reply and Forward at the end of the thread (can be turned off).
- **Card layout**: The navigation, the message list and the reading pane float as separate rounded cards on a calm, solid background.
- **Light and dark**: Detects Gmail's theme (light, dark, or a dark image theme) and switches colors to match.
- **Sender avatars**: Each row in the list gets an initial avatar with a color fixed per sender. Hovering over it turns it into a checkbox. In threads, senders without a photo get the same avatar.
- **Easier-to-read list**: Sender, subject and snippet differ in size and weight. Unread mail has a dot on the left and bold text, and the open message is highlighted. Labels are pills, only starred stars are shown, and the hover actions sit together at the top right.
- **Motion**: Selecting a folder slides the highlight to the new item, and the highlight in the message list slides to the next message the same way. Rows appear from the top down, and message bodies fade in.
- **Declutter**: Hides parts you rarely use, such as the side panel and the footer, so you can focus on mail (can be turned off).
- **Command palette**: Press `Ctrl+K` (`⌘K` on Mac) to jump to folders and labels or search mail from the keyboard.
- **New mail notifications**: Checks for unread mail every minute (adjustable) and shows the count on the toolbar icon. While you are looking at Gmail it shows a popup on the page; otherwise it sends a desktop notification. Clicking either opens the message.
- **Accent color**: Pick your own color in the options page.
- **Settings button**: Adds a button to the left of Gmail's gear icon that opens this extension's options.
- **Gmail settings pages**: The General, Labels, Filters and other tabs get pill tabs, cleaner controls and tables with more breathing room.

## Requirements

- Google Chrome 125 or later (the CSS uses anchor positioning)
- Gmail displayed in Japanese or English is recommended
- The extension's own interface (options page, palette, popups and notifications) follows your browser language: Japanese for Japanese, English for everything else

## Installation

Most people should install it from the [Chrome Web Store](https://chromewebstore.google.com/detail/boampgidndhkemhcoiapkgphkinddhfa). Updates arrive automatically.

### From source

1. Download or clone this repository.

   ```sh
   git clone https://github.com/kurouna/mailglass.git
   ```

2. Open `chrome://extensions` in Chrome and turn on Developer mode at the top right.
3. Click "Load unpacked" and select this folder.
4. Reload any open Gmail tabs.

After updating, click the reload button on the extension's card in `chrome://extensions`, then reload Gmail.

### Recommended Gmail settings

- Three panes: Gmail's gear → Reading pane → Right of inbox
- Row height: Gmail's gear → Density

## Options

Click the extension's toolbar icon, or the button to the left of the gear in Gmail's header, to open the options page.

| Option | What it does |
|---|---|
| Restyle Gmail | Turn off to get Gmail's original look back |
| Accent color | Color of buttons and selected items |
| Sender avatars / Command palette | Each can be turned on or off |
| Declutter | Hides the right side panel, storage and terms in the footer, the support button, the Gemini row in compose, the "Inbox" label on every row, unread counts other than the inbox, and the importance markers in the split-pane list. The label list opens and closes from its heading |
| Motion | Slides the folder and message highlights and fades in the list and message bodies. Off when your OS is set to reduce motion |
| Header | Hide the Gmail logo, Google apps and the Gemini button individually (by default only Google apps is hidden) |
| Open replies and forwards in a popup | Turn off to use Gmail's inline editor |
| Keep message buttons in one row at the top | Reply, Forward, Archive, Delete, Snooze, Print and more are always visible and stay in place while you scroll |
| Check for new mail | Unread badge and notifications |
| In-page popups | Shown instead of desktop notifications while you are looking at Gmail |
| Check interval | 1 to 60 minutes |
| Keep desktop notifications until dismissed | Desktop notifications stay until you close them |
| Account numbers | To check several accounts, enter e.g. `0,1` (the N in `/mail/u/N/`) |

## How it works

| File | Role |
|---|---|
| `manifest.json` | Extension definition |
| `modern.css` | The styling. Gmail's own elements are styled only under `html.gmx-on` (plus per-option classes such as `gmx-clean`), and the extension's own elements (popups, palette, header button) use classes and IDs starting with `gmx-` |
| `content.js` | Theme detection, avatars, reply popups, message buttons (top right and end of thread), new mail popups, command palette, header settings button |
| `background.js` | New mail checks (Gmail's Atom feed) and notifications |
| `options.html` / `options.js` | Options page |
| `defaults.js` | Default settings |
| `_locales/` | Interface text, plus the name and summary shown in the store and elsewhere (Japanese and English) |
| `tools/check-gmail.js` | Script that checks whether the hiding rules still work on the current Gmail (not part of the extension) |
| `tests/` | Automated tests (`node --test "tests/*.test.js"`; needs Node.js 22+ and Chrome; not part of the extension) |
| `tools/screenshot/` | Tools for taking screenshots with dummy data (not part of the extension) |

- New mail is read from `https://mail.google.com/mail/u/N/feed/atom` with the browser's existing sign-in cookies. No OAuth, no passwords, and no data is sent anywhere else. See the [privacy policy](PRIVACY.md) for details.
- Permissions: `alarms` (periodic checks), `notifications`, `storage` (settings) and `https://mail.google.com/*` only.

## Notes

- The styling depends on Gmail's class names, so a Gmail update may break parts of the look.
  If a setting stops working, open Gmail, paste the contents of `tools/check-gmail.js` into the DevTools console and run it. It shows OK / NG for each item. Run it with a thread or the compose window open to check those items.
- If you use a Gmail image theme, the background image is replaced by the extension's background.
- Some detection (stars, parts hidden by Declutter, reply buttons and so on) works only when Gmail is displayed in Japanese or English.

## Changelog

- **1.4.1** (2026-12-28): Fixed saved reply drafts popping up when you did not mean to open them, for example after replying and quickly deleting the thread, pressing r / a / f in a thread with a draft, or dragging the open message to a label. Clicking an empty part of the command palette no longer disables Esc or sends your typing to Gmail. Clicking a desktop notification no longer replaces a message you are writing in a separate window or reloads Gmail.
- **1.4.0** (2026-12-26): Added Delete to the buttons at the top right of the message. It moves the whole conversation to Trash and is hidden while you are in Trash. The added buttons now use the same icons as Gmail. Fixed Archive missing when a message is open in the full view.
- **1.3.2** (2026-12-26): Fixed saved reply drafts popping up by themselves when Gmail moved to the next thread after a delete, an archive or a discarded draft. Drafts now open in a popup only when you open the thread yourself.
- **1.3.1** (2026-12-26): Fixed the sender name being cut off by the top right buttons when the message is narrow. The date is now shortened before the name.
- **1.3.0** (2026-12-26): Added Archive to the buttons at the top right of the message and at the end of the thread. Fixed Snooze possibly acting on other checked messages in the split view when the open message was not in the list.
- **1.2.1** (2026-12-26): Fixed replies started with a keyboard shortcut (r / a / f) not opening in a popup in the split view. Forward at the top right no longer disappears while you are writing a reply or forward. Fixed broken button labels in tabs left open across an extension update. The options page now reflects changes made on other devices and disables settings that have no effect. New mail popups can be opened from the keyboard, and the command palette accepts several words separated by spaces. Also fixed several notification issues.
- **1.2.0** (2026-12-26): Reply, Forward, Snooze, Print and the other message buttons now sit in one row at the top right of the message, always visible and pinned while you scroll. Snooze is also added next to Reply and Forward at the end of the thread.
- **1.1.3** (2026-12-20): Closing a reply window with × and then opening another message no longer pops the closed reply up again. Declutter also hides the Gemini box that appears after you start typing a reply.
- **1.1.2** (2026-12-20): Reply pop-out no longer lags or stays inline while Gmail is busy loading. The Gemini prompt box is also hidden in inline replies. When the Gmail logo is hidden, the menu button and the search box line up with the side menu and the message list.
- **1.1.1** (2026-12-20): Fixed "Hide the Gemini button in the header", which left the Gemini mark visible and did not work in English Gmail.
- **1.1.0** (2026-12-20): English support. The options page, command palette, popups and notifications follow your browser language (Japanese or English; English for any other language).
- **1.0.2** (2026-12-20): New icon with the "E" badge shared by the elec series.
- **1.0.1** (2026-12-20): Added locale files so the Chrome Web Store shows the name and summary in Japanese and English.
- **1.0.0** (2026-12-20): First stable release under the name "Mailglass for Gmail".

## Trademarks

Gmail is a trademark of Google LLC. This extension is an unofficial tool and is not affiliated with Google.

## License

[Apache License 2.0](LICENSE)
