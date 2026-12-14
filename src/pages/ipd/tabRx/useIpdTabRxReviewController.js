import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { TAB_RX_FORMS, TAB_RX_EDITOR_ROUTE } from "./constants";
import {
  getTabRxEntry,
  digitizeAndSaveOcr,
  saveReviewedProgressNote,
  loadPrescoFormJson,
} from "./services/writtenEntriesApi";
import { usePageImageUrls } from "./hooks/usePageImageUrls";
import toast from "./components/tabRxToast";
import {
  normalizeSchema,
  augmentSchemaWithValues,
  nestedToFlat,
  mergeDigitizedValues,
  flatToNested,
  emptyFlatValues,
} from "./review/formSheet/schemaUtils";
import { clampSplit, formToValues, valuesToForm, withOtSurgery } from "./ipdTabRxReviewHelpers";

/**
 * useIpdTabRxReviewController: behaviour of the digitize review page: entry load, the digitize
 * run (with stale-run guard), reviewed-values reopen, the Progress-only fallback form, save of
 * the reviewed values, navigation, and the resizable split. Shared by the legacy view
 * (IpdTabRxReview.jsx) and the v2 view (v2/handwritten/TabRxReviewV2.jsx).
 * Moved VERBATIM from IpdTabRxReview.jsx (git HEAD 69d3d75dc): body 125-497 and 500
 * (saveDisabled), plus the inline JSX handlers of lines 667 (retryLoad), 694 / 728 / 782
 * (retryDigitize) and 736 (fillByHand). `onSplitKeyDown` is the arrow-key resize of the split
 * handle from the working tree before this run (kept behaviour hunk, see
 * docs/ipd-v2/restore/handwritten.md). Do not edit behaviour here. Presentation lives in the
 * views.
 */
export default function useIpdTabRxReviewController() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const formKey = state?.formKey || "progress";
  const title = TAB_RX_FORMS[formKey]?.title || "Progress Notes";
  const entryLabel = TAB_RX_FORMS[formKey]?.entryLabel || "Progress Note";
  const patientDetails = state?.patientDetails;
  const patient_data = state?.patient_data;
  const fromTab = state?.fromTab;
  const patientId = patientDetails?.details?.id;
  const admissionId =
    patientDetails?.admissionId || patientDetails?.admission_id;
  const entryId = state?.entryId;
  const forceDigitize = !!state?.redigitize;

  const [entry, setEntry] = useState(null);
  // Dynamic Form Studio schema + flat values (preferred).
  const [schema, setSchema] = useState(null);
  const [flatValues, setFlatValues] = useState(null);
  // Legacy Progress-only form when formJson is missing.
  const [legacyForm, setLegacyForm] = useState(null);
  const [schemaUnavailable, setSchemaUnavailable] = useState(false);
  const [digitizing, setDigitizing] = useState(true);
  const [digitizeFailed, setDigitizeFailed] = useState(false);
  const [nothingRead, setNothingRead] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [leftPercent, setLeftPercent] = useState(48);
  const splitRef = useRef(null);
  const runIdRef = useRef(0);
  const formPaneRef = useRef(null);

  const hasEditableForm = !!(schema && flatValues) || !!legacyForm;

  // Open the digitized form at the first section. Content arriving after the
  // loader would otherwise pin the pane to the bottom.
  useLayoutEffect(() => {
    if (digitizing) return undefined;
    const pane = formPaneRef.current;
    if (!pane) return undefined;
    const toTop = () => {
      pane.scrollTop = 0;
      const fields = pane.querySelector(".tabrx-review__fields");
      if (fields) fields.scrollTop = 0;
    };
    toTop();
    const frame = requestAnimationFrame(toTop);
    return () => cancelAnimationFrame(frame);
  }, [digitizing, schema, legacyForm]);

  const clearEditable = useCallback(() => {
    setSchema(null);
    setFlatValues(null);
    setLegacyForm(null);
  }, []);

  const applyFormJsonAndValues = useCallback(
    (formJson, nestedValues, note) => {
      const values = withOtSurgery(formKey, nestedValues, note);
      if (formJson && typeof formJson === "object") {
        const nextSchema = augmentSchemaWithValues(
          normalizeSchema(formJson),
          values
        );
        setSchema(nextSchema);
        setFlatValues(nestedToFlat(nextSchema, values));
        setLegacyForm(null);
        setSchemaUnavailable(false);
        return true;
      }
      setSchema(null);
      setFlatValues(null);
      if (formKey === "progress") {
        setLegacyForm(valuesToForm(values));
        setSchemaUnavailable(false);
        return true;
      }
      setLegacyForm(null);
      setSchemaUnavailable(true);
      return false;
    },
    [formKey]
  );

  const setFlatValue = useCallback((id, value) => {
    setFlatValues((prev) => ({ ...(prev || {}), [id]: value }));
  }, []);

  // Prefer live entry; seed from navigation state so images resolve immediately.
  const previewEntry = useMemo(() => {
    if (entry) return entry;
    if (!entryId && !state?.smartIpdFiles?.length) return null;
    return {
      id: entryId || "pending",
      smartIpdFiles: state?.smartIpdFiles || [],
      pageImages: state?.pageImages || [],
      pageUrls: state?.pageUrls || [],
      contentVersion: 0,
      createdBy: state?.createdBy,
      entryDate: state?.entryDate || state?.timePeriod,
    };
  }, [entry, entryId, state]);

  const pageUrls = usePageImageUrls(previewEntry).filter(Boolean);

  const goPatient = useCallback(() => {
    navigate("/ipd/patient-details", {
      state: {
        patient_data,
        patientDetails,
        fromTab,
        activeTab: formKey,
      },
    });
  }, [navigate, patient_data, patientDetails, fromTab, formKey]);

  const openEditor = () => {
    navigate(TAB_RX_EDITOR_ROUTE, {
      state: {
        patient_data,
        patientDetails,
        fromTab,
        formKey,
        entryId,
      },
    });
  };

  const runDigitize = useCallback(
    async (note) => {
      const fileNames = note?.smartIpdFiles || state?.smartIpdFiles || [];
      if (!fileNames.length) {
        setDigitizing(false);
        setLoadError(false);
        setDigitizeFailed(false);
        setNothingRead(false);
        clearEditable();
        toast.error("No written pages to digitize");
        return;
      }
      const runId = ++runIdRef.current;
      setDigitizing(true);
      setDigitizeFailed(false);
      setNothingRead(false);
      setLoadError(false);
      setSchemaUnavailable(false);
      try {
        const digi = await digitizeAndSaveOcr({
          patientId,
          admissionId,
          entryId: note?.id || entryId,
          fileNames,
          formKey,
          templateId:
            note?.prescoTemplateId || state?.prescoTemplateId || undefined,
          entryMeta: {
            entryDate: note?.entryDate || state?.entryDate,
            timePeriod: note?.timePeriod || state?.timePeriod,
            createdBy: note?.createdBy,
            smartIpdUuid: note?.smartIpdUuid || state?.smartIpdUuid,
            smartIpdFiles: fileNames,
            pageMetadata: note?.pageMetadata || state?.pageMetadata,
            prescoTemplateId:
              note?.prescoTemplateId || state?.prescoTemplateId,
          },
        });
        if (runId !== runIdRef.current) return;
        if (digi.empty || !digi.ocrData) {
          setNothingRead(true);
          clearEditable();
          // Keep schema available so "Fill by hand" can open FormSheet.
          if (digi.formJson) {
            setSchema(normalizeSchema(digi.formJson));
          } else if (formKey === "progress") {
            setSchema(null);
          } else {
            setSchemaUnavailable(true);
          }
          setEntry((prev) =>
            prev
              ? {
                  ...prev,
                  prescoTemplateId: digi.templateId || prev.prescoTemplateId,
                }
              : prev
          );
        } else {
          applyFormJsonAndValues(digi.formJson, digi.ocrData, note);
          setEntry((prev) =>
            prev
              ? {
                  ...prev,
                  ocrData: digi.ocrData,
                  prescoTemplateId: digi.templateId || prev.prescoTemplateId,
                  reviewedData: null,
                  digitization: {
                    status: "none",
                    data: null,
                    ocrPending: true,
                  },
                }
              : prev
          );
        }
      } catch (e) {
        if (runId !== runIdRef.current) return;
        console.error("[IpdTabRxReview] digitize failed", e);
        setDigitizeFailed(true);
        clearEditable();
        toast.error(e?.message || "Could not read the handwriting");
      } finally {
        if (runId === runIdRef.current) setDigitizing(false);
      }
    },
    [
      patientId,
      admissionId,
      entryId,
      formKey,
      state,
      clearEditable,
      applyFormJsonAndValues,
    ]
  );

  useEffect(() => {
    if (!patientDetails) {
      navigate("/ipd/inPatients", { replace: true });
      return undefined;
    }
    let cancelled = false;
    (async () => {
      try {
        let note = null;
        if (entryId && patientId && admissionId) {
          note = await getTabRxEntry(entryId, {
            patientId,
            admissionId,
            formKey,
          });
        }
        if (cancelled) return;
        if (!note && state?.smartIpdFiles?.length) {
          note = {
            id: entryId,
            smartIpdFiles: state.smartIpdFiles,
            smartIpdUuid: state.smartIpdUuid,
            prescoTemplateId: state.prescoTemplateId,
            pageMetadata: state.pageMetadata,
            entryDate: state.entryDate,
            timePeriod: state.timePeriod,
            createdBy: state.createdBy,
            ocrData: state.ocrData,
            reviewedData: state.reviewedData,
          };
        }
        if (!note) {
          setLoadError(true);
          setDigitizing(false);
          return;
        }
        setEntry(note);

        const hasReviewed = !!note.reviewedData;
        if (hasReviewed && !forceDigitize) {
          const nested = mergeDigitizedValues(
            note.ocrData || state?.ocrData,
            state?.reviewedData || note.reviewedData
          );
          const { formJson } = await loadPrescoFormJson({
            formKey,
            templateId: note.prescoTemplateId || state?.prescoTemplateId,
          });
          if (cancelled) return;
          applyFormJsonAndValues(formJson, nested, note);
          setDigitizing(false);
          return;
        }
        await runDigitize(note);
      } catch (e) {
        if (cancelled) return;
        console.error("[IpdTabRxReview] load failed", e);
        setLoadError(true);
        setDigitizing(false);
      }
    })();
    return () => {
      cancelled = true;
      runIdRef.current += 1;
    };
  }, [
    patientDetails,
    entryId,
    patientId,
    admissionId,
    navigate,
    forceDigitize,
    reloadKey,
    runDigitize,
    applyFormJsonAndValues,
    state?.reviewedData,
    state?.smartIpdFiles,
    state?.ocrData,
    state?.prescoTemplateId,
    formKey,
  ]);

  const setRoot = (key, value) =>
    setLegacyForm((prev) => ({ ...prev, [key]: value }));
  const setVital = (key, value) =>
    setLegacyForm((prev) => ({
      ...prev,
      vitals: { ...prev.vitals, [key]: value },
    }));

  const handleSave = async () => {
    if (saving || !hasEditableForm) return;
    setSaving(true);
    try {
      let reviewedValues = null;
      if (schema && flatValues) {
        reviewedValues = flatToNested(schema, flatValues);
      } else if (formKey === "progress" && legacyForm) {
        reviewedValues = formToValues(legacyForm);
      } else {
        toast.error("Template form is unavailable — cannot save review");
        setSaving(false);
        return;
      }
      await saveReviewedProgressNote({
        patientId,
        admissionId,
        entryId: entry?.id || entryId,
        formKey,
        reviewedValues,
        entryMeta: {
          entryDate: entry?.entryDate || state?.entryDate,
          timePeriod: entry?.timePeriod || state?.timePeriod,
          smartIpdFiles: entry?.smartIpdFiles || state?.smartIpdFiles,
          smartIpdUuid: entry?.smartIpdUuid || state?.smartIpdUuid,
          pageMetadata: entry?.pageMetadata || state?.pageMetadata,
          prescoTemplateId: entry?.prescoTemplateId || state?.prescoTemplateId,
          ocrData: entry?.ocrData || state?.ocrData,
          createdBy: entry?.createdBy,
        },
      });
      toast.success(`Digital ${entryLabel} saved`);
      goPatient();
    } catch (e) {
      console.error("[IpdTabRxReview] save failed", e);
      toast.error(e?.message || "Could not save the reviewed note");
    } finally {
      setSaving(false);
    }
  };

  const startResize = (e) => {
    e.preventDefault();
    const el = splitRef.current;
    if (!el) return;
    const onMove = (ev) => {
      const rect = el.getBoundingClientRect();
      const pct = ((ev.clientX - rect.left) / rect.width) * 100;
      setLeftPercent(clampSplit(pct));
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };


  const saveDisabled = digitizing || saving || !hasEditableForm;

  // Inline JSX handlers of the legacy view, moved here by name.
  const retryLoad = () => setReloadKey((k) => k + 1);

  const retryDigitize = () => entry && runDigitize(entry);

  const fillByHand = () => {
    setNothingRead(false);
    if (schema) {
      setFlatValues(emptyFlatValues(schema));
      setSchemaUnavailable(false);
    } else if (formKey === "progress") {
      setLegacyForm(valuesToForm({}));
      setSchemaUnavailable(false);
    } else {
      setSchemaUnavailable(true);
      toast.error(
        "Template form is unavailable — publish formJson in Form Studio"
      );
    }
  };

  // Arrow keys move the split handle by 5 percent (kept working-tree behaviour hunk).
  const onSplitKeyDown = (event) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const step = event.key === "ArrowLeft" ? -5 : 5;
    setLeftPercent((current) => clampSplit(current + step));
  };

  return {
    navigate,
    state,
    formKey,
    title,
    entryLabel,
    patientDetails,
    patient_data,
    fromTab,
    patientId,
    admissionId,
    entryId,
    forceDigitize,
    entry,
    setEntry,
    schema,
    setSchema,
    flatValues,
    setFlatValues,
    legacyForm,
    setLegacyForm,
    schemaUnavailable,
    setSchemaUnavailable,
    digitizing,
    digitizeFailed,
    nothingRead,
    setNothingRead,
    loadError,
    saving,
    reloadKey,
    setReloadKey,
    leftPercent,
    setLeftPercent,
    splitRef,
    formPaneRef,
    hasEditableForm,
    setFlatValue,
    previewEntry,
    pageUrls,
    goPatient,
    openEditor,
    runDigitize,
    setRoot,
    setVital,
    handleSave,
    startResize,
    saveDisabled,
    retryLoad,
    retryDigitize,
    fillByHand,
    onSplitKeyDown,
  };
}
