# Tech Spec — Passages (MVP)

_Live at https://passages-reader.github.io_

An overview of how the code works: architecture, files, data, and the main flows. For *how passages are chosen*, see [curation-pipeline.md](curation-pipeline.md). For day-to-day updates, see [maintaining.md](maintaining.md).

---

## 1. Architecture at a glance

- **Static site.** Plain HTML, CSS and JavaScript. No framework, no build step, no server. The files in the repository are exactly what the browser runs, which is why edits in github.dev go live directly.
- **Hosting.** GitHub Pages, serving the `main` branch of `passages-reader/passages-reader.github.io`.
- **"Database".** Data files in the repo:
  - CSVs for the catalog and passages (editable in a spreadsheet)
  - one JSON file per book holding the full text
- **User state.** Saves, settings, reading positions and taste profile are kept in the browser's `localStorage`. They are per device and per browser, with no accounts.
- **Personalization.** On-device taste learning (`js/taste.js`) reorders the feed using each passage's classification.
- **Analytics.** GoatCounter, a hosted, cookieless counter, loaded by one script.
- **Offline content tools.** Python scripts in `tools/` build the book JSON files, verify passages, and run the curation pipeline. They are not part of the website.

```
Browser
  index.html  ──► js/feed.js   ──┐
  reader.html ──► js/reader.js ──┤──► js/data.js ──► data/*.csv, data/books/*.json
  library.html ─► js/library.js ┤
                                 ├──► js/storage.js ──► localStorage
                                 ├──► js/taste.js   (feed only: on-device taste learning)
                                 └──► js/analytics.js ──► GoatCounter (external)
```

Scripts are loaded as classic `<script>` tags, in a fixed order, and share globals: `config.js` → `storage.js` → `analytics.js` → `data.js` → (`taste.js`, feed only) → page script.

---

## 2. File map

| Path | Role |
|---|---|
| `index.html` | Feed page structure: top bar, empty `<main id="feed">`, the welcome-card `<template>` (short: wordmark, tagline, one line on how it works, "Swipe up to begin", About and Instagram links), the shared sliding panel (`#sheet`), toast. |
| `reader.html` | Reader page structure: top bar (back, title/chapter, ⓘ About, Contents, Aa), `<main id="reader">`, sliding panel. Loads `shareimage.js` before `reader.js`. |
| `about.html` | The About page: mission, how it works, how passages are chosen, a work count with a link to the library, privacy, roadmap, credits. |
| `library.html` | The library: every work, grouped by form, each opening in the reader. |
| `tonight.html` + `js/tonight.js` | *Built, launching with batch 4 (with the first essays); not in the repo yet.* "The Bradbury Challenge" (moon icon in the feed's top bar): after Ray Bradbury's advice, tonight's short story and poem (and an essay, once `kind` "essay" exists). Picked by the date, the same for everyone all day; finished works skipped while others remain; poems over 1,500 words left out; "Another one" moves to the next pick. Each shows the premise, a taste from one of its passages, and "Read the story/poem", which opens the reader with that passage highlighted. Events: `tonight/open`, `tonight-another/<kind>`, `tonight-read/<book>`. No streaks or counts. |
| `css/style.css` | All styling, in seven sections: theme variables, basics, top bar/buttons, feed cards (incl. welcome card), sliding panel, reader, About page. |
| `js/config.js` | `CONFIG` (app name, default languages/theme, analytics code, data paths) and `LANGUAGE_NAMES`. |
| `js/storage.js` | `Store` object (everything remembered per browser) and `applyTheme()`. |
| `js/analytics.js` | Loads GoatCounter with tidy page paths; defines `track(action, detail)`. |
| `js/data.js` | `parseCSV`, `loadLibrary`, `loadBook`, `parseLocation`, `bookMeta`. |
| `js/taste.js` | `Taste` object: learns per-feature scores from reader actions and picks the next passage. |
| `js/sitting.js` | `Sitting` object: counts passages per sitting (30 minutes away starts a new one), remembers authors met and which works caught interest, for the pause card. |
| `js/daily.js` | `Daily` object: passage of the day (and its calendar), return-visit tracking, home-screen install (Android one-tap event, iPhone/in-app detection). |
| `js/shareimage.js` | `ShareImage.make(p)`: draws a passage as a 1080×1920 PNG on a canvas, in the current theme: wordmark with clay dot, drawn pilcrow, the passage (largest size that fits; poems keep their lines, wrapped lines get a hanging indent), title, author and year, "Read the whole … free" (or "More poems like this, free" when `p.whole` is set) and the site address. |
| `js/editor.js` | Editor mode (`#editor`): Keep / Maybe / Cut / Note bar on each card; in the About panel, "Why this passage" and "About the book" can be edited in place (Edit, Save, Undo edit). Verdicts and edited notes are stored under `reviews`, edited premises under `bookEdits` (per work, so one edit applies to every passage from it). Export gives one CSV: `id, verdict, comment, new_note, new_premise, …`, with edited premises as rows whose id is `book:<work id>`. |
| `js/feed.js` | Builds and runs the feed, the welcome card, the About / Saved / Settings panels, sharing, keyboard. |
| `js/reader.js` | Renders chapters, restores and saves position, highlights the origin passage, Contents and Text panels, and the ⓘ About panel (premise; type, year, translator; "Chapter X of Y · about N left"; the origin passage with a "Go to this passage" link; Share). **Sharing the whole work:** a poem of one section and at most 20 lines (`WHOLE_POEM_LINES`) goes on the picture whole; anything longer gets one picture (the origin passage, or the opening) plus a link to `reader.html?book=<id>` with title, author and reading time. Events: `reader-about`, `share-work-open`, `share-work-image`, `share-work`. |
| `js/elsewhere.js` | "Prefer paper or an e-reader?" for novels, under Start reading in the About panel and in the reader's ⓘ panel. Opens a short list with place tabs (United States · Brasil · UK · Other). The first guess comes from the phone's time zone (no location permission; not the phone's language); a tap switches and is remembered (`elsewherePlace`). Free ebook of our edition first (books.csv `ebook`); then US: Libby, WorldCat, Bookshop.org; UK: Libby, WorldCat, Bookshop.org UK; Brasil: Estante Virtual searched with the Portuguese title (books.csv `title_pt`); Other: WorldCat. Plain links, no affiliate codes. Events: `elsewhere/open/<book>`, `elsewhere/place/<place>`, `elsewhere/<where>/<book>`. |
| `js/library.js` | Builds the library list from `books.csv`, with reading times and Read / Started marks. |
| `data/books.csv` | One row per work. |
| `data/passages.csv` | One row per passage, including its classification. |
| `data/books/<id>.json` | Full text of each work. |
| `fonts/` | The three typefaces: `eb-garamond.woff2` (400–500), `eb-garamond-italic.woff2`, `inter.woff2` (400–500). |
| `manifest.json`, `icons/` | "Add to Home Screen" support. `icons/icon.svg` is the master icon (the drawn pilcrow, cream on clay); `icon-180.png` (iPhone, square), `icon-192.png` and `icon-512.png` (rounded), `icon-maskable-512.png` (Android, full-bleed), `favicon-32.png`, and `share.png` (1200×630 link preview). |
| `tools/build_books.py` | Converts source ebooks → `data/books/*.json`. |
| `tools/check_passages.py` | Verifies every passage matches its book word for word. |
| `tools/apply_reviews.py` | Applies an exported reviews file: verdicts and edited notes to `passages.csv` (cut → hidden, maybe → flagged), edited premises to `books.csv`. |
| `tools/book_stats.py` | Writes each book's word count to `books.csv` (for reading time). |
| `tools/prepare_candidates.py` | Curation step 1: numbered paragraph list of a book's spoiler-safe zone. |
| `tools/review_sheet.py` | Curation: validates candidates → `review.csv`; appends approved rows to `passages.csv`. |
| `docs/` | This spec, the curation pipeline, and the maintenance handbook. |
| `README.md` | What the project is and why. |

---

## 3. Data model

### 3.1 `data/books.csv`
| Column | Meaning |
|---|---|
| `id` | Stable slug; also the JSON filename (`moby-dick` → `data/books/moby-dick.json`). |
| `title`, `author`, `year` | Display metadata. |
| `language` | `en` or `pt`; drives the Settings language filter and the `lang` attribute. |
| `kind` | `novel`, `story` or `poem`; changes labels ("Read the poem", "About the story") and the spoiler-safe zone. |
| `translator` | Optional; shown as "trans. …". |
| `words` | Word count of the full text, filled in by `tools/book_stats.py`; used for reading time. |
| `premise` | Spoiler-free description shown in "About this work". |
| `pace` | Optional honest note on how the work reads ("slow, dense opening…"), shown under "Reading it". |
| `title_pt` | For novels: the usual Brazilian title, used to search for Portuguese translations ("Grandes Esperanças"). |
| `ebook` | For novels: the page of our edition's free ebook (Standard Ebooks, or Project Gutenberg for Portuguese works), used by "Read it elsewhere". |

### 3.2 `data/passages.csv`
| Column | Meaning |
|---|---|
| `id` | Stable slug; used in share URLs (`#p=<id>`), saves, taste learning and analytics. |
| `book` | A `books.csv` id. |
| `location` | `chapter.paragraph`, both counted from 0, into the book JSON. |
| `text` | Exact text from the book. A leading/trailing `…` marks a cut mid-paragraph. Newlines = verse lines. |
| `note` | "Why this passage", spoiler-free. |
| `appeal` | 1–2 of imagery, voice, humor, insight, emotion, tension (`;`-separated). |
| `mood` | One of joyful, tender, melancholy, dark, wry, contemplative. |
| `themes` | 1–3 of love, solitude, ambition, family, childhood, nature, sea, city, death, time-memory, identity, society, faith, art, freedom, morality. |
| `difficulty` | 1 easy to read cold · 2 some period language · 3 demanding. |
| `translation` | Optional; enables the "Show translation" toggle (labelled AI translation). |
| `status` | `keep` / `maybe` / `cut`, set from review (`tools/apply_reviews.py`). `cut` rows are hidden. `maybe` rows are shown, but never among the first three cards or as the passage of the day, and about half as often otherwise. |

### 3.3 `data/calendar.csv`
`date` (MM-DD) · `kind` (`born` / `published` / `season`) · `author` (for `born`, exactly as in books.csv) · `books` (space-separated ids otherwise) · `line` (shown under the label) · `source` (not shown). Loaded with the library; a missing file just means no calendar. 38 dates as of Dec 2026, birthdays only (no death dates), New Style dates for Russian writers, years left out where sources disagree (Hughes, Chopin).

### 3.4 `data/books/<id>.json`
```json
{
  "id": "pride-and-prejudice",
  "chapters": [
    { "title": "Chapter I",
      "paras": [ { "h": "inline html" }, { "h": "…", "v": 1 }, { "s": 1 } ] }
  ]
}
```
- `h`: paragraph text as sanitized inline HTML. Only `<em>`, `<strong>` and `<br>` are allowed.
- `v: 1`: verse (each `<br>` is a line break; rendered with hanging indents).
- `s: 1`: scene break (rendered as ⁂).
- A passage's `location` `3.12` is `chapters[3].paras[12]`. Scene breaks occupy an index too.

Sizes range from about 2 KB (a poem) to about 2 MB (*Anna Karenina*). A book file is only fetched when the reader opens it, never by the feed.

---

## 4. The feed (`index.html` + `js/feed.js`)

### Startup
1. `loadLibrary()` fetches both CSVs in parallel, parses them, drops `cut` rows and rows pointing to unknown books, and attaches `bookInfo` to each passage.
2. `renderFeed()`:
   - builds `remaining`, the passages matching `Store.languages()` and `Store.kinds()`, minus any marked "Not for me". If the filters exclude everything, it falls back to all passages except the "Not for me" ones;
   - if the URL has `#p=<id>`, adds that passage first (share links, "Back" from the reader);
   - on a first visit (`seenWelcome` not set), adds the welcome card from `<template id="welcome-template">`: first in the feed, or second after a shared passage. It's then marked as seen;
   - on the first visit of each day (no `#p=` link), adds the **passage of the day** with a small "Passage of the day" label: chosen by the date from the reader's filtered passages, skipping finished works, so everyone with the same settings sees the same one (`Daily.passageOfTheDay`, remembered under `dailyShown`). If today is in `data/calendar.csv`, it is picked the same way from that writer's or those works' passages, and the calendar line appears under the label ("Emily Dickinson was born on this day in 1830."); `todaysPassage(date)` sets `todaysPassage.line`.
   - **Coming back** (`comeBackBlock`, on the "Done for now" screen and the end card): "Tomorrow's passage arrives at midnight: …" with a spoiler-free hint from `tomorrowHint()` (the birthday if tomorrow is one, else form and year), then `homeScreenOffer()`: inside Instagram/Facebook/TikTok, how to open it in the real browser (plus copy link); on Android, a one-tap button when Chrome has sent `beforeinstallprompt` (caught in daily.js; instructions until it arrives, and the button swaps in if it arrives later); on iPhone, two steps with Safari's Share icon; nothing on computers or when already opened from the home screen. The same offer appears in Settings → On your phone and in the welcome-back tip. There is no service worker: Chrome only sends the one-tap event when it judges the site installable, so some Android visitors will see the written steps instead. On a first visit it comes right after the welcome card;
   - calls `addMore()`, which adds cards in batches of 4, each chosen by `Taste.pickNext()`; when nothing is left, it adds the end card ("Start again");
   - for new visitors (`seenHint` not set), sets up the first-visit tutorial (below).
3. A single IntersectionObserver (60% visible) handles three things:
   - fires `view` once per visit and marks the passage as seen;
   - times how long each card stays on screen (under 1.5 s counts as a skip, over 6 s as a linger, both fed to `Taste.learn`);
   - calls `addMore()` when the reader is within 3 cards of the end.

### Welcome card
One screen, nothing to scroll: the wordmark, the tagline, one line on how it works ("Just tap one to learn about the work and start reading. Save or share the ones you love."), a **Swipe up to begin ↑** button that also scrolls to the first passage (`welcome/begin-button`), and a small line with "More about Passages" and the Instagram handle (`instagram/welcome`). Everything else (what it remembers, that it's an early version, feedback) lives on the About page. "Read the welcome note again" in Settings clears `seenWelcome` and rebuilds the feed.

### First-visit tutorial
One tip at a time, each shown once, until `seenHint` is set (after three passages):
- **First passage:** "Tap the passage for the story behind it / Swipe up for the next ↑" under the text (dropped if it would push a long passage out of view).
- **Second passage:** small labels over the buttons (Save, Share, About) when the card comes on screen; they fade after about 4.5 seconds (`tip/labels`).
- **After the first quick skip** (a card left in under 1.5 s, from the second passage on): a toast, "Went past one? Swipe down to go back ↓" (`tip/back`, remembered under `seenBackTip`).
Never in editor mode.

### Taste learning (`js/taste.js`)
- **Features of a passage:** `appeal:*`, `mood:*`, `theme:*`, `difficulty:*`, `kind:*`, `book:*`, `author:*`.
- **Learning:** `Taste.learn(passage, action)` adds the action's weight to every feature of the passage. Weights: skip −0.5, linger +0.5, translate +0.5, about +1.5, share +2, save +3, start +3, "Not for me" −3. Scores are clamped to ±10 and stored under `taste`.
- **Scoring:** `Taste.score(p)` is the sum of the scores of p's features.
- **Balance of forms (`Taste.pickKind`):** before choosing a passage, the feed picks a form (novel / story / poem) aiming for `MIX` = 50 / 30 / 20 of the cards shown so far. Taste can lean it: each form's share is multiplied by up to ×3 (or down to ×0.3) according to the reader's `kind:*` score.
- **Choosing the next card (`Taste.pickNext`):**
  - avoids the same work twice in a row;
  - leaves out works the reader has finished, except for 15% of picks (`REREAD`), so they come back now and then, less often;
  - prefers passages not seen in earlier visits (stored under `seen`);
  - the first 3 cards (`WARMUP`), 30% of all picks (`EXPLORE`), and every pick when learning is off are random;
  - otherwise it takes the highest score plus a small random jitter.
- **"What caught you?":** after a save (card or panel), a small floating box offers The imagery / The voice / The idea / The feeling / Not sure, with the note "Optional. It tunes your feed and is counted anonymously." An answer adds +2 to `appeal:imagery`, `appeal:voice`, `appeal:insight` or `appeal:emotion` (`Taste.learnFeature`), is stored under `why` so the same passage isn't asked about twice, and fires `why/<passage>/<answer>`. Skipped by ×, by swiping on, or by closing the panel; never shown in editor mode.
- **"Not for me":** `Taste.markNotForMe(p)` stores the id under `notForMe` (the passage is never shown again) and applies the −3 weight to its features.
- **Settings:** an on/off switch (`tasteOn`) and "Reset what it has learned", which clears `taste`, `seen` and `notForMe`.
- **Tested:** with a profile favouring poems, 11 of the first 20 cards were poems, against about 3 with learning off. No two cards from the same work were adjacent, and scrolling to the end showed all 80 passages exactly once.

### Cards
- **Layout:** full-viewport cards in a vertical `scroll-snap` container (`.feed`), one per screen.
- **Text size:** chosen by word count (`size-l` under 35 words, `size-m` under 75, `size-s` otherwise). Verse always uses `size-m`.
- **Verse:** rendered as one `<span class="line">` per line, with a hanging indent. All-caps verse (e.g. a dedication page) is centred.
- **Translation toggle:** swaps text and `lang`, shows the "AI translation" label, and remembers the choice per passage.
- **Footer:** title and author, plus Save, Share and Info buttons. Tapping anywhere on the card opens "About this work".

### Panels (shared `#sheet` component)
- `openSheet(...nodes)` / `closeSheet()`. On phones it slides up from the bottom; at 720 px and wider it's a centred card.
- **About this work:** shows type/year/translator, title, author, "Why this passage", "About the book", and "Reading it" (reading time from `readingTime()` in `data.js`, at about 230 words/minute for prose and 120 for poetry, followed by the book's `pace` note if it has one), then:
  - a **Start reading** button, which becomes **Continue reading** if a saved position exists;
  - a **Save** button;
  - a secondary link, "Already know it? Jump to this passage".
  - a small "Not for me" link: it hides the passage for good, teaches the feed, closes the panel and moves to the next card.
  Both reading links record the origin passage (`Store.setOrigin`) before navigating.
- **Your reading** (open-book icon in the top bar; it starts with **Today's passage**, which brings the passage of the day back as the next card, without reloading or losing your place; it pulses on every save, and the first save says where saves are kept): "Continue reading" lists every work with a saved place, most recent first (`Store.booksInProgress()`), with chapter n of total; below it, saved passages (tapping one scrolls to it). Then "Finished · n" (from `Store.finished()`; finished works are left out of Continue reading), where tapping a work rereads it from page one. Each row has an × to remove it (a work's place is forgotten), with Undo in the toast.
- **Return visits and the home-screen tip:** after the feed loads, `Daily.noteVisit()` records `return/1-day`, `return/within-week` or `return/later` when the last visit (`lastVisit`) was 12+ hours ago, and `open/home-screen` when launched from the home screen. On the first return visit on a phone, a small box ("Welcome back") explains how to add Passages to the home screen, once (`homeTipShown`). Settings shows the same instructions under "On your phone".
- **"Would you come back?":** the first pause card ever ends with a one-tap question (Yes / Maybe / No → `comeback/<answer>`), then "Tell me more?" linking to the feedback form. Asked once (`askedComeBack`).
- **The pause:** every 15 new passages in a sitting (`js/sitting.js`), a pause card is inserted after the current card. It names a few authors met, offers the work that caught the reader most (by saves, opens, shares, lingering) as "Start reading", or "Continue" if already started, plus one other work in progress. "Keep exploring" goes on; "Done for now" removes the cards below, stops adding more and ends the sitting ("Actually, a few more" undoes it). Never shown in editor mode.
- **Remembering your place in the feed:** as each card comes on screen, the address is updated (`history.replaceState`) to `#p=<passage>`. Going back from a book, or reloading, puts that passage first instead of reshuffling.
- **Instagram:** `CONFIG.instagramUrl` / `instagramHandle` in `config.js`. A small "A passage a day on Instagram" line on the "Done for now" screen and the end card, the handle in small grey type at the bottom of the welcome card, "Instagram" in the Settings links, and a line on the About page. Never on passage cards. Empty `instagramUrl` hides them all.
- **Feedback:** "Send feedback" (end card, Settings, welcome card, About page) points to `CONFIG.feedbackUrl` if set, otherwise an email (`feedbackHref()` in `config.js`).
- **Settings:** language checkboxes and "Show me" checkboxes for novels / short stories / poems (the feed re-renders on change), theme swatches, the taste-learning switch and reset, a link to the About page, and "Read the welcome note again".

The wordmark in the top bar also links to the About page.

### Sharing
The share button opens a panel with a preview of the passage as a picture (`js/shareimage.js`) and two buttons. **Share as image** sends the PNG through the phone's share sheet (with the link as the caption), or downloads it on a computer, and fires `share-image/<passage>`. **Share link** works as below.

`navigator.share` where available (phones), with the passage (cut at a whole word past 220 characters) and "Author, Title" as the text; otherwise the URL is copied to the clipboard; as a last resort, a `prompt()` shows it. URL format: `<site>/#p=<passage id>`.

### Keyboard (desktop)
↓ / j / Space / PageDown go to the next card; ↑ / k / PageUp go to the previous one. Enter opens About, Esc closes the panel.

### DOM helper
`el(tag, attrs, ...children)` builds elements. Attributes starting with `on` become event listeners. All passage and note text is inserted as text, never as HTML.

---

## 5. The reader (`reader.html` + `js/reader.js`)

### URL parameters
`reader.html?book=<id>&from=<passage id>&jump=1`
- `book` (required): which work to open. Without it, the reader redirects to the feed.
- `from` (optional): the passage that brought the reader here. If it's missing, the stored origin for that book is used.
- `jump=1` (optional): open directly at that passage.

### Startup
1. Loads the library (for book metadata and the origin passage) and the book JSON in parallel.
2. Resolves `ORIGIN = { ch, p, text }` from the passage's location.
3. Points the Back button to `index.html#p=<origin>`, so the reader returns to the same passage in the feed.
4. Picks where to start:
   - with `jump`, at the origin passage;
   - otherwise at the saved position, if there is one;
   - otherwise at chapter 0.

### Rendering a chapter (`showChapter(index, scrollToPara)`)
- **Analytics:** fires `chapter` (and `last-chapter`) whenever the chapter changes after the first render, whatever triggered it.
- **Title and byline:** a single-chapter work (poem or story) shows the work's title; otherwise the chapter's title. The author byline appears on the first chapter.
- **Paragraphs:** each is rendered as `<p data-i="n">`. Verse lines become `<span class="line">`, and scene breaks become ⁂.
- **Origin passage:** if this chapter contains it, a small label ("The passage that brought you here") goes above it, and `highlightText()` wraps the exact passage text in `<mark>`. The text is located through the paragraph's text nodes, so a match spanning italics or line breaks still works. If the exact text isn't found, the whole paragraph is highlighted instead.
- **Short front matter:** chapters of 12 lines or fewer, each under 90 characters (dedications, epigraphs), are centred.
- **Navigation:** Previous/Next buttons, "The end." with a link back to the feed on the last chapter, and a progress line ("3 of 61").
- **Finishing:** `checkFinished()` runs after each render and on scroll. On the last chapter, once the navigation block is on screen, it fires `finished` (once per page load).
- Titles and names inserted as HTML go through `esc()`. Paragraph HTML is trusted because it was sanitized at build time.

### Position memory
After each scroll pause (300 ms debounce), the reader saves the first paragraph whose bottom is still below the top bar, as `{ ch, p }` under `pos:<book>`. Changing chapter also saves `{ ch, p: 0 }`.

### Panels and settings
- **Contents:** chapter list with the current chapter highlighted; tapping a chapter jumps to it.
- **Text (Aa):** size from 0.8× to 1.6× in steps of 0.1, applied through the CSS variable `--reader-scale`; theme swatches.
- **Keyboard:** ← / → change chapter; Esc closes the panel.
- **ⓘ About this work:** premise; type, year and translator; "Where you are" ("Chapter 3 of 24 · about 6 hours left", counted from the paragraph you're on to the end); the passage that brought you here, with "Go to this passage"; and **Share this book/story/poem**.

### Sharing the whole work
The ⓘ panel's Share button opens a panel like the feed's: a picture preview (`ShareImage.make`), **Share as image** and **Share link**.
- A poem in one section of at most 20 lines (`WHOLE_POEM_LINES`) goes on the picture whole, and the picture says "More poems like this, free".
- Anything longer gets one picture: the passage that brought you here, or else the opening (cut at a whole word near 420 characters), with "Read the whole …, free".
- The link is `reader.html?book=<id>`, opening the work from the beginning; the text that goes with it is "Title, Author. About N minutes to read, free on Passages."

---

## 6. The About page and the library

**`about.html`** is static text in HTML, so it can be edited without touching code. Under "What's in the library", a small inline script fills in the count ("67 works so far: 16 novels, 13 stories and 38 poems") and links to the library page.

**`library.html` + `js/library.js`** list every work from `books.csv`:
- grouped into novels, stories and poems (with a count each), sorted by author;
- each title links to `reader.html?book=<id>`;
- under each title: author, year, translator, language if not English, and reading time;
- works finished or in progress are marked "Read" or "Started";
- the lede shows the current work and passage counts.

**Report a problem:** `problemHref(work, where)` in `config.js` builds an email with the work and place filled in. It appears at the end of every chapter in the reader ("Report a problem with this text") and in the About panel next to "Not for me", and fires `problem/<book>/<chapter>` or `problem/<passage>`.

---

## 7. Browser storage (`js/storage.js`)

Everything goes through `Store.get` / `Store.set`, which serialize to JSON and are wrapped in try/catch. If storage is blocked (some private-browsing modes), the app still works but forgets things.

| Key | Value | Used by |
|---|---|---|
| `saved` | array of passage ids, newest first | feed (Save, Saved panel) |
| `languages` | e.g. `["en","pt"]` | feed filter |
| `kinds` | e.g. `["novel","story","poem"]` | feed filter ("Show me") |
| `notForMe` | passage ids marked "Not for me" | feed filter, taste learning |
| `theme` | `light` / `sepia` / `dark` | all pages (`data-theme` on `<html>`) |
| `fontSize` | number, 0.8–1.6 | reader |
| `tr:<passage>` | boolean, translation shown | feed |
| `pos:<book>` | `{ ch, p, of, t }` (chapter, paragraph, chapter count, time) | reader; "Continue reading" label and list |
| `origin:<book>` | passage id | reader highlight |
| `seenWelcome` | boolean | feed welcome card |
| `seenHint` | boolean | feed hint on the first two passages (set after three passages viewed) |
| `taste` | `{ "theme:love": 2.5, … }` feature scores | taste learning |
| `seen` | passage ids shown in any visit | taste learning (new passages first) |
| `tasteOn` | boolean | taste learning switch |
| `editor` | boolean | editor mode |
| `reviews` | `{ id: { v, c, note, t } }` verdicts, comments and edited "Why this passage" notes | editor mode |
| `bookEdits` | `{ book: { premise, t } }` edited "About the book" texts | editor mode |
| `finished` | `{ book: time }`, works read to the end (set by the reader) | Your reading → Finished; feed shows them less; About panel "Read it again" |
| `dailyShown` | date of the last passage of the day shown | passage of the day |
| `elsewherePlace` | `us` / `br` / `uk` / `other`, once chosen | Read it elsewhere |
| `lastVisit` | time of the last page load | return visits |
| `homeTipShown`, `askedComeBack`, `seenBackTip` | booleans | show the home-screen tip, the come-back question and the swipe-back tip once |
| `why` | `{ passage: answer }` from "What caught you?" | ask once per passage |
| `sitting` | `{ count, seen, authors, works: { book: { score, from } }, last }` | pause card |

**How long it lasts:** it survives reloads, closing the browser and restarting the device. It is lost in private windows, when site data is cleared, and on iOS Safari after about 7 days without a visit; home-screen web apps are exempt from that last one. Each browser and device keeps its own copy, and on iOS the home-screen app and the Safari tab are separate too.

**Swapping in a backend later:** replace the internals of `Store` with API calls, and the rest of the code stays the same. The methods would need to become async, or use a local cache that syncs in the background.

---

## 8. Analytics (`js/analytics.js`)

- Sets `window.goatcounter.path` so page views are tidy: the feed is `/`, the About page is `/about`, and each book is `/reader/<book>`.
- Injects `https://gc.zgo.at/count.js` with `data-goatcounter="https://<CONFIG.analyticsCode>.goatcounter.com/count"`. It is skipped on `localhost` or when the code is empty.
- `track(action, detail)` sends custom events with the path `action/detail`, and silently does nothing if GoatCounter hasn't loaded or is blocked.

| Event | Fired when |
|---|---|
| `welcome/shown` | The welcome card was added for a first-time visitor |
| `welcome/begin-button` | "Swipe up to begin" tapped as a button instead of swiping |
| `tip/labels`, `tip/back` | Tutorial: button labels shown on the second passage; the swipe-back tip shown |
| `view/<passage>` | A card is at least 60% on screen. Counted once per page load. |
| `about/<passage>` | "About this work" opened |
| `start/<book>` | Start/Continue reading tapped |
| `start-from/<passage>` | Same tap, recorded by the passage it came from (books started per passage) |
| `feedback/<where>` | "Send feedback" tapped (`end-card` or `settings`) |
| `jump/<book>` | "Jump to this passage" tapped |
| `save/<passage>` | Passage saved, from the card or the panel (not on unsave) |
| `share/<passage>` | Link shared |
| `share-image/<passage>` | Passage shared as a picture |
| `translate/<passage>` | Translation shown |
| `nope/<passage>` | "Not for me" tapped |
| `problem/<book>/<chapter>` or `problem/<passage>` | "Report a problem" tapped (reader or About panel) |
| `pause/<choice>` | Pause card: `shown`, `start`, `continue`, `keep-exploring`, `done`, `changed-mind` |
| `remove-reading/<book>` | A work removed from Continue reading |
| `daily/<passage>` | The passage of the day was shown |
| `return/<when>` | Someone came back after 12+ hours (`1-day`, `within-week`, `later`) |
| `open/home-screen` | Opened from the home screen |
| `home-tip/shown` | The home-screen tip appeared |
| `comeback/<answer>` | "Would you come back?" answered (`yes`, `maybe`, `no`) |
| `tonight/open`, `tonight-another/<kind>`, `tonight-read/<book>` | Bradbury Challenge page opened; another pick asked for; a pick opened in the reader |
| `elsewhere/open/<book>`, `elsewhere/place/<place>`, `elsewhere/<where>/<book>` | "Prefer paper or an e-reader?" opened; place tab changed (`us`, `br`, `uk`, `other`); a link tapped (`ebook`, `libby`, `worldcat`, `bookshop`, `bookshop-uk`, `estante`) |
| `daily-again/<passage>` | "Today's passage" tapped in Your reading |
| `install/<outcome>/<where>`, `install/installed` | One-tap "Add to home screen" answered (`accepted`/`dismissed`; `done`, `end-card`, `settings`, `welcome-back`); app installed |
| `in-app/<app>/<where>`, `in-app/copied` | "You're reading inside Instagram…" notice shown; link copied from it |
| `instagram/<where>` | Instagram link tapped: `welcome`, `done` ("Done for now" screen), `end-card`, `settings`, `about` |
| `reread/<book>` | "Read it again" (About panel) or a Finished work tapped |
| `why/<passage>/<answer>` | Answer to "What caught you?" after a save (`imagery`, `voice`, `idea`, `feeling`, `not-sure`) |
| `chapter/<book>/<n>` | Reader moved to chapter n by any means: buttons, Contents or arrow keys. The first chapter shown on opening doesn't count. |
| `last-chapter/<book>` | Reader moved to the final chapter |
| `finished/<book>` | The end-of-book navigation scrolled into view on the final chapter (once per page load) |

Key ratios: `start ÷ about` (intrigue → reading), `chapter/…/2 ÷ start` (kept reading), `finished ÷ start` for poems and stories, and per-passage `about ÷ view` (which passages hook people).

Excluding your own visits: open `<site>/#toggle-goatcounter` once per browser. GoatCounter also offers an "Ignore IPs" option under Settings → Tracking.

---

## 9. Styling (`css/style.css`)

- **Themes:** CSS custom properties on `:root` and `[data-theme=…]`: `--paper`, `--paper-2`, `--ink`, `--ink-2`, `--line`, `--accent`, `--accent-ink`, `--highlight`. Every rule uses these variables, so editing a theme changes the whole look.
- **Typography:** EB Garamond for literature, Inter for interface text, served from the site itself (`fonts/`, three WOFF2 files of about 175 KB in all, trimmed to Latin characters, declared with `@font-face` at the top of the stylesheet; no requests to Google). Serif and system fallbacks. The reading measure is 34rem.
- **Layout units:** the feed and cards use `100dvh`, so mobile browser toolbars don't cut cards off. Safe-area insets keep content clear of notches and home indicators.
- **Feed:** `scroll-snap-type: y mandatory` plus `scroll-snap-stop: always` give one card per swipe. Scrollbars are hidden. `hyphens: manual` keeps passages from being hyphenated. The welcome card scrolls internally.
- **Reader:** book-style first-line indents (none after headings or scene breaks), hanging indents for verse, and a `<mark>` highlight with `box-decoration-break: clone` so it wraps cleanly across lines.
- **About page:** the same reading measure and type scale as the reader, with small-caps section labels in the accent colour.

---

## 10. Content tools (offline, `tools/`)

### `build_books.py`
- **Sources:**
  - Standard Ebooks repositories, cloned from GitHub (English; clean XHTML, CC0).
  - Project Gutenberg plain-text files via GITenberg mirrors (Portuguese).
- **Standard Ebooks:**
  - Walks the book's reading order (the `content.opf` spine), skipping title page, imprint, colophon, licence and endnotes.
  - Takes chapter titles from `<hgroup>` or headings. Roman numerals become "Chapter N".
  - Divider pages with no text (e.g. "Book I · Miss Brooke") are prefixed to the chapters that follow them.
  - Within a chapter: `<p>` becomes a paragraph, `<hr>` and sub-headings (like Chekhov's numbered parts) become scene breaks, and text inside poem/verse containers is marked `v`.
  - Footnote references are removed, and invisible word-joiner and soft-hyphen characters are stripped.
  - *Mrs Dalloway*, which has no chapters, is split at its section breaks.
  - Single stories or poems are pulled out of collections (`only={…}`), and Keats's poems are taken by their id within the poetry file.
- **Gutenberg:**
  - Strips the Gutenberg header, footer and licence.
  - Splits chapters with a regular expression on the chapter headings, and splits paragraphs at blank lines.
  - Converts `--` to an em dash and `_x_` to italics.
  - Cuts the printed table of contents at the end.
  - Brás Cubas's "Ao leitor" note and dedication are handled specially.
- **Inline HTML:** sanitized to `em`, `strong` and `br` only.

### `check_passages.py`
For every row, it loads `chapters[ch].paras[p]` and normalizes both sides: tags removed, `<br>` turned into a space, whitespace collapsed, and leading/trailing `…` stripped. It then checks that the passage text is contained in the paragraph, and reports mismatches and word counts. Run it from the repo root with `python3 tools/check_passages.py`.

### Curation pipeline
`prepare_candidates.py` → LLM selection → `review_sheet.py build` → LLM critique → human review → `review_sheet.py apply`. The full process and prompts are in [curation-pipeline.md](curation-pipeline.md).
- **`prepare_candidates.py`** lists paragraphs in the spoiler-safe zone (novels: first 40%, stories: first 75%, poems: all), skipping ones already featured or under 8 / over 400 words.
- **`review_sheet.py build`** drops candidates that fail any check:
  - the text appears word for word at its location
  - the location is inside the safe zone
  - prose is 110 words or fewer, verse 10 lines or fewer
  - the classification uses the controlled vocabulary
  - the passage isn't already featured

  It writes `review.csv`, sorted by the critic's hook score.
- **`review_sheet.py apply`** appends the rows marked `yes`.

### Browser tests (run during development, not stored in the repo)
A headless Chromium script opens every passage at a 375×667 phone size and confirms the card's text isn't cut off. It also opens every passage in the reader with `jump=1` and confirms a `<mark>` highlight appears, checks the taste-learning bias, full feed coverage and welcome-card placement, and reports any page errors.

---

## 11. Known limitations and next technical steps

- **No cross-device sync.** Everything is in `localStorage`. The planned move is to Supabase or Firebase, replacing `Store`.
- **Taste learning is per device** and starts from zero. With a backend, it could follow the reader across devices and learn from everyone's behaviour (collaborative filtering).
- **Classification is used only by taste learning.** The same fields can drive a future discovery/filter page.
- **No offline mode.** There's no service worker. Adding one would allow reading without a connection but adds caching complexity, since visitors can end up seeing stale versions after edits.
- **Large books.** The 2 MB JSON files load in one request. If needed, they could be split per chapter later.
- **UI is English only.** All interface strings are inline in the HTML and JS files. Extracting them is the first step toward a Portuguese UI.
- **Adding books** requires running `build_books.py` with the sources, a step done with Claude for now. Passages can be added by hand in the CSV or through the curation pipeline.
