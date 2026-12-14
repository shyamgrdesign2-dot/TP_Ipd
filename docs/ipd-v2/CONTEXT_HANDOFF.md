# IPD v2 UI: context handoff (09-Dec-2026, end of session)

## UPDATE ~16:50 IST: full v2 run had 2 kit-rule failures (GenRxLoaders bridge, 9999px fallback); fixed + pushed, kit rules 11/11. Other 36 suites passed.

## UPDATE ~16:40 IST
- Pushed: review page grip floats over the pane seam (handle width 0, grip absolute), back arrow in a
  `.backZone` with a divider (like other v2 headers), pane title "Digitized ..." bulk magicpen with no chip,
  icon + text in the AI gradient. JSX babel-checked; NOT visually confirmed (owner's :3000 dev server stopped
  hot-reloading). Check it first.

## UPDATE ~16:20 IST
- Owner: IGNORE the mock-generated form oddities (no units, "Root" section); do NOT change the mock or other
  existing things. Only the table-row display was in scope.
- Pushed: review form table rows (end of v2/handwritten/FormSheetV2.module.css): row number 14px (was 16px),
  cell inputs 14px / 28px min height, muted placeholder. NOT visually confirmed (dev server reload hung).
  Check on /ipd/patient-details/tab-rx/review (Digitize a stylus Progress note).

## UPDATE ~16:00 IST: PUSHED to PR 4480
- aac0d0a37 Digitize CTA AI gradient. ebdea0c34 review page: legacy GenRxLoaders (no ::before stroke),
  edge-to-edge grey written pane, violet author strip, white pane header with linear magicpen, back icon
  arrow-left3 (family arrow, linear), legacy six-dot grip (24x42 tokens). Owner said push without waiting.
- Tests on these last edits were still running (local) when pushed; the prtree IPD build too. Re-run v2 tests.
- Still open: review form field rendering (Plan table, vitals units), optional stroke reduction, dev message
  (already given to owner). Form section icons stay bulk (kit house style for section chips).

## IN PROGRESS (09-Dec-2026, ~15:15 IST): owner's latest asks, in order. Read this before anything else.
State: PR #4480 (feat/ipd-v2-tesseract-ui-dev -> ipd-dev) is open. The PR worktree is
/private/tmp/claude-501/s/859730548256/scratchpad/prtree (branch checked out there). To push a change: make it
in the local repo, copy the same file(s) into prtree, commit there, `git push`. Ask nothing more: the owner
said "push it to the same PR as fast as possible". NEVER copy mock/local files into prtree.
The :3000 dev server (owner's own process) stopped responding at ~15:10; check `curl localhost:3000`.

1. Digitize CTA = AI CTA (DONE, PUSHED to PR as aac0d0a37; NOT yet browser-checked):
   end of `src/pages/ipd/v2/handwritten/TabRxEntryCardV2.module.css` ("Digitize is an AI CTA"): surface bg +
   ::before `--tesseract-gradient-ai-hero` at 0.12 opacity (0.2 hover), icon and label filled with the gradient
   (background-clip text). Copy this CSS file into prtree and push.
2. "Digitize doesn't open the sidebar": the click DOES go to /ipd/patient-details/tab-rx/review (TabRxReviewV2).
   The "Reading handwriting" panel (DigitizeProgressV2) never showed because the local mock answered instantly.
   Fixed LOCALLY ONLY: `src/pages/ipd/mock/ipdMockInterceptor.js` DIGITIZE_MS = 8000 (not for the PR).
3. Review page (`v2/handwritten/TabRxReviewV2.jsx` + `.module.css`, controller `tabRx/useIpdTabRxReviewController.js`):
   DONE LOCALLY (not yet browser-checked, not pushed) at ~15:35: GenRXLoaders (legacy, unchanged) replaces
   DigitizeProgressV2 in the right pane (`styles.loading`, form[data-loading] padding 0); left pane padding 0 +
   slate-100 bg; author strip violet-50 with violet-100 top border; scan sweep violet; back icon "arrow-left".
   Appended at end of TabRxReviewV2.module.css; JSX in TabRxReviewV2.jsx. Remaining: e (form fields/units),
   f (strokes), browser check, tests, push. Own dev server started on :3001 (preview "ipd"); :3000 is hung.
   a. Left written pane: remove the padding around the page, grey background, canvas covers the pane edge to edge.
   b. While digitizing: show the OLD/legacy loading animation (legacy GenRXLoaders, isSnapRx mode, used by
      legacy IpdTabRxReview) covering the whole canvas/left pane. Do not change the loader itself.
   c. Bottom "By: <doctor> | Consultant | date" footer: subtle pink/violet tint.
   d. Back arrow in the review header: linear back-arrow icon (owner said "that's okay", low priority).
   e. Right "Digitized Progress Note" form: owner says inner components look broken (e.g. Plan table "Name"
      input rows; vitals without units). Don't restyle fonts; make sure every field type renders and works
      (inputs, tables, units suffix on vitals) like the legacy form. Units may simply be missing in mock
      values; check the schema renders the unit suffix.
   f. Optional: too many strokes on the right (pane border, card borders, input borders). Use background tones
      instead (e.g. pane slate-50, cards white without border, inputs keep border). Skip if risky.
4. Short message for the frontend developer (owner asked; draft and show it, don't send):
   Bug 1: while a stylus note is digitizing, the doctor must be able to start digitizing and go back; the
   digitization should finish in the background (today the doctor waits on the loader).
   Bug 2: remove the 24-hour edit restriction for stylus entries (`tabRxEntryGate` in
   `progressNotes/progressNotesView/progressNotesViewHelpers.js`, PROGRESS_EDIT_WINDOW_REASON); doctors can
   edit stylus entries any time.
5. After 3: run v2 tests (`CI=true node scripts/test.js --runInBand --watchAll=false --testTimeout=60000 src/pages/ipd/v2`,
   ~7 min), copy changed v2 files into prtree, commit "fix(ipd-v2): ..." with the Co-Authored-By line, push.
   Update PR_4480_OVERVIEW.md if needed.

## PR RAISED (09-Dec-2026, ~14:40 IST): read this first
- PR: https://github.com/DHSPL-Tatvacare/Pm-Doctor-Portal/pull/4480
  (branch `feat/ipd-v2-tesseract-ui-dev` into `ipd-dev`). One commit `5c5a9cb8d`, 662 files.
  GitHub shows it mergeable with no conflicts. No CI runs on it (no Actions for this branch; CodeRabbit skipped).
  The owner declined Auto-fix, so nothing is watching it.
- Target choice: main `uat`, `preprod` and `prod` have NO IPD module. IPD UAT is `ipd-dev` (deploy workflow
  `pm-doctor-portal-ipd`, REACT_APP_ENV=ipd). IPD pre-prod/prod is `ipd-prod` (zy and prod workflows).
  On `ipd-prod` the patch has no text conflicts, but 11 changed files exist only on ipd-dev (NeoCaptures,
  ResearchDashboard, DischargePlanned, GenxLabResults, MedicationReadonlyTable, Discharge lookup/version
  files). They arrive with the normal ipd-dev to ipd-prod promotion.
- How it was built: a temporary worktree from `origin/ipd-dev` at
  /private/tmp/claude-501/s/859730548256/scratchpad/prtree, with the local working-tree diff applied minus
  the exclusions below. The local branch `codex/ui-enhancement` is UNCHANGED and still uncommitted.
  Remove the worktree when no longer needed: `git worktree remove <path>`.
- Left out of the PR (owner: no mock or local-only things):
  `src/pages/ipd/mock/**`, `public/ipd-mock/**`, the dev-only mock loader in `src/api/services/axiosService.js`,
  `docs/**`, `.claude/`, `.impeccable/`, `context.md`, `VOICERX-PR4169-ISSUES.md`, and the MoEngage guard
  in `src/common/Header.js` (not IPD work).
- Verified on the PR tree: v2 tests 599 of 599 passed (Jest still exited with code 1 after reporting all
  passed; not yet investigated). `REACT_APP_ENV=ipd npm run build` passed with warnings only.
- Included last-minute owner changes (also in the local branch):
  * Stylus entry cards: "View more" removed; long Digital notes scroll vertically inside the card, never
    sideways (`handwritten/TabRxEntryCardV2.jsx` + end of `.module.css`). OT typed notes keep their legacy
    "View more" (parity).
  * Discharge banner status tag ("Draft" etc.): neutral translucent-white tonal on the dark banner
    (end of `shell/DischargeHeaderSlotV2.module.css`).
- Before merge (in the PR body): create the GrowthBook feature `ipd-tesseract-ui`, default off. `?ipdUi=v2`
  switches any user to v2 in any environment; the owner hasn't decided whether to limit it to dev/UAT.
- Reviewer/agent overview: `docs/ipd-v2/PR_4480_OVERVIEW.md` (local only, not in the PR). The owner was
  given a short message for the team announcing the PR.
- Further changes for this PR: make them in the local branch, then carry the same edits into the PR
  branch (prtree worktree or a fresh checkout of `feat/ipd-v2-tesseract-ui-dev`). Ask before every push.
  Never push mock or local files.

## LATEST (read first): state at hand-off, 09-Dec-2026 late
- Prod build with every change up to the scroll-shadow / tonal-tag work: exit 0 (scratchpad builds/prod2).
  The written-canvas edge-to-edge and 16/18 padding edits came after it (CSS only).
- v2 tests: one run showed 1 failure, an immediate re-run showed none (flaky, likely timing). Re-run
  `CI=true node scripts/test.js --runInBand --watchAll=false --testTimeout=60000 src/pages/ipd/v2` and,
  if a test fails, read its name before changing anything.
- Last edits, all in `src/pages/ipd/v2/handwritten/TabRxEntryCardV2.module.css` (end of file), verified in the browser:
  * Written canvas inside a card covers the whole card body: card body + .body padding 0, viewer radius 0.
  * Digital filled card scroller padding 16px / 18px (was 24 / 28; owner said too roomy).
  * Earlier the same session: scroll shadows, edge-to-edge scroll, tonal tags (see sections below).

## DONE + VERIFIED in browser: page-count tag on canvases (tonal slate-200; card canvas bottom-centre, Admission Assessment bottom-right)
- Implemented: `WrittenViewV2.module.css` span.pageNo = slate-200 tonal, no border, slate-700 text, bottom-centre;
  `data-v2-page-no` on the span; `TabRxEntryCardV2.module.css` `.bare [data-v2-page-no]` = bottom-right (Admission
  Assessment). v2 tests 599/599. The :3001 dev server had stopped, so check it in the browser after restarting.
- Original brief:
- `WrittenViewV2` (`src/pages/ipd/v2/handwritten/WrittenViewV2.jsx` / `.module.css`, class `.pageNo`, text "1 of 1").
- In cards with a canvas: make the tag TONAL (e.g. slate-100/200 bg or violet-100 + violet-700 text, no white or
  outline) and place it CENTRE-BOTTOM of the viewer.
- Admission Assessment only (bare/fill-page written view, `TabRxEntryCardV2` `.bare`): it was top-aligned; owner
  allows bottom-left or bottom-right there, also tonal. Suggested: bottom-right there, bottom-centre elsewhere.
- Check that the bottom tag doesn't overlap the expand button (top-right `.float`) or the page.

## Other open items
- Patient self-registration form: owner wants it redesigned for mobile (one step per screen, compact progress
  "Step 2 of 5", sticky Back/Next bar, numeric keypads). Not in this repo or ~/Documents/work-tp; ask the owner
  where it lives.
- PR go-ahead: builds UAT / IPD(PR) / prod passed; Zydus is runtime (GenX) and follows legacy rules. Ask which
  branch before any commit; never push without asking.

Previous handoff kept as CONTEXT_HANDOFF_prev.md (same folder).

Repo: /Users/shyamsundar/Documents/work-tp/Pm-Doctor-Portal, branch `codex/ui-enhancement`. NOTHING committed.
v2 UI = `src/pages/ipd/v2` behind `?ipdUi=v2` (persisted; visiting `?ipdUi=legacy` saves legacy mode, revisit with `?ipdUi=v2`).
Dev server :3001 (browser pane tab-1). Login via authToken param (memory `local-dev-auth-token.md`, localhost only).

## Standing owner rules
- Never commit/push without asking (ask which branch); never push to a personal remote.
- No backend/payload changes; never add/remove options. Tokens only (v2KitRules test blocks hex/rgb and odd px).
- Don't touch: Doctor Agent panel, IPD sidebar, existing `IPDNavBar.jsx` edits, ToolbarActions, Toolbar.js, CanvasEngine.js.
- Discharge preview = exact legacy (Day-wise section is the only allowed v2 exception). Legacy drawers stay as is; no unscoped selectors.
- Copy: no em dashes; labels end with a colon.
- Owner said IGNORE the Cross Referral "Morning card / UAT header" comment (that header matches legacy HEAD anyway).

## Status of checks (end of session)
- v2 unit tests: 37 suites / 599 pass. Whole IPD: all pass except `nhcx/__tests__/nhcxClaimDates.test.js`
  (fails before these changes too; file not modified on this branch; looks date-dependent).
- Production builds into the scratchpad builds/<env>: REACT_APP_ENV=uat OK (249s), ipd OK (587s), prod OK (236s).
  They started before the last edits (rail width cap, rAF batching, toolbar hook, margin rule):
  re-run one prod build before the PR.
- Smoke (`docs/ipd-v2/smoke.browser.js`, copy to public/__ipd-v2-smoke.js, then delete): Demo Stylus 46/46;
  Demo Typed 43/45, and the 2 failures were timing (the Cross Referral hero filter and Lab Results were fine
  when rechecked by hand). The public copy is deleted.
- Zydus/MAHE = GenX hospitals, checked at runtime by `isGenxIntegratedIpdHospital()`, not a separate build.
  The v2 OT editor and the v2 stylus OT row follow the legacy single-procedure / GenX surgeon rules.
  Not run against a real GenX account.
- Row sizer: 4.6ms for 13 cards / 1,671 elements; runs only on Written/Digital switch, content change or resize.

## Done this session
- Autofill = UAT chip (violet gradient, gradient text, copy icon, full title); part headings 14 medium slate-700.
- Lab Results Load more: violet tonal + arrow-down4 chevron (verified).
- OT stylus surgery row (`TabRxEditorV2.jsx` + `.otRow` CSS): 5 fields, caption on top, 28px controls (36 on touch),
  row 54px, horizontal scroll when narrow; multi-select chips stay on one line with a fade.
- Stylus Back button: `tabRx/useIpdTabRxEditorController.js` `leaveWithoutSaving` also leaves when the guard pop
  remounted the editor (`editorPathRef`). The user's exact "nothing happens" was not reproduced.
- OT "Required to save" line removed (legacy also just disables Save).
- Dropdown clear x: next to the chevron, shown on hover/focus (always on touch), `kit/form/form.module.css`.
- Cross Referral rail (`CrossrefEditorPage.jsx`): lists only sections that drew content; request form = no rail.
- Toolbar date filters (`components/DateRangeFilter.js` data-ipd-filter-kind="date" + `presentation/IpdFilters.module.scss`):
  input-box look (white, hairline); choice filters stay tonal.
- Header avatar tile slate-300, medium weight (`presentation/IpdHeader.module.scss`).
- Section sub-tags (Vitals etc.): white pill + slate-200 hairline (`kit/PreviewBits.module.css`).
- Admission Assessment Written viewer fills the white shell via `--hw-fill-h` (`TabRxEntryCardV2`), verified.
- Rail cards: `kit/CardRail.jsx` sets `--v2-rail-h` per row = tallest TEXT card (Digital/typed), floor 320, ceiling
  `--v2-record-h` 520px; Written cards fit inside; switching keeps the height. Width capped at 600px when a row has
  2+ cards. Card body padding 14px. `data-rail-more` marks the View more row.
- Split CTA divider: slate-400, 24px (`EntryModeButtonV2.module.css`).
- OT written-card footer: procedure/date/time removed (`OtNotesPreviewV2.jsx`).
- Stylus header: Letterhead always an icon (no one-item "Page options").
- Pen toolbar: `useEditorOrientation.js` rewritten. Never re-docks or flips; only nudges back on-screen after a
  resize (`keepOnScreen`). Tests updated.

## Done after the first handoff (09-Dec-2026, later)
- Scroll shadows (CSS only, background-attachment local/scroll covers): rail card bodies (`kit/CardRail.module.css`,
  replaced the bottom mask; bottom padding now 14px) and TabRx Digital scrollers (`TabRxEntryCardV2.module.css`).
- Edge-to-edge scroll in filled TabRx cards: the card body padding moved inside the scroller (24px / 28px), so values
  scroll to the header and footer and the shadows sit on those edges. Verified in the browser.
- Tags tonal everywhere: InfoStrip card role badge = violet-100, no outline; section sub-tags = slate-100 tonal
  (slate-200 on tinted section cards). No white+outline tags left in v2 CSS.
- Verified in the browser: canvas bottom band only with a horizontal toolbar; rotating keeps the toolbar layout and
  only nudges it on-screen; Letterhead icon shown in portrait.
- v2 tests 599/599 after all of this. Prod build re-run into scratchpad builds/prod2 (check prod2.log).

## Still to do
- Patient self-registration form: owner wants it redone for mobile (stepper use on phones). NOT in this repo or in
  ~/Documents/work-tp; ask the owner where it lives (repo/branch/route) before starting.
- PR go-ahead: ask which branch before committing.

## Older list (items 1-3 now done)

1. Browser check: portrait canvas bottom band (`TabRxEditorV2.module.css`). The 100px margin should apply only when
   `.tab-rx-toolbar` is horizontal. HMR had not picked it up when last checked. Also re-check toolbar placement
   now that the hook no longer docks it.
2. NEW, not started: scroll shadows on cards that scroll vertically. Inner shadow/fade at the top when scrolled down,
   and at the bottom when more is below. Rail card bodies (`kit/CardRail.module.css` `.item > section > div[id]`
   already has a bottom mask) and Digital card bodies. Suggest a tiny scroll listener setting
   data-scroll-top / data-scroll-bottom, then masks or inset shadows.
3. Re-run the prod build, the v2 tests and both smoke runs. Give the owner the PR go-ahead summary, and ask which
   branch before committing.
4. Optional: ask whether the LEGACY OT stylus band (`tabRx/IpdTabRxEditor.jsx` `.tabrx-filled__when`) should change too.
