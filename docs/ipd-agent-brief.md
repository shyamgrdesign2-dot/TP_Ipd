# IPD redesign: rules for every build agent
Repo: /Users/shyamsundar/Documents/work-tp/Pm-Doctor-Portal (branch codex/ui-enhancement, everything UNCOMMITTED and precious).
Read first: docs/IPD-CODEX-HANDOFF.md, docs/ipd-screen-plan.md (your rows), docs/IPD-TESSERACT-CLAUDE-HANDOFF.md (contracts). Design rules: ~/.claude/skills/hims-ui-godbook/references/{design-judgement,form-patterns,tables,visual-language}.md (skim what you need). Where they disagree the user's words below and the handoff win.

## The user's words (acceptance criteria)
- "more compact and better ... readable, not feeling cognitive heaviness, too congested, too spacious, multiple white spaces, or not aligned."
- "fonts are looking very huge in these progress timelines"; "huge spacing between the heading text and the floating overlay card".
- Colour: "what type of text is coming on top, whether it is readable ... In the selected state, if the background is blue, the icon should be white." Check every button, chip, tab, icon, selected and unselected.
- "You shouldn't remove any of the options. It shouldn't add any new backend changes, only the frontend shell."
- CTAs that said Write Notes / Write Form say "Stylus" (done centrally). Written / Digital switches stay.
- The floating toolbar keeps the live liquid-glass look with its outer stroke. Do not restyle `.toolbar__inner` or `.action-btn`.

## Type scale and geometry (one system)
Inter. Hero title Mulish 18/700. Card or section title 14/20 600. Inner group title 13-14/20 500. Body and values 14/20 400 (timeline cards 13/20). Labels 12-13/18 500 slate-600. Meta 12/16. Table head 12/18 600, cells 14/20 400. Nothing above 18 except money totals (max 20).
Spacing 4/8/12/16. Card padding 16 (12 under 820px). Radius: card 12, control 8. Controls 36px (44px on pointer: coarse). Never a card inside a card with the same title. Headings and controls in one row share one baseline.
Violet is for section accents only. Blue is action and selection. Text on tints uses violet-700/blue-700/slate-700 or darker.
Patient "(F, 18Y)" after the name. Doctors shown as "Dr. X" once (use/extend `src/pages/ipd/presentation/ipdNames.js`: `withDr(name)`; display only, never in payloads, filters or sort). Empty value "-". No emoji. No em or en dashes in on-screen text.
Close = bold close-square (`TPIcon name="close-square" variant="bold"`). Icon buttons are square with an aria-label and tooltip. Required fields show a red asterisk. Sections collapse. Tabs: line, icon + count where a count already exists; they scroll sideways, never a More menu. Tables: pinned last column, only rows scroll, long text truncates with a title/tooltip or wraps to 2 lines. Empty states: `presentation/IpdEmptyState.jsx` (bulk icon, no tile). Helper sentences move into an info tip beside the heading.
Icons: names must load: check `curl -s -o /dev/null -w %{http_code} https://pmdoctorportal.tatvacare.in/tp-icons/rounded/{linear,bulk}/<family>/<name>.svg`. Use Tesseract components (installed 1.0.6, `node_modules/@dhspl-tatvacare/tesseract-ui`; tesseract MCP get_component) before custom controls.

## Shared files you must NOT edit (owned by the lead)
presentation/: IpdPresentation.*, IpdGeometry, IpdContrast, IpdResponsiveRails, IpdSectionCards, IpdFormLayout.*, IpdPageHeader.*, IpdSidebar*, IpdTypography, IpdControls, IpdClinical, IpdHeader, IpdPopup, IpdEmptyState.*, ipdSectionIcons, ipdScrollEdges, ipdNames. Ask for a change by listing it in your report.
Legacy global `body span, body div, body p ... { color: #454551 !important }` repaints text: use `color: ... !important` from a doubled class when you set text colour. Put new styles in your own module file, inside `@media screen`, scoped by your own class. Never touch global stylesheets, print/PDF source, or OPD looks.
Keep code lean: one-line comments that say why, no duplicated blocks, delete rules you make dead in your own files.

## Hard limits
- No change to services, API calls, payloads, routes, permissions, validation, Redux, hooks' logic, print or PDF. Same options, fields, actions and conditions.
- No git command that changes state (no add, commit, stash, checkout, restore, reset, clean, switch). `git diff` / `git show` are fine. `origin/ipd-dev` = live baseline.
- No servers, no builds, no test suites, no npm install. A single-file check like `npx sass --no-source-map <file>` is fine.
- Dev server runs at http://127.0.0.1:3000 (hot reload). Use ONLY the built-in browser tools your own browser tab. Already signed in. If you see /login, stop browser work and say so. Never type or read tokens.
- READ ONLY on data: never click Save, Confirm, Submit, Add (final), Discharge, Approve, Delete, Digitize, Print, Download or upload. Opening menus, drawers and forms is fine; close them without saving. Do not open the print actions.
- Full page navigation to /ipd/patient-details needs in-app state: open /ipd/inPatients, then `document.querySelectorAll('.ipd-table-view')[8].click()` (Harika, has written + typed progress notes; index 0 has a filled typed assessment), then `document.querySelectorAll('.pd-menu-item')[n].click()`. Typed form from a tab: `.emb__caret` click, then the menuitem that starts with "Type". Wait 6-8s after each load.
- Budget: be lean. At most ~12 browser batches, use screenshot scale 0.8 or zoom. Sizes to check: 375x812, 768x1024, 1024x768, 1366x900, 1920x1080 (resize_window with your tabId).

## Loop
1 read your files and look at the live screen, 2 list the five worst problems, 3 fix, 4 look again at all sizes and criticise your own work, 5 fix once more, 6 report.

## Contrast check to run on your screens
```js
(()=>{const P=c=>{const m=c.match(/[\d.]+/g)?.map(Number)||[0,0,0,0];return c.includes('color(srgb')?[m[0]*255,m[1]*255,m[2]*255,m[3]??1]:[m[0],m[1],m[2],m[3]??1]};const L=([r,g,b])=>{const f=v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4};return .2126*f(r)+.7152*f(g)+.0722*f(b)};const bg=e=>{for(;e;e=e.parentElement){const s=getComputedStyle(e);if(s.backgroundImage!=='none')return null;const c=P(s.backgroundColor);if(c[3]>.9)return c}return [255,255,255,1]};const out=[];document.querySelectorAll('[data-ipd-presentation] *').forEach(e=>{const icon=e.hasAttribute('data-tp-icon');if(!icon&&![...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))return;const r=e.getBoundingClientRect();if(!r.width||e.closest('[disabled],[aria-disabled=true],.da-root'))return;const s=getComputedStyle(e);const b=icon?bg(e.parentElement):bg(e);if(!b)return;const c=P(s.color);const a=L(c),d=L(b);const k=(Math.max(a,d)+.05)/(Math.min(a,d)+.05);if(k<(icon?3:4.5))out.push([k.toFixed(1),(icon?e.dataset.tpIcon:e.textContent.trim()).slice(0,40),s.color,String(e.className).slice(0,40)].join(' | '))});return [...new Set(out)].slice(0,40)})()
```

## Report (under 250 words)
Files changed; what changed per screen; what you checked in the browser at which sizes; what is left or could not be checked; shared changes you need.

## Added later (user corrections, same weight as the rest)
- No "More" tab menu: tabs scroll sideways with the edge fade (`data-ipd-hscroll` or role=tablist get it from shared code).
- One container owns padding (a drawer body already has it). No extra space above filter rows.
- No duplicate action for the same thing on one card (two Resets, two Clears). No "nothing happened" texts such as "No unsaved changes".
- Drag handles are one six-dot grip everywhere, never a four-dot or three-line icon. If a row you own is already draggable: the whole row travels, with a line showing where it lands; do not add dragging where live has none.
- Explanations in info tips; sections collapsible; never a card inside a card with the same title.
- When you fix one of these, look for the same pattern on your other screens.
