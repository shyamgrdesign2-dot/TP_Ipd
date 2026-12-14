import { useLayoutEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { useTabRxConfirm } from "./useTabRxConfirm";
import { usePageImageUrls } from "../hooks/usePageImageUrls";
import { deleteTabRxEntry } from "../store/tabRxStore";
import { isReviewedData } from "../review/reviewSchemas";
import {
  downloadWrittenNotes,
  printWrittenNotes,
  toTypedOutputItem,
  TYPED_OUTPUT_MODULE,
} from "../utils/tabRxExport";
import { downloadModule, printModule } from "../../utils/printDownload";
import { TAB_RX_FORMS } from "../constants";
import { readView, writeView } from "../utils/viewMemory";
import toast from "./tabRxToast";
import { isCoarsePointer } from "./useWrittenViewController";

/**
 * useTabRxEntryCardController: behaviour of a handwritten entry card (author gates, Written /
 * Digital view memory, print / download / delete / edit / digitize / repeat handlers and the
 * floating-toolbar action model), shared by the legacy view (TabRxEntryCard.jsx) and the v2
 * view (v2/handwritten/TabRxEntryCardV2.jsx).
 * Moved VERBATIM from TabRxEntryCard.jsx (git HEAD 69d3d75dc): props 398-447, body 449-676,
 * the action model of renderFloatingToolbar 754-830 (now `floatingToolbarModel`, which returns
 * `digitizeLead: true` where the legacy branch built the Digitize lead button), and 851, 957,
 * 989 (tipSide, editLabel, canDigitize).
 * `useConfirm` (default useTabRxConfirm) lets the v2 view render its own dialog with the same
 * promise API and the same copy. Do not edit behaviour here. Presentation lives in the views.
 */

export const VIEWS = {
  WRITTEN: "written",
  DIGITAL: "digital",
};

export default function useTabRxEntryCardController(props, useConfirm = useTabRxConfirm) {
  const {
  entry,
  patientDetails,
  canEdit: canEditProp = true,
  canDelete: canDeleteProp = true,
  currentUserId = null,
  onEdit, // edit the handwriting
  onEditDigital, // edit the saved digitized form
  onDigitize: onDigitizeProp, // open the review page and digitize
  showTitle = true,
  // Digital tab content when nothing is digitized (e.g. a typed assessment).
  digitalFallback = null,
  // Author of the fallback (e.g. the typed assessment): { name, role, at }.
  digitalFallbackAuthor = null,
  // Single-entry pages (Admission Assessment): the card takes the full page height
  // and both tabs scroll inside it.
  fillPage = false,
  // Timeline cards: one screen tall (below the page header), content scrolls inside.
  fillViewport = false,
  // Single-form pages (Admission Assessment): no card header; the Written | Digital
  // switch and the actions live in the IPD floating toolbar at the bottom.
  floatingToolbar = false,
  // Floating toolbar actions for the digitalFallback (typed form):
  // { onEdit, onPrintPreview, onPrint, onSettings, onDownload }.
  fallbackActions = null,
  // Module-style Written | Digital chooser on the floating toolbar (Assessment).
  // When set, Print / Preview / Download use fallbackActions handlers with the choice key.
  printChoices = null,
  // Why the author cannot edit this entry right now (e.g. the 24 hour window on
  // progress notes). Shown on a disabled edit icon and in the Digital hint.
  lockReason = null,
  // Progress notes: { period, at }. The header reads like the legacy card
  // ("Afternoon" + time) with the actions; the Written | Digital switch sits in a
  // row below it.
  periodHeader = null,
  // Print / Download of the digitized entry on the Digital tab when the page owns
  // the output format (Discharge Summary prints its summary document):
  // { onPrint, onDownload }, each returning a promise.
  digitalOutput = null,
  // Repeat into a new entry: (entry, { withDigital }) where withDigital means the
  // Digital tab of a digitized entry (copy the reviewed values too).
  onRepeat = null,
  // Timeline cards (Progress, Consultant): the view switch on top, the actions in
  // the footer next to the author (they change with the switch).
  actionsInFooter = false,
  // Timelines whose date row already prints / downloads (Consultant Notes): no
  // Print button or Download item on the card.
  outputOnDateRow = false,
  // The bottom author line shows the date; off where the timeline row already does.
  showAuthorDate = true,
  } = props;
  const authorId = entry.createdBy?.id;
  // Only the author can edit or delete. Entries with no author id stay editable.
  // If currentUserId is missing (token field mismatch / still loading), do not hide
  // Edit — gate only by canEditProp / time window from the parent.
  const isAuthor =
    !authorId ||
    !currentUserId ||
    String(authorId) === String(currentUserId);
  const canEdit = canEditProp && isAuthor;
  const canDelete = canDeleteProp && isAuthor;
  // Anyone can digitize stored pages. Without stored pages, digitizing goes through
  // the handwriting editor, which only the author can use, so others get no button.
  const hasStoredPages =
    (entry.pageImages || []).some(Boolean) ||
    (entry.pageUrls || []).some(Boolean) ||
    (entry.smartIpdFiles || []).some(Boolean);
  const onDigitize = onDigitizeProp && (hasStoredPages || isAuthor) ? onDigitizeProp : null;
  const lockedReason = lockReason && isAuthor ? lockReason : null;
  const cardRef = useRef(null);
  const [coarse] = useState(isCoarsePointer);
  const headBtnSize = coarse ? "md" : "sm";
  const { printSettings } = useSelector((s) => s.printSettings) || {};
  const { frequencyList, timingList } = useSelector((s) => s.doctors) || {};
  const [confirm, confirmDialog] = useConfirm();
  const [pageHeight, setPageHeight] = useState(null);
  useLayoutEffect(() => {
    if (!fillPage) return undefined;
    const measure = () => {
      const top = cardRef.current?.getBoundingClientRect().top ?? 0;
      setPageHeight(Math.max(420, window.innerHeight - top - 24));
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [fillPage]);
  const urls = usePageImageUrls(entry).filter(Boolean);
  const isDigitized = isReviewedData(entry.digitization?.data);
  const defaultView = isDigitized || digitalFallback ? VIEWS.DIGITAL : VIEWS.WRITTEN;
  // The last view chosen for this entry is remembered for the session, so writing
  // or reviewing and coming back lands on the same view.
  const viewKey = `card:${entry.id}`;
  const remembered = () => readView(viewKey, [VIEWS.WRITTEN, VIEWS.DIGITAL]);
  const [activeView, setActiveViewState] = useState(() => remembered() || defaultView);
  const setActiveView = (v) => {
    setActiveViewState(v);
    writeView(viewKey, v);
  };
  // The view follows the entry: a card reused for another entry (timelines insert
  // and remove cards) starts on that entry's remembered or default view, and an
  // entry that gets digitized (here or in another tab) switches to Digital once.
  const [viewFor, setViewFor] = useState({ id: entry.id, digitized: isDigitized });
  if (viewFor.id !== entry.id || viewFor.digitized !== isDigitized) {
    const sameEntry = viewFor.id === entry.id;
    setViewFor({ id: entry.id, digitized: isDigitized });
    if (!sameEntry) setActiveViewState(remembered() || defaultView);
    else if (isDigitized) setActiveView(VIEWS.DIGITAL);
  }
  const form = TAB_RX_FORMS[entry.formKey];
  const entryLabel = form?.entryLabel || "form";
  const onDigital = activeView === VIEWS.DIGITAL;

  // Print / Download read every page first, which takes a moment with many pages:
  // one export at a time, with a busy state on the buttons.
  const [exporting, setExporting] = useState(false);
  const exportingRef = useRef(false);
  const runExport = async (fn, fallbackMessage) => {
    if (exportingRef.current) return;
    exportingRef.current = true;
    setExporting(true);
    try {
      await fn();
    } catch (e) {
      toast.error(e?.message || fallbackMessage);
    } finally {
      exportingRef.current = false;
      setExporting(false);
    }
  };
  // Print follows the tab on screen: Written → page images; Digital → reviewed data only.
  const handlePrint = () => {
    const docType = TYPED_OUTPUT_MODULE[entry.formKey] || "progressNotes";
    if (onDigital) {
      if (!isDigitized) {
        toast.info("This note is not digitised.");
        return;
      }
      if (digitalOutput?.onPrint) {
        runExport(
          () => digitalOutput.onPrint(entry),
          "Could not open the print view. Try again."
        );
        return;
      }
      const item = toTypedOutputItem(entry);
      if (!item) {
        toast.info("This note is not digitised.");
        return;
      }
      runExport(
        () =>
          printModule(
            docType,
            printSettings,
            patientDetails,
            [item],
            frequencyList || [],
            timingList || []
          ),
        "Could not open the print view. Try again."
      );
      return;
    }

    if (!(urls || []).some(Boolean) && !(entry.smartIpdFiles || []).length) {
      toast.info("There are no handwritten pages to print.");
      return;
    }
    // Written card: HTML image print only (never react-pdf — that freezes the page).
    runExport(
      () =>
        printWrittenNotes(
          [{ ...entry, pageUrls: urls }],
          entry.formKey || "progress",
          patientDetails
        ),
      "Could not open the print view. Try again."
    );
  };
  const handleDownload = () => {
    const docType = TYPED_OUTPUT_MODULE[entry.formKey] || "progressNotes";
    if (onDigital) {
      if (!isDigitized) {
        toast.info("This note is not digitised.");
        return;
      }
      if (digitalOutput?.onDownload) {
        runExport(
          () => digitalOutput.onDownload(entry),
          "Could not create the PDF. Try again."
        );
        return;
      }
      const item = toTypedOutputItem(entry);
      if (!item) {
        toast.info("This note is not digitised.");
        return;
      }
      runExport(
        () =>
          downloadModule(
            docType,
            printSettings,
            patientDetails,
            [item],
            frequencyList || [],
            timingList || []
          ),
        "Could not create the PDF. Try again."
      );
      return;
    }
    if (!(urls || []).some(Boolean) && !(entry.smartIpdFiles || []).length) {
      toast.info("There are no handwritten pages to download.");
      return;
    }
    runExport(
      () =>
        downloadWrittenNotes(
          [{ ...entry, pageUrls: urls }],
          entry.formKey || "progress",
          patientDetails
        ),
      "Could not create the PDF. Try again."
    );
  };

  // Editing the handwriting of a digitized entry: say upfront that saving changed
  // handwriting removes the digitized version (the editor then does not ask again).
  // Opening and leaving without changes keeps it.
  const editWritten = async () => {
    if (isDigitized) {
      const ok = await confirm({
        title: "Edit the written version?",
        callout:
          "Your digitized version will be removed. After you finish, digitize again to get the digital form back.",
        calloutTone: "warning",
        cancelLabel: "Keep as is",
        confirmLabel: "Edit written",
        tone: "warning",
      });
      if (!ok) return;
    }
    onEdit(entry, { editConfirmed: isDigitized });
  };

  // One edit icon: it edits whatever the card is showing. Digital edits the
  // digitized values (no warning, the handwriting is untouched); Written edits the
  // handwriting, with the warning above once digitized.
  const editAction = onDigital
    ? isDigitized && onEditDigital && (() => onEditDigital(entry))
    : onEdit && editWritten;

  const handleDelete = async () => {
    const ok = await confirm({
      title: "Delete this entry?",
      callout: isDigitized
        ? "The handwritten pages and the digitized form will be removed. This cannot be undone."
        : "The handwritten pages will be removed. This cannot be undone.",
      calloutTone: "error",
      cancelLabel: "Cancel",
      confirmLabel: "Delete",
      tone: "error",
    });
    if (!ok) return;
    try {
      await deleteTabRxEntry(entry.id);
      toast.success("Entry deleted");
    } catch (e) {
      toast.error("Could not delete this entry. Try again.");
    }
  };

  // Timeline cards: one author line pinned at the bottom for both Written and
  // Digital (the Digital view's own Created By card is hidden there). The single-form
  // Admission Assessment shows no line: its Digital view keeps its Filled By card.
  const author = floatingToolbar
    ? null
    : { name: entry.createdBy?.name, role: entry.createdBy?.role, at: entry.entryDate };

  // Action model of the floating toolbar (single-form pages).
  const floatingToolbarModel = () => {
    const deleteItem = canDelete ? [{ key: "delete", label: "Delete", danger: true, onClick: handleDelete }] : [];
    // When the page supplies Written | Digital choices, use its handlers (choice key)
    // instead of active-tab-only card print. A digitized note prints its own
    // reviewed values; the page handler only knows the typed form.
    const choiceAwareOutput = printChoices?.length && fallbackActions && !isDigitized
      ? {
          onPrint: fallbackActions.onPrint,
          onDownload: fallbackActions.onDownload,
          onPrintPreview: fallbackActions.onPrintPreview,
          onSettings: fallbackActions.onSettings,
          showPreview: !!fallbackActions.onPrintPreview,
          showSettings: !!fallbackActions.onSettings,
          printChoices,
        }
      : {
          onPrint: handlePrint,
          onDownload: handleDownload,
          showPreview: false,
          showSettings: false,
        };
    let props;
    let digitizeLead = false;
    if (onDigital && !isDigitized && digitalFallback && fallbackActions) {
      // The typed form: its own actions, as before. Its Edit follows the typed
      // form's own rules (the page passes no onEdit in view-only mode), not the
      // written entry's author.
      props = {
        showEditForm: !!fallbackActions.onEdit,
        editBtnText: "Edit digital",
        onEdit: fallbackActions.onEdit,
        onPrintPreview: fallbackActions.onPrintPreview,
        onPrint: fallbackActions.onPrint,
        onSettings: fallbackActions.onSettings,
        onDownload: fallbackActions.onDownload,
        printChoices,
      };
    } else if (!isDigitized) {
      // Not digitized yet: on Written, Edit written is the main action and Digitize
      // sits next to the switch; on Digital the page's own "Digitize" call to action
      // owns it.
      props = {
        showEditForm: !onDigital && canEdit && !!onEdit,
        editBtnText: "Edit written",
        onEdit: editWritten,
        ...choiceAwareOutput,
        showMoreActions: deleteItem.length > 0,
        moreActionsMenuItems: deleteItem,
      };
      if (!onDigital && onDigitize) {
        digitizeLead = true;
      }
    } else {
      // Digitized: Digital edits the digitized values; Written edits the handwriting
      // (after the "Edit the written version?" warning).
      props = {
        showEditForm: canEdit && (onDigital ? !!onEditDigital : !!onEdit),
        // The label names the view it edits.
        editBtnText: onDigital ? "Edit digital" : "Edit written",
        onEdit: onDigital ? () => onEditDigital(entry) : editWritten,
        ...choiceAwareOutput,
        showMoreActions: deleteItem.length > 0,
        moreActionsMenuItems: deleteItem,
      };
    }
    return { props, digitizeLead };
  };

  // Card actions (header, or footer for timeline cards). Footer tooltips open upward.
  const tipSide = actionsInFooter ? "top" : "bottom";
  // Timeline footer: Edit + Print outside; Digitize / Repeat / Download / Delete in More.
  const editLabel = onDigital ? "Edit digital" : "Edit written";
  const canDigitize = !onDigital && !isDigitized && !!onDigitize;

  return {
    entry,
    patientDetails,
    currentUserId,
    onEdit,
    onEditDigital,
    showTitle,
    digitalFallback,
    digitalFallbackAuthor,
    fillPage,
    fillViewport,
    floatingToolbar,
    fallbackActions,
    printChoices,
    lockReason,
    periodHeader,
    digitalOutput,
    onRepeat,
    actionsInFooter,
    outputOnDateRow,
    showAuthorDate,
    isAuthor,
    canEdit,
    canDelete,
    hasStoredPages,
    onDigitize,
    lockedReason,
    cardRef,
    coarse,
    headBtnSize,
    confirm,
    confirmDialog,
    pageHeight,
    urls,
    isDigitized,
    defaultView,
    activeView,
    setActiveView,
    form,
    entryLabel,
    onDigital,
    exporting,
    handlePrint,
    handleDownload,
    editWritten,
    editAction,
    handleDelete,
    author,
    floatingToolbarModel,
    tipSide,
    editLabel,
    canDigitize,
  };
}
