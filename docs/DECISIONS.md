# Decisions

One line each: what was decided and why. Grouped by area.

## Audit of the old repository (deployment only)

1. Host: Netlify. The old `netlify.toml` published the repo root (`publish = "."`) with no build command, and served functions from `netlify/functions`. No CI workflow existed in the repo; Netlify built on push.
2. Base path: root of the Netlify site; the old app used relative URLs. The old CSP and security headers are kept, extended for the service worker, manifest and fonts.
3. The leaderboard (`netlify/functions/leaderboard.js`, `submit-score.js`, `docs/leaderboard.sql`, needing Supabase) was deleted with the rest. It is in git history at commit `631ffa4` if you build the Supabase version later.
4. New deploy: Netlify runs `npm run build` and publishes `dist/` (see `netlify.toml`). Vite builds with `base: './'` and hash routing, so the same build works on any static host under any base path.

## Design

5. The brief's "Astra" design (dark only, glass, star field, violet and cyan) is replaced by the builtbyjosef design standard, at the user's later instruction: tokens from `tokens.css`, Space Grotesk and JetBrains Mono, flat with 10 px radius, one orange point per view, status as shape + word + colour. The standard is copied to `docs/design/`.
6. Light and dark themes both ship (the standard defines both); the theme follows the OS, with a System/Light/Dark setting. `color-scheme` follows the theme.
7. Space Grotesk has no Greek glyphs, so Inter's Greek subset is registered under the same family name with a Greek `unicode-range`. Physics needs λ, Ω, μ to match the surrounding text.
8. KPI units are ink-muted, not orange, so the one orange point per view stays the primary action.
9. Timer bar colours use the status tokens (ok blue, then warn amber, then bad red), mixed in OKLCH with `color-mix`. In the last 10% it adds stripes and a pulse, so the warning never relies on colour alone.
10. Unsure uses the warn token with a triangle shape; Flag uses ink with a flag shape. Practice feedback is "Correct" (ok, circle) and "Incorrect" (bad, diamond).
11. Selected answers use ink fill with the orange cap (the Tab form), so your choice is the orange point on the question screen.
12. Max content width is the standard's 1200 px. Above 2200 px the whole layout is zoomed 1.25× so 2560 px never looks sparse.
13. "Reduce effects" now turns off motion (draw-in, counters, lifts), because the standard has no glows or star field to disable.
14. The builtbyjosef signature: lockup at 40 px (the standard's minimum) in the top bar and footer, 96 px in About. Files are read from `/brand` at build time; `*-light` files are for light grounds and `*-dark` for dark grounds, as in the standard. A text placeholder renders until files exist.
15. The DMC mark is a Tab (72 × 128, corner 10, orange cap) holding three answer bars, the middle one chosen, in keeping with "everything is a Tab".
16. Icons are inlined Lucide paths (2 px stroke) instead of a dependency.

## Stack

17. TypeScript (strict), Vite 6, Preact 10 (4 KB), `idb` (1 KB) and `fflate` (loaded only for zip import and export). No dependency over 20 KB gzipped ships to the browser.
18. Hash routing (`#/pack/id`): works on any static host and base path with no rewrite rules.
19. The service worker is hand-written (`src/sw-template.js`); a tiny Vite plugin injects the precache list and a content-hash version. vite-plugin-pwa would add a Workbox build step for no gain here.
20. The validator is hand-written for path-based, human messages. The published JSON Schema is checked against valid fixtures in tests with Ajv (dev only), so the two cannot drift silently.
21. Initial JavaScript is about 58 KB gzipped. Library, pack page and the question screen load up front, since they are the practice loop; import, prompt, insights, results and settings are split out and load on demand.

## Pack format

22. The markup is a LaTeX subset (`^{}`, `_{}`, `\frac`, `\sqrt`, `**bold**`) because LLMs already write it fluently. No maths library: KaTeX would add about 280 KB for features MCQs do not need.
23. Paper ids are slugs that the prompt supplies, so re-imports merge by id. Question ids are `<paper id>#<n>`, and a content hash detects identical re-imports and conflicts.
24. Unescaped LaTeX backslashes are repaired only for command names that collide with JSON escapes (`\frac`, `\theta`, `\beta`, `\rho`, `\nu`, `\times`…), so real `\n` line breaks still work.
25. A missing image file becomes a "needs figure" placeholder (warning), not an error, so one missing screenshot never blocks a whole import. A missing whole-question screenshot is an error, because the question would have no content.
26. Answer keys are remembered on the paper (`pendingKey`), so chunks that arrive after the key are keyed on arrival.
27. The wizard requires a time cap for every paper before import, because every timer is clamped to it.
28. Exported packs apply the user's fixes. Re-importing such an export into the same pack is recognised as identical by also hashing "original plus override".
29. SVG is sanitised with an allowlist and then rendered through `<img>`, where it cannot run script or load resources: two independent barriers.

## Session engine

30. Standard paper length = the most common paper question count in the pack; ties go to the longer length. Random and drill sessions use it, or the whole pool if smaller.
31. A session left `active` by a closed tab, crash or refresh becomes `saved` on the next app open, with the remaining time from its last persisted tick (written every 2 s and on `pagehide`). Time while the app was closed is not charged, so a closed tab acts like Save. The logic audit flagged this as a way to pause the clock; it is kept on purpose, because charging closed time would auto-submit a paper the moment a laptop is reopened days later, and this is self-practice. The heartbeat bounds the refund to 2 s per close or refresh, so "never increases" holds within a page's lifetime, not across a close. Recovery is skipped while another tab holds the session lock.
32. A refresh on the session screen restores the session directly; the resume prompt covers every other way of opening the app.
33. Clock changes: remaining time comes from an absolute end timestamp. A backward wall-clock jump of more than 1 s re-anchors using the monotonic clock. A forward jump is charged, because it cannot be told apart from laptop sleep, which must be charged.
34. Auto-submit at time zero is a complete attempt (not partial): unanswered questions count against the paper score, like a real exam. They are not graded individually, so they stay unseen for Random and stay out of the mistakes bank. The brief's partial rule covers manual Submit only. Excluding time-outs from the trend would hide exactly the time pressure the trend should show. Exception: an auto-submit with nothing answered is partial, and every completeness check requires at least one answer.
35. Starting a new session in a pack that has a saved session is blocked until the saved one is resumed, submitted or discarded (one saved session per pack). The random engine also excludes locked questions, and this is tested.
36. Drill time budget: the pack's average budget per question, clamped to 30–180 s per question. Exam-mode drills always have a timer, so "No limit" is not offered for drills.
37. Smart random ships behind its switch, off by default. It uses weighted sampling without replacement inside the lowest tier only (wrong +2, Unsure +1), and has unit tests for both the bias and tier order.
38. Practice mode checks and locks an answer on first click, so "Unsure" cannot be toggled after checking.
39. "Confirm before submitting" off means Finish on the last question submits at once when everything is answered; the End session dialog is unchanged.
40. One active session across tabs uses the Web Locks API; a second tab shows a clear notice. Data changes are broadcast so other tabs refresh.
41. Session writes are serialised and blocked once a session ends, so a late autosave can never overwrite Save or Submit. This race was found by the end-to-end tests.

## Analytics

42. "Paper score" KPI delta follows the brief's worked example: the last-3 mean against the 3-session window one step earlier (10, 9, 8 against 9, 8, 7). Pace uses the same windows.
43. "Sessions done" counts every completed (non-partial) session, drills included; the trend counts only qualifying sessions.
44. Verdict windows: k = min(3, floor(n / 2)), so 4 or 5 sessions compare 2 against 2, and 6 or more compare 3 against 3.
45. Verdict noise with 6+ sessions: the residual SD around an OLS line over the last 10 sessions. This is the empirical session-score variance, detrended so a real trend is not counted as noise. It is floored at half a question.
46. If the 10-session slope disagrees in sign with the window delta, confidence drops one level and the sentence says so.
47. "Flat" is used when |delta| < 0.5 SE; otherwise a Low result reads "Possibly rising/falling, within noise".
48. Projection: latest 3-session mean plus the OLS slope per day, halved and applied to at most 21 days, with an 80% interval. It needs 5 sessions, shows only with an exam date, and can be turned off.
49. Rushed-error baseline excludes drills (different difficulty). Comparisons use paper score fractions times the current paper's N, so papers of different lengths can share a baseline.
50. Dashboards read only session summary rows. Thirds, calibration, answer changes, the slowest-quarter split and the time histogram are precomputed at submit.
51. A paper is "Weak" when its latest complete attempt scored under 60%.
52. Calibration and answer-change analytics use every finished session (more data, same meaning); trend and pace views use qualifying sessions.

## Data

53. The exam date is a global setting, since one student usually has one exam per pack season.
54. Backups: progress tier is JSON; packs and everything tiers are zips with a manifest and a SHA-256 checksum of the data. Restore merges by id and `updatedAt` (question stats by last answer time) and never deletes.
55. Wipe all, and delete pack, need a typed confirmation (ERASE, DELETE).
56. Persistent storage is requested on first open.

## Changes after the logic audit (round 1)

57. Session writes go through `persistOpenSession`, which refuses inside the transaction when the session is gone or finished. A stale tab can therefore never un-submit, double-grade or resurrect a session. The session lock is released only after the screen's final write.
58. "One open session per pack" is enforced in `createSession`, not only in the UI, so paper sessions can never share questions with a saved random session.
59. Every submitted session stores the answer key it was graded with (`detail.key`). Reviews and the rushed-error list grade against that snapshot, so a later "Fix this question" never makes a past result disagree with its stored score. Fixes apply to future sessions only.
60. Restores reject the whole backup if any row fails shape checks (a valid checksum on invalid data means tampering). They apply only the stores the tier declares, clamp timers, verify image bytes against their SHA-256 ids, and keep one open session per pack. A same-id pack keeps the union of both copies' papers.
61. New pack ids carry a short random suffix, so the same title imported on two devices never collides in a backup.
62. A chunk that declares a different `questionCount` than the stored paper is a conflict unless the count is edited in the review table. Imports update the pack inside one transaction.
63. The session screen re-derives the hard cap from the pack on every load, so stored or restored timer data can never exceed it.
64. The clock check compares wall-clock elapsed against monotonic elapsed, so a backward clock change is detected even when it coincides with a long throttled gap.
65. The trend band uses the same noise model as the verdict: residual scatter around the trend line with 6+ sessions.
66. Known limits, kept: verdict windows are 2 vs 2 with 4–5 sessions (the brief's 3-session SE implies overlapping windows that overstate noise). KPIs follow their own definitions and ignore the trend's range filter. "Include partial" affects trend, verdict and KPIs together. Practice mode is untimed and so has no cap. In strict per-question mode, a hidden tab advances at most one question per timer tick until it is visible again.

## Changes after the design and UX reviews (round 1)

67. In an Exam, "Fix this question" hides and locks the answer key (otherwise it leaks the answer and can be used to score a question). Text, figures and reports stay editable; the key is fixed after submitting.
68. End session opens with focus on "Keep going", so two Enter presses can never submit by accident.
69. A failed save (storage full) keeps the session open and says so; Save and Submit never report success they did not achieve.
70. Pasted import JSON and the prompt dialog's fields survive closing the dialog, until an import succeeds.
71. Route changes move focus to the new page's main region; question changes are announced politely ("Question 7 of 40"). Timer announcements stay at 50%, 25%, 10% and 1 minute.
72. Answer options use roving focus: Up/Down move between options, Space/Enter choose, Left/Right stay question navigation (they are the exam's primary keys).
73. Answered cells in the question grid use the inverse fill (3:1 or better in both themes); the current cell has an ink ring.
74. The timer bar mixes colours in sRGB, not OKLCH: OKLCH hue interpolation passed through magenta or green between blue and amber. The bar still drains from the left, as the brief specifies; the low state adds stripes, a pulse and a "Low" word.
75. The service worker never reloads the page on first install; it reloads only after the user accepts an update.
76. Only one orange point on the question screen: the selected answer's cap. Next and Finish are plain buttons there.
77. A wrong selected answer in Practice reverts to the raised surface, so its red border keeps contrast.
78. Toasts show at most three at once, sit at the top on the question screen (never over Previous/Next), and errors stay longer.
79. Recorded session time is capped at the session budget (a sleep past time zero is not time spent).
80. "No limit" is renamed "Full time (N min)", because the cap always applies.
81. Hover lifts are limited to hover-capable pointers; the cap sweep exits with ease-in at 60% duration.
82. At 2200 px and wider the layout still zooms 1.25×. Full-height layouts divide their viewport units by the zoom, so the question screen and modals fit.
83. Known minor design items kept: nested radii of 7 px inside 10 px segmented controls (concentric with the 3 px inset), 14 px text in tabs and tables, and no modal exit animation. Each costs more code than it returns.

## Changes after the logic audit (round 2)

84. Creating a session checks "one open session per pack" inside the same transaction as the write, so two concurrent starts cannot both succeed.
85. The session screen releases its lock one task after unmount, after the Runner's final save is queued and has landed.
86. Restores and imports merge papers at the question level: a newer incoming copy never drops questions stored locally, and pack paper counts are recomputed.
87. Restore validation checks question rows, stat and override keys against their pack and question ids, and sanitises settings to known keys with the right types.
88. Pack ids get a 6-character random suffix and a counter fallback, so ids never collide on this device.
89. A session whose save is refused (submitted or discarded elsewhere) leaves its screen with a message instead of going silent. Deleting a pack is refused while a session runs in another tab. A failing auto-submit is not retried every tick.
90. Random and drill sessions keep the cap fixed at creation; only paper sessions re-clamp to the paper's current cap on resume.
91. Known limits, kept: boot recovery is skipped entirely while any tab runs a session (stale sessions are recovered on the next open). A key fixed after a session does not rewrite that session's question stats or mistakes-bank entries; the next attempt corrects them.

## Changes after the logic audit (round 3) and review round 2

92. One question-level paper merge (`mergePaperCopies`) serves both import commits and restores, in both directions: questions either copy has are kept, and a known answer key is never replaced by null.
93. Restore validation now covers pack paper lists, question shapes and ids (`<paper id>#<n>`), timer fields (finite and positive) and settings ranges; `sanitizeTimer` also treats non-finite values as invalid.
94. At time zero, answering is locked, and any later submit is recorded as auto-submitted.
95. This tab's own session lock never counts as "another tab".
96. Sessions submitted before the key snapshot existed fall back to the current key. No such sessions exist in a released build, so there is no backfill.
97. Import review number fields can be emptied while typing; an empty time cap blocks import with a stated reason.
98. The Insights "Trend" tab is now "History" (activity and recent sessions), since the overview already shows the trend chart. Insights tabs use the segmented control, so two underline navs never stack.
99. The timer bar is the ok colour above half, shades from amber to red down to 10%, then is red with stripes, a pulse and a visible "Low" word (on phones too).
100. Known minor items kept after review round 2: chart data tables (charts have an aria label plus a sentence each), heatmap month labels, and the import error list being readable but not announced item by item (only the count is announced).
101. Restoring progress whose pack is neither on the device nor in the backup skips those rows and says so, rather than creating ghost sessions.
102. Kept after UX round 3: the inverse-filled Next button (the design review asked for it, so there is still one orange point; the grid's answered cells share the fill, but position and label tell them apart). Timer live regions sit in the header and may be hidden while a dialog is open; the clock is visible in the dialog's backdrop and the session never ends while End session is open, except by auto-submit at time zero.
103. Design review round 3 caught a regression that hid every figure (a fit-content well with a percentage image width). Figures now use a fixed well width with a full-width image, and an end-to-end test asserts figures have a real size.
104. Kept after design round 3: no tap-to-zoom on image-only questions (the well is trimmed on phones instead), and the gear stays in the top bar beside the signature at 390 px. Pinch zoom works for scans.

## Several papers and ZIP diagrams (user request after delivery)

105. The prompt dialog supports several papers per prompt. Papers are identified and ids built from the cover code (not file order), and mark schemes are paired by code.
106. Plain-JSON multi-paper output is one paper per code block with a CONTINUE protocol. About 400 questions in one reply would exceed every chat's output limit and invite silently dropped questions; the importer already combines several blocks.
107. ZIP mode is offered, labelled as needing an AI that can run code. Chats without code execution cannot produce real crops, so the dialog says so rather than letting them fake it.
108. ZIP crop default is the whole question, cut between question numbers found in the PDF text. That is the crop least likely to be wrong; "diagram only" is offered for nicer typed text.
109. Diagram mapping is enforced by the importer, not trusted to the prompt: files must be named `images/<paper id>/q<NN>.png`; a name that disagrees with its question is an error, and unused images need confirmation.

## v2 (DMC v2 brief)

110. Work happens on `claude/cool-thompson-v9r32r`, the branch this environment is allowed to push; it plays the role of the brief's `v2` branch. `main` stays deployable and is merged only through a reviewed pull request.
111. Stack kept (Preact, Vite, IndexedDB, hand-written service worker). Added: `pdfjs-dist` (PDF viewing, snips, mark-scheme text; lazy chunk, never in the first load), `@supabase/supabase-js` (auth, Postgres, storage; lazy chunk, loaded only when an account or the Library is used), `@electric-sql/pglite` (dev only: runs the real RLS SQL in unit tests).
112. Existing analytics beyond the brief's list (speed vs score, activity heatmap, question heat, projection) stay: they work, are tested, and removing them is churn. Nothing new is added to that list.
113. Timer bar starts at ink, not the ok blue, and mixes ink to warn to bad in OKLCH. Decision 74's sRGB workaround existed because blue to amber in OKLCH swept through magenta; ink is achromatic, so OKLCH has no hue to sweep from.
114. Papers without a key run in Exam mode and are stored as awaiting a key; Practice needs the key. This supersedes the v1 rule that unkeyed papers could not start.
115. A key attached or corrected (import, Fix this question, key dialog) regrades every finished session that used it. This supersedes decision 59: the brief asks for regrading, and a result that disagrees with the corrected key is the worse failure. Question stats and bank events are rebuilt by replaying graded sessions in end order (`regrade.ts`); a test proves the replay equals the incremental updates.
116. Every key source ends in the same letter grid to confirm: typed string, JSON/TXT file, mark scheme PDF (read from text, never trusted), and "Mark it myself", which pre-fills the grid with the student's own answers so only the wrong ones need changing.
117. Grade boundaries are optional raw-mark minimums per paper (`gradeBoundaries` in the pack format, or the paper dialog). Results show the grade and the marks to the next one for complete paper sessions.
118. Daily 10 schedule: a banked question has a stage; it is due 1, 3, 7, then 14 local calendar days after it was last answered. Each in-bank answer advances the stage, a wrong answer resets it to 0, clearing removes it. Due order: most overdue, then most missed. Size: floor(600 s / typical pace), 3 to 20; typical pace is the median seconds per question of the last 8 complete paper or random sessions, else the pack's time budget.
119. Daily 10 is always Practice (instant feedback) with a 10-minute timer, uses only keyed, viewable questions, never counts toward seen counts, the trend or the rushed baseline, and updates stats and the bank like any graded answer.
120. Daily 10 is per pack: sessions belong to one pack. The home screen lists each pack with questions due; its first Start button is the view's one orange point (Make a pack with AI drops to a plain button while anything is due).
121. Cause tags live on the session summary (`causes`), so the dashboard split reads summary rows only, and syncs with the session.
122. The pdf.js chunk (about 130 kB gzipped plus a 1.3 MB worker) loads only when a PDF is opened. It is precached by the service worker so PDFs work offline; the first install downloads it once.
123. PDFs are stored once by SHA-256 in a `pdfs` store (database version 2) and linked to papers as question paper and mark scheme. Snips are `{ pdfId, page, x, y, w, h }` with fractions of the page, rendered by pdf.js at runtime and cached per page view, so no image is duplicated and a snip survives any screen size.
124. Bare PDF papers go through the same validator, merge and commit as typed packs: the PDF dialog builds a `dmc-pack/1` document with `"bare": true` and an in-memory source. One hostile-input pipeline, not two.
125. A bare paper's questions are individually viewable only when snipped. Unsnipped questions are practised from the PDF page in a full paper session and never enter drills or Daily 10; the paper joins Random only when every question is snipped.
126. Silent mis-transcription guard: when a pack carries its question paper PDF, every number in each typed question is looked up in the PDF text; questions with two or more, and over half, missing are listed in the review step. Cheap, explainable, and it catches the most dangerous errors (values and powers of ten). "View in PDF" on every question with a stored PDF backs it up in practice.
127. Zips are inflated with fflate's streaming `Unzip`, counting real bytes: 2 000 entries, 60 MB per entry, 300 MB total. Entry headers are never trusted. Paths with `..`, a leading slash or a drive letter reject the whole zip.
128. `tools/validate-pack.mjs` bundles the app's own `src/lib/format/check.ts` with esbuild at run time (esbuild is pinned as a dev dependency; happy-dom supplies DOMParser for the SVG sanitiser), so the CLI and the app cannot drift.
129. Pack for friends exports PDFs uncompressed inside the zip (they are already compressed) and refuses packs whose `origin` is the Library. Full backups include PDFs and Library packs, and list the Library packs in the manifest plus a PRIVATE.txt note.
130. File-name parsing is limited to the Cambridge pattern `<code>_<m|s|w><yy>_<qp|ms|…>_<paper>` and a short table of syllabus names; anything else becomes a tidy title. Time cap defaults: 75 min for AS/A Level paper 1x, 45 min for IGCSE papers 1x/2x, else 90 s per question, always editable.
131. Unit tests use Node's Blob (fake-indexeddb clones with structuredClone, which only round-trips Node's Blob); `vite preview` serves the production CSP from `netlify.toml`, so end-to-end tests run under the deployed policy.
132. Result card: 1200 x 675 SVG drawn in code, exported as a 2x PNG with the fonts embedded as data URLs, shared with the Web Share API when files can be shared, downloaded otherwise. Always the light (paper) palette, written as hex because an image cannot read CSS variables. Its one orange point is the lockup's cap. It needs three qualifying sessions and reuses `qualifying()`, so partials, practice, drills and Daily 10 never count. "used only N min" when at most 60% of the time was used.
133. Personal best: complete Exam-mode paper attempts at the same paper, third attempt onward, strictly above every earlier attempt. The moment is a panel whose cap sweeps orange once while the score counts up; "Back to pack" drops to a plain button so the cap stays the only orange. Reduced motion makes both instant.
134. Command palette (Ctrl+K or Cmd+K, plus a search button in the top bar): packs, Insights, Daily 10 per pack, import, prompt, settings, backup. Disabled on the question screen so it never interrupts a timed session.
135. Two tiers (owner's instruction, superseding the brief's school-only sign-in): anyone can use DMC signed out or with a personal account (Google or email link) for sync; the Library alone needs a confirmed `@stjbs.sch.id` email or an allowlisted address. The first-run screen leads with "Sign in with school email", with "Continue without an account" and "Create a personal account" as plain options.
136. Library access is decided only on the server: `is_library_member()` reads the email claim from the signed token, matches it to `auth.users`, requires `email_confirmed_at`, refuses anonymous sign-ins, and checks `library_domains` and `library_allowlist` (owner-editable tables, one place). User metadata is never read; Google's `hd` parameter is a chooser hint only. The app shows locked or unlocked from `library_status()`, the server's own verdict.
137. Proven, not assumed: `tests/unit/rls.test.ts` runs `supabase/schema.sql` in PGlite (real Postgres in-process) with stand-ins for Supabase's auth and storage schemas, and checks each kind of account against sets, stars, reports, storage objects, sync and backups.
138. Files are uploaded before the set row exists (own folder only, quota checked by a security-definer function so the storage policy does not recurse), and the row's trigger refuses a set whose pack file is not in storage. A cancelled post therefore never shows a broken set; per-file progress is saved, so posting resumes after a cancel or a reload.
139. Uploads use XMLHttpRequest against the Storage REST endpoint for progress and cancel; supabase-js has neither. Resume is per file (zip, cover), not per byte: TUS would add a dependency for files that are usually a few megabytes.
140. Files are read only through 60-second signed URLs, created under the same rule as the sets table. Buckets are private with size and type limits.
141. Library downloads import with the fixed pack id `lib-<set id>` and `origin: library`, through the normal guarded import. The same set is the same pack on every device (so synced sessions attach), downloading again updates it, Pack for friends refuses it, and backups list it as private.
142. Backend selection at build time from Vite's `VITE_*` convention: Supabase when `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are set; the in-browser mock (`src/lib/backend/mock.ts`, same rules) in development or with `VITE_BACKEND=mock`; otherwise none, and account features say "not set up". supabase-js loads only on first use. End-to-end Library tests run against a second build with the mock on port 4174.
143. The Library's moderation is deliberately small: report (one per person per set), three distinct reports hide a set, owners delete their own, admins restore or remove any. Owners can edit only name, description and cover; counters and status are server-side (column grants plus a trigger).
144. Site-wide `noindex` (meta tag and `X-Robots-Tag`), and the CSP allows `https://*.supabase.co` for API calls and signed images only.
145. The home screen is now "Packs" in the breadcrumb; "Library" means the school Library at `#/library`.
146. Sync records: pack outlines (title, subject, paper list and counts, origin; never questions or PDFs), finished sessions with details, question stats, snips (with deletion tombstones), fixes and settings (minus device-only backup counters). Open sessions never leave their device; a pulled record never overwrites a local open session. Pack outlines let results from another device attach; the pack page then says the papers are not here and offers the Library or Import.
147. Change tracking is a per-record map of versions the server has (`store|id -> updated_at`), not a time cursor, so records with older timestamps (a restored backup, a clock behind) still sync. Each sync pulls first (applies newer remote copies), pushes what the server lacks in batches of 200, marking each batch as it lands, then pulls again. The pull cursor is the server's `synced_at`, saved after each applied page. An interruption at any point repeats only idempotent work; tests cut a push and a pull mid-way.
148. Newest write wins per record on both sides: the server's `sync_push` replaces only with a newer `updated_at`, the client applies only newer copies. Stats of packs whose sessions changed are rebuilt by replay after a pull, so stats and sessions always agree.
149. Sync runs on app open once signed in, after each submitted session, when the browser comes back online, and on Sync now. It never blocks: state shows quietly next to the account button ("Synced 2 min ago", "Offline, will sync later").
150. Cloud copies of packs are opt-in ("Back up my packs" in Data): one private `packs.zip` per account in the `backups` bucket, excluding Library packs, restored through the normal backup restore.
151. Mistakes notebook (`#/pack/<id>/notebook`) prints as a study sheet: outlines not fills, single column, 11 pt body, the signature at the foot. The `tab-outline` logo file is not in `brand/`; the light lockup stands in, and the outline is picked up automatically once added.
152. Any paper can have its question paper and mark scheme PDFs attached later (paper dialog > PDFs), so typed packs made in an AI chat also get "View in PDF".
153. Per-question times are labelled approximate wherever shown: they count time on screen, including returns to a question.


## Revision-tool upgrade decisions

- Daily 10 is retired. Remove active schedule and creation paths, retain the `daily` session discriminator and old schedule fields solely so historical sessions and backups stay readable. Do not delete old records.
- The mistakes bank remains a simple two-sure-correct-answers list rule; it does not measure or certify topic mastery.
- Keep the established trend calculation as a lightweight description of observed local practice, replacing probability/confidence claims in UI with sample sizes and explicit limitations.
- Keep Preact, Vite, IndexedDB, Supabase and the established design tokens; move static hosting to Pages and proxy private AI requests through an authenticated Worker.

- Account identity selects an isolated IndexedDB name; auth changes invalidate sync immediately and restart the document. The original mixed cache is quarantined for explicit ownership-confirmed recovery. Guest data never uploads automatically.
- Sync uses CAS base tokens and monotonic server revision cursors; local timestamps identify versions rather than order competing devices. Conflict copies remain exportable locally. Session revisions stage as matched summary/detail pairs, and derived statistics never push independently.
- Track finished-session version tokens transactionally in meta to avoid repeated scans/readback of full answer histories. Bulk restore/adoption invalidates the index once. Keep smaller outline/fix/snippet scans until profiling justifies more machinery.
- Keep snapshot content and the latest 100 regrade events for historical reviews. Heavy browser ZIP compression runs in one bundled worker; apply reference filtering before collecting backup assets.
- Use one named SQLite Durable Object for provider reservations, account quotas and concurrency. Shared default 30 RPM remains below the stated 40 RPM; no public provider proxy or browser secret.
- Wrangler is a development/deployment dependency because Worker/Pages builds and deploy commands need an explicit reproducible CLI. No new frontend runtime dependency.
- Extend the incumbent builtbyjosef tokens/components for board and import controls; preserve docs/design/DESIGN.md and existing theme authority. The blank board half is layout only.
- Signed-out visitors get a sign-in welcome dialog once per tab session (sessionStorage), never mid-session or over the resume prompt; automated browsers skip it unless `dmc-force-welcome` is set. With no Supabase build values the top bar says "Sign-in unavailable" instead of hiding the control.


## Phase 2: Cloudflare (full list in decision.md)

- Packs and Library sets came apart for three reasons: no permanent pack identity in exports, posting never linked the local pack, and papers matched by AI-written ids. Fixed with a permanent `setId`, set versions, canonical Cambridge paper keys (`9702_s24_qp_12`) from file names or cover text, and question matching by key + number + content hash (`src/lib/format/identity.ts`).
- One Cloudflare Worker serves the app and `/api/*`; D1 holds data, R2 holds files once by SHA-256, a cron backs up D1 nightly and collects unreferenced files. Supabase, supabase-js and PGlite are removed; the RLS cases are Worker route tests run in workerd.
- Google sign-in only (OAuth code + PKCE in the Worker, JWKS-verified ID token); sessions are hashed, rolling, HttpOnly cookies. Library membership needs the school domain and Google's `hd` claim, or the allowlist, or admin.
- Practice per paper in DMC mode (typed) or PDF mode (printed paper and answer sheet), same grading and stats.
- Visible copy says "paper set"; code and storage keep `pack`.

## Phase 3

- AI import removed entirely (screen, Worker routes, prompt registry, `AiBudget` Durable Object via a `deleted_classes` migration, NVIDIA settings). The hosted model timed out and misread papers; a student's own AI with the pack guide does better. The copy-a-prompt dialog stays (it calls no server).
- Paper identity never depends on anyone typing a key. Order: SHA-256 of the question paper, then a MinHash text fingerprint of the first four pages (64 slots of 5-word shingles, same paper at 0.9 or more estimated Jaccard; 16 LSH bands of 4 slots for lookup), then the Cambridge code from the file name or cover, used only when the stored paper has no fingerprint to disagree. Under 60 shingles (scans, answer sheets) there is no fingerprint: hash only. Fingerprinting runs in the browser; the Worker only compares hex strings.
- PDF metadata (`/Info`, XMP) is not used for identity: browsers and printers rewrite or drop it, while the printed text survives.
- AI-written paper ids are never trusted (no "confirm" step); codes are labels.
- Existing `papers` registry rows are copied into `paper_prints` (no fingerprint) so old links keep working.
- Exam answers clear when the chosen option is picked again; practice answers lock at once. Submit lists unanswered questions with jump buttons; flags are markers and never warn.
- Follow (PDF answer sheet) scrolls only the sheet so the next question is centred; per device, off by default; respects reduced motion.
- Practice right and wrong use light green and red `--practice-*` tokens, always with an icon and the word, because `--status-ok` is blue for colour-blind safety.
- Paper sets gain an optional `description`; editing a set keeps its `setId`. The owner can push name, subject and description to the Library listing (`PATCH /api/sets/<id>` takes `subject`); a downloaded copy is renamed locally only, and updates keep the local name.
- Search is one dialog: a local in-memory index (sets, papers, first 400 characters of each question) plus Library sets and people from D1 FTS5 (`sets_fts`, `users_fts`, kept by triggers) with the same access rules as their pages. Non-members get empty server results, never an error.
- Profiles are school-internal: members see `school` profiles of other members; `private` is owner and admins only; personal and suspended accounts have none. No messages or follower feed (most users are minors). Stats are summary numbers the owner shares, computed on their device; never answers or mistakes. Photos are 512 px WebP, at most 512 KB, in R2 under `avatars/<id>/`, served through the Worker after the visibility check.
- Handles come from the email local part on first use, with a numeric suffix on collision; owners can change them.
- The admin dashboard is a drawer over the Library with tabs. Suspension deletes every session in the same batch and `caller()` ignores suspended accounts, so it is immediate. Per-account quota override (`users.quota_bytes`). Every admin change writes `audit_log` in the same batch; the owner's own edits do not. Client errors are counted per day (`error_daily`); messages stay in Workers logs.
- The Worker test harness splits migrations on `END;` for triggers.
* Build target Chrome 80+ with small runtime shims (src/lib/compat.ts), so old interactive-whiteboard browsers (BenQ EZWrite) can load the app; index.html shows a visible too-old message.
