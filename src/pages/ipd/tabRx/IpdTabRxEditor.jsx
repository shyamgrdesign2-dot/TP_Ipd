import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import dayjs from "dayjs";
import { DatePicker, Select, TimePicker } from "antd";
import {
  Button,
  Chip,
  Divider,
  LoadingIndicator,
  TesseractThemeProvider,
  TPLibraryIcon,
  Tooltip,
} from "@dhspl-tatvacare/tesseract-ui";
import "@dhspl-tatvacare/tesseract-ui/styles.css";
import TabRxCanvas from "./canvas/TabRxCanvas";
import { getMetadata, getTemplates } from "./canvas/services/templateService";
import { getTokenData } from "../../../utils/utils";
import useOnlyViewMode from "../../../hooks/useOnlyViewMode";
import { DIGITIZE_STATUS, TAB_RX_FORMS, TAB_RX_REVIEW_ROUTE } from "./constants";
import { isReviewedData } from "./review/reviewSchemas";
import { useTabRxConfirm } from "./components/useTabRxConfirm";
import { getFormTemplatePref, setFormTemplatePref } from "./services/tabRxDigitize";
import { getTabRxEntry, listTabRxEntries, saveTabRxEntry } from "./store/tabRxStore";
import { deleteTabRxDraft, getTabRxDraft, putTabRxDraft, tabRxDraftKey } from "./store/tabRxDrafts";
import "./canvas/TabRxCanvas.scss";
import "./components/TabRxEntryCard.scss";
import "./IpdTabRxEditor.scss";
import toast from "./components/tabRxToast";

// Room kept left of the page for the floating pen toolbar (matches the scss padding).
const TOOLBAR_GUTTER = 104;
const TIME_PERIODS = ["Morning", "Afternoon", "Evening", "Night"];

const periodForHour = (h) => (h < 12 ? "Morning" : h < 17 ? "Afternoon" : h < 21 ? "Evening" : "Night");

// Touch screens (iPad) get 44px header controls.
const isCoarsePointer = () =>
  typeof window !== "undefined" && !!window.matchMedia?.("(pointer: coarse)").matches;

const hasInk = (canvasData) =>
  Object.values(canvasData?.strokesByPage || {}).some((s) => (s || []).length > 0);

// Extra history entry that keeps the editor open when Back is pressed with unsaved
// work. Marked so a reloaded editor can tell it is sitting on one.
const pushGuard = () =>
  window.history.pushState({ ...(window.history.state || {}), tabRxGuard: true }, "");

const LEAVE_CONFIRM = {
  title: "Leave without saving?",
  callout: "Your changes have not been saved and will be lost if you leave now.",
  calloutTone: "warning",
  cancelLabel: "Keep editing",
  confirmLabel: "Discard changes",
  tone: "error",
};

// Tab Form editor: handwrite an IPD form entry on the canvas.
//   Save            keeps the handwriting (with auto-digitize on, behaves like Digitize & Save)
//   Digitize & Save keeps the handwriting, then opens the review page (handwriting left,
//                   structured form right); saving there is what shows in the preview.
const IpdTabRxEditor = () => {
  const { state, pathname } = useLocation();
  const navigate = useNavigate();
  const { patient_data, patientDetails, fromTab, formKey = "progress", entryId } = state || {};
  const form = TAB_RX_FORMS[formKey] || TAB_RX_FORMS.progress;
  // Discharge Summary is written over time: Save keeps it as a draft the doctor
  // continues from the tab, until Digitize & Save turns it into the summary.
  const savesAsDraft = formKey === "dischargeSummary";
  const { profile } = useSelector((s) => s.doctors) || {};
  const { user_id: userId } = getTokenData() || {};
  // Discharged or referral patients are view-only, same rule as the patient details page.
  const isOnlyViewMode = useOnlyViewMode();
  const patientId = patientDetails?.details?.id;
  const admissionId = patientDetails?.admissionId || patientDetails?.admission_id;

  const canvasRef = useRef(null);
  const [confirm, confirmDialog] = useTabRxConfirm();
  const [entry, setEntry] = useState(null);
  const [booting, setBooting] = useState(true);
  const [filledDate, setFilledDate] = useState(dayjs());
  const [filledTime, setFilledTime] = useState(dayjs());
  const [timePeriod, setTimePeriod] = useState(periodForHour(dayjs().hour()));
  // Set once the doctor picks a period themselves; until then it follows the time.
  const periodTouchedRef = useRef(false);
  // Unsaved handwriting restored from a local draft (used as the canvas's start).
  const [draftCanvas, setDraftCanvas] = useState(null);
  const [inkTick, setInkTick] = useState(0);
  const [coarse] = useState(isCoarsePointer);
  // Typed notes from older entries are carried through on save.
  const [typedNotes, setTypedNotes] = useState("");
  const [showTemplateDrawer, setShowTemplateDrawer] = useState(false);
  // Handwriting changes and date/time/period changes are tracked apart: only new ink
  // outdates the digitized version, but both count as unsaved work when leaving.
  const [inkDirty, setInkDirty] = useState(false);
  const [metaDirty, setMetaDirty] = useState(false);
  const dirty = inkDirty || metaDirty;
  const [saving, setSaving] = useState(null); // null | "save" | "digitize"
  const [loadError, setLoadError] = useState(false);

  // Doctor's canvas preference (same metadata the OPD Tab Rx uses).
  const [metadataLoaded, setMetadataLoaded] = useState(false);
  const [isSelectLetterHead, setIsSelectLetterHead] = useState(null);
  const [userFormatPref, setUserFormatPref] = useState(null);
  const [initialTemplateId, setInitialTemplateId] = useState("blank");

  useEffect(() => {
    if (!patientDetails || !admissionId) navigate("/ipd/inPatients", { replace: true });
  }, [patientDetails, admissionId, navigate]);

  // Load the entry being continued. Admission Assessment has one handwritten record
  // per admission, so starting it again reopens that record.
  const loadedEntryIdRef = useRef(null);
  // Set when this editor started as a Repeat of another entry.
  const repeatingRef = useRef(false);
  const isOnlyViewModeRef = useRef(isOnlyViewMode);
  isOnlyViewModeRef.current = isOnlyViewMode;

  useEffect(() => {
    if (entryId && entryId === loadedEntryIdRef.current) return undefined;
    let cancelled = false;
    const boot = async () => {
      try {
        let existing = entryId ? await getTabRxEntry(entryId) : null;
        if (!existing && form.singleEntry && admissionId) {
          existing = (await listTabRxEntries({ admissionId, formKey }))[0] || null;
        }
        if (cancelled) return;
        // Asked to continue an entry that no longer exists: never fall back to a new,
        // blank one (saving it would create a duplicate).
        if (entryId && !existing) {
          setLoadError(true);
          return;
        }
        if (existing) {
          loadedEntryIdRef.current = existing.id;
          setEntry(existing);
          const when = dayjs(existing.entryDate || existing.createdAt);
          setFilledDate(when);
          setFilledTime(when);
          if (existing.timePeriod) {
            setTimePeriod(existing.timePeriod);
            periodTouchedRef.current = existing.timePeriod !== periodForHour(when.hour());
          }
          setTypedNotes(existing.typedNotes || "");
          if (existing.canvasData?.selectedTemplateId) {
            setInitialTemplateId(existing.canvasData.selectedTemplateId);
          }
        }
        // Repeat: a new entry starting from another entry's ink and letterhead (any
        // author; the new entry is the current doctor's). Date and time stay "now".
        // Nothing is stored until the doctor saves; leaving discards it.
        let repeating = false;
        if (!existing && !entryId && state?.repeatFromId) {
          const source = await getTabRxEntry(state.repeatFromId);
          if (cancelled) return;
          if (source?.canvasData && hasInk(source.canvasData)) {
            repeating = true;
            repeatingRef.current = true;
            setDraftCanvas(JSON.parse(JSON.stringify(source.canvasData)));
            if (source.canvasData.selectedTemplateId) {
              setInitialTemplateId(source.canvasData.selectedTemplateId);
            }
            setInkDirty(true);
          } else if (source) {
            toast.info("That entry has no handwriting to repeat. Starting a blank page.");
          }
        }
        // Handwriting left unsaved by a reload, tab eviction or crash: offer it back.
        const draftAuthor = existing?.createdBy?.id;
        const mayEdit =
          !state?.readOnly &&
          !isOnlyViewModeRef.current &&
          (!existing || draftAuthor == null || userId == null || String(draftAuthor) === String(userId));
        if (mayEdit && !repeating) {
          const key = tabRxDraftKey({ admissionId, formKey, entryId: existing?.id });
          const draft = await getTabRxDraft(key);
          if (cancelled) return;
          const usable =
            draft &&
            hasInk(draft.canvasData) &&
            (draft.baseVersion ?? 0) === (existing?.contentVersion ?? 0) &&
            (!existing || (draft.savedAt || "") > (existing.updatedAt || ""));
          if (usable) {
            const at = dayjs(draft.savedAt);
            // Primary (safe) action keeps the unsaved writing.
            const startFresh = await confirm({
              title: "Continue where you left off?",
              callout: `${existing ? "This entry has" : "You have"} handwriting from ${at.format(
                "D MMM, h:mm A"
              )} that was not saved. ${
                existing ? "Start fresh opens the last saved version." : "Start fresh opens a blank page."
              }`,
              calloutTone: "warning",
              cancelLabel: "Continue",
              confirmLabel: "Start fresh",
              tone: "warning",
            });
            if (cancelled) return;
            if (startFresh) {
              deleteTabRxDraft(key);
            } else {
              setDraftCanvas(draft.canvasData);
              if (draft.canvasData?.selectedTemplateId) setInitialTemplateId(draft.canvasData.selectedTemplateId);
              if (draft.entryDate) {
                const when = dayjs(draft.entryDate);
                if (when.isValid()) {
                  setFilledDate(when);
                  setFilledTime(when);
                }
              }
              if (draft.timePeriod) setTimePeriod(draft.timePeriod);
              setInkDirty(true);
            }
          } else if (draft) {
            deleteTabRxDraft(key);
          }
        }
      } catch (e) {
        // Storage failed (private mode, quota, blocked upgrade). Show it instead of a
        // blank canvas that would save a second copy of the entry.
        console.error("[IpdTabRxEditor] entry load failed", e);
        if (!cancelled) setLoadError(true);
      } finally {
        if (!cancelled) setBooting(false);
      }
    };
    boot();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entryId, admissionId, formKey, form.singleEntry]);

  // Only the author edits an entry. Anyone else (or view-only mode) sees the written
  // pages read-only. Entries without an author id stay editable, as before.
  const authorId = entry?.createdBy?.id;
  const isAuthor = !entry || authorId == null || userId == null || String(authorId) === String(userId);
  const readOnly = !!state?.readOnly || isOnlyViewMode || !isAuthor;
  const canEdit = !booting && !loadError && !readOnly;

  useEffect(() => {
    // Wait for the entry lookup so a continued entry keeps its own template.
    if (booting || loadError || readOnly) return undefined;
    let cancelled = false;
    const continuing = !!(entry?.canvasData || draftCanvas);
    // This form's own letterhead choice. Blank and standard need no network, so they
    // apply right away even if the letterhead calls fail or are slow.
    const formPref = continuing ? null : getFormTemplatePref(userId, formKey);
    const builtInPref = formPref === "blank" || formPref === "standard";
    if (builtInPref) setInitialTemplateId(formPref);

    Promise.allSettled([getMetadata(), getTemplates()])
      .then(([metaResult, templatesResult]) => {
        if (cancelled) return;
        const meta = metaResult.status === "fulfilled" ? metaResult.value : null;
        const templates = templatesResult.status === "fulfilled" ? templatesResult.value : null;
        const raw = meta?.data?.format;
        const format = raw === null || raw === undefined || raw === "" ? null : Number(raw);
        setUserFormatPref(Number.isFinite(format) ? format : null);
        setIsSelectLetterHead(meta?.data?.isSelectLetterHead ?? null);
        const list = templates?.success && Array.isArray(templates.data) ? templates.data : [];
        // Repeat of an entry whose letterhead was deleted since: blank pages, the
        // copied ink stays.
        if (repeatingRef.current) {
          const tid = draftCanvas?.selectedTemplateId;
          const known = templates?.success && Array.isArray(templates.data);
          if (known && tid && !["blank", "standard"].includes(tid) && !list.some((t) => t?.id === tid)) {
            setInitialTemplateId("blank");
          }
          return;
        }
        if (continuing || builtInPref) return;
        // This form's saved letterhead first (if it still exists), then the doctor's
        // general letterhead preference.
        const custom = list.find((t) => t?.default === true) || list[0];
        if (formPref && list.some((t) => t?.id === formPref)) setInitialTemplateId(formPref);
        else if (format === 1) setInitialTemplateId("blank");
        else if (format === 2) setInitialTemplateId("standard");
        else if (custom?.id) setInitialTemplateId(custom.id);
      })
      .catch((e) => console.error("[IpdTabRxEditor] template preference load failed", e))
      .finally(() => !cancelled && setMetadataLoaded(true));
    return () => {
      cancelled = true;
    };
    // Only on first load; the canvas owns template state afterwards.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [booting]);

  // Set once the editor unmounts, so a save that finishes later does not navigate.
  const unmountedRef = useRef(false);
  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
    };
  }, []);

  const goBack = useCallback(() => {
    navigate("/ipd/patient-details", {
      replace: true,
      state: { patient_data, patientDetails, isEditable: false, fromTab, activeTab: formKey },
    });
  }, [navigate, patient_data, patientDetails, fromTab, formKey]);

  // Browser Back, Alt+Left and the iPad edge swipe are history pops, which never fire
  // beforeunload. While there is unsaved work an extra guard entry sits on top of this
  // editor's history entry; popping it re-adds it and asks before leaving.
  // A refresh while the guard entry is on top reloads onto it; the marker in its
  // history state lets the reloaded editor recognise (and later drop) it.
  const guardEntryRef = useRef(!!window.history.state?.tabRxGuard);
  const ignorePopRef = useRef(false);
  const promptingRef = useRef(false);
  const savingRef = useRef(false);
  savingRef.current = !!saving;

  // Takes the guard entry off history (resolves once the browser has moved back).
  const dropHistoryGuard = useCallback(
    () =>
      new Promise((resolve) => {
        if (!guardEntryRef.current) {
          resolve();
          return;
        }
        guardEntryRef.current = false;
        ignorePopRef.current = true;
        let settled = false;
        const finish = () => {
          if (settled) return;
          settled = true;
          window.removeEventListener("popstate", finish);
          ignorePopRef.current = false;
          resolve();
        };
        window.addEventListener("popstate", finish);
        window.history.back();
        setTimeout(finish, 400);
      }),
    []
  );

  const draftKey = tabRxDraftKey({ admissionId, formKey, entryId: entry?.id });
  const draftKeyRef = useRef(draftKey);
  draftKeyRef.current = draftKey;
  const canEditRef = useRef(canEdit);
  canEditRef.current = canEdit;
  const leaveWithoutSaving = useCallback(async () => {
    // Leaving on purpose (or with nothing unsaved): no draft to offer next time.
    if (canEditRef.current) deleteTabRxDraft(draftKeyRef.current);
    await dropHistoryGuard();
    if (!unmountedRef.current) goBack();
  }, [dropHistoryGuard, goBack]);

  const guardActive = dirty && canEdit;
  const guardActiveRef = useRef(guardActive);
  guardActiveRef.current = guardActive;
  useEffect(() => {
    if (guardActive && !guardEntryRef.current) {
      pushGuard();
      guardEntryRef.current = true;
    }
  }, [guardActive]);

  // Always listening, so a guard entry left over from a refresh is tracked too.
  useEffect(() => {
    const onPop = async () => {
      if (ignorePopRef.current || !guardEntryRef.current) return;
      if (window.history.state?.tabRxGuard) return;
      if (!guardActiveRef.current) {
        // Nothing unsaved: the pop simply left the (stale) guard entry.
        guardEntryRef.current = false;
        return;
      }
      // The pop consumed the guard entry: put it back so the editor stays open.
      pushGuard();
      if (promptingRef.current || savingRef.current) return;
      promptingRef.current = true;
      const ok = await confirm(LEAVE_CONFIRM);
      promptingRef.current = false;
      if (ok) leaveWithoutSaving();
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [confirm, leaveWithoutSaving]);

  const openReview = useCallback(
    (id, redigitize) => {
      // Push (not replace) so Back on the review page returns to this editor.
      // Unchanged ink on an already digitized entry opens the doctor's reviewed version
      // instead of running the AI again over their corrections.
      navigate(TAB_RX_REVIEW_ROUTE, {
        state: { patient_data, patientDetails, fromTab, formKey, entryId: id, redigitize },
      });
    },
    [navigate, patient_data, patientDetails, fromTab, formKey]
  );

  const entryDateIso = useMemo(
    () => filledDate.hour(filledTime.hour()).minute(filledTime.minute()).second(0).toISOString(),
    [filledDate, filledTime]
  );

  // Flattened images of the pages the doctor actually wrote on. Untouched template
  // pages are neither stored as the record nor sent for digitization.
  const exportInkedPages = async (canvas, canvasData) => {
    const exported = await canvas.exportToImages();
    const inkedPageIds = new Set(
      Object.entries(canvasData.strokesByPage || {})
        .filter(([, strokes]) => (strokes || []).length > 0)
        .map(([pageId]) => pageId)
    );
    // Without page ids (older canvas build) keep every exported page rather than none.
    if (!Array.isArray(exported.pageIds)) return exported.blobs;
    // A written page that failed to export must fail the save (the doctor sees the
    // "writing is still on the canvas" toast), never be dropped from the record.
    const exportedIds = new Set(exported.pageIds);
    const missing = [...inkedPageIds].filter((id) => !exportedIds.has(id));
    if (missing.length) {
      throw new Error(`${missing.length} written page(s) could not be exported`);
    }
    return exported.blobs.filter((_, i) => inkedPageIds.has(exported.pageIds[i]));
  };

  // Persist ink (re-editable strokes + flattened pages). contentVersion only bumps
  // when something changed, which is what marks an older digitization as outdated.
  const persist = async (mode = "save") => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const canvasData = canvas.getCanvasData();
    if (mode === "digitize" && !hasInk(canvasData)) {
      // Nothing to read: do not save a typed-notes-only record first.
      toast.info("Nothing handwritten to digitize yet");
      return null;
    }
    if (!hasInk(canvasData) && !typedNotes.trim()) {
      toast.warning("Write something on the canvas before saving");
      return null;
    }
    const draftKeyBefore = draftKey;
    const blobs = await exportInkedPages(canvas, canvasData);
    // Only new handwriting counts as changed content; a corrected date or time keeps
    // the digitized version.
    const changed = inkDirty || !entry;
    // Changed handwriting invalidates the digitized version: it is removed and the
    // note has to be digitized (and reviewed) again.
    const dropDigitized = changed && !!entry && isReviewedData(entry.digitization?.data);
    const record = await saveTabRxEntry({
      id: entry?.id,
      formKey,
      patientId,
      admissionId,
      entryDate: entryDateIso,
      timePeriod,
      createdBy: entry?.createdBy || { id: userId, name: profile?.um_name, role: "Doctor" },
      updatedBy: { id: userId, name: profile?.um_name },
      canvasData,
      pageImages: blobs,
      typedNotes: typedNotes.trim(),
      contentVersion: changed ? (entry?.contentVersion || 0) + 1 : entry?.contentVersion || 0,
      // The reviewed values are kept aside (not shown) as context for the next digitize.
      ...(dropDigitized
        ? { digitization: { status: DIGITIZE_STATUS.NONE, previousData: entry.digitization.data } }
        : {}),
    });
    loadedEntryIdRef.current = record.id;
    // Saved: the local draft is no longer needed.
    deleteTabRxDraft(draftKeyBefore, tabRxDraftKey({ admissionId, formKey, entryId: record.id }));
    if (unmountedRef.current) return null;
    setEntry(record);
    setInkDirty(false);
    setMetaDirty(false);
    // Saved: take the back-button guard entry off history before replacing this entry.
    await dropHistoryGuard();
    if (unmountedRef.current) return null;
    if (entryId !== record.id) {
      // Keep the entry id in history so a refresh reopens this entry, not a blank one.
      navigate(pathname, { replace: true, state: { ...state, entryId: record.id } });
    }
    return { record, changed, pageCount: blobs.length, droppedDigitized: dropDigitized };
  };

  // With auto-digitize on, Save always goes through digitize + review, since
  // digitized content is only kept once the doctor has checked and saved it.
  // Confirm before saving changed handwriting over a digitized version.
  const confirmDropDigitized = async (proceed) => {
    // Already confirmed before the editor opened ("Edit the written version?"):
    // one warning per action, not two.
    if (!(isDigitized && inkDirty) || state?.editConfirmed) {
      proceed();
      return;
    }
    const reviewer = entry?.digitization?.reviewedBy;
    const reviewedByOther =
      reviewer?.name && reviewer.id != null && userId != null && String(reviewer.id) !== String(userId);
    const ok = await confirm({
      title: "Save changes to the written form?",
      callout: reviewedByOther
        ? `The digitized version reviewed by ${reviewer.name} will be removed. It has to be digitized and reviewed again.`
        : "The digitized version of this note will be removed. You will need to digitize it again to update the Digital view.",
      calloutTone: "warning",
      cancelLabel: "Keep editing",
      confirmLabel: "Save written form",
      tone: "warning",
    });
    if (ok) proceed();
  };

  const handleSave = () => confirmDropDigitized(doSave);

  const doSave = async () => {
    // Ref guard: a double tap can land before the disabled state re-renders.
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving("save");
    try {
      const result = await persist();
      if (!result) return;
      toast.success(
        result.droppedDigitized
          ? `${form.entryLabel} saved. Digitize it again to update the Digital view.`
          : savesAsDraft
          ? "Draft saved. Continue writing any time from the Discharge Summary tab."
          : `${form.entryLabel} saved`
      );
      goBack();
    } catch (e) {
      console.error("[IpdTabRxEditor] save failed", e);
      toast.error("Could not save. Your writing is still on the canvas, try again.");
    } finally {
      savingRef.current = false;
      setSaving(null);
    }
  };

  // Digitize & Save: save the handwriting, then digitize and review it.
  const handleDigitizeAndSave = () => confirmDropDigitized(doDigitizeAndSave);

  const doDigitizeAndSave = async () => {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving("digitize");
    const wasDigitized = isDigitized;
    try {
      const result = await persist("digitize");
      if (!result) return;
      if (!result.pageCount) {
        toast.info("Nothing handwritten to digitize yet");
        return;
      }
      openReview(result.record.id, result.changed || !wasDigitized);
    } catch (e) {
      console.error("[IpdTabRxEditor] digitize and save failed", e);
      toast.error("Could not save. Your writing is still on the canvas, try again.");
    } finally {
      savingRef.current = false;
      setSaving(null);
    }
  };

  const handleBack = async () => {
    if (saving) return;
    if (!dirty || !canEdit) {
      // Drops a guard entry left from a refresh, so Back never returns to the editor.
      leaveWithoutSaving();
      return;
    }
    if (await confirm(LEAVE_CONFIRM)) leaveWithoutSaving();
  };

  // Remember the letterhead per form, only when the doctor picks one themselves, so
  // opening an old entry or a failed load never overwrites their choice.
  const rememberTemplate = useCallback(
    (templateId) => {
      if (templateId) setFormTemplatePref(userId, formKey, templateId);
    },
    [userId, formKey]
  );

  // Warn before a refresh or tab close drops unsaved handwriting.
  useEffect(() => {
    if (!dirty) return undefined;
    const onBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  const toggleTemplates = useCallback(() => setShowTemplateDrawer((open) => !open), []);

  const isDigitized = isReviewedData(entry?.digitization?.data);

  const markInkChanged = useCallback(() => {
    setInkDirty(true);
    setInkTick((t) => t + 1);
  }, []);

  // Keep unsaved handwriting as a local draft (debounced), so a reload or crash
  // does not lose it. Cleared once the entry is saved or the doctor discards it.
  useEffect(() => {
    if (!inkTick || !canEdit || !inkDirty) return undefined;
    const timer = setTimeout(() => {
      const canvasData = canvasRef.current?.getCanvasData?.();
      if (!canvasData || !hasInk(canvasData)) return;
      putTabRxDraft({
        key: draftKey,
        canvasData,
        entryDate: entryDateIso,
        timePeriod,
        baseVersion: entry?.contentVersion || 0,
        savedAt: new Date().toISOString(),
      });
    }, 1200);
    return () => clearTimeout(timer);
  }, [inkTick, canEdit, inkDirty, draftKey, entryDateIso, timePeriod, entry]);

  // Read-only view shows the saved page images (object URLs for stored blobs).
  const [readOnlyUrls, setReadOnlyUrls] = useState([]);
  useEffect(() => {
    if (!readOnly || !entry?.pageImages?.length) {
      setReadOnlyUrls([]);
      return undefined;
    }
    const created = [];
    const urls = entry.pageImages
      .map((img) => {
        if (typeof img === "string") return img;
        try {
          const url = URL.createObjectURL(img);
          created.push(url);
          return url;
        } catch (e) {
          return null;
        }
      })
      .filter(Boolean);
    setReadOnlyUrls(urls);
    return () => created.forEach((url) => URL.revokeObjectURL(url));
  }, [readOnly, entry]);

  if (!patientDetails) return null;

  return (
    <div className="tabrx-editor">
      <TesseractThemeProvider colorScheme="light">
        <header className="tabrx-editor__header">
          <div className="tabrx-editor__header-left">
            <Tooltip content="Back" side="bottom">
              <Button
                variant="ghost"
                theme="neutral"
                size={coarse ? "md" : "sm"}
                aria-label="Back"
                icon={<TPLibraryIcon name="chevron-left" variant="linear" size={20} />}
                onClick={handleBack}
                disabled={!!saving}
              />
            </Tooltip>
            <Divider orientation="vertical" className="tabrx-editor__divider" />
            <div className="tabrx-editor__title">{form.title}</div>
          </div>
          {canEdit && (
            <div className="tabrx-editor__header-actions">
              <Tooltip content="Letterhead" side="bottom">
                <Button
                  variant="tonal"
                  theme={showTemplateDrawer ? "primary" : "neutral"}
                  size={coarse ? "md" : "sm"}
                  aria-label="Letterhead"
                  aria-pressed={showTemplateDrawer}
                  // Linear by default, bulk while the letterhead panel is open (active).
                  icon={
                    <TPLibraryIcon
                      name="school-learning:note-2"
                      variant={showTemplateDrawer ? "bulk" : "linear"}
                      size={18}
                    />
                  }
                  onClick={toggleTemplates}
                />
              </Tooltip>
              <Divider orientation="vertical" className="tabrx-editor__divider" />
              <Tooltip
                content={savesAsDraft ? "Keep the handwriting and finish it later" : "Keep the handwritten pages"}
                side="bottom"
              >
                <Button
                  variant="outline"
                  theme="primary"
                  size={coarse ? "md" : "sm"}
                  onClick={handleSave}
                  disabled={!!saving}
                  loading={saving === "save"}
                >
                  {savesAsDraft ? "Save draft" : "Save written"}
                </Button>
              </Tooltip>
              <Tooltip content="Save, then turn the handwriting into a typed form for you to check" side="bottom">
                <Button
                  variant="solid"
                  theme="primary"
                  size={coarse ? "md" : "sm"}
                  leftIcon={<TPLibraryIcon name="magicpen" variant="linear" size={18} />}
                  onClick={handleDigitizeAndSave}
                  disabled={!!saving}
                  loading={saving === "digitize"}
                >
                  Digitize &amp; Save
                </Button>
              </Tooltip>
            </div>
          )}
        </header>
      </TesseractThemeProvider>

      <div className="tabrx-filled">
        <div className="tabrx-filled__who">
          <span className="tabrx-filled__label">Filled by</span>
          <strong>{entry?.createdBy?.name || profile?.um_name}</strong>
          <TesseractThemeProvider colorScheme="light">
            <Chip size="sm" variant="soft" className="tabrx-author__role" label="Doctor" />
          </TesseractThemeProvider>
        </div>
        <div className="tabrx-filled__when">
          <DatePicker
            size={coarse ? "middle" : "small"}
            aria-label="Entry date"
            value={filledDate}
            format="DD MMM YYYY"
            allowClear={false}
            disabledDate={(d) => d && d.isAfter(dayjs(), "day")}
            disabled={!canEdit}
            onChange={(date) => {
              if (!date) return;
              setFilledDate(date);
              setMetaDirty(true);
            }}
          />
          <TimePicker
            size={coarse ? "middle" : "small"}
            aria-label="Entry time"
            value={filledTime}
            format="hh:mm A"
            use12Hours
            allowClear={false}
            disabled={!canEdit}
            onChange={(time) => {
              if (!time) return;
              setFilledTime(time);
              // The period follows the time until the doctor picks one themselves.
              if (!periodTouchedRef.current) setTimePeriod(periodForHour(time.hour()));
              setMetaDirty(true);
            }}
          />
          <Select
            size={coarse ? "middle" : "small"}
            aria-label="Time period"
            value={timePeriod}
            disabled={!canEdit}
            onChange={(p) => {
              periodTouchedRef.current = true;
              setTimePeriod(p);
              setMetaDirty(true);
            }}
            options={TIME_PERIODS.map((p) => ({ label: p, value: p }))}
            popupMatchSelectWidth={false}
          />
        </div>
      </div>

      {!booting && !loadError && readOnly && (
        <div className="tabrx-editor__notice" role="note">
          {isOnlyViewMode
            ? "This patient is discharged. Forms are view only."
            : !isAuthor && entry?.createdBy?.name
              ? `Only ${entry.createdBy.name} can edit this entry.`
              : "You can view this entry but not edit it."}
        </div>
      )}

      {canEdit && isDigitized && (
        <div className="tabrx-editor__notice" role="note">
          This note is already digitized. Changing the handwriting removes the digitized version, and
          the note has to be digitized again. To correct the digitized text only, edit it from the
          Digital tab instead.
        </div>
      )}

      <div className="tabrx-editor__body">
        <div className="tabrx-editor__canvas">
          {booting ? (
            <div className="tabrx-editor__loading">
              <LoadingIndicator size="lg" label="Loading" />
            </div>
          ) : loadError ? (
            <div className="tabrx-editor__state" role="alert">
              <p>This entry could not be loaded. Go back and try again.</p>
              <Button variant="outline" theme="primary" size="sm" onClick={handleBack}>
                Back
              </Button>
            </div>
          ) : readOnly ? (
            <div className="tabrx-editor__readonly">
              {readOnlyUrls.length ? (
                readOnlyUrls.map((url, i) => (
                  <img key={url} src={url} alt={`Handwritten page ${i + 1}`} />
                ))
              ) : (
                <div className="tabrx-editor__state">
                  <p>No handwritten pages to show.</p>
                </div>
              )}
            </div>
          ) : (
            <TabRxCanvas
              ref={canvasRef}
              patient={patient_data}
              profile={profile}
              initialTemplateId={initialTemplateId}
              initialCanvasData={draftCanvas || entry?.canvasData || null}
              // Scroll is remembered per entry (a new entry per form) for the session.
              viewKey={entry?.id || `new:${admissionId || ""}:${formKey}`}
              showTemplateDrawer={showTemplateDrawer}
              onToggleTemplateDrawer={toggleTemplates}
              metadataLoaded={metadataLoaded}
              isSelectLetterHead={isSelectLetterHead}
              userFormatPref={userFormatPref}
              onContentChange={markInkChanged}
              onTemplatePick={rememberTemplate}
              leftInset={TOOLBAR_GUTTER - 66 + 24}
            />
          )}
        </div>
      </div>

      {confirmDialog}
    </div>
  );
};

export default IpdTabRxEditor;
