import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useSelector } from "react-redux";
import {
  Button,
  SegmentedControl,
  TesseractThemeProvider,
  TPLibraryIcon,
  Tooltip,
} from "@dhspl-tatvacare/tesseract-ui";
import "@dhspl-tatvacare/tesseract-ui/styles.css";
import LegacyDigitalPreview from "./LegacyDigitalPreview";
import { createRemoteComponent } from "../../../../shared/remoteComponents";
import TabRxAuthorStrip from "./TabRxAuthorStrip";
import PeriodTitle from "./PeriodTitle";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "./TpMenu";
import { useTabRxConfirm } from "./useTabRxConfirm";
import { usePageImageUrls } from "../hooks/useTabRxEntries";
import { deleteTabRxEntry } from "../store/tabRxStore";
import { isReviewedData } from "../review/reviewSchemas";
import {
  downloadTabRxEntryPdf,
  printTabRxEntry,
  toTypedOutputItem,
  TYPED_OUTPUT_MODULE,
} from "../utils/tabRxExport";
import { printModule } from "../../utils/printDownload";
import { TAB_RX_FORMS } from "../constants";
import { readView, writeView } from "../utils/viewMemory";
import "./TabRxEntryCard.scss";
import "./TabRxCardFooter.scss";
import toast from "./tabRxToast";
import ToolbarActions from "../../components/ToolbarActions/ToolbarActions";

// Shared IPD "Filled By" card (same one the typed / digital assessment uses).
const FilledByCard = createRemoteComponent("FilledByCard");

const VIEWS = {
  WRITTEN: "written",
  DIGITAL: "digital",
};

const ZOOM_STEPS = [0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3];
const PAGE_PAD = 24; // space around the page inside the viewer

const nearestStep = (z) =>
  ZOOM_STEPS.reduce((best, step) => (Math.abs(step - z) < Math.abs(best - z) ? step : best), ZOOM_STEPS[0]);

// Touch screens (iPad) get larger viewer controls.
const isCoarsePointer = () =>
  typeof window !== "undefined" && !!window.matchMedia?.("(pointer: coarse)").matches;

// Written: the handwritten pages on a neutral surface, fitted to show one whole
// page by default, with zoom, a page counter and an expand-to-window action.
// `expandable` false hides the expand / collapse control (e.g. on the review page).
export const WrittenView = ({ pageCount, urls = [], expandable = true }) => {
  const viewportRef = useRef(null);
  // The viewer root, used as the tooltips' portal target while expanded (the overlay
  // sits above the default tooltip layer).
  const [rootEl, setRootEl] = useState(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  // Page height / width per page (A4 until each image loads): pages can differ in
  // size and orientation (A3, landscape, mixed letterheads).
  const [ratios, setRatios] = useState({});
  const [zoom, setZoom] = useState(1); // 1 = whole page fits
  const [page, setPage] = useState(1);
  // Expanded = the viewer covers the whole window (an in-app overlay rather than the
  // Fullscreen API, which embedded webviews and iPad Safari don't reliably allow).
  const [isFull, setIsFull] = useState(false);
  const [coarse] = useState(isCoarsePointer);
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const pageRef = useRef(page);
  pageRef.current = page;
  // Expand / collapse remounts the viewer: bring the same page back into view and
  // move focus to the toggle in the new tree.
  const pendingPageRef = useRef(null);
  const toggledRef = useRef(false);

  const toggleFull = () => {
    pendingPageRef.current = pageRef.current;
    toggledRef.current = true;
    setIsFull((v) => !v);
  };

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return undefined;
    const measure = () => setBox({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [isFull, pageCount]);

  // Pinch to zoom inside the viewer (snapped to the zoom steps) instead of zooming
  // the whole IPD page.
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return undefined;
    let start = null;
    const dist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const onStart = (e) => {
      if (e.touches.length === 2) start = { d: dist(e.touches) || 1, z: zoomRef.current };
    };
    const onMove = (e) => {
      if (!start || e.touches.length !== 2) return;
      e.preventDefault();
      const next = nearestStep(start.z * (dist(e.touches) / start.d));
      if (next !== zoomRef.current) setZoom(next);
    };
    const onEnd = (e) => {
      if (e.touches.length < 2) start = null;
    };
    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: false });
    el.addEventListener("touchend", onEnd);
    el.addEventListener("touchcancel", onEnd);
    return () => {
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd);
      el.removeEventListener("touchcancel", onEnd);
    };
  }, [isFull, pageCount]);

  // Trackpad pinch (Ctrl + wheel in Chrome/Edge/Firefox), Safari gesture events, and
  // double-click to go back to fit page. No on-screen zoom buttons.
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return undefined;
    let gestureStart = null;
    const onWheel = (e) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      const factor = Math.exp(-e.deltaY * 0.01);
      const next = nearestStep(zoomRef.current * factor);
      if (next !== zoomRef.current) setZoom(next);
    };
    const onGestureStart = (e) => {
      e.preventDefault();
      gestureStart = zoomRef.current;
    };
    const onGestureChange = (e) => {
      if (gestureStart == null) return;
      e.preventDefault();
      const next = nearestStep(gestureStart * e.scale);
      if (next !== zoomRef.current) setZoom(next);
    };
    const onGestureEnd = () => {
      gestureStart = null;
    };
    const onDblClick = () => setZoom(1);
    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("gesturestart", onGestureStart);
    el.addEventListener("gesturechange", onGestureChange);
    el.addEventListener("gestureend", onGestureEnd);
    el.addEventListener("dblclick", onDblClick);
    return () => {
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("gesturestart", onGestureStart);
      el.removeEventListener("gesturechange", onGestureChange);
      el.removeEventListener("gestureend", onGestureEnd);
      el.removeEventListener("dblclick", onDblClick);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFull, pageCount]);

  // Expanded: Esc closes it (without also closing a drawer behind it) and the page
  // behind does not scroll.
  useEffect(() => {
    if (!isFull) return undefined;
    const onKey = (e) => {
      if (e.key === "Tab") {
        // Keep focus inside the expanded viewer (the page behind is covered).
        const root = rootEl;
        if (!root) return;
        const focusables = [
          ...root.querySelectorAll('button:not([disabled]), [tabindex="0"]'),
        ];
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const inside = root.contains(document.activeElement);
        if (e.shiftKey && (document.activeElement === first || !inside)) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && (document.activeElement === last || !inside)) {
          e.preventDefault();
          first.focus();
        }
        return;
      }
      if (e.key !== "Escape") return;
      e.stopPropagation();
      e.preventDefault();
      pendingPageRef.current = pageRef.current;
      toggledRef.current = true;
      setIsFull(false);
    };
    document.addEventListener("keydown", onKey, true);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey, true);
      document.body.style.overflow = prevOverflow;
    };
  }, [isFull, rootEl]);

  useEffect(() => {
    if (!toggledRef.current || !rootEl?.isConnected) return;
    toggledRef.current = false;
    rootEl.querySelector(".tabrx-viewer__toggle")?.focus();
  }, [isFull, rootEl]);

  // After expand / collapse, once the new size is measured, scroll back to the page
  // the doctor was reading.
  useLayoutEffect(() => {
    const target = pendingPageRef.current;
    const el = viewportRef.current;
    if (!target || !el || box.w !== el.clientWidth || box.h !== el.clientHeight) return;
    pendingPageRef.current = null;
    const node = el.querySelectorAll(".tabrx-viewer__page")[target - 1];
    if (node) el.scrollTop = Math.max(0, node.offsetTop - PAGE_PAD);
  });

  if (!pageCount) {
    return <div className="tabrx-written__empty">No handwritten pages on this entry.</div>;
  }

  // Fit each whole page in the visible area (by its own shape), then apply the zoom.
  const pageWidthFor = (url) => {
    const ratio = ratios[url] || 1.414;
    const fitWidth = Math.max(120, Math.min(box.w - PAGE_PAD * 2, (box.h - PAGE_PAD * 2) / ratio));
    return Math.round(fitWidth * zoom);
  };

  const onScroll = (e) => {
    const el = e.currentTarget;
    const pages = [...el.querySelectorAll(".tabrx-viewer__page")];
    const mid = el.scrollTop + el.clientHeight / 3;
    const idx = pages.findIndex((p) => p.offsetTop + p.offsetHeight > mid);
    setPage(Math.max(1, idx + 1));
  };

  const ctlSize = coarse ? "md" : "sm";
  const iconSize = coarse ? 20 : 18;
  const portalContainer = isFull && rootEl ? rootEl : undefined;
  const iconBtn = (label, icon, onClick, { disabled = false, className } = {}) => (
    <Tooltip content={label} side="bottom" portalContainer={portalContainer}>
      <Button
        variant="ghost"
        theme="neutral"
        size={ctlSize}
        className={className}
        aria-label={label}
        disabled={disabled}
        icon={icon}
        onClick={onClick}
      />
    </Tooltip>
  );

  const viewer = (
    <div
      ref={setRootEl}
      className={`tabrx-written tabrx-viewer ${isFull ? "is-expanded" : ""}`}
      role={isFull ? "dialog" : undefined}
      aria-modal={isFull ? true : undefined}
      aria-label={isFull ? "Handwritten pages" : undefined}
    >
      <div
        className="tabrx-viewer__scroll"
        ref={viewportRef}
        // Focusable so keyboard users can scroll the pages; named for screen readers.
        tabIndex={0}
        role="region"
        aria-label={`Handwritten pages, page ${page} of ${pageCount}`}
        onScroll={onScroll}
        onDoubleClick={() => setZoom((z) => (z === 1 ? 2 : 1))}
      >
        {urls.map((url, i) => (
          <figure key={url} className="tabrx-viewer__page" style={{ width: pageWidthFor(url) }}>
            <img
              src={url}
              alt={`Handwritten page ${i + 1}`}
              draggable={false}
              onLoad={(e) => {
                const { naturalWidth: w, naturalHeight: h } = e.currentTarget;
                if (w && h) setRatios((prev) => (prev[url] === h / w ? prev : { ...prev, [url]: h / w }));
              }}
            />
          </figure>
        ))}
      </div>
      {expandable && (
        <TesseractThemeProvider colorScheme="light">
          <div className={`tabrx-written__float ${coarse ? "is-touch" : ""}`}>
            {iconBtn(
              isFull ? "Close (Esc)" : "Expand",
              <TPLibraryIcon name={isFull ? "close" : "expand-full"} variant="linear" size={iconSize} />,
              toggleFull,
              { className: "tabrx-viewer__toggle" }
            )}
          </div>
        </TesseractThemeProvider>
      )}
      {/* Page position, quietly at the bottom (like a PDF reader). */}
      <span className="tabrx-viewer__pageno" aria-hidden="true">
        {page} of {pageCount}
      </span>
    </div>
  );

  if (!isFull) return viewer;
  // Expanded: move the viewer to <body> so it sits above the page chrome, and keep
  // the card body's space with a quiet placeholder.
  return (
    <>
      <div className="tabrx-written tabrx-viewer tabrx-written--placeholder" />
      {createPortal(viewer, document.body)}
    </>
  );
};

// A handwritten entry and its digitized version. Digitized content only exists once
// it has been digitized and saved on the review page; until then the Digital tab
// offers a single "Digitize" action.
const TabRxEntryCard = ({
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
}) => {
  const authorId = entry.createdBy?.id;
  // Only the author can edit or delete. While the current user is unknown (still
  // loading, or missing from the token) nobody is treated as the author. Entries
  // saved without an author id stay editable by any signed-in doctor.
  const isAuthor =
    !!currentUserId && (!authorId || String(authorId) === String(currentUserId));
  const canEdit = canEditProp && isAuthor;
  const canDelete = canDeleteProp && isAuthor;
  // Anyone can digitize stored pages. Without stored pages, digitizing goes through
  // the handwriting editor, which only the author can use, so others get no button.
  const hasStoredPages = (entry.pageImages || []).some(Boolean);
  const onDigitize = onDigitizeProp && (hasStoredPages || isAuthor) ? onDigitizeProp : null;
  const lockedReason = lockReason && isAuthor ? lockReason : null;
  const cardRef = useRef(null);
  const [coarse] = useState(isCoarsePointer);
  const headBtnSize = coarse ? "md" : "sm";
  const { printSettings } = useSelector((s) => s.printSettings) || {};
  const { frequencyList, timingList } = useSelector((s) => s.doctors) || {};
  const [confirm, confirmDialog] = useTabRxConfirm();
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
  const runExport = async (fn, errorMessage) => {
    if (exportingRef.current) return;
    exportingRef.current = true;
    setExporting(true);
    try {
      await fn();
    } catch (e) {
      toast.error(errorMessage);
    } finally {
      exportingRef.current = false;
      setExporting(false);
    }
  };
  // Print follows the tab on screen: Written prints the handwritten pages, Digital
  // prints the digitized note in the same typed format as the page-level Digital print.
  const handlePrint = () => {
    if (onDigital && isDigitized && digitalOutput?.onPrint) {
      runExport(() => digitalOutput.onPrint(entry), "Could not open the print view. Try again.");
      return;
    }
    if (onDigital && isDigitized) {
      const item = toTypedOutputItem(entry);
      const docType = TYPED_OUTPUT_MODULE[entry.formKey];
      runExport(
        () =>
          item && docType && printSettings?.[docType]
            ? printModule(docType, printSettings, patientDetails, [item], frequencyList || [], timingList || [])
            : printTabRxEntry(entry, { patientDetails, includePages: false }),
        "Could not open the print view. Try again."
      );
      return;
    }
    if (!urls.length && !entry.typedNotes) {
      toast.info(
        onDigital ? "This entry is not digitized yet." : "There are no handwritten pages to print."
      );
      return;
    }
    runExport(
      () => printTabRxEntry(entry, { patientDetails, includeDigitized: false }),
      "Could not open the print view. Try again."
    );
  };
  const handleDownload = () => {
    if (onDigital && isDigitized && digitalOutput?.onDownload) {
      runExport(() => digitalOutput.onDownload(entry), "Could not create the PDF. Try again.");
      return;
    }
    if (!urls.length) {
      toast.info("There are no handwritten pages to download.");
      return;
    }
    runExport(
      () => downloadTabRxEntryPdf(entry, { patientDetails }),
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

  const renderDigital = () => {
    if (isDigitized) {
      return (
        <div className="tabrx-legacy">
          <LegacyDigitalPreview entry={entry} />
        </div>
      );
    }
    if (digitalFallback) {
      return (
        <div className={digitalFallbackAuthor ? "tabrx-legacy" : undefined}>{digitalFallback}</div>
      );
    }
    return (
      <div className={`tabrx-digital__state ${urls.length ? "has-preview" : ""}`}>
        {urls.length > 0 && (
          // The handwriting itself, blurred behind the prompt: a hint of what will
          // become the digital form.
          <div className="tabrx-dp__backdrop" aria-hidden="true">
            {urls.map((url) => (
              <img key={url} src={url} alt="" />
            ))}
          </div>
        )}
        <TesseractThemeProvider colorScheme="light">
          <div className="tabrx-dp__glass">
            <span className="tabrx-dp__icon">
              <TPLibraryIcon name="magicpen" variant="linear" size={28} />
            </span>
            <div className="tabrx-dp__title">This {entryLabel} is not digitized yet</div>
            <p className="tabrx-dp__hint">
              {lockedReason && !onDigitize ? `${lockedReason}. ` : ""}
              {onDigitize
                ? `${urls.length ? "It exists only as handwriting for now. " : ""}Digitize it to see it as a structured digital form you can read and print.`
                : urls.length
                  ? "Only the handwritten version is available. See the Written tab."
                  : "There is nothing to show on this entry yet."}
            </p>
            {onDigitize && (
              <Button
                variant="solid"
                theme="primary"
                size="lg"
                className="tabrx-ai-btn tabrx-ai-btn--solid"
                leftIcon={<TPLibraryIcon name="magicpen" variant="linear" size={20} />}
                onClick={() => onDigitize(entry)}
              >
                Digitize {entryLabel}
              </Button>
            )}
          </div>
        </TesseractThemeProvider>
      </div>
    );
  };

  // Floating toolbar (single-form pages): the switch leads; the actions follow
  // whatever the page is showing.
  const renderFloatingToolbar = () => {
    const toggle = (
      <TesseractThemeProvider colorScheme="light">
        <SegmentedControl
          size="sm"
          theme="neutral"
          radius={10}
          className="tabrx-card__mode tabrx-card__mode--floating"
          aria-label="Preview mode"
          value={activeView}
          onValueChange={setActiveView}
          options={[
            { value: VIEWS.WRITTEN, label: "Written" },
            { value: VIEWS.DIGITAL, label: "Digital" },
          ]}
        />
      </TesseractThemeProvider>
    );
    const deleteItem = canDelete ? [{ key: "delete", label: "Delete", danger: true, onClick: handleDelete }] : [];
    const entryActions = {
      onPrint: handlePrint,
      onDownload: handleDownload,
    };
    let props;
    let leadingExtra = null;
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
      };
    } else if (!isDigitized) {
      // Not digitized yet: on Written, Edit written is the main action and Digitize
      // sits next to the switch; on Digital the page's own "Digitize" call to action
      // owns it.
      props = {
        showEditForm: !onDigital && canEdit && !!onEdit,
        editBtnText: "Edit written",
        onEdit: editWritten,
        showPreview: false,
        showSettings: false,
        ...entryActions,
        showMoreActions: deleteItem.length > 0,
        moreActionsMenuItems: deleteItem,
      };
      if (!onDigital && onDigitize) {
        leadingExtra = (
          <TesseractThemeProvider colorScheme="light">
            <Button
              variant="tonal"
              theme="primary"
              size="sm"
              className="tabrx-ai-btn"
              leftIcon={<TPLibraryIcon name="magicpen" variant="linear" size={18} />}
              onClick={() => onDigitize(entry)}
            >
              Digitize
            </Button>
          </TesseractThemeProvider>
        );
      }
    } else {
      // Digitized: Digital edits the digitized values; Written edits the handwriting
      // (after the "Edit the written version?" warning).
      props = {
        showEditForm: canEdit && (onDigital ? !!onEditDigital : !!onEdit),
        // The label names the view it edits.
        editBtnText: onDigital ? "Edit digital" : "Edit written",
        onEdit: onDigital ? () => onEditDigital(entry) : editWritten,
        showPreview: false,
        showSettings: false,
        ...entryActions,
        showMoreActions: deleteItem.length > 0,
        moreActionsMenuItems: deleteItem,
      };
    }
    return (
      <div className="ipd-toolbar-edit-custom-print-download tabrx-floating-toolbar">
        <ToolbarActions
          leading={
            leadingExtra ? (
              <div className="tabrx-floating-leading">
                {toggle}
                {leadingExtra}
              </div>
            ) : (
              toggle
            )
          }
          {...props}
        />
      </div>
    );
  };

  // Card actions (header, or footer for timeline cards). Footer tooltips open upward.
  const tipSide = actionsInFooter ? "top" : "bottom";
  const actionButtons = (
    <>
            {!onDigital && !isDigitized && onDigitize && (
              <Button
                variant="tonal"
                theme="primary"
                size={headBtnSize}
                className="tabrx-ai-btn"
                leftIcon={<TPLibraryIcon name="magicpen" variant="linear" size={18} />}
                onClick={() => onDigitize(entry)}
              >
                Digitize
              </Button>
            )}
            {lockedReason && !(canEdit && editAction) && (!onDigital || isDigitized) && (
              // Locked (e.g. past the edit window): say why instead of hiding Edit.
              <Tooltip content={lockedReason} side={tipSide}>
                <span className="tabrx-card__tip-wrap">
                  <Button
                    variant="tonal"
                    theme="primary"
                    size={headBtnSize}
                    aria-label={lockedReason}
                    disabled
                    icon={<TPLibraryIcon name="edit" variant="bulk" size={18} />}
                  />
                </span>
              </Tooltip>
            )}
            {canEdit && editAction && (
              <Tooltip content={onDigital ? "Edit digital" : "Edit written"} side={tipSide}>
                <Button
                  variant="tonal"
                  theme="primary"
                  size={headBtnSize}
                  aria-label={onDigital ? "Edit digital" : "Edit written"}
                  icon={<TPLibraryIcon name="edit" variant="bulk" size={18} />}
                  onClick={editAction}
                />
              </Tooltip>
            )}
            {onRepeat && (
              <Tooltip content="Repeat" side={tipSide}>
                <Button
                  variant="tonal"
                  theme="primary"
                  size={headBtnSize}
                  aria-label="Repeat"
                  icon={<TPLibraryIcon name="repeat-arrow" variant="linear" size={18} />}
                  onClick={() => onRepeat(entry, { withDigital: onDigital && isDigitized })}
                />
              </Tooltip>
            )}
            {!outputOnDateRow && (
              <Tooltip content="Print" side={tipSide}>
                <Button
                  variant="tonal"
                  theme="primary"
                  size={headBtnSize}
                  aria-label="Print"
                  loading={exporting}
                  disabled={exporting}
                  icon={<TPLibraryIcon name="printer" variant="bulk" size={18} />}
                  onClick={handlePrint}
                />
              </Tooltip>
            )}
            {(!outputOnDateRow || canDelete) && (
            <Menu>
              <Tooltip content="More actions" side={tipSide}>
                <MenuTrigger asChild>
                  <Button
                    variant="tonal"
                    theme="primary"
                    size={headBtnSize}
                    aria-label="More actions"
                    icon={<TPLibraryIcon name="3-dots-more" corner="straight" variant="bold" size={18} />}
                  />
                </MenuTrigger>
              </Tooltip>
              <MenuContent side={tipSide} align="end">
                {!outputOnDateRow && (
                  <MenuItem disabled={exporting} onSelect={handleDownload}>
                    Download handwritten PDF
                  </MenuItem>
                )}
                {canDelete && (
                  <>
                    {!outputOnDateRow && <div className="tp-menu__divider" aria-hidden="true" />}
                    <MenuItem danger onSelect={handleDelete}>
                      Delete
                    </MenuItem>
                  </>
                )}
              </MenuContent>
            </Menu>
            )}
    </>
  );

  // Timeline cards: a sticky action bar at the bottom. Digitize is labelled; edit
  // (Edit written / Edit digital, or the lock reason) and Repeat, Print, More are
  // icons with tooltips.
  const editLabel = onDigital ? "Edit digital" : "Edit written";
  // Digitize (written, not digitized yet) and the edit icon always show together:
  // editing is never hidden in More.
  const digitizeBtn =
    !onDigital && !isDigitized && onDigitize ? (
      <Button
        variant="tonal"
        theme="primary"
        size={headBtnSize}
        className="tabrx-ai-btn"
        leftIcon={<TPLibraryIcon name="magicpen" variant="linear" size={18} />}
        onClick={() => onDigitize(entry)}
      >
        Digitize
      </Button>
    ) : null;
  let editBtn = null;
  if (canEdit && editAction) {
    // Edit is an icon; the tooltip names what it edits.
    editBtn = (
      <Tooltip content={editLabel} side="top">
        <Button
          variant="tonal"
          theme="primary"
          size={headBtnSize}
          aria-label={editLabel}
          icon={<TPLibraryIcon name="edit" variant="bulk" size={18} />}
          onClick={editAction}
        />
      </Tooltip>
    );
  } else if (lockedReason && (!onDigital || isDigitized)) {
    editBtn = (
      <Tooltip content={lockedReason} side="top">
        <span className="tabrx-card__tip-wrap">
          <Button
            variant="tonal"
            theme="neutral"
            size={headBtnSize}
            aria-label={lockedReason}
            disabled
            icon={<TPLibraryIcon name="edit" variant="bulk" size={18} />}
          />
        </span>
      </Tooltip>
    );
  }
  const primaryAction =
    digitizeBtn || editBtn ? (
      <>
        {digitizeBtn}
        {editBtn}
      </>
    ) : null;
  const footerBar = (
    <div className="tabrx-card__actionbar">
      <div className="tabrx-card__actionbar-main">{primaryAction}</div>
      <div className="tabrx-card__actionbar-icons">
        {onRepeat && (
          <Tooltip content="Repeat" side="top">
            <Button
              variant="tonal"
              theme="primary"
              size={headBtnSize}
              aria-label="Repeat"
              icon={<TPLibraryIcon name="repeat-arrow" variant="linear" size={18} />}
              onClick={() => onRepeat(entry, { withDigital: onDigital && isDigitized })}
            />
          </Tooltip>
        )}
        <Tooltip content="Print" side="top">
          <Button
            variant="tonal"
            theme="primary"
            size={headBtnSize}
            aria-label="Print"
            loading={exporting}
            disabled={exporting}
            icon={<TPLibraryIcon name="printer" variant="bulk" size={18} />}
            onClick={handlePrint}
          />
        </Tooltip>
        <Menu>
          <Tooltip content="More actions" side="top">
            <MenuTrigger asChild>
              <Button
                variant="tonal"
                theme="primary"
                size={headBtnSize}
                aria-label="More actions"
                icon={<TPLibraryIcon name="3-dots-more" corner="straight" variant="bold" size={18} />}
              />
            </MenuTrigger>
          </Tooltip>
          <MenuContent side="top" align="end">
            <MenuItem disabled={exporting} onSelect={handleDownload}>
              Download handwritten PDF
            </MenuItem>
            {canDelete && (
              <>
                <div className="tp-menu__divider" aria-hidden="true" />
                <MenuItem danger onSelect={handleDelete}>
                  Delete
                </MenuItem>
              </>
            )}
          </MenuContent>
        </Menu>
      </div>
    </div>
  );

  const modeSwitch = (
    <SegmentedControl
      size="sm"
      theme="primary"
      radius={10}
      className="tabrx-card__mode"
      aria-label="Preview mode"
      value={activeView}
      onValueChange={setActiveView}
      options={[
        { value: VIEWS.WRITTEN, label: "Written" },
        { value: VIEWS.DIGITAL, label: "Digital" },
      ]}
    />
  );

  return (
    <div
      ref={cardRef}
      className={`tabrx-card ${fillPage || fillViewport ? "tabrx-card--fill" : ""} ${
        fillViewport && !fillPage ? "tabrx-card--fill-viewport" : ""
      } ${floatingToolbar ? "tabrx-card--bare" : ""} ${periodHeader ? "tabrx-card--period" : ""}`}
      style={fillPage && pageHeight ? { height: pageHeight } : undefined}
    >
      {!floatingToolbar && (
        <>
      <TesseractThemeProvider colorScheme="light">
        <div
          className={`tabrx-card__head ${
            periodHeader ? "tabrx-card__head--period progress-notes-card__header" : ""
          }`}
        >
          {periodHeader ? (
            <PeriodTitle period={periodHeader.period} at={periodHeader.at} />
          ) : (
            <div className="tabrx-card__head-left">
              {modeSwitch}
              {showTitle && <span className="tabrx-card__title">{form?.entryLabel}</span>}
            </div>
          )}
          {!actionsInFooter && <div className="tabrx-card__head-right">{actionButtons}</div>}
          {actionsInFooter && periodHeader && <div className="tabrx-card__head-right">{modeSwitch}</div>}
        </div>
        {periodHeader && !actionsInFooter && <div className="tabrx-card__switch-row">{modeSwitch}</div>}
      </TesseractThemeProvider>
        </>
      )}

      {floatingToolbar && !onDigital && (
        // Admission Assessment, Written: the same Filled By / Created At card the
        // Digital (assessment) view shows at its top.
        <div className="tabrx-assess-filled">
          <FilledByCard
            showBeing={false}
            filledBy={entry.createdBy?.name || ""}
            filledOnText="Created At:"
            role={entry.createdBy?.role || ""}
            showFilledOnDate
            selectedDate={entry.entryDate || entry.createdAt}
            selectedTime={entry.entryDate || entry.createdAt}
          />
        </div>
      )}
      <div className={`tabrx-card__content ${onDigital ? "" : "is-written"}`}>
        {onDigital ? (
          renderDigital()
        ) : (
          <WrittenView key={entry.id} pageCount={urls.length} urls={urls} />
        )}
      </div>

      {author && !actionsInFooter && (
        <TabRxAuthorStrip name={author.name} role={author.role} at={author.at} showDate={showAuthorDate} />
      )}
      {!floatingToolbar && actionsInFooter && (
        <TesseractThemeProvider colorScheme="light">
          <div className="tabrx-card__foot">
            {author && author.name ? (
              // Who wrote it (the time is already in the header).
              <TabRxAuthorStrip compact showDate={false} name={author.name} role={author.role} />
            ) : (
              <span />
            )}
            {footerBar}
          </div>
        </TesseractThemeProvider>
      )}


      {confirmDialog}

      {floatingToolbar && renderFloatingToolbar()}
    </div>
  );
};

export default TabRxEntryCard;
