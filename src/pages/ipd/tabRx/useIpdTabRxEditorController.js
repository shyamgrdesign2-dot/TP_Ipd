import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import dayjs from "dayjs";
import { getMetadata, getTemplates } from "./canvas/services/templateService";
import { getTokenData, isGenxIntegratedIpdHospital } from "../../../utils/utils";
import useOnlyViewMode from "../../../hooks/useOnlyViewMode";
import { TAB_RX_FORMS, TAB_RX_REVIEW_ROUTE } from "./constants";
import { isReviewedData } from "./review/reviewSchemas";
import { useTabRxConfirm } from "./components/useTabRxConfirm";
import { getFormTemplatePref, setFormTemplatePref } from "./services/tabRxDigitize";
import {
  getTabRxEntry,
  listAllFormEntries,
  saveTabRxEntry,
} from "./services/writtenEntriesApi";
import {
  deleteTabRxDraft,
  getTabRxDraft,
  putTabRxDraft,
  tabRxDraftKey,
} from "./services/writtenDraftsApi";
import { resolveSmartIpdPageUrls } from "./utils/tabRxExport";
import toast from "./components/tabRxToast";
import { buildPageMetadata } from "./utils/pageMetadata";
import {
  getGenxSurgeonOptions,
  searchSurgeryProcedures,
} from "../../../redux/ipd/otNotesSlice";
import { fetchFilters } from "../../../redux/ipd/inPatientsSlice";
import { createSurgery } from "../../../redux/surgicalSlice";

/**
 * useIpdTabRxEditorController: behaviour of the Stylus (Tab Form) editor page: entry boot and
 * draft recovery, letterhead preference, back-button / unload guards, save, Digitize & Save,
 * OT surgery details, read-only page images. Shared by the legacy view (IpdTabRxEditor.jsx)
 * and the v2 view (v2/handwritten/TabRxEditorV2.jsx). The canvas (tabRx/canvas/**) is not
 * touched: both views mount TabRxCanvas with `canvasRef`.
 * Moved VERBATIM from IpdTabRxEditor.jsx (git HEAD 69d3d75dc): constants 48-76, body 80-887,
 * and the inline JSX handlers / option builders of lines 1014-1280 (now named: see the bottom
 * of the hook; option and value builders are functions so they are still evaluated only where
 * the view renders them). `useConfirm` (default useTabRxConfirm) lets the v2 view render its
 * own dialog with the same promise API and copy. Do not edit behaviour here. Presentation lives
 * in the views.
 */

// Room kept left of the page for the floating pen toolbar (matches the scss padding).
export const TOOLBAR_GUTTER = 104;
export const TIME_PERIODS = ["Morning", "Afternoon", "Evening", "Night"];

export const periodForHour = (h) => (h < 12 ? "Morning" : h < 17 ? "Afternoon" : h < 21 ? "Evening" : "Night");

// Touch screens (iPad) get 44px header controls.
export const isCoarsePointer = () =>
  typeof window !== "undefined" && !!window.matchMedia?.("(pointer: coarse)").matches;

export const hasInk = (canvasData) =>
  Object.values(canvasData?.strokesByPage || {}).some((s) => (s || []).length > 0);

// Extra history entry that keeps the editor open when Back is pressed with unsaved
// work. Marked so a reloaded editor can tell it is sitting on one.
const pushGuard = () =>
  window.history.pushState({ ...(window.history.state || {}), tabRxGuard: true }, "");

export const LEAVE_CONFIRM = {
  title: "Leave without saving?",
  callout: "Your changes have not been saved and will be lost if you leave now.",
  calloutTone: "warning",
  cancelLabel: "Keep editing",
  confirmLabel: "Discard changes",
  tone: "error",
};

// Tab Form editor: handwrite an IPD form entry on the canvas.
//   Save            keeps the handwriting (with auto-digitize on, behaves like Digitize & Save)

export default function useIpdTabRxEditorController(useConfirm = useTabRxConfirm) {
  const { state, pathname } = useLocation();
  const navigate = useNavigate();
  const { patient_data, patientDetails, fromTab, formKey = "progress", entryId } = state || {};
  const form = TAB_RX_FORMS[formKey] || TAB_RX_FORMS.progress;
  // Discharge Summary is written over time: Save keeps it as a draft the doctor
  // continues from the tab, until Digitize & Save turns it into the summary.
  const savesAsDraft = formKey === "dischargeSummary";
  const { profile } = useSelector((s) => s.doctors) || {};
  const dispatch = useDispatch();
  const surgeryProcedureOptions = useSelector(
    (s) => s.otNotes.surgeryProcedureOptions
  );
  const genxSurgeonOptions = useSelector((s) => s.otNotes.genxSurgeonOptions);
  const doctorsList = useSelector((s) => s.inPatients.filters?.doctor || []);
  const isGenxHospital = isGenxIntegratedIpdHospital();
  const userId = (() => {
    try {
      const t = getTokenData() || {};
      return t.user_id || t.userId || t.um_id || null;
    } catch {
      return null;
    }
  })();
  // Discharged or referral patients are view-only, same rule as the patient details page.
  const isOnlyViewMode = useOnlyViewMode();
  const patientId = patientDetails?.details?.id;
  const admissionId = patientDetails?.admissionId || patientDetails?.admission_id;

  const canvasRef = useRef(null);
  const [confirm, confirmDialog] = useConfirm();
  const [entry, setEntry] = useState(null);
  const [booting, setBooting] = useState(true);
  const [filledDate, setFilledDate] = useState(dayjs());
  const [filledTime, setFilledTime] = useState(dayjs());
  const [timePeriod, setTimePeriod] = useState(periodForHour(dayjs().hour()));
  // Typed OT notes require these before save. Date and start time are the header pickers.
  // Procedure and primary surgeon use the same lists as the typed OT form.
  const [otProcedureName, setOtProcedureName] = useState([]);
  const [otSurgeryEnd, setOtSurgeryEnd] = useState(null);
  const [otPrimarySurgeon, setOtPrimarySurgeon] = useState([]);
  const [procedureQuery, setProcedureQuery] = useState("");
  // Set once the doctor picks a period themselves; until then it follows the time.
  const periodTouchedRef = useRef(false);
  // Unsaved handwriting restored from a local draft (used as the canvas's start).
  const [draftCanvas, setDraftCanvas] = useState(null);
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
  // Presco saves flattened page images (smartIpdFiles), not stroke canvasData.
  // On edit, those images become canvas backgrounds so the doctor continues on
  // what they already wrote — not a fresh blank template.
  const [editBackgroundImages, setEditBackgroundImages] = useState([]);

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
        let existing =
          entryId && patientId && admissionId
            ? await getTabRxEntry(entryId, {
                patientId,
                admissionId,
                formKey,
              })
            : null;
        if (!existing && form.singleEntry && patientId && admissionId) {
          // Include typed-only docs so Assessment Write reopen updates the same
          // admission record instead of creating a duplicate.
          existing =
            (
              await listAllFormEntries({
                admissionId,
                patientId,
                formKey,
              })
            )[0] || null;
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
          const surgeryBag = existing.otNotes || existing.raw?.otNotes || existing.raw || {};
          const savedSurgery = {
            ...(existing.raw?.surgeryDetails || {}),
            ...(surgeryBag.surgeryDetails || {}),
          };
          const asName = (item) =>
            typeof item === "string" ? item : item?.name || item?.label || "";
          const savedProcedure = savedSurgery.procedureName;
          const procedureNames = (Array.isArray(savedProcedure)
            ? savedProcedure
            : savedProcedure
              ? [savedProcedure]
              : []
          )
            .map(asName)
            .filter(Boolean);
          const genxHospital = isGenxIntegratedIpdHospital();
          setOtProcedureName(genxHospital ? procedureNames[0] || "" : procedureNames);
          const savedEnd = savedSurgery.surgeryEndTime
            ? dayjs(savedSurgery.surgeryEndTime, ["h:mm A", "hh:mm A", "HH:mm"], true)
            : null;
          const savedEndFallback =
            savedEnd?.isValid() || !savedSurgery.surgeryEndTime
              ? savedEnd
              : dayjs(savedSurgery.surgeryEndTime);
          setOtSurgeryEnd(savedEndFallback?.isValid() ? savedEndFallback : null);
          const savedSurgeon =
            surgeryBag.surgeryTeam?.primarySurgeon ||
            existing.raw?.surgeryTeam?.primarySurgeon;
          const surgeonItems = (
            Array.isArray(savedSurgeon) ? savedSurgeon : savedSurgeon ? [savedSurgeon] : []
          ).filter(Boolean);
          setOtPrimarySurgeon(
            genxHospital ? surgeonItems : surgeonItems.map(asName).filter(Boolean)
          );
          setTypedNotes(existing.typedNotes || "");
          if (existing.canvasData?.selectedTemplateId) {
            setInitialTemplateId(existing.canvasData.selectedTemplateId);
          }
          // Edit without stroke canvasData: hydrate from saved Presco page images.
          const hasStrokeInk = hasInk(existing.canvasData);
          const fileNames = (existing.smartIpdFiles || []).filter(Boolean);
          const directUrls = (existing.pageImages || existing.pageUrls || []).filter(
            (u) => typeof u === "string" && u
          );
          if (!hasStrokeInk && (fileNames.length || directUrls.length)) {
            let urls = directUrls;
            if (!urls.length && fileNames.length) {
              urls = (await resolveSmartIpdPageUrls(fileNames)).filter(Boolean);
            }
            if (cancelled) return;
            if (urls.length) {
              setEditBackgroundImages(urls);
            } else {
              toast.error(
                "Could not load the saved handwritten pages. Try again."
              );
            }
          } else {
            setEditBackgroundImages([]);
          }
        } else {
          setEditBackgroundImages([]);
        }
        // Repeat: a new entry starting from another entry's ink and letterhead (any
        // author; the new entry is the current doctor's). Date and time stay "now".
        // Nothing is stored until the doctor saves; leaving discards it.
        let repeating = false;
        if (!existing && !entryId && state?.repeatFromId) {
          const source =
            patientId && admissionId
              ? await getTabRxEntry(state.repeatFromId, {
                  patientId,
                  admissionId,
                  formKey,
                })
              : null;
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
  }, [entryId, patientId, admissionId, formKey, form.singleEntry]);

  // Only the author edits an entry. Anyone else (or view-only mode) sees the written
  // pages read-only. Entries without an author id stay editable, as before.
  const authorId = entry?.createdBy?.id;
  const isAuthor = !entry || authorId == null || userId == null || String(authorId) === String(userId);
  const readOnly = !!state?.readOnly || isOnlyViewMode || !isAuthor;
  const canEdit = !booting && !loadError && !readOnly;

  // Editing an existing note: letterhead picker must stay off (pages are the
  // saved images / restored ink, not a new template choice).
  const templateLocked = !!(
    entryId ||
    (entry?.id &&
      ((entry.smartIpdFiles || []).length > 0 ||
        hasInk(entry.canvasData) ||
        editBackgroundImages.length > 0))
  );

  useEffect(() => {
    if (templateLocked) setShowTemplateDrawer(false);
  }, [templateLocked]);

  useEffect(() => {
    // Wait for the entry lookup so a continued entry keeps its own template.
    if (booting || loadError || readOnly) return undefined;
    let cancelled = false;
    // Presco edit sessions have smartIpdFiles / editBackgroundImages, not strokes.
    const continuing = !!(
      entry?.canvasData ||
      draftCanvas ||
      (entry?.smartIpdFiles || []).length ||
      editBackgroundImages.length
    );
    // This form's own letterhead choice. Blank and standard need no network, so they
    // apply right away even if the letterhead calls fail or are slow.
    const formPref = continuing ? null : getFormTemplatePref(userId, formKey);
    const builtInPref = formPref === "blank" || formPref === "standard";
    if (builtInPref) setInitialTemplateId(formPref);

    // Progress Notes: Presco templates (see Network: GET /presco/templates?type=ipd&formKey=progress).
    Promise.allSettled([getMetadata(), getTemplates({ formKey })])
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
  const editorPathRef = useRef(pathname);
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
  const draftTimerRef = useRef(null);
  const draftMetaRef = useRef({ entryDateIso: null, timePeriod: null, baseVersion: 0 });
  const leaveWithoutSaving = useCallback(async () => {
    // Leaving on purpose (or with nothing unsaved): no draft to offer next time.
    if (canEditRef.current) deleteTabRxDraft(draftKeyRef.current);
    await dropHistoryGuard();
    // Dropping a guard entry left by a refresh pops history onto this same editor URL, which can
    // remount the editor; the old instance then skipped goBack and Back seemed to do nothing.
    // Leave whenever the browser is still on the editor URL.
    if (!unmountedRef.current || window.location.pathname === editorPathRef.current) goBack();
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
    (id, redigitize, extra = {}) => {
      // Push (not replace) so Back on the review page returns to this editor.
      navigate(TAB_RX_REVIEW_ROUTE, {
        state: {
          patient_data,
          patientDetails,
          fromTab,
          formKey,
          entryId: id,
          redigitize,
          timePeriod,
          ...extra,
        },
      });
    },
    [navigate, patient_data, patientDetails, fromTab, formKey, timePeriod]
  );

  const entryDateIso = useMemo(
    () => filledDate.hour(filledTime.hour()).minute(filledTime.minute()).second(0).toISOString(),
    [filledDate, filledTime]
  );
  draftMetaRef.current = {
    entryDateIso,
    timePeriod,
    baseVersion: entry?.contentVersion || 0,
  };

  // Flatten every canvas page (template background ± ink) for Presco upload.
  // pageMetadata.pages stays 1:1 with smartIpdFiles order.
  const exportAllCanvasPages = async (canvas, canvasData) => {
    const exported = await canvas.exportToImages();
    const expected = canvasData?.pagesMetadata?.length || 0;
    if (!exported.blobs?.length) {
      throw new Error("Could not export canvas pages as images");
    }
    if (expected && exported.blobs.length < expected) {
      throw new Error(
        `Only ${exported.blobs.length} of ${expected} canvas page(s) could be exported`
      );
    }
    return exported.blobs;
  };

  // Same lists as the typed OT form: surgery master search, and doctors
  // (or the GenX surgeon master on Zydus/MAHE).
  useEffect(() => {
    if (formKey !== "otNotes") return undefined;
    dispatch(searchSurgeryProcedures(""));
    dispatch(fetchFilters({ field: "doctor" }));
    if (isGenxHospital) dispatch(getGenxSurgeonOptions());
    return undefined;
  }, [formKey, dispatch, isGenxHospital]);

  // Same required surgery details as the typed OT form. Date and start time
  // come from the header pickers, which always have a value.
  const otMissing = useMemo(() => {
    if (formKey !== "otNotes") return [];
    const missing = [];
    const procedureEmpty = Array.isArray(otProcedureName)
      ? otProcedureName.length === 0
      : !String(otProcedureName || "").trim();
    const surgeonEmpty = !(Array.isArray(otPrimarySurgeon) ? otPrimarySurgeon : []).some(
      (item) => (typeof item === "string" ? item.trim() : item?.name)
    );
    if (procedureEmpty) missing.push("Surgery/Procedure Name");
    if (!otSurgeryEnd) missing.push("Surgery end time");
    if (surgeonEmpty) missing.push("Primary Surgeon");
    return missing;
  }, [formKey, otProcedureName, otSurgeryEnd, otPrimarySurgeon]);

  // Persist ink (re-editable strokes + flattened pages). contentVersion only bumps
  // when something changed, which is what marks an older digitization as outdated.
  const persist = async (mode = "save") => {
    if (formKey === "otNotes" && otMissing.length) {
      toast.warning(`${otMissing.join(", ")} ${otMissing.length === 1 ? "is" : "are"} missing`);
      return null;
    }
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
    const blobs = await exportAllCanvasPages(canvas, canvasData);
    // Only new handwriting counts as changed content; a corrected date or time keeps
    // the digitized version.
    const changed = inkDirty || !entry;
    // Changed handwriting invalidates the digitized version: it is removed and the
    // note has to be digitized (and reviewed) again.
    const dropDigitized = changed && !!entry && isReviewedData(entry.digitization?.data);
    const selectedTemplateId = canvasData?.selectedTemplateId || "blank";
    // Presco digitize id: real Form Studio template only (not blank/standard).
    const prescoTemplateId =
      selectedTemplateId !== "blank" && selectedTemplateId !== "standard"
        ? selectedTemplateId
        : entry?.prescoTemplateId || undefined;

    const pageMetadata = buildPageMetadata(canvasData, {
      templateId: selectedTemplateId,
      templateTitle: canvasData?.selectedTemplateTitle,
    });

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
      pageMetadata,
      // Re-upload edited pages under the same smartipd_* names (overwrite).
      smartIpdFiles: entry?.smartIpdFiles,
      smartIpdUuid: entry?.smartIpdUuid,
      prescoTemplateId,
      typedNotes: typedNotes.trim(),
      contentVersion: changed ? (entry?.contentVersion || 0) + 1 : entry?.contentVersion || 0,
      ...(dropDigitized ? { clearReviewed: true } : {}),
      ...(formKey === "otNotes"
        ? {
            procedureName: otProcedureName,
            surgeryEndTime: otSurgeryEnd ? otSurgeryEnd.format("h:mm A") : "",
            primarySurgeon: otPrimarySurgeon,
          }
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
          ? `${form.entryLabel} saved. Digitize it again to update Digital.`
          : savesAsDraft
          ? "Draft saved. Continue writing any time from the Discharge Summary tab."
          : `${form.entryLabel} saved`
      );
      goBack();
    } catch (e) {
      console.error("[IpdTabRxEditor] save failed", e);
      toast.error(
        e?.message ||
          "Could not save. Your writing is still on the canvas, try again."
      );
    } finally {
      savingRef.current = false;
      setSaving(null);
    }
  };

  // Digitize & Save: upload + save pages, then open Review (digitize API runs there with UI).
  const handleDigitizeAndSave = () => confirmDropDigitized(doDigitizeAndSave);

  const doDigitizeAndSave = async () => {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving("digitize");
    try {
      const result = await persist("digitize");
      if (!result) return;
      if (!result.pageCount) {
        toast.info("Nothing handwritten to digitize yet");
        return;
      }
      const fileNames = result.record?.smartIpdFiles || [];
      if (!fileNames.length) {
        toast.error(
          "Pages uploaded but no file names returned. Try Save written again."
        );
        return;
      }
      openReview(result.record.id, true, {
        redigitize: true,
        smartIpdFiles: fileNames,
        smartIpdUuid: result.record.smartIpdUuid,
        pageMetadata: result.record.pageMetadata,
        prescoTemplateId: result.record.prescoTemplateId,
        entryDate: entryDateIso,
        createdBy: result.record.createdBy,
      });
    } catch (e) {
      console.error("[IpdTabRxEditor] digitize and save failed", e);
      toast.error(
        e?.message ||
          "Could not save pages for digitize. Your writing is still on the canvas."
      );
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

  const toggleTemplates = useCallback(() => {
    if (templateLocked) return;
    setShowTemplateDrawer((open) => !open);
  }, [templateLocked]);

  const isDigitized = isReviewedData(entry?.digitization?.data);

  // Same as prod Tab Rx: a boolean that bails out once ink exists, so later
  // strokes do not re-render the canvas. The draft timer is a ref, not state.
  const markInkChanged = useCallback(() => {
    setInkDirty(true);
    window.clearTimeout(draftTimerRef.current);
    draftTimerRef.current = window.setTimeout(() => {
      if (!canEditRef.current) return;
      const canvasData = canvasRef.current?.getCanvasData?.();
      if (!canvasData || !hasInk(canvasData)) return;
      const meta = draftMetaRef.current;
      putTabRxDraft({
        key: draftKeyRef.current,
        canvasData,
        entryDate: meta.entryDateIso,
        timePeriod: meta.timePeriod,
        baseVersion: meta.baseVersion,
        savedAt: new Date().toISOString(),
      });
    }, 1200);
  }, []);

  useEffect(() => () => window.clearTimeout(draftTimerRef.current), []);

  // Read-only view shows the saved page images (blobs or Presco smartIpdFiles).
  const [readOnlyUrls, setReadOnlyUrls] = useState([]);
  useEffect(() => {
    if (!readOnly || !entry) {
      setReadOnlyUrls([]);
      return undefined;
    }
    let cancelled = false;
    const created = [];
    (async () => {
      const fromBlobs = (entry.pageImages || [])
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
      if (fromBlobs.length) {
        if (!cancelled) setReadOnlyUrls(fromBlobs);
        return;
      }
      if (editBackgroundImages.length) {
        if (!cancelled) setReadOnlyUrls(editBackgroundImages);
        return;
      }
      const files = (entry.smartIpdFiles || []).filter(Boolean);
      if (!files.length) {
        if (!cancelled) setReadOnlyUrls([]);
        return;
      }
      const urls = (await resolveSmartIpdPageUrls(files)).filter(Boolean);
      if (!cancelled) setReadOnlyUrls(urls);
    })();
    return () => {
      cancelled = true;
      created.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [readOnly, entry, editBackgroundImages]);

  // Inline JSX handlers and option builders of the legacy view, moved here by name.
  const disabledFilledDate = (d) => d && d.isAfter(dayjs(), "day");

  const onFilledDateChange = (date) => {
    if (!date) return;
    setFilledDate(date);
    setMetaDirty(true);
  };

  const onFilledTimeChange = (time) => {
    if (!time) return;
    setFilledTime(time);
    // The period follows the time until the doctor picks one themselves.
    if (!periodTouchedRef.current) setTimePeriod(periodForHour(time.hour()));
    setMetaDirty(true);
  };

  const onOtSurgeryEndChange = (time) => {
    setOtSurgeryEnd(time);
    setMetaDirty(true);
  };

  // JSX `options` of the legacy view (evaluated only where the view renders it).
  const getProcedureOptions = () =>
    (() => {
      const options = (surgeryProcedureOptions || []).map((item) => ({
        key: JSON.stringify(item),
        value: item.name,
        label: item.name,
      }));
      const savedNames = (Array.isArray(otProcedureName)
        ? otProcedureName
        : otProcedureName
          ? [otProcedureName]
          : []
      ).filter(Boolean);
      savedNames.forEach((name) => {
        if (!options.some((item) => item.value === name)) {
          options.unshift({ key: name, value: name, label: name });
        }
      });
      const query = procedureQuery.trim();
      if (
        query &&
        !isGenxHospital &&
        !surgeryProcedureOptions.some(
          (item) => item.name?.toLowerCase() === query.toLowerCase()
        )
      ) {
        options.push({
          key: JSON.stringify({ name: query, isCustom: true }),
          value: query,
          label: `Add "${query}"`,
        });
      }
      return options;
    })();

  // JSX `value` of the legacy view (evaluated only where the view renders it).
  const getProcedureValue = () =>
    isGenxHospital
      ? otProcedureName || undefined
      : otProcedureName;

  const onProcedureSearch = (query) => {
    setProcedureQuery(query);
    dispatch(searchSurgeryProcedures(query));
  };

  const onProcedureChange = async (value, option) => {
    if (
      value === undefined ||
      value === null ||
      (Array.isArray(value) && value.length === 0)
    ) {
      setOtProcedureName(isGenxHospital ? "" : []);
      setProcedureQuery("");
      setMetaDirty(true);
      return;
    }
    if (!isGenxHospital) {
      const picked = Array.isArray(option) ? option : [option];
      const last = picked[picked.length - 1];
      try {
        const parsed = last?.key ? JSON.parse(last.key) : null;
        if (parsed?.isCustom) {
          await createSurgery({ name: parsed.name });
          dispatch(searchSurgeryProcedures(""));
          setProcedureQuery("");
        }
      } catch (e) {
        console.error("Error adding custom surgery", e);
      }
    }
    setOtProcedureName(value);
    setMetaDirty(true);
  };

  // JSX `options` of the legacy view (evaluated only where the view renders it).
  const getSurgeonOptions = () =>
    isGenxHospital
      ? (genxSurgeonOptions || []).map((item) => ({
          key: JSON.stringify(item),
          value: String(item.employeeId),
          label: item.name,
        }))
      : (() => {
          const options = (doctorsList || [])
            .filter((item) => item.role && /Doctor|Dr\./i.test(item.role))
            .filter(
              (item, index, list) =>
                item.id === undefined ||
                list.findIndex((other) => other.id === item.id) === index
            )
            .map((item) => ({
              key: JSON.stringify(item),
              value: item.name,
              label: item.name,
            }));
          (otPrimarySurgeon || []).forEach((item) => {
            const name = typeof item === "string" ? item : item?.name;
            if (name && !options.some((option) => option.value === name)) {
              options.unshift({ key: name, value: name, label: name });
            }
          });
          return options;
        })();

  // JSX `value` of the legacy view (evaluated only where the view renders it).
  const getSurgeonValue = () =>
    isGenxHospital
      ? (() => {
          const selected = otPrimarySurgeon[0];
          if (!selected) return undefined;
          return selected.employeeId !== undefined &&
            selected.employeeId !== null
            ? String(selected.employeeId)
            : selected.name;
        })()
      : otPrimarySurgeon.map((item) => item.name || item);

  const surgeonFilterOption = isGenxHospital
    ? (input, option) =>
        String(option?.label || "")
          .toLowerCase()
          .includes(String(input || "").toLowerCase())
    : undefined;

  const onSurgeonSearch = isGenxHospital
    ? undefined
    : (query) =>
        dispatch(fetchFilters({ field: "doctor", search: query }));

  const onSurgeonChange = (value, option) => {
    if (
      value === undefined ||
      value === null ||
      (Array.isArray(value) && value.length === 0)
    ) {
      setOtPrimarySurgeon([]);
      setMetaDirty(true);
      return;
    }
    if (isGenxHospital) {
      let parsed = null;
      try {
        parsed = option?.key ? JSON.parse(option.key) : null;
      } catch (e) {
        parsed = null;
      }
      setOtPrimarySurgeon(
        parsed
          ? [
              {
                employeeId: String(parsed.employeeId),
                empNo: parsed.empNo,
                name: parsed.name,
              },
            ]
          : []
      );
      setMetaDirty(true);
      return;
    }
    const picked = Array.isArray(option) ? option : [option];
    const names = Array.isArray(value) ? value : [value];
    setOtPrimarySurgeon(
      picked.map((item, index) => {
        try {
          const parsed = item?.key ? JSON.parse(item.key) : null;
          return parsed || { name: names[index] };
        } catch (e) {
          return { name: names[index] };
        }
      })
    );
    setMetaDirty(true);
  };

  const onTimePeriodChange = (p) => {
    periodTouchedRef.current = true;
    setTimePeriod(p);
    setMetaDirty(true);
  };

  // JSX `options` of the legacy view (evaluated only where the view renders it).
  const getTimePeriodOptions = () =>
    TIME_PERIODS.map((p) => ({ label: p, value: p }));

  return {
    state,
    pathname,
    navigate,
    patient_data,
    patientDetails,
    fromTab,
    formKey,
    entryId,
    form,
    savesAsDraft,
    profile,
    dispatch,
    surgeryProcedureOptions,
    genxSurgeonOptions,
    doctorsList,
    isGenxHospital,
    userId,
    isOnlyViewMode,
    patientId,
    admissionId,
    canvasRef,
    confirm,
    confirmDialog,
    entry,
    booting,
    filledDate,
    setFilledDate,
    filledTime,
    setFilledTime,
    timePeriod,
    setTimePeriod,
    otProcedureName,
    setOtProcedureName,
    otSurgeryEnd,
    setOtSurgeryEnd,
    otPrimarySurgeon,
    setOtPrimarySurgeon,
    procedureQuery,
    setProcedureQuery,
    periodTouchedRef,
    draftCanvas,
    coarse,
    typedNotes,
    showTemplateDrawer,
    inkDirty,
    setInkDirty,
    metaDirty,
    setMetaDirty,
    dirty,
    saving,
    loadError,
    metadataLoaded,
    isSelectLetterHead,
    userFormatPref,
    initialTemplateId,
    editBackgroundImages,
    isAuthor,
    readOnly,
    canEdit,
    templateLocked,
    goBack,
    openReview,
    entryDateIso,
    otMissing,
    persist,
    handleSave,
    handleDigitizeAndSave,
    handleBack,
    rememberTemplate,
    toggleTemplates,
    isDigitized,
    markInkChanged,
    readOnlyUrls,
    disabledFilledDate,
    onFilledDateChange,
    onFilledTimeChange,
    onOtSurgeryEndChange,
    getProcedureOptions,
    getProcedureValue,
    onProcedureSearch,
    onProcedureChange,
    getSurgeonOptions,
    getSurgeonValue,
    surgeonFilterOption,
    onSurgeonSearch,
    onSurgeonChange,
    onTimePeriodChange,
    getTimePeriodOptions,
  };
}
