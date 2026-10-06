import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";

import {
  Button,
  Divider,
  TesseractThemeProvider,
  TPLibraryIcon,
  Tooltip,
} from "@dhspl-tatvacare/tesseract-ui";
import "@dhspl-tatvacare/tesseract-ui/styles.css";
import GenRXLoaders from "../../../../components/GenRxLoaders";
import { useTabRxConfirm } from "../components/useTabRxConfirm";
import TabRxAuthorStrip from "../components/TabRxAuthorStrip";
import { WrittenView } from "../components/TabRxEntryCard";
import { readView, writeView } from "../utils/viewMemory";
import "../components/TabRxEntryCard.scss";
import { getTokenData } from "../../../../utils/utils";
import { DIGITIZE_STATUS, TAB_RX_EDITOR_ROUTE, TAB_RX_FORMS } from "../constants";
import { getTabRxEntry, patchTabRxEntry, saveTabRxEntry } from "../store/tabRxStore";
import { requestDigitization } from "../services/tabRxDigitize";
import { usePageImageUrls } from "../hooks/useTabRxEntries";
import StructuredForm from "./StructuredForm";
import {
  buildInitialValues,
  getReviewSchema,
  applyReviewToData,
  isReviewedData,
  isSectionEmpty,
  fillEmptyWithSample,
  hasNamelessMeds,
  isFormEmpty,
  sampleValuesFor,
} from "./reviewSchemas";
import "../components/TabRxEntryCard.scss";
import "./IpdTabRxReview.scss";
import toast from "../components/tabRxToast";

const stripMeta = (data) => {
  if (!data || typeof data !== "object") return {};
  const { __reviewed, __values, ...rest } = data;
  return rest;
};

const pickFilled = (schema, values = {}) =>
  Object.fromEntries(
    schema
      .filter(
        (section) => values && !isSectionEmpty(section, values[section.key]),
      )
      .map((section) => [section.key, values[section.key]]),
  );

// Prototype sample data (AI failed or read nothing) only in development or an
// explicit demo build. Production never fills a patient's form with made-up data.
const SAMPLE_FALLBACK =
  process.env.NODE_ENV !== "production" ||
  process.env.REACT_APP_TABRX_DEMO === "true" ||
  process.env.REACT_APP_DEMO === "true";

const SPLIT_MIN = 30;
const SPLIT_MAX = 70;
const SPLIT_STEP = 5;
const clampSplit = (pct) => Math.min(SPLIT_MAX, Math.max(SPLIT_MIN, pct));

// Review digitized Tab Rx: handwritten pages on the left, the structured form on
// the right (same layout as the OPD "Digitise Rx" screen for pending digitisation).
// Saving stores the reviewed form with the entry; the preview's Digital tab shows it.
const IpdTabRxReview = () => {
  const { state, pathname } = useLocation();
  const navigate = useNavigate();
  const {
    patient_data,
    patientDetails,
    fromTab,
    formKey = "progress",
    entryId,
    redigitize,
    // Repeat on the Digital tab: a NEW entry with this entry's pages as its
    // handwriting and its reviewed values prefilled. Stored only on Save.
    repeatFromId,
  } = state || {};
  const form = TAB_RX_FORMS[formKey] || TAB_RX_FORMS.progress;
  const schema = getReviewSchema(formKey);
  const { profile } = useSelector((s) => s.doctors) || {};
  const { user_id: userId } = getTokenData() || {};

  const [entry, setEntry] = useState(null);
  const [values, setValues] = useState(null);
  // Backend-shaped base the review values are written into (AI result or the
  // saved data). Null when the form came from prototype sample data.
  const [aiRaw, setAiRaw] = useState(null);
  // Where the form values came from: "ai" | "sample" | "saved".
  const [source, setSource] = useState(null);
  // Editing an already digitized entry (captured at load, not derived from the AI).
  const [editingSaved, setEditingSaved] = useState(false);
  const [noPages, setNoPages] = useState(false);
  // The AI call failed (network, server, expired session): offer retry or typing.
  const [digitizeFailed, setDigitizeFailed] = useState(false);
  // The AI answered but read nothing.
  const [nothingRead, setNothingRead] = useState(false);
  const [formVersion, setFormVersion] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  // dirty: something is not saved yet (including a fresh AI result).
  // edited: the doctor changed something themselves.
  const [dirty, setDirty] = useState(false);
  const [edited, setEdited] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirm, confirmDialog] = useTabRxConfirm();
  // View memory for the session: the split width is the doctor's preference (all
  // reviews); the scroll of the handwriting and of the form is per entry, so
  // leaving and coming back to a review lands on the same spot.
  const [leftPercent, setLeftPercentState] = useState(() => {
    const saved = Number(readView("review:split"));
    return saved ? clampSplit(saved) : 46;
  });
  const setLeftPercent = (v) => {
    setLeftPercentState((prev) => {
      const next = typeof v === "function" ? v(prev) : v;
      writeView("review:split", String(Math.round(next)));
      return next;
    });
  };
  const scrollKey = entryId ? `review:${entryId}` : null;
  const formScrollRef = useRef(null);
  const leftPaneRef = useRef(null);
  // Restore both scrolls once the form and the pages are on screen.
  const restoredRef = useRef({ form: false, pages: false });
  useEffect(() => {
    restoredRef.current = { form: false, pages: false };
  }, [scrollKey]);
  const splitRef = useRef(null);
  const dragCleanupRef = useRef(null);
  const pageUrls = usePageImageUrls(entry).filter(Boolean);
  useEffect(() => {
    if (!scrollKey) return undefined;
    const raf = requestAnimationFrame(() => {
      if (!loading && values && !restoredRef.current.form && formScrollRef.current) {
        restoredRef.current.form = true;
        formScrollRef.current.scrollTop = Number(readView(`${scrollKey}:form`) || 0);
      }
      const pages = leftPaneRef.current?.querySelector(".tabrx-viewer__scroll");
      if (pageUrls.length && pages && !restoredRef.current.pages) {
        restoredRef.current.pages = true;
        pages.scrollTop = Number(readView(`${scrollKey}:pages`) || 0);
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [scrollKey, loading, values, pageUrls.length]);

  // Prototype: sample data stands in when the AI returns nothing or fails.
  const applySample = useCallback((next) => {
    setValues(next);
    setFormVersion((v) => v + 1);
    setDirty(true);
  }, []);

  // Back returns to the previous screen (the Tab Form editor after "Digitize & Save",
  // or the patient page after "Digitize" on a card). Save still lands on the patient page.
  const goToPrevious = useCallback(() => {
    if ((window.history.state?.idx ?? 0) > 0) navigate(-1);
    else goBack();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigate]);

  const goBack = useCallback(() => {
    navigate("/ipd/patient-details", {
      replace: true,
      state: {
        patient_data,
        patientDetails,
        isEditable: false,
        fromTab,
        activeTab: formKey,
      },
    });
  }, [navigate, patient_data, patientDetails, fromTab, formKey]);

  const openEditor = () => {
    navigate(TAB_RX_EDITOR_ROUTE, {
      replace: true,
      state: { patient_data, patientDetails, fromTab, formKey, entryId },
    });
  };

  // Unsaved AI result + edits survive a refresh (sessionStorage, per entry), so the
  // AI is not re-run and the doctor's changes are not lost.
  const draftKey = entryId ? `ipdTabFormReviewDraft_${entryId}` : null;
  const readDraft = () => {
    try {
      return draftKey ? JSON.parse(sessionStorage.getItem(draftKey) || "null") : null;
    } catch (e) {
      return null;
    }
  };
  const clearDraft = () => {
    try {
      if (draftKey) sessionStorage.removeItem(draftKey);
    } catch (e) {
      // ignore
    }
  };
  useEffect(() => {
    if (!draftKey || !entry || !values || loading || !dirty) return;
    try {
      sessionStorage.setItem(
        draftKey,
        JSON.stringify({
          values,
          aiRaw: aiRaw ?? null,
          source,
          edited,
          contentVersion: entry.contentVersion ?? 0,
          savedAt: new Date().toISOString(),
        }),
      );
    } catch (e) {
      // Draft is a convenience; ignore quota errors.
    }
  }, [draftKey, entry, values, aiRaw, source, edited, loading, dirty]);

  // Seed the form from an AI result. An empty result opens empty sections (in
  // production); the Save tooltip then explains what is missing.
  const seedFromAi = useCallback(
    (data) => {
      const next = buildInitialValues(formKey, data);
      const empty = isFormEmpty(formKey, next);
      setAiRaw(data);
      setSource("ai");
      setDigitizeFailed(false);
      if (SAMPLE_FALLBACK) {
        // Prototype: whatever the AI left empty is filled with sample data. Not on
        // the discharge summary, where the doctor's sections stay as written.
        setDirty(true);
        if (empty) applySample(sampleValuesFor(formKey));
        else setValues(formKey === "dischargeSummary" ? next : fillEmptyWithSample(formKey, next));
        return;
      }
      setNothingRead(empty);
      setValues(next);
      setFormVersion((v) => v + 1);
      setDirty(!empty);
    },
    [formKey, applySample],
  );

  // Set when the doctor leaves the page, so a run still in flight keeps nothing.
  const leftRef = useRef(false);
  useEffect(() => {
    leftRef.current = false;
    return () => {
      leftRef.current = true;
    };
  }, []);

  const runDigitization = useCallback(
    async (current) => {
      setLoading(true);
      setDigitizeFailed(false);
      setNothingRead(false);
      try {
        const data = await requestDigitization({
          patientId: current.patientId,
          admissionId: current.admissionId,
          formKey: current.formKey,
          pages: current.pageImages,
        });
        // Left while it was running: nothing is kept.
        if (leftRef.current) return;
        seedFromAi(data);
        // Keep the generated result (not reviewed) with the entry, so leaving
        // without saving and coming back shows the same result instead of reading
        // the handwriting again. Unsaved edits are not kept. Cleared on save, and
        // ignored once the handwriting changes (version check).
        if (current.id) {
          patchTabRxEntry(current.id, (cur) => ({
            digitization: {
              ...(cur.digitization || {}),
              pending: { data, version: cur.contentVersion ?? 0, at: new Date().toISOString() },
            },
          })).catch(() => {});
        }
      } catch (e) {
        setAiRaw(null);
        if (SAMPLE_FALLBACK) {
          // Prototype: keep the flow going with sample data instead of a dead end.
          setSource("sample");
          applySample(sampleValuesFor(formKey));
        } else {
          // Never fill a real patient's form with made-up data: say so, and offer
          // a retry or typing it by hand.
          setValues(null);
          setDigitizeFailed(true);
        }
      } finally {
        setLoading(false);
      }
    },
    [seedFromAi, applySample, formKey],
  );

  useEffect(() => {
    if (!patientDetails || (!entryId && !repeatFromId)) {
      navigate("/ipd/inPatients", { replace: true });
      return undefined;
    }
    let cancelled = false;
    setLoading(true);
    setLoadError(false);
    (async () => {
      if (!entryId && repeatFromId) {
        let src = null;
        try {
          src = await getTabRxEntry(repeatFromId);
        } catch (e) {
          src = null;
        }
        if (cancelled) return;
        if (!src || !isReviewedData(src.digitization?.data)) {
          toast.error("This entry could not be repeated");
          goBack();
          return;
        }
        const now = new Date();
        const hour = now.getHours();
        setEntry({
          formKey: src.formKey,
          patientId: src.patientId,
          admissionId: src.admissionId,
          entryDate: now.toISOString(),
          timePeriod: hour < 12 ? "Morning" : hour < 17 ? "Afternoon" : hour < 21 ? "Evening" : "Night",
          createdBy: { id: userId, name: profile?.um_name, role: "Doctor" },
          // Same pages (letterhead baked in, even if it was deleted since) and ink.
          canvasData: src.canvasData ? JSON.parse(JSON.stringify(src.canvasData)) : null,
          pageImages: src.pageImages || [],
          typedNotes: src.typedNotes || "",
          contentVersion: 0,
          repeatOf: src.id,
        });
        const data = src.digitization.data;
        const derived = buildInitialValues(formKey, stripMeta(data));
        setValues({ ...derived, ...pickFilled(schema, data.__values) });
        setAiRaw(stripMeta(data));
        setSource("repeat");
        setEditingSaved(false);
        setDirty(true);
        setEdited(true);
        setLoading(false);
        return;
      }
      let current;
      try {
        current = await getTabRxEntry(entryId);
      } catch (e) {
        if (cancelled) return;
        setLoading(false);
        setLoadError(true);
        return;
      }
      if (cancelled) return;
      if (!current) {
        toast.error("This entry could not be found");
        goBack();
        return;
      }
      setEntry(current);
      const digitization = current.digitization || {};
      const data = digitization.data;
      const reviewed = isReviewedData(data);
      const contentVersion = current.contentVersion ?? 0;
      setEditingSaved(!redigitize && reviewed);

      // Refresh during review: restore the unsaved values, unless the handwriting
      // changed since, or the entry was saved after the draft was written.
      const draft = redigitize ? null : readDraft();
      const draftUsable =
        !!draft?.values &&
        (draft.contentVersion ?? 0) === contentVersion &&
        (!reviewed || !digitization.reviewedAt || (draft.savedAt || "") > digitization.reviewedAt);
      if (draftUsable) {
        setAiRaw(draft.aiRaw ?? null);
        setSource(draft.source || (draft.aiRaw ? "ai" : "sample"));
        setValues(draft.values);
        setEdited(!!draft.edited);
        setDirty(true);
        setLoading(false);
        return;
      }
      clearDraft();

      if (!redigitize && reviewed) {
        // The saved preview data is the source of truth; stored review values fill
        // in anything it cannot express.
        const derived = buildInitialValues(formKey, stripMeta(data));
        setValues({ ...derived, ...pickFilled(schema, data.__values) });
        setAiRaw(stripMeta(data));
        setSource("saved");
        setLoading(false);
        return;
      }

      if (!(current.pageImages || []).some(Boolean)) {
        // Nothing handwritten to read: offer the editor instead of sample data.
        setNoPages(true);
        setLoading(false);
        return;
      }

      const pending = digitization.pending;
      if (!redigitize && pending?.data && (pending.version ?? 0) === contentVersion) {
        // Generated earlier and left without saving: the same result, without the
        // edits that were not saved.
        seedFromAi(pending.data);
        setLoading(false);
        return;
      }

      if (redigitize) {
        // Clear the one-shot flag so a refresh does not re-run the AI.
        navigate(pathname, {
          replace: true,
          state: { ...state, redigitize: false },
        });
      } else if (
        data &&
        digitization.status === DIGITIZE_STATUS.DONE &&
        (digitization.digitizedVersion ?? 0) === contentVersion
      ) {
        // The background run already read these pages: use its result.
        seedFromAi(data);
        setLoading(false);
        return;
      }
      runDigitization(current);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entryId, repeatFromId, reloadKey]);

  // Warn before a refresh/close drops unsaved review edits (the draft still restores).
  useEffect(() => {
    if (!dirty) return undefined;
    const onBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  // Leaving the review:
  // - while digitizing: ask first; leaving stops it and keeps nothing (the
  //   handwriting is untouched);
  // - once the form is generated: no prompt and nothing saved; coming back shows
  //   the same generated result without the unsaved edits.
  const askLeave = () =>
    loading
      ? confirm({
          title: "Stop digitizing?",
          callout:
            "Digitizing is still running. If you go back now it stops and nothing is saved. Your handwriting stays as it is.",
          calloutTone: "warning",
          cancelLabel: "Keep digitizing",
          confirmLabel: "Go back",
          tone: "warning",
        })
      : Promise.resolve(true);

  const fillByHand = () => {
    setDigitizeFailed(false);
    setNothingRead(false);
    setAiRaw(null);
    setSource("manual");
    setValues(buildInitialValues(formKey, {}));
    setFormVersion((v) => v + 1);
  };

  // Browser Back, iPad edge swipe and trackpad back: while there is something
  // unsaved, a guard history entry sits on top of this page, so going back lands
  // here first and asks, like the header Back button.
  const guardRef = useRef({ armed: false, leaving: null });
  const latest = useRef({});
  latest.current = { dirty: dirty || loading, askLeave, goToPrevious, clearDraft };
  useEffect(() => {
    if (!(dirty || loading) || guardRef.current.armed) return;
    // After a refresh the page reloads on the guard entry itself: reuse it instead of
    // stacking a second one (history.back() would land on the old guard, so Save and
    // Back would stay on this page).
    if (!window.history.state?.tabRxGuard) {
      window.history.pushState({ ...(window.history.state || {}), tabRxGuard: true }, "");
    }
    guardRef.current.armed = true;
  }, [dirty, loading]);
  useEffect(() => {
    const onPop = async () => {
      const guard = guardRef.current;
      if (!guard.armed || window.history.state?.tabRxGuard) return;
      guard.armed = false;
      if (guard.leaving) {
        const next = guard.leaving;
        guard.leaving = null;
        next();
        return;
      }
      const { dirty: isDirty, askLeave: ask, goToPrevious: back, clearDraft: drop } = latest.current;
      if (!isDirty || (await ask())) {
        leftRef.current = true;
        drop();
        setDirty(false);
        back();
      } else {
        window.history.pushState({ ...(window.history.state || {}), tabRxGuard: true }, "");
        guard.armed = true;
      }
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  // Leave on purpose: step off the guard entry first, then navigate.
  const leave = (next) => {
    const guard = guardRef.current;
    if (guard.armed) {
      guard.leaving = next;
      window.history.back();
    } else {
      next();
    }
  };

  const handleChange = (next) => {
    setNothingRead(false);
    setValues(next);
    setDirty(true);
    setEdited(true);
  };

  // Same author rule as the editor (IpdTabRxEditor), so the button never leads to a
  // read-only editor.
  const authorId = entry?.createdBy?.id;
  const isEntryAuthor =
    authorId == null || userId == null || String(authorId) === String(userId);

  const formEmpty = !!values && isFormEmpty(formKey, values);
  const namelessMeds = !!values && hasNamelessMeds(formKey, values);
  const saveBlockedReason = formEmpty
    ? "Fill at least one section to save"
    : namelessMeds
    ? "Add the medicine name in every medication row"
    : null;

  const handleSave = async () => {
    if (!entry || !values || saving || loadError || saveBlockedReason) return;
    setSaving(true);
    try {
      const reviewedFor = (current) => ({
        digitization: {
          status: DIGITIZE_STATUS.DONE,
          // Backend-shaped (what the IPD readable previews render) + review values.
          data: {
            ...applyReviewToData(formKey, stripMeta(aiRaw), values),
            __reviewed: true,
            __values: values,
          },
          digitizedAt:
            current.digitization?.digitizedAt && source === "saved"
              ? current.digitization.digitizedAt
              : new Date().toISOString(),
          digitizedVersion: current.contentVersion ?? 0,
          reviewedAt: new Date().toISOString(),
          reviewedBy: { id: userId, name: profile?.um_name },
          pageCount: (current.pageImages || []).filter(Boolean).length,
          error: null,
          pending: null,
        },
      });
      if (entry.id) await patchTabRxEntry(entry.id, reviewedFor);
      // Repeat: the new entry is created now, written and digitized at once.
      else await saveTabRxEntry({ ...entry, ...reviewedFor(entry) });
      clearDraft();
      setDirty(false);
      toast.success(
        editingSaved
          ? "Changes saved"
          : entry.id
          ? `${form.entryLabel} digitized and saved`
          : `${form.entryLabel} repeated and saved`
      );
      leave(goBack);
    } catch (e) {
      toast.error("Could not save the digitized form. Try again.");
    } finally {
      setSaving(false);
    }
  };


  // Split drag: pointer capture keeps the drag on the divider; a cancelled pointer
  // (iPad system gesture, palm rejection) ends it like a release.
  const startResize = (e) => {
    e.preventDefault();
    const rect = splitRef.current?.getBoundingClientRect();
    if (!rect) return;
    dragCleanupRef.current?.();
    const el = e.currentTarget;
    try {
      el.setPointerCapture(e.pointerId);
    } catch (err) {
      // Capture is best effort.
    }
    const onMove = (ev) => {
      setLeftPercent(clampSplit(((ev.clientX - rect.left) / rect.width) * 100));
    };
    const end = () => {
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", end);
      el.removeEventListener("pointercancel", end);
      el.removeEventListener("lostpointercapture", end);
      document.body.classList.remove("tabrx-split-dragging");
      dragCleanupRef.current = null;
    };
    document.body.classList.add("tabrx-split-dragging");
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
    el.addEventListener("lostpointercapture", end);
    dragCleanupRef.current = end;
  };
  useEffect(() => () => dragCleanupRef.current?.(), []);

  const onDividerKey = (e) => {
    const step = { ArrowLeft: -SPLIT_STEP, ArrowRight: SPLIT_STEP }[e.key];
    if (step) {
      e.preventDefault();
      setLeftPercent((p) => clampSplit(p + step));
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      setLeftPercent(e.key === "Home" ? SPLIT_MIN : SPLIT_MAX);
    }
  };

  if (!patientDetails) return null;

  const saveDisabled = loading || saving || !entry || !values || loadError || !!saveBlockedReason;

  return (
    <div className="tabrx-review">
      <TesseractThemeProvider colorScheme="light">
        <header className="tabrx-review__header">
          <div className="tabrx-review__header-left">
            <Tooltip content="Back" side="bottom">
              <Button
                variant="ghost"
                theme="neutral"
                size="sm"
                aria-label="Back"
                icon={<TPLibraryIcon name="chevron-left" variant="linear" size={20} />}
                onClick={async () => {
                  if (await askLeave()) {
                    leftRef.current = true;
                    clearDraft();
                    setDirty(false);
                    leave(goToPrevious);
                  }
                }}
              />
            </Tooltip>
            <Divider orientation="vertical" className="tabrx-review__head-divider" />
            <div className="tabrx-review__title">
              {editingSaved
                ? `Edit digitized ${form.entryLabel}`
                : source === "repeat"
                ? `Repeat ${form.entryLabel}`
                : `Digitize ${form.entryLabel}`}
            </div>
          </div>
          <div className="tabrx-review__actions">
            {saveBlockedReason && !loading && values && (
              <span id="tabrx-save-blocked" className="tabrx-review__blocked">
                {saveBlockedReason}
              </span>
            )}
            <Tooltip
              content={saveBlockedReason || "Save"}
              side="bottom"
              disabled={!saveBlockedReason || loading}
            >
              {/* Wrapper so the tooltip still shows while Save is disabled. */}
              <span className="tabrx-review__tip-wrap">
                <Button
                  variant="solid"
                  theme="primary"
                  size="md"
                  leftIcon={<TPLibraryIcon name="check-mark---tick" variant="linear" size={20} />}
                  onClick={handleSave}
                  disabled={saveDisabled}
                  loading={saving}
                  aria-describedby={saveBlockedReason && !loading && values ? "tabrx-save-blocked" : undefined}
                >
                  Save
                </Button>
              </span>
            </Tooltip>
          </div>
        </header>
      </TesseractThemeProvider>

      <div className="tabrx-review__split" ref={splitRef}>
        <div
          className="tabrx-review__left"
          ref={leftPaneRef}
          style={{ width: `${leftPercent}%` }}
          onScrollCapture={(e) => {
            if (scrollKey && e.target?.classList?.contains("tabrx-viewer__scroll")) {
              writeView(`${scrollKey}:pages`, String(Math.round(e.target.scrollTop)));
            }
          }}
        >
          {loading && <div className="tabrx-scan" aria-hidden="true" />}
          {pageUrls.length > 0 ? (
            // Same page viewer as the Written tab (fit page, zoom, expand, page count).
            <WrittenView pageCount={pageUrls.length} urls={pageUrls} expandable={false} />
          ) : (
            entry && !loading && <p className="tabrx-review__no-pages">No handwritten pages</p>
          )}
          {entry && (
            <TabRxAuthorStrip name={entry.createdBy?.name} role={entry.createdBy?.role} at={entry.entryDate || entry.createdAt} />
          )}
        </div>

        <div
          className="tabrx-review__divider"
          style={{ left: `${leftPercent}%` }}
          onPointerDown={startResize}
          onKeyDown={onDividerKey}
          tabIndex={0}
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize panes"
          aria-valuenow={Math.round(leftPercent)}
          aria-valuemin={SPLIT_MIN}
          aria-valuemax={SPLIT_MAX}
        >
          <span>
            {/* Same 2x3 dot grip as the Tesseract ClinicalTable row drag handle. */}
            <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              {[5, 12, 19].flatMap((y) => [
                <circle key={`l${y}`} cx="9" cy={y} r="1.4" />,
                <circle key={`r${y}`} cx="15" cy={y} r="1.4" />,
              ])}
            </svg>
          </span>
        </div>

        <div
          className={`tabrx-review__right ${loading ? "is-digitizing" : ""}`}
          style={{ width: `${100 - leftPercent}%` }}
        >

          <div className="tabrx-review__pane-head tabrx-review__pane-head--digital">
            <span className="tabrx-review__pane-title">
              <TPLibraryIcon name="magicpen" variant="bulk" size={20} color="#581C87" />
              Digitized {form.entryLabel}
            </span>
          </div>
          <div
            ref={formScrollRef}
            className={`tabrx-review__form ${loading ? "is-loading" : ""}`}
            onScroll={(e) => {
              if (scrollKey && !loading) writeView(`${scrollKey}:form`, String(Math.round(e.currentTarget.scrollTop)));
            }}
          >
            {/* VoiceRx "active" page aura (Dr Agent), around the body only. */}
            {loading && <div className="tabrx-aura" aria-hidden="true" />}
            {/* Screen readers hear what the animation shows. */}
            <span className="tabrx-sr-only" role="status">
              {loading ? "Reading handwriting" : values && source === "ai" ? "Form ready to review" : ""}
            </span>
            {loading ? (
              <div className="tabrx-review__loading">
                <GenRXLoaders
                  isProcessing={loading}
                  isSnapRx
                  containerStyle={{ height: "100%", minHeight: 420 }}
                  stepTexts={[
                    "Reading the handwritten pages...",
                    "Converting the handwriting...",
                    `Structuring the ${form.entryLabel}...`,
                    `Filling the ${form.entryLabel} form...`,
                  ]}
                />
              </div>
            ) : (
              <>
                {loadError && (
                  <div className="tabrx-review__failed">
                    <TPLibraryIcon name="magicpen" variant="linear" size={36} color="#581C87" />
                    <div className="tabrx-dp__title">Could not open this entry</div>
                    <p className="tabrx-dp__hint">Check your connection and try again.</p>
                    <TesseractThemeProvider colorScheme="light">
                      <Button
                        variant="solid"
                        theme="primary"
                        size="md"
                        onClick={() => setReloadKey((k) => k + 1)}
                      >
                        Try again
                      </Button>
                    </TesseractThemeProvider>
                  </div>
                )}
                {!loadError && noPages && !values && (
                  <div className="tabrx-review__failed">
                    <TPLibraryIcon name="magicpen" variant="linear" size={36} color="#581C87" />
                    <div className="tabrx-dp__title">No handwritten pages</div>
                    <p className="tabrx-dp__hint">
                      {isEntryAuthor
                        ? `Write this ${form.entryLabel} by hand first, then digitize it.`
                        : `Only ${entry?.createdBy?.name || "the author"} can add handwriting to this ${form.entryLabel}.`}
                    </p>
                    {isEntryAuthor && (
                      <TesseractThemeProvider colorScheme="light">
                        <Button
                          variant="solid"
                          theme="primary"
                          size="md"
                          leftIcon={<TPLibraryIcon name="edit" variant="linear" size={18} />}
                          onClick={openEditor}
                        >
                          Open handwriting editor
                        </Button>
                      </TesseractThemeProvider>
                    )}
                  </div>
                )}
                {!loadError && digitizeFailed && !values && (
                  <div className="tabrx-review__failed" role="alert">
                    <TPLibraryIcon name="magicpen" variant="linear" size={36} color="#581C87" />
                    <div className="tabrx-dp__title">Could not read the handwriting</div>
                    <p className="tabrx-dp__hint">
                      Check your connection and try again, or fill the form yourself.
                    </p>
                    <TesseractThemeProvider colorScheme="light">
                      <div className="tabrx-review__failed-actions">
                        <Button variant="outline" theme="primary" size="md" onClick={fillByHand}>
                          Fill the form by hand
                        </Button>
                        <Button
                          variant="solid"
                          theme="primary"
                          size="md"
                          onClick={() => entry && runDigitization(entry)}
                        >
                          Try again
                        </Button>
                      </div>
                    </TesseractThemeProvider>
                  </div>
                )}
                {values && !loadError && nothingRead && (
                  <p className="tabrx-review__nothing-read" role="note">
                    Nothing could be read. Type, dictate or use a template.
                  </p>
                )}
                {values && !loadError && (
                  <StructuredForm
                    key={formVersion}
                    schema={schema}
                    values={values}
                    onChange={handleChange}
                    templateScope={`${userId || "default"}_${formKey}`}
                  />
                )}
              </>
            )}
          </div>
        </div>
      </div>
      {confirmDialog}
    </div>
  );
};

export default IpdTabRxReview;
