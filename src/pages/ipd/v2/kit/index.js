/**
 * IPD v2 kit: the only UI vocabulary v2 surfaces use (with @dhspl-tatvacare/tesseract-ui).
 * Pure Tesseract + CSS Modules; no legacy imports. Legacy-backed bridges (remote rich text)
 * live in ./bridges.js so importing the kit never pulls the redux store or remote modules.
 * Full contract and rules: docs/ipd-v2/SPEC.md.
 */

/* Flag + switch */
/** useIpdUiV2(): true when the v2 workspace should render (?ipdUi, localStorage "ipd-ui", GrowthBook). */
export { default as useIpdUiV2, setIpdUiMode, resolveIpdUiV2, readIpdUiQuery, readIpdUiStorage, persistIpdUiQuery, useIpdUiQueryParam, IPD_UI_STORAGE_KEY, IPD_UI_QUERY_PARAM, IPD_UI_MODES } from "./useIpdUiV2";
/** IpdUiSwitch({legacy, v2}) and lazyV2(loader): render the right UI; lazy v2 with Suspense built in. */
export { IpdUiSwitch, lazyV2 } from "./IpdUiSwitch";

/* Root, icons, copy */
/** ScopeRoot: required root of every v2 surface (fonts, type scale, legacy-rule guard). */
export { default as ScopeRoot, scopeRootClassName } from "./ScopeRoot";
/** V2_ICONS / sectionIcon(): the validated icon registry. */
export { V2_ICONS, SECTION_ICON_RULES, sectionIcon, ALL_V2_ICON_NAMES } from "./icons";
/** Display formatting: "-" empties, 12-hour time, dd-MMM-yyyy, "Name (F, 18Y)", em-dash cleanup. */
export { EMPTY_VALUE, isEmptyValue, toDate, formatTime12, formatDate, formatDateShort, formatDateTime12, formatPatient, cleanCopy } from "./format";

/* Preview vocabulary */
/** PreviewCard: outer record cluster (SectionCard, tinted header band, no shadow). */
export { default as PreviewCard } from "./PreviewCard";
/** PreviewSection / SectionHeading / SectionStack / SectionBand / SubGroup / ValueGrid / ValueItem / InlineFacts / PreviewValue. */
export { PreviewSection, SectionHeading, SectionStack, SectionBand, SubGroup, ValueGrid, ValueItem, InlineFacts, FactTags, PreviewValue } from "./PreviewBits";
/** ClinicalTableFrame: read-only clinical table (inner scroll, sticky header, no truncation). */
export { default as ClinicalTableFrame } from "./ClinicalTableFrame";
/** DayGroup: unboxed date group header (16/24) with count and actions on the 36px row. */
export { default as DayGroup } from "./DayGroup";
/** MetaLine: author | role | time with thin separators. */
export { default as MetaLine } from "./MetaLine";

/* Actions */
/** ActionIcon: icon-only tonal button + Tooltip + aria-label (36px fine / 42px coarse pointer). */
export { default as ActionIcon } from "./ActionIcon";
/** ActionGroup: header actions; secondaries fold into a kebab when the header is narrow. */
export { default as ActionGroup } from "./ActionGroup";
/** OverflowMenu: kebab + portal menu (stand-in for the DS Menu missing from 1.0.6). */
export { default as OverflowMenu } from "./OverflowMenu";
/** ChoiceMenu: icon action opening headed, hinted choices (Written | Digital print / download). */
export { default as ChoiceMenu } from "./ChoiceMenu";
/** RecordActions: record header icons with choices and danger items; fold into a kebab under 560px. */
export { default as RecordActions } from "./RecordActions";

/* Filters */
/** DateRangeFilter: timeline "Filter by date" on the DS DatePicker, legacy (dates, strings) contract. */
export {
  default as DateRangeFilter,
  RANGE_PRESETS,
  fromIsoDay,
  toDisplayDate,
  shortRangeLabel,
  shortLabelProps,
} from "./DateRangeFilter";

/* Feedback */
/** EmptyState (DS Empty), LoadingSkeleton (DS Skeleton, real section titles), V2Alert (DS Alert). */
export { EmptyState, LoadingSkeleton, V2Alert } from "./Feedback";

/* Forms */
/** Field frame and container-sized grid. */
export { Field, FieldGrid, FieldMessage, RequiredMark, hasMessage } from "./form/Field";
/** Typed fields on Tesseract controls (no native date/time/checkbox/radio). */
export { TextField, TextAreaField, SelectField, MultiSelectField, DateField, TimeField, CheckboxBox, SegmentedField, YesNoField } from "./form/Fields";
/** SectionCardForm / FormSection: sectioned forms on the DS SectionCard. */
export { SectionCardForm, FormSection } from "./form/FormSection";
/** StickyFormActions: bottom CTA bar (max 2 buttons + More). */
export { default as StickyFormActions } from "./form/StickyFormActions";
/** DrawerShell / FormDrawer: right drawers on the DS Drawer with the HMS header grammar. */
export { DrawerShell, FormDrawer } from "./form/DrawerShell";
/** V2ConfirmDialog: DS ConfirmDialog with v2 defaults. */
export { default as V2ConfirmDialog } from "./form/V2ConfirmDialog";
/** Keyboard: Enter moves to the next field; first-error focus after a failed save. */
export { installFieldFlow, uninstallFieldFlow, useFieldFlow, advanceFocusFrom, nextField, shouldAdvance } from "./form/fieldFlow";
export { focusFirstError, useErrorFocus, invalidFields, fieldLabel } from "./form/focusFirstError";
export { announce } from "./form/announce";
export { default as PageHero } from "./PageHero";
export { default as InfoStrip } from "./InfoStrip";
export { default as ModuleRail } from "./ModuleRail";
export { default as EditorShell } from "./EditorShell";
export { default as FilledByStrip, TIME_PERIOD_OPTIONS as FILLED_BY_PERIODS } from "./FilledByStrip";
export { orderClinicalLines, isRecordedAllergy } from "./clinicalFormat";
export { RecordFactsContext } from "./RecordFacts";
export { default as CardRail } from "./CardRail";
export { SurfaceContext, useSurface } from "./SurfaceContext";
export { default as AuthorLine } from "./AuthorLine";
export { default as HeroTools, HeroToolsSlot } from "./HeroTools";
export { PlusGlyph, KebabGlyph, DownloadGlyph, LetterheadGlyph, actionGlyph } from "./Glyphs";
export { default as RxRows, rowsFromItems } from "./RxRows";
export { default as SourceTag } from "./SourceTag";
export { default as richTextPlain } from "./richTextPlain";
/** Typed editor header tools: AI-gradient Autofill, icon-only neutral Customise (setting icon). */
export { AutofillButton, CustomiseButton, CUSTOMISE_ICON } from "./EditorHeaderTools";
