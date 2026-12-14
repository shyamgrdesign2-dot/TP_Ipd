import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { usePageImageUrls } from "../hooks/usePageImageUrls";
import {
  listTabRxEntries,
  subscribeTabRx,
} from "../services/writtenEntriesApi";
import { isReviewedData } from "../review/reviewSchemas";
import {
  TAB_RX_EDITOR_ROUTE,
  TAB_RX_REVIEW_ROUTE,
} from "../constants";
import {
  downloadTabRxEntryPdf,
  printTabRxEntry,
} from "../utils/tabRxExport";
import { downloadModule, printModule } from "../../utils/printDownload";
import toast from "./tabRxToast";

/**
 * useDischargeWrittenController: behaviour of the Written Summary of the Discharge Summary tab
 * (one handwritten summary per admission): load + live subscription, Written / Digitized view,
 * editor and review navigation, digitized print / download, and the floating-toolbar action
 * model. Shared by the legacy view (DischargeSummaryActions.jsx DischargeWrittenView) and the
 * v2 view (v2/handwritten/DischargeWrittenViewV2.jsx).
 * Moved VERBATIM from DischargeSummaryActions.jsx (git HEAD 69d3d75dc): lines 39-40, body
 * 66-193, the toolbar model 213-263 (now `toolbarModel()`, without the `leading` node, which
 * each view puts first), and the inline Digitize onClick of line 318 (`digitizeOrWrite`).
 * Do not edit behaviour here. Presentation lives in the views.
 */

export const INNER = { WRITTEN: "written", DIGITIZED: "digitized" };
export const FORM_KEY = "dischargeSummary";

export default function useDischargeWrittenController({
  patientDetails,
  patient_data,
  fromTab,
  readOnly = false,
}) {
  const navigate = useNavigate();
  const printSettings = useSelector((state) => state.printSettings.printSettings);
  const { frequencyList, timingList } = useSelector((state) => state.doctors);
  const patientId = patientDetails?.details?.id;
  const admissionId = patientDetails?.admissionId || patientDetails?.admission_id;
  const [entry, setEntry] = useState(null);
  const [inner, setInner] = useState(INNER.WRITTEN);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!patientId || !admissionId) {
      setEntry(null);
      return;
    }
    const rows = await listTabRxEntries({
      patientId,
      admissionId,
      formKey: FORM_KEY,
    });
    setEntry(rows[0] || null);
  }, [patientId, admissionId]);

  useEffect(() => {
    load();
    return subscribeTabRx(() => load());
  }, [load]);

  const urls = usePageImageUrls(entry).filter(Boolean);
  const hasPages = urls.length > 0;
  const digitized = !!entry && isReviewedData(entry.digitization?.data);
  const onDigitizedTab = inner === INNER.DIGITIZED;

  useEffect(() => {
    if (digitized) setInner(INNER.DIGITIZED);
  }, [digitized, entry?.id]);

  const openEditor = () => {
    navigate(TAB_RX_EDITOR_ROUTE, {
      state: {
        patient_data,
        patientDetails,
        fromTab,
        formKey: FORM_KEY,
        entryId: entry?.id || entry?._id || null,
      },
    });
  };

  const openReview = (redigitize) => {
    if (!entry) {
      openEditor();
      return;
    }
    navigate(TAB_RX_REVIEW_ROUTE, {
      state: {
        patient_data,
        patientDetails,
        fromTab,
        formKey: FORM_KEY,
        entryId: entry.id || entry._id,
        redigitize: !!redigitize,
        smartIpdFiles: entry.smartIpdFiles,
        smartIpdUuid: entry.smartIpdUuid,
        pageMetadata: entry.pageMetadata,
        prescoTemplateId: entry.prescoTemplateId,
        timePeriod: entry.timePeriod,
        entryDate: entry.entryDate,
        createdBy: entry.createdBy,
        ocrData: entry.ocrData,
        reviewedData: entry.reviewedData,
      },
    });
  };

  const digitalBody = () => {
    const values = entry?.reviewedData || entry?.digitization?.data?.__values;
    if (!values || typeof values !== "object") return null;
    return {
      ...values,
      isDigitized: true,
      createdAt: entry.createdAt || entry.entryDate,
      createdByName: entry.createdBy?.name,
    };
  };

  const printDigitized = () => {
    const body = digitalBody();
    if (!body) {
      toast.info("This summary is not digitised.");
      return Promise.resolve();
    }
    return printModule(
      "dischargeSummary",
      printSettings,
      patientDetails,
      body,
      frequencyList || [],
      timingList || []
    );
  };

  const downloadDigitized = () => {
    const body = digitalBody();
    if (!body) {
      toast.info("This summary is not digitised.");
      return Promise.resolve();
    }
    return downloadModule(
      "dischargeSummary",
      printSettings,
      patientDetails,
      body,
      frequencyList || [],
      timingList || []
    );
  };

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

  const toolbarModel = () => {
    let toolbarProps = null;
    if (!entry && !hasPages) {
      toolbarProps = null;
    } else if (!onDigitizedTab) {
      toolbarProps = {
        showEditForm: !readOnly,
        editBtnText: digitized ? "Edit written" : "Continue writing",
        onEdit: openEditor,
        showPreview: false,
        showSettings: false,
        showPrint: true,
        showDownload: true,
        onPrint: () =>
          run(
            () => printTabRxEntry(entry, { patientDetails }),
            "Could not open the print view. Try again."
          ),
        onDownload: () =>
          run(
            () => downloadTabRxEntryPdf(entry, { patientDetails }),
            "Could not create the PDF. Try again."
          ),
      };
    } else if (digitized) {
      toolbarProps = {
        showEditForm: !readOnly,
        editBtnText: "Edit digital",
        onEdit: () => openReview(false),
        showPreview: false,
        showSettings: false,
        showPrint: true,
        showDownload: true,
        onPrint: () =>
          run(printDigitized, "Could not open the print view. Try again."),
        onDownload: () =>
          run(downloadDigitized, "Could not create the PDF. Try again."),
      };
    } else {
      toolbarProps = {
        showEditForm: !readOnly,
        editBtnText: "Digitize",
        onEdit: () => (hasPages ? openReview(true) : openEditor()),
        showPreview: false,
        showSettings: false,
        showPrint: false,
        showDownload: false,
      };
    }
    return toolbarProps;
  };

  const digitizeOrWrite = () => (hasPages ? openReview(true) : openEditor());

  return {
    entry,
    inner,
    setInner,
    busy,
    load,
    urls,
    hasPages,
    digitized,
    onDigitizedTab,
    openEditor,
    openReview,
    digitalBody,
    printDigitized,
    downloadDigitized,
    run,
    toolbarModel,
    digitizeOrWrite,
  };
}
