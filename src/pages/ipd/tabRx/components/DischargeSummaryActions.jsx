import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import dayjs from "dayjs";
import { useSelector } from "react-redux";
import {
  Button,
  Empty,
  SegmentedControl,
  TesseractThemeProvider,
  TPLibraryIcon,
} from "@dhspl-tatvacare/tesseract-ui";
import "@dhspl-tatvacare/tesseract-ui/styles.css";
import ToolbarActions from "../../components/ToolbarActions/ToolbarActions";
import DischargeSummaryReadonly from "../../dischargeSummary/DischargeSummaryReadonly";
import { downloadModule, printModule } from "../../utils/printDownload";
import { defaultIcons } from "../../../../assets/images/icons";
import { WrittenView } from "./TabRxEntryCard";
import TabRxAuthorStrip from "./TabRxAuthorStrip";
import { useTabRxConfirm } from "./useTabRxConfirm";
import toast from "./tabRxToast";
import { usePageImageUrls } from "../hooks/useTabRxEntries";
import { readView, writeView } from "../utils/viewMemory";
import { deleteTabRxEntry, subscribeTabRx } from "../store/tabRxStore";
import { deleteTabRxDraft, getTabRxDraft, tabRxDraftKey } from "../store/tabRxDrafts";
import { isReviewedData } from "../review/reviewSchemas";
import { downloadTabRxEntryPdf, printTabRxEntry } from "../utils/tabRxExport";
import "./TabRxEntryCard.scss";
import "./DischargeSummaryActions.scss";

// Discharge Summary tab, two separate summaries that never mix:
//   AI Smart Summary today's automated summary (tracker + PDF preview, prod toolbar).
//                    The default.
//   Written Summary  the handwritten summary, like the single-entry Write forms:
//                    Written | Digitized switch leads the floating toolbar.
//                    Written   = the handwritten pages
//                    Digitized = the reviewed written values as a summary document
//                                (only the patient's identity comes from the stay)

const FORM_KEY = "dischargeSummary";

export const DISCHARGE_VIEWS = { SMART: "smart", WRITTEN: "written" };
const INNER = { WRITTEN: "written", DIGITIZED: "digitized" };

// Switch in the page header, right after the title (see the scss).
export const DischargeViewSwitch = ({ value, onChange }) => (
  // The provider's own element is the header's flex child (see the scss).
  <TesseractThemeProvider colorScheme="light" className="ds-header-switch">
    <SegmentedControl
      size="sm"
      theme="primary"
      radius={10}
      className="tabrx-card__mode ds-header-switch__control"
      aria-label="Discharge summary"
      value={value}
      onValueChange={onChange}
      options={[
        { value: DISCHARGE_VIEWS.SMART, label: "AI Smart Summary" },
        { value: DISCHARGE_VIEWS.WRITTEN, label: "Written Summary" },
      ]}
    />
  </TesseractThemeProvider>
);

const hasInk = (canvasData) =>
  Object.values(canvasData?.strokesByPage || {}).some((s) => (s || []).length > 0);

// Unsaved handwriting the editor autosaved, when the editor would still offer it
// back (same rule as IpdTabRxEditor; the key follows the saved written summary).
const readDraft = async (admissionId, entry) => {
  const key = tabRxDraftKey({ admissionId, formKey: FORM_KEY, entryId: entry?.id });
  const draft = await getTabRxDraft(key);
  const usable =
    draft &&
    hasInk(draft.canvasData) &&
    (draft.baseVersion ?? 0) === (entry?.contentVersion ?? 0) &&
    (!entry || (draft.savedAt || "") > (entry.updatedAt || ""));
  return usable ? { key, savedAt: draft.savedAt } : null;
};

const formatAt = (iso) => {
  const at = dayjs(iso);
  return at.isValid() ? at.format("D MMM, h:mm A") : "";
};

const penIcon = <TPLibraryIcon name="essential:e-pen" variant="linear" size={22} color="#4B4AD5" />;

export const DischargeWrittenView = ({
  admissionId,
  entry = null, // the written summary (tabRx store), if any
  patientDetails,
  currentUserId = null,
  readOnly = false,
  // Patient identity for the Digitized document header (from the fetched summary).
  patientInformation = null,
  onWrite, // opens the handwriting editor (new or continue)
  onEditWritten, // (entry, { editConfirmed }) -> editor on a digitized entry
  onDigitize, // (entry) -> review page, digitizing first
  onEditDigitized, // (entry) -> review page with the saved values
}) => {
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const [confirm, confirmDialog] = useTabRxConfirm();
  const urls = usePageImageUrls(entry).filter(Boolean);
  const { printSettings } = useSelector((s) => s.printSettings) || {};
  const { frequencyList, timingList } = useSelector((s) => s.doctors) || {};

  const refresh = useCallback(async () => {
    setDraft(admissionId ? await readDraft(admissionId, entry) : null);
  }, [admissionId, entry]);
  useEffect(() => {
    refresh();
    const unsubscribe = subscribeTabRx(() => refresh());
    const onVisible = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      unsubscribe();
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  // Full page height, like the other single-entry written forms.
  const ref = useRef(null);
  const [height, setHeight] = useState(null);
  useLayoutEffect(() => {
    const measure = () => {
      const top = ref.current?.getBoundingClientRect().top ?? 0;
      setHeight(Math.max(420, window.innerHeight - top - 24));
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  const digitized = !!entry && isReviewedData(entry.digitization?.data);
  // Opens on Digitized once there is one, like the Admission Assessment card; a
  // newly digitized entry switches to it once.
  // Remembered per entry for the session, so writing and coming back keeps the view.
  const innerKey = entry?.id ? `discharge-inner:${entry.id}` : null;
  const rememberedInner = () => readView(innerKey, Object.values(INNER));
  const [inner, setInnerState] = useState(
    () => rememberedInner() || (digitized ? INNER.DIGITIZED : INNER.WRITTEN)
  );
  const setInner = (v) => {
    setInnerState(v);
    writeView(innerKey, v);
  };
  const [seen, setSeen] = useState({ id: entry?.id, digitized });
  if (seen.id !== entry?.id || seen.digitized !== digitized) {
    const sameEntry = seen.id === entry?.id;
    setSeen({ id: entry?.id, digitized });
    if (!sameEntry) setInnerState(rememberedInner() || (digitized ? INNER.DIGITIZED : INNER.WRITTEN));
    else setInner(digitized ? INNER.DIGITIZED : INNER.WRITTEN);
  }
  const onDigitizedTab = inner === INNER.DIGITIZED;

  // Digitized document: the written entry's reviewed values only, plus the
  // patient's identity.
  const digitizedData = useMemo(() => {
    if (!digitized) return null;
    const { __reviewed, __values, ...data } = entry.digitization.data;
    return patientInformation && Object.keys(patientInformation).length
      ? { ...data, patientInformation }
      : data;
  }, [digitized, entry, patientInformation]);

  const authorId = entry?.createdBy?.id;
  const isAuthor =
    !entry || authorId == null || (currentUserId != null && String(authorId) === String(currentUserId));
  const canWrite = !readOnly && isAuthor;
  const statusAt = draft?.savedAt || (entry && !digitized ? entry.updatedAt || entry.createdAt : null);
  const hasPages = urls.length > 0;
  const digitizeEntry = () => (hasPages && !draft ? onDigitize(entry) : onWrite());

  const run = async (fn, errorMessage) => {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      toast.error(errorMessage);
    } finally {
      setBusy(false);
    }
  };
  const printPages = () => {
    if (!hasPages) {
      toast.info("There are no saved handwritten pages to print.");
      return;
    }
    run(
      () => printTabRxEntry(entry, { patientDetails, includeDigitized: false }),
      "Could not open the print view. Try again."
    );
  };
  const downloadPages = () => {
    if (!hasPages) {
      toast.info("There are no saved handwritten pages to download.");
      return;
    }
    run(() => downloadTabRxEntryPdf(entry, { patientDetails }), "Could not create the PDF. Try again.");
  };
  const printDigitized = () =>
    run(
      () =>
        printModule("dischargeSummary", printSettings, patientDetails, digitizedData, frequencyList || [], timingList || []),
      "Could not open the print view. Try again."
    );
  const downloadDigitized = () =>
    run(
      () =>
        downloadModule("dischargeSummary", printSettings, patientDetails, digitizedData, frequencyList || [], timingList || []),
      "Could not create the PDF. Try again."
    );

  // Digitized: warn before editing the handwriting (saving changed handwriting
  // removes the digitized version; leaving without changes keeps it).
  const editWritten = async () => {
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
    if (onEditWritten) onEditWritten(entry, { editConfirmed: true });
    else onWrite();
  };

  const discard = async () => {
    const ok = await confirm({
      title: digitized ? "Discard the written summary?" : "Discard this draft?",
      callout: digitized
        ? "The handwritten pages and their digitized version will be removed. This cannot be undone."
        : "The handwritten pages of this summary will be removed. This cannot be undone.",
      calloutTone: "error",
      cancelLabel: "Keep",
      confirmLabel: "Discard",
      tone: "error",
    });
    if (!ok) return;
    try {
      await deleteTabRxDraft(
        tabRxDraftKey({ admissionId, formKey: FORM_KEY, entryId: entry?.id }),
        tabRxDraftKey({ admissionId, formKey: FORM_KEY, entryId: null })
      );
      if (entry) await deleteTabRxEntry(entry.id);
      toast.success(digitized ? "Written summary discarded" : "Draft discarded");
    } catch (e) {
      toast.error("Could not discard. Try again.");
    } finally {
      refresh();
    }
  };

  const nothingWritten = !entry && !draft;
  const discardItem =
    canWrite && !nothingWritten ? [{ key: "discard", label: "Discard", danger: true, onClick: discard }] : [];

  // Written | Digitized leads the floating toolbar (Admission Assessment pattern).
  const innerSwitch = (
    <TesseractThemeProvider colorScheme="light">
      <SegmentedControl
        size="sm"
        theme="neutral"
        radius={10}
        className="tabrx-card__mode tabrx-card__mode--floating"
        aria-label="Written summary view"
        value={inner}
        onValueChange={setInner}
        options={[
          { value: INNER.WRITTEN, label: "Written" },
          { value: INNER.DIGITIZED, label: "Digitized" },
        ]}
      />
    </TesseractThemeProvider>
  );

  let toolbarProps = null;
  if (nothingWritten) {
    // The empty state carries the Write summary button; no toolbar.
    toolbarProps = null;
  } else if (!onDigitizedTab) {
    toolbarProps = digitized
      ? {
          leading: innerSwitch,
          showEditForm: canWrite,
          editBtnText: "Edit written",
          editIcon: penIcon,
          onEdit: editWritten,
          showPreview: false,
          showSettings: false,
          onPrint: printPages,
          onDownload: downloadPages,
          showMoreActions: discardItem.length > 0,
          moreActionsMenuItems: discardItem,
        }
      : {
          leading: (
            <div className="ds-toolbar-leading">
              {innerSwitch}
              {!readOnly && (
                <TesseractThemeProvider colorScheme="light">
                  <Button
                    variant="tonal"
                    theme="primary"
                    size="sm"
                    className="tabrx-ai-btn"
                    leftIcon={<TPLibraryIcon name="magicpen" variant="linear" size={18} />}
                    // Without saved pages (an unsaved draft), Digitize & Save in the editor does it.
                    onClick={digitizeEntry}
                  >
                    Digitize
                  </Button>
                </TesseractThemeProvider>
              )}
            </div>
          ),
          showEditForm: canWrite,
          editBtnText: "Continue writing",
          editIcon: penIcon,
          onEdit: onWrite,
          showPreview: false,
          showSettings: false,
          onPrint: printPages,
          onDownload: downloadPages,
          showMoreActions: discardItem.length > 0,
          moreActionsMenuItems: discardItem,
        };
  } else if (digitized) {
    toolbarProps = {
      leading: innerSwitch,
      showEditForm: !readOnly && !!onEditDigitized,
      editBtnText: "Edit digital",
      onEdit: () => onEditDigitized(entry),
      showPreview: false,
      showSettings: false,
      onPrint: printDigitized,
      onDownload: downloadDigitized,
    };
  } else {
    // Digitized tab before digitizing: Digitize leads (also in the empty state);
    // Print, Download and More stay in place, disabled until there is a version.
    toolbarProps = {
      leading: innerSwitch,
      showEditForm: !readOnly,
      editBtnText: "Digitize",
      editIcon: defaultIcons.magicPen,
      onEdit: digitizeEntry,
      showPreview: false,
      showSettings: false,
      actionsDisabled: true,
      actionsDisabledTooltip: "Digitize the summary first",
      showMoreActions: discardItem.length > 0,
      moreActionsMenuItems: discardItem,
    };
  }

  const renderWritten = () =>
    hasPages ? (
      <WrittenView key={entry.id} pageCount={urls.length} urls={urls} />
    ) : (
      <div className="tabrx-empty">
        <TesseractThemeProvider colorScheme="light">
          <Empty
            icon={<TPLibraryIcon name="essential:e-pen" variant="linear" size={32} />}
            title={draft ? "A draft is in progress" : "No written summary yet"}
            description={
              draft
                ? "Continue writing to finish it, then digitize it."
                : "Write the summary by hand, then digitize it to get the digitized summary."
            }
            action={
              !draft && canWrite ? (
                <Button
                  variant="solid"
                  theme="primary"
                  size="md"
                  leftIcon={<TPLibraryIcon name="essential:e-pen" variant="linear" size={18} />}
                  onClick={onWrite}
                >
                  Write summary
                </Button>
              ) : null
            }
          />
        </TesseractThemeProvider>
      </div>
    );

  const renderDigitized = () =>
    digitized ? (
      <div className="ipd-adm-assess-container-readable ipd-discharge-summary-container-readable">
        <DischargeSummaryReadonly data={digitizedData} />
      </div>
    ) : (
      <div className="tabrx-empty">
        <TesseractThemeProvider colorScheme="light">
          <Empty
            icon={<TPLibraryIcon name="magicpen" variant="linear" size={32} />}
            title="Not digitized yet"
            description="Digitize the handwritten summary to see it here as a summary document."
            action={
              !readOnly ? (
                <Button
                  variant="solid"
                  theme="primary"
                  size="md"
                  leftIcon={<TPLibraryIcon name="magicpen" variant="linear" size={18} />}
                  onClick={digitizeEntry}
                >
                  Digitize
                </Button>
              ) : null
            }
          />
        </TesseractThemeProvider>
      </div>
    );

  return (
    <div
      ref={ref}
      className="tabrx-card tabrx-card--fill tabrx-card--bare ds-written"
      style={height ? { height } : undefined}
    >
      {/* Who wrote it and when, plus the draft status: at the top, clear of the
          floating toolbar. */}
      {!onDigitizedTab && ((entry && hasPages) || (statusAt && canWrite)) && (
        <TabRxAuthorStrip
          name={entry?.createdBy?.name}
          role={entry?.createdBy?.role}
          at={entry ? entry.entryDate || entry.createdAt : null}
          note={statusAt && canWrite ? `(Draft saved ${formatAt(statusAt)})` : null}
        />
      )}
      <div className={`tabrx-card__content ${onDigitizedTab && digitized ? "" : "is-written"}`}>
        {onDigitizedTab && !nothingWritten ? renderDigitized() : renderWritten()}
      </div>
      {toolbarProps && (
        <div className="ipd-toolbar-edit-custom-print-download tabrx-floating-toolbar">
          <ToolbarActions {...toolbarProps} />
        </div>
      )}
      {confirmDialog}
    </div>
  );
};
