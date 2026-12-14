# V2 legacy bridges

Every import from a v2 file (`src/pages/ipd/v2/**`) that resolves OUTSIDE `src/pages/ipd/v2`
must be listed, as a backticked repo path without extension, with a reason. The guard test
`src/pages/ipd/v2/__tests__/v2KitRules.test.js` reads the backticked `src/...` paths in EVERY
`legacyBridges.md` under `src/pages/ipd/v2` and fails on any unlisted import. This file holds the
kit's and the stubs' bridges; each builder lists their own in `src/pages/ipd/v2/<area>/legacyBridges.md`
(same table format) so parallel builders never edit the same file. An entry ending in `/` allows
every file under that folder (use sparingly; prefer one line per file).

Allowed categories (SPEC.md 1, rule 5):
- (a) shared controllers / helpers extracted next to a legacy file (`use<X>Controller.js`, `<x>Helpers.js`)
- (b) redux selectors / actions, api services, utils
- (c) content renderers that cannot be rebuilt without behaviour risk: the remote read-only
  RichTextEditor (createRemoteComponent), handwritten page images / canvas viewers, PDF
  DocumentPreview, ToolbarActions, domain search pickers (medicine / ICD / lab search)
- (stub) a legacy component rendered by a STUB until its v2 rebuild lands. Delete the line when
  the stub is replaced.

Never allowed: antd, @ant-design/*, react-bootstrap, legacy `.scss` / `.css`, presentation/**.

## Kit

| Path | Category | Used by | Reason |
|---|---|---|---|
| `src/utils/constants` | b | kit/useIpdUiV2.js | GB_IPD_TESSERACT_UI flag key |
| `src/shared/remoteComponents` | c | kit/RichTextView.jsx | remote read-only RichTextEditor (Slate renderer) |
| `src/utils/utils` | b | kit/RichTextView.jsx | isEmptyRichText, same emptiness rule as legacy |
| `src/pages/ipd/components/ToolbarActions/ToolbarActions` | c | (reserved) | the floating glass toolbar is never rebuilt; hosts pass it as a node |

## Stubs (remove each line when its surface is rebuilt)

All stubs were replaced by their v2 rebuilds (integrator, 2026-12-07). The legacy files that are
still rendered inside v2 are listed as category (c) bridges in each area's own legacyBridges.md.

| Path | Category | Stub | Owner |
|---|---|---|---|

## Surface bridges (builders add rows here)

| Path | Category | Used by | Reason |
|---|---|---|---|

## Owner decision, 07-Dec-2026
`src/shared/remoteComponents` (RichTextEditWrapper, RichTextEditor): kept on purpose. The remote editor carries voice dictation and the magic pen, and Tesseract has no rich-text component. v2 wraps it in the kit Field / section shell only.
