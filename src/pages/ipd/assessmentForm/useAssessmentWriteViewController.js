/**
 * useAssessmentWriteViewController: behaviour of the Admission Assessment Write Form surface,
 * shared by the legacy view (assessmentForm/AssessmentWriteView.jsx) and the v2 view
 * (v2/assessment/preview/AssessmentWriteViewV2.jsx).
 * Moved VERBATIM from AssessmentWriteView.jsx lines 52-249 (git HEAD 69d3d75dc), plus the
 * edit-window gate from lines 269-274 (computed after the empty-entry return at HEAD; it is a
 * pure derivation of visibleEntry and isOnlyViewMode, so computing it here is identical).
 * Do not edit behaviour here. Presentation lives in the views.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { getTokenData } from "../../../utils/utils";
import toast from "../tabRx/components/tabRxToast";
import {
  TAB_RX_EDITOR_ROUTE,
  TAB_RX_REVIEW_ROUTE,
} from "../tabRx/constants";
import {
  isWrittenAssessment,
  listTabRxEntries,
  subscribeTabRx,
  unwrapRowToTabRx,
} from "../tabRx/services/writtenEntriesApi";
import {
  isSameDay,
  isWithinEditableWindow,
} from "../progressNotes/utils/helper";

/** Stable fingerprint so we skip setState when list data did not change. */
export const entryFingerprint = (entry) => {
  if (!entry) return "";
  const files = (entry.smartIpdFiles || []).join(",");
  const reviewed = entry.reviewedData ? "1" : "0";
  const ocr = entry.ocrData ? "1" : "0";
  return `${entry.id || entry._id || ""}:${entry.contentVersion ?? 0}:${files}:${reviewed}:${ocr}`;
};

const useAssessmentWriteViewController = ({
  patientDetails,
  patient_data,
  fromTab,
  isOnlyViewMode,
  onPrintPreview,
  onPrint,
  onSettings,
  onDownload,
}) => {
  const navigate = useNavigate();
  // Primitives only — avoid re-running the list effect on every assessments object identity change.
  const assessmentId = useSelector((s) => s.assessment.assessmentId);
  const smartIpdFilesKey = useSelector((s) =>
    (s.assessment.assessmentsData?.smartIpdFiles || []).join(",")
  );
  const authorName = useSelector(
    (s) => s.assessment.assessmentsFilledByData?.createdByName || ""
  );
  const authorRole = useSelector(
    (s) => s.assessment.assessmentsFilledByData?.createdByRole || ""
  );
  const authorId = useSelector(
    (s) => s.assessment.assessmentsFilledByData?.createdBy || null
  );
  const assessmentsData = useSelector((s) => s.assessment.assessmentsData);
  // Ref so the list effect can read the latest bag without depending on object identity.
  const assessmentsDataRef = useRef(assessmentsData);
  assessmentsDataRef.current = assessmentsData;

  const currentUserId = useMemo(() => {
    try {
      const t = getTokenData() || {};
      return String(t.user_id || t.userId || t.um_id || "");
    } catch {
      return "";
    }
  }, []);
  const patientId = patientDetails?.details?.id;
  const admissionId =
    patientDetails?.admissionId || patientDetails?.admission_id;

  const [writtenEntry, setWrittenEntry] = useState(null);
  // Redux already has the saved write form while the list request is in flight.
  // Rendering the typed form in that gap is the flash after digitize save.
  const reduxWrittenEntry = useMemo(() => {
    if (!assessmentId || !isWrittenAssessment(assessmentsData)) return null;
    return unwrapRowToTabRx(
      {
        _id: assessmentId,
        createdByName: authorName,
        createdByRole: authorRole,
        createdBy: authorId,
        assessment: assessmentsData,
      },
      "assessment"
    );
  }, [assessmentId, assessmentsData, authorName, authorRole, authorId]);
  const visibleEntry = writtenEntry || reduxWrittenEntry;
  const [tick, setTick] = useState(0);
  const fingerprintRef = useRef("");

  useEffect(() => subscribeTabRx(() => setTick((n) => n + 1)), []);

  const applyEntry = useCallback((next) => {
    const fp = entryFingerprint(next);
    if (fp === fingerprintRef.current) return;
    fingerprintRef.current = fp;
    setWrittenEntry(next);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!patientId || !admissionId) {
        applyEntry(null);
        return;
      }
      // Live list so file URLs / reviewedData match after save.
      const rows = await listTabRxEntries({
        patientId,
        admissionId,
        formKey: "assessment",
      });
      if (cancelled) return;
      if (rows[0]) {
        applyEntry(rows[0]);
        return;
      }
      // Fallback when list is empty but Redux already has handwriting file names.
      const bag = assessmentsDataRef.current;
      if (assessmentId && smartIpdFilesKey && isWrittenAssessment(bag)) {
        applyEntry(
          unwrapRowToTabRx(
            {
              _id: assessmentId,
              createdByName: authorName,
              createdByRole: authorRole,
              createdBy: authorId,
              assessment: bag,
            },
            "assessment"
          )
        );
        return;
      }
      applyEntry(null);
    })();
    return () => {
      cancelled = true;
    };
  }, [
    patientId,
    admissionId,
    assessmentId,
    smartIpdFilesKey,
    authorName,
    authorRole,
    authorId,
    tick,
    applyEntry,
  ]);

  const handleDigitizeEntry = useCallback(
    (entry) => {
      const fileNames = entry?.smartIpdFiles || [];
      if (!fileNames.length) {
        toast.error("No written pages to digitize");
        return;
      }
      navigate(TAB_RX_REVIEW_ROUTE, {
        state: {
          patient_data,
          patientDetails,
          fromTab,
          formKey: "assessment",
          entryId: entry.id || entry._id,
          redigitize: true,
          smartIpdFiles: fileNames,
          smartIpdUuid: entry.smartIpdUuid,
          pageMetadata: entry.pageMetadata,
          prescoTemplateId: entry.prescoTemplateId,
          timePeriod: entry.timePeriod,
          entryDate: entry.entryDate,
          createdBy: entry.createdBy,
        },
      });
    },
    [patient_data, patientDetails, fromTab, navigate]
  );

  const handleEditWritten = useCallback(
    (entry) => {
      navigate(TAB_RX_EDITOR_ROUTE, {
        state: {
          patient_data,
          patientDetails,
          fromTab,
          formKey: "assessment",
          entryId: entry?.id || entry?._id,
        },
      });
    },
    [navigate, patient_data, patientDetails, fromTab]
  );

  const handleEditDigital = useCallback(
    (entry) => {
      navigate(TAB_RX_REVIEW_ROUTE, {
        state: {
          patient_data,
          patientDetails,
          fromTab,
          formKey: "assessment",
          entryId: entry?.id || entry?._id,
          ocrData: entry?.ocrData,
          reviewedData: entry?.reviewedData,
          smartIpdFiles: entry?.smartIpdFiles,
          smartIpdUuid: entry?.smartIpdUuid,
          prescoTemplateId: entry?.prescoTemplateId,
          timePeriod: entry?.timePeriod,
        },
      });
    },
    [navigate, patient_data, patientDetails, fromTab]
  );

  // Print / settings stay on the floating toolbar; no typed AssessmentsForm embed
  // (that form reads location.state and can navigate(-1) when mounted as fallback).
  const fallbackActions = useMemo(
    () => ({
      onEdit: null,
      onPrintPreview,
      onPrint,
      onSettings,
      onDownload,
    }),
    [onPrintPreview, onPrint, onSettings, onDownload]
  );

  const digitalFallbackAuthor = useMemo(
    () => ({
      name: visibleEntry?.createdBy?.name || authorName,
      role: visibleEntry?.createdBy?.role || authorRole,
      at: visibleEntry?.entryDate || visibleEntry?.createdAt,
    }),
    [visibleEntry, authorName, authorRole]
  );

  const createdAt = visibleEntry?.createdAt || visibleEntry?.entryDate;
  // Match Progress 24h/same-day; typed Assessment edit stays on the typed toolbar path.
  const withinWindow =
    isWithinEditableWindow(createdAt, 24) || isSameDay(createdAt);
  const baseCanEdit = !isOnlyViewMode;
  const canEdit = baseCanEdit && withinWindow;

  return {
    visibleEntry,
    currentUserId,
    handleDigitizeEntry,
    handleEditWritten,
    handleEditDigital,
    fallbackActions,
    digitalFallbackAuthor,
    createdAt,
    withinWindow,
    baseCanEdit,
    canEdit,
  };
};

export default useAssessmentWriteViewController;
