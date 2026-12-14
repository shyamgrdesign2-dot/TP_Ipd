import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Button,
  Badge,
  Chip,
  Avatar,
  LoadingIndicator,
  TesseractThemeProvider,
} from "@dhspl-tatvacare/tesseract-ui";
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  Empty,
  Toast,
} from "@dhspl-tatvacare/tesseract-ui";
import "@dhspl-tatvacare/tesseract-ui/styles.css";
import { TPLibraryIcon } from "@dhspl-tatvacare/tesseract-ui";
import {
  putNeoConsultation,
  matchNeoConsultationPatient,
} from "../../../api/services/ApiNeoSapienVoice";
import { useCaptureById } from "./hooks/useCaptureById";
import {
  buildNeoModuleCopyPayload,
  extractCaptureTasks,
  formatNeoVoiceApiError,
  getDetectedIdentifierTags,
  getEncounterPatientLabel,
  getIpdTabSections,
  getVisibleIpdCaptureTabs,
  IPD_CAPTURE_TABS,
  getStructuredNoteSections,
  resolveConsultationConversation,
  resolveDigitizedOutput,
} from "./utils/neoConsultationUtils";
import { buildNeoPatientLinkPayload, resolveAiMatchPatient } from "./utils/patientPickerUtils";
import { StatSparklesIcon } from "./components/TpIcons";
import AssignPatientPicker from "./components/AssignPatientPicker";
import SoapNotesPanel from "./components/SoapNotesPanel";
import TranscriptPanel from "./components/TranscriptPanel";
import { useCaptureSoapNotes } from "./hooks/useCaptureSoapNotes";
import IpdEmptyState from "../presentation/IpdEmptyState";
import styles from "./NeoCaptureDetail.module.scss";

const CLINICAL_TAB = "clinical";
const SOAP_TAB = "soap";
const TRANSCRIPT_TAB = "transcript";
const TASKS_TAB = "tasks";

const TAB_ICONS = {
  assessments: "receipt-2",
  consultant: "clipboard-text",
  progress: "document-text",
  ot: "scissor",
  cross_referral: "arrow-swap",
  discharge: "clipboard-export",
  transcript: "message-text",
  tasks: "task-square",
};

const COPY_LABELS = {
  all: "Clinical notes",
  soapNotes: "SOAP notes",
  symptoms: "Symptoms",
  presentingComplaints: "Presenting complaints",
  currentMedications: "Medications",
  pastMedicalHistory: "Medical history",
  provisionalDiagnosis: "Diagnosis",
  treatmentPlan: "Treatment plan",
  additionalNotes: "Additional notes",
  informant: "Informant",
  roomNumber: "Ward / room",
  patientName: "Patient details",
  examination: "Examination",
  functionalAssessment: "Functional assessment",
  vitals: "Vitals",
  medications: "Medications",
  examinations: "Examination",
  diagnosis: "Diagnosis",
  advice: "Advice",
  labResults: "Lab results",
  medicalHistory: "Medical history",
  vitalsAndBodyComposition: "Vitals",
  patientDetails: "Patient details",
  others: "Notes",
  ASSESSMENTS: "Assessments",
  PROGRESS_NOTES: "Progress notes",
  CONSULTANT_NOTES: "Consultant notes",
  OT_NOTES: "OT notes",
  CROSS_REFERRAL: "Cross referral",
  DISCHARGE_SUMMARY: "Discharge summary",
};

const NOTE_ICON_NAMES = {
  stethoscope: "stethoscope",
  activity: "activity",
  diagnosis: "clipboard-text",
  pill: "receipt-edit",
  lightbulb: "lamp-charge",
  calendar: "calendar-1",
  lab: "flask",
};

const PATIENT_INFO_KEYS = new Set([
  "patientDetails", "patientInfo", "patientInformation", "discharge_patient",
]);
const DIAGNOSIS_KEYS = new Set([
  "diagnosis", "provisionalDiagnosis", "finalDiagnosis",
  "discharge_dx", "provisional_diagnosis",
]);

function DrawerBodyFix({ children }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current?.parentElement;
    if (el && el.className.includes("_body_")) {
      el.style.padding = "0";
      el.style.overflow = "hidden";
      el.style.display = "flex";
      el.style.flexDirection = "column";
      el.style.height = "100%";
      const outer = el.parentElement;
      if (outer && outer.className.includes("_body_")) {
        outer.style.padding = "0";
        outer.style.overflow = "hidden";
        outer.style.display = "flex";
        outer.style.flexDirection = "column";
      }
      const scrollWrap = ref.current.querySelector(`.${styles.drawerScrollWrap}`);
      const sticky = ref.current.querySelector(`.${styles.patientCardSticky}`);
      if (scrollWrap && sticky) {
        const onScroll = () => {
          sticky.classList.toggle(styles.scrolled, scrollWrap.scrollTop > 4);
        };
        scrollWrap.addEventListener("scroll", onScroll, { passive: true });
        return () => scrollWrap.removeEventListener("scroll", onScroll);
      }
    }
  }, []);
  return <div ref={ref} className={styles.drawerRoot}>{children}</div>;
}

function NoteSectionCard({ section, onCopyModule, copyingKey }) {
  const iconName = NOTE_ICON_NAMES[section.icon] || "note-2";
  const copyKey = section.copyKey ?? section.key;
  const [collapsed, setCollapsed] = useState(false);
  const isPatientInfo = PATIENT_INFO_KEYS.has(section.key);
  const isDiagnosis = DIAGNOSIS_KEYS.has(section.key);

  return (
    <div className={styles.noteCard}>
      <div
        className={styles.noteHead}
        role="button"
        tabIndex={0}
        onClick={() => setCollapsed((c) => !c)}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setCollapsed((c) => !c); } }}
      >
        <span className={styles.noteIcon}>
          <TPLibraryIcon name={iconName} variant="bulk" size={14} />
        </span>
        <span className={styles.noteTitle}>{section.label}</span>
        {section.count > 0 && (
          <Badge size="xs" variant="soft" color="neutral">{section.count}</Badge>
        )}
        <button
          type="button"
          className={styles.noteCopyBtn}
          aria-label={`Copy ${section.label} to RxPad`}
          disabled={copyingKey === copyKey}
          onClick={(e) => { e.stopPropagation(); onCopyModule(copyKey); }}
        >
          <TPLibraryIcon name="copy" variant="linear" size={14} />
        </button>
        <span className={`${styles.noteChevron} ${collapsed ? styles.noteChevronDown : ""}`} aria-hidden>
          <TPLibraryIcon name="arrow-up-2" variant="linear" size={14} />
        </span>
      </div>

      {!collapsed && (
        <div className={styles.noteBody}>
          {isPatientInfo && section.layout === "bullets" && (
            <div className={styles.inlineInfo}>
              {section.items.map((item, i) => (
                <React.Fragment key={i}>
                  <span>{item.title}</span>
                  {i < section.items.length - 1 && <span className={styles.inlineSep}>|</span>}
                </React.Fragment>
              ))}
            </div>
          )}

          {isDiagnosis && section.layout === "split" && (
            <div className={styles.dxTableWrap}>
              <table className={styles.dxTable}>
                <thead>
                  <tr>
                    <th className={styles.dxTh}>Diagnosis</th>
                    <th className={`${styles.dxTh} ${styles.dxThRight}`}>Code / Status</th>
                  </tr>
                </thead>
                <tbody>
                  {section.items.map((item, i) => (
                    <tr key={i}>
                      <td className={styles.dxTd}>{item.title}</td>
                      <td className={`${styles.dxTd} ${styles.dxTdMeta}`}>{item.meta || ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {section.layout === "split" && !isDiagnosis &&
            section.items.map((item, i) => (
              <div key={i} className={styles.splitRow}>
                <span>{item.title}</span>
                {item.meta && <span className={styles.splitMeta}>{item.meta}</span>}
              </div>
            ))}

          {section.layout === "bullets" && !isPatientInfo && (
            <ul className={styles.bullets}>
              {section.items.map((item, i) => (
                <li key={i} className={styles.bulletItem}>
                  {item.meta ? `${item.title} · ${item.meta}` : item.title}
                </li>
              ))}
            </ul>
          )}

          {section.layout === "meds" && section.items.map((item, i) => (
            <div key={i} className={styles.medRow}>
              <p className={styles.medName}>{item.title}</p>
              {item.meta && <p className={styles.medMeta}>{item.meta}</p>}
            </div>
          ))}

          {section.layout === "followup" && (
            <div className={styles.followupRow}>
              {section.followUp?.badge && (
                <Badge size="xs" variant="soft" color="primary">{section.followUp.badge}</Badge>
              )}
              <span>{section.followUp?.detail}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function NeoCaptureDetail({ captureId: captureIdProp, inDrawer = false }) {
  const navigate = useNavigate();
  const { captureId: captureIdParam } = useParams();
  const captureId = captureIdProp || captureIdParam;
  const { capture, loading, refetch } = useCaptureById(captureId);
  const [assignPickerOpen, setAssignPickerOpen] = useState(false);
  const [assigningPatient, setAssigningPatient] = useState(false);
  const [copyingKey, setCopyingKey] = useState(null);
  const [toastMsg, setToastMsg] = useState(null);

  const needsReview = !!capture?.review;
  const isAssigned = capture?.patientUniqueId > 0 && !needsReview;

  const encounter = capture?.rawEncounter;
  const consultation = capture?.rawConsultation;
  const isIpd = capture?.type === "IPD" || Boolean(resolveDigitizedOutput(encounter, consultation));

  const [activeTab, setActiveTab] = useState(CLINICAL_TAB);

  const noteSections = useMemo(() => getStructuredNoteSections(encounter, consultation), [encounter, consultation]);
  const tasks = useMemo(() => extractCaptureTasks(encounter), [encounter]);
  const identifierTags = useMemo(() => getDetectedIdentifierTags(capture, encounter, consultation), [capture, encounter, consultation]);
  const conversation = useMemo(() => resolveConsultationConversation(consultation, encounter), [consultation, encounter]);

  const visibleIpdTabs = useMemo(() => {
    if (!isIpd) return [];
    return getVisibleIpdCaptureTabs(encounter, {
      consultation, conversation,
      transcription: consultation?.transcription,
      tasks,
    });
  }, [isIpd, encounter, consultation, conversation, tasks]);

  useEffect(() => {
    if (!isIpd) { setActiveTab(CLINICAL_TAB); return; }
    const visibleKeys = visibleIpdTabs.map((t) => t.key);
    if (!visibleKeys.length) return;
    setActiveTab((cur) => visibleKeys.includes(cur) ? cur : visibleKeys[0]);
  }, [captureId, isIpd, visibleIpdTabs]);

  const ipdTabSections = useMemo(
    () => (isIpd ? getIpdTabSections(encounter, activeTab, consultation) : []),
    [encounter, activeTab, isIpd, consultation]
  );

  const suggestedPatient = identifierTags.find((t) => t.type === "name")?.value || "";
  const dbMatchCandidates = capture?.dbMatchCandidates || [];
  const aiSuggestedPatient = useMemo(
    () => resolveAiMatchPatient([], dbMatchCandidates, suggestedPatient),
    [dbMatchCandidates, suggestedPatient]
  );
  const activeIpdTab = IPD_CAPTURE_TABS.find((t) => t.key === activeTab);
  const isIpdModuleTab = Boolean(activeIpdTab);

  const soapTabActive = activeTab === SOAP_TAB;
  const { soapSections, loading: soapLoading, error: soapError, retry: retrySoapNotes } =
    useCaptureSoapNotes({ capture, consultation, encounter, enabled: soapTabActive });

  const showToast = (msg, type = "success") => {
    setToastMsg({ message: msg, type });
    setTimeout(() => setToastMsg(null), 3000);
  };

  const handleAssignPatient = async (patient) => {
    if (!capture?.consultationId || !patient?.patient_unique_id) return;
    // Skip only when already fully assigned to this patient
    if (isAssigned && String(patient.patient_unique_id) === String(capture.patientUniqueId)) {
      setAssignPickerOpen(false);
      return;
    }
    setAssigningPatient(true);
    try {
      await matchNeoConsultationPatient({
        consultationId: capture.consultationId,
        ...buildNeoPatientLinkPayload(patient),
        previousLabel: getEncounterPatientLabel(encounter, capture),
      });
      const name = patient.pm_fullname || capture.patient || "patient";
      showToast(isAssigned ? `Changed assignment to ${name}` : `Assigned to ${name}`);
      setAssignPickerOpen(false);
      await refetch();
    } catch (err) {
      showToast(err?.message || "Unable to assign patient", "error");
    } finally {
      setAssigningPatient(false);
    }
  };

  const handleAssignAiSuggested = (e) => {
    e.stopPropagation();
    if (aiSuggestedPatient?.patient_unique_id) {
      handleAssignPatient(aiSuggestedPatient);
    } else {
      setAssignPickerOpen(true);
    }
  };

  const handleCopy = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast("Copied to clipboard");
    } catch {
      showToast("Unable to copy", "error");
    }
  };

  const copyToRxPad = async (copy) => {
    if (!capture?.consultationId || !isAssigned) {
      if (!isAssigned) showToast("Assign a patient before copying to RxPad", "warning");
      return;
    }
    setCopyingKey(copy);
    try {
      const payload = buildNeoModuleCopyPayload({ capture, encounter, copy });
      await putNeoConsultation(payload);
      const label = COPY_LABELS[copy] || String(copy).charAt(0).toUpperCase() + String(copy).slice(1);
      showToast(`${label} copied to RxPad`);
    } catch (err) {
      showToast(formatNeoVoiceApiError(err) || "Unable to copy to RxPad", "error");
    } finally {
      setCopyingKey(null);
    }
  };

  const copyTranscript = () => {
    if (conversation.length) {
      handleCopy(conversation.map((l) => `${l.speaker}: ${l.text}`).join("\n"));
      return;
    }
    handleCopy(consultation?.transcription || "");
  };

  /* ── Loading state ── */
  if (loading) {
    return (
      <TesseractThemeProvider>
        <div className={styles.page} style={{ alignItems: "center", justifyContent: "center" }}>
          <LoadingIndicator size="md" label="Loading capture..." />
        </div>
      </TesseractThemeProvider>
    );
  }

  /* ── Not found ── */
  if (!capture) {
    return (
      <TesseractThemeProvider>
        <div className={styles.page}>
          <header className={styles.header}>
            <Button variant="ghost" theme="neutral" aria-label="Back" onClick={() => navigate("/ipd/neo-captures")}><TPLibraryIcon name="arrow-left" variant="linear" size={18} /></Button>
          </header>
          <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Empty
              icon="clipboard-close"
              title="Capture not found"
              description="This capture may have been removed or the link is incorrect."
              action={<Button variant="outline" theme="neutral" onClick={() => navigate("/ipd/neo-captures")}>Back to captures</Button>}
            />
          </div>
        </div>
      </TesseractThemeProvider>
    );
  }

  /* ── Tab config ── */
  const tabs = isIpd
    ? visibleIpdTabs.map((t) => ({ ...t, icon: t.icon || TAB_ICONS[t.key] || "clipboard-text" }))
    : [
        { key: CLINICAL_TAB, label: "Clinical notes", icon: "note-2" },
        { key: SOAP_TAB, label: "SOAP", icon: "stickynote" },
        { key: TRANSCRIPT_TAB, label: "Transcript", icon: "message-text" },
        { key: TASKS_TAB, label: "Tasks", icon: "task-square", count: tasks.length || null },
      ];

  const showTabs = isAssigned && tabs.length > 0;

  /* ── Footer CTA config ── */
  const footerConfig = (() => {
    if (!isAssigned) {
      return { visible: false };
    }
    if (isIpd && activeIpdTab) {
      const ck = activeIpdTab.copyKey === "ASSESSMENTS" ? "all" : activeIpdTab.copyKey;
      return { visible: true, label: `Copy ${activeIpdTab.label} to RxPad`, onClick: () => copyToRxPad(ck), disabled: copyingKey === ck, icon: "copy", theme: "primary" };
    }
    if (activeTab === CLINICAL_TAB) return { visible: true, label: "Copy clinical notes to RxPad", onClick: () => copyToRxPad("all"), disabled: copyingKey === "all", icon: "copy", theme: "primary" };
    if (activeTab === SOAP_TAB) return { visible: true, label: "Copy SOAP to RxPad", onClick: () => copyToRxPad("soapNotes"), disabled: soapLoading || !soapSections.length || copyingKey === "soapNotes", icon: "copy", theme: "primary" };
    if (activeTab === TRANSCRIPT_TAB) return { visible: true, label: "Copy transcript", onClick: copyTranscript, disabled: false, icon: "copy", theme: "primary" };
    return { visible: false };
  })();


  /* ── Render body ── */
  const CDN = "https://pmdoctorportal.tatvacare.in/tp-icons/rounded";
  const cdnMask = (path, size = 12) => ({
    display: "inline-block", width: size, height: size, flexShrink: 0,
    backgroundColor: "currentcolor",
    mask: `url("${CDN}/${path}") center/contain no-repeat`,
    WebkitMask: `url("${CDN}/${path}") center/contain no-repeat`,
  });

  const bodyContent = (
    <>
      <div className={inDrawer ? styles.drawerScrollWrap : styles.scroll}>
        <Tabs value={activeTab} onValueChange={setActiveTab} size="md">
        {/* Patient card (sticky top) + tabs */}
        <div className={styles.patientCardSticky}>
          <div className={styles.patientCardWrap}>
            {isAssigned ? (
              <button type="button" className={styles.patientCard} onClick={() => setAssignPickerOpen((v) => !v)}>
                <div className={styles.patientRow}>
                  <Avatar size={36} name={capture.patient || "?"} color="success" />
                  <div className={styles.patientMeta}>
                    <p className={styles.patientKicker}>Assigned to</p>
                    <p className={styles.patientName}>{capture.patient}</p>
                  </div>
                  <Button variant="outline" theme="primary" size="sm">Change</Button>
                </div>
                {identifierTags.length > 0 && (
                  <div className={styles.patientTags}>
                    {identifierTags.map((tag) => {
                      const iconPath = tag.type === "name" ? "bulk/essential/verify.svg"
                        : tag.type === "bed" ? "bulk/medical/hospital-bed.svg"
                        : tag.type === "age" ? "bulk/christmas/cake2.svg"
                        : "bulk/essential/tag.svg";
                      return (
                        <span key={`${tag.type}-${tag.value}`} className={styles.tag}
                          data-tone={tag.type === "name" ? "success" : "neutral"}>
                          <span aria-hidden style={cdnMask(iconPath)} className={styles.tagIcon} />
                          {tag.value}
                        </span>
                      );
                    })}
                  </div>
                )}
              </button>
            ) : (
              <button type="button" className={styles.patientCardEmpty} onClick={() => setAssignPickerOpen((v) => !v)}>
                <div className={styles.patientRow}>
                  <span className={styles.avatarPlaceholder}>
                    <TPLibraryIcon name="add-contact" variant="bulk" size={18} />
                  </span>
                  <div className={styles.patientMeta}>
                    <p className={styles.patientKicker}>No patient assigned</p>
                    <p className={styles.patientName}>Tap to assign a patient</p>
                  </div>
                  <Button variant="outline" theme="warning" size="sm">
                    <span aria-hidden="true" style={{ display: "inline-block", width: 12, height: 12, flexShrink: 0, backgroundColor: "currentcolor", mask: 'url("https://pmdoctorportal.tatvacare.in/tp-icons/rounded/linear/essential/add.svg") center/contain no-repeat', WebkitMask: 'url("https://pmdoctorportal.tatvacare.in/tp-icons/rounded/linear/essential/add.svg") center/contain no-repeat' }} />
                    Assign
                  </Button>
                </div>
                {(identifierTags.length > 0 || suggestedPatient) && (
                  <div className={styles.patientTags}>
                    {suggestedPatient && (
                      <button
                        type="button"
                        className={styles.tag}
                        data-tone="ai"
                        disabled={assigningPatient}
                        onClick={handleAssignAiSuggested}
                      >
                        <StatSparklesIcon size={12} color="#5856de" />
                        AI suggests: {suggestedPatient}
                      </button>
                    )}
                    {identifierTags.map((tag) => {
                      const iconPath = tag.type === "name" ? "bulk/users/user.svg"
                        : tag.type === "bed" ? "bulk/medical/hospital-bed.svg"
                        : tag.type === "age" ? "bulk/christmas/cake2.svg"
                        : "bulk/essential/tag.svg";
                      return (
                        <span key={`${tag.type}-${tag.value}`} className={styles.tag}
                          data-tone={tag.highlight ? "warning" : tag.type === "name" ? "warning" : "neutral"}>
                          <span aria-hidden style={cdnMask(iconPath)} className={styles.tagIcon} />
                          {tag.value}
                        </span>
                      );
                    })}
                  </div>
                )}
              </button>
            )}

            {assignPickerOpen && <div className={styles.pickerBackdrop} onClick={() => setAssignPickerOpen(false)} />}
            {assignPickerOpen && (
              <AssignPatientPicker
                mode={isIpd ? "ipd" : "opd"}
                suggestedName={suggestedPatient}
                dbMatchCandidates={dbMatchCandidates}
                onConfirm={handleAssignPatient}
                confirming={assigningPatient}
                open={assignPickerOpen}
                onOpenChange={setAssignPickerOpen}
                currentPatientId={isAssigned ? capture.patientUniqueId : undefined}
                currentPatientName={isAssigned ? capture.patient : undefined}
              />
            )}
          </div>

          {/* Tabs list (sticky with patient card) */}
          {showTabs && (
            <div className={styles.tabsWrap}>
              <TabsList>
                {tabs.map((tab) => (
                  <TabsTrigger
                    key={tab.key}
                    value={tab.key}
                    tag={tab.count || undefined}
                    leftIcon={<TPLibraryIcon name={tab.icon || "clipboard-text"} variant="linear" size={16} />}
                  >
                    {tab.label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>
          )}
        </div>

        {/* Title (standalone page only) */}
        {!inDrawer && (
          <div className={styles.body}>
            <h1 style={{ fontFamily: "var(--tesseract-font-heading)", fontSize: 18, fontWeight: 700, color: "var(--tesseract-fg-heading)", margin: 0 }}>{capture.title}</h1>
          </div>
        )}

        {/* Tab content panels */}
        {showTabs && (
          <>
            {/* Clinical notes (OPD) */}
            {!isIpd && (
              <TabsContent value={CLINICAL_TAB}>
                <div className={styles.content}>
                  {noteSections.length === 0
                    ? <Empty icon="clipboard-text" title="No clinical notes" description="No structured clinical notes extracted yet." size="sm" />
                    : <div className={styles.notes}>{noteSections.map((s) => <NoteSectionCard key={s.key} section={s} onCopyModule={copyToRxPad} copyingKey={copyingKey} />)}</div>
                  }
                </div>
              </TabsContent>
            )}

            {/* IPD module tabs (exclude transcript/tasks — they have dedicated panels) */}
            {isIpd && visibleIpdTabs.filter((t) => t.key !== TRANSCRIPT_TAB && t.key !== TASKS_TAB).map((tab) => (
              <TabsContent key={tab.key} value={tab.key}>
                <div className={`${styles.content} ${styles.ipdNotesPanel}`}>
                  {tab.key === activeTab && isIpdModuleTab && ipdTabSections.length > 0
                    ? <div className={styles.notes}>{ipdTabSections.map((s) => <NoteSectionCard key={s.key} section={{ ...s, copyKey: s.copyKey ?? activeIpdTab?.copyKey }} onCopyModule={copyToRxPad} copyingKey={copyingKey} />)}</div>
                    : tab.key === activeTab ? <IpdEmptyState icon="clipboard-text" title="No notes">No structured IPD notes extracted yet.</IpdEmptyState> : null
                  }
                </div>
              </TabsContent>
            ))}

            {/* SOAP (OPD) */}
            {!isIpd && (
              <TabsContent value={SOAP_TAB}>
                <div className={styles.content}>
                  <SoapNotesPanel sections={soapSections} loading={soapLoading} error={soapError} onCopyModule={copyToRxPad} copyingKey={copyingKey} onRetry={retrySoapNotes} />
                </div>
              </TabsContent>
            )}

            {/* Transcript */}
            <TabsContent value={TRANSCRIPT_TAB}>
              <div className={styles.content}>
                <TranscriptPanel conversation={conversation} />
              </div>
            </TabsContent>

            {/* Tasks */}
            <TabsContent value={TASKS_TAB}>
              <div className={styles.content}>
                {tasks.length === 0
                  ? isIpd
                    ? <IpdEmptyState icon="clipboard-text" title="No tasks">No tasks extracted yet.</IpdEmptyState>
                    : <Empty icon="clipboard-text" title="No tasks" description="No tasks extracted yet." size="sm" />
                  : (
                    <ul className={styles.tasksList}>
                      {tasks.map((task, i) => (
                        <li key={i} className={styles.taskItem} style={task.done ? { opacity: 0.5, textDecoration: "line-through" } : undefined}>
                          <TPLibraryIcon name={task.done ? "clipboard-tick" : "clipboard-text"} variant="linear" size={14} />
                          <span>{task.label}</span>
                        </li>
                      ))}
                    </ul>
                  )
                }
              </div>
            </TabsContent>
          </>
        )}

        {/* Locked content (unassigned) */}
        {!isAssigned && (
          <div className={styles.locked}>
            <div className={styles.lockedSkeleton} aria-hidden>
              {/* Tab bar */}
              <div className={styles.skelTabBar}>
                <div className={styles.skelTab} data-w="mid" />
                <div className={styles.skelTab} data-w="short" />
                <div className={styles.skelTab} data-w="mid" />
                <div className={styles.skelTab} data-w="short" />
              </div>
              {/* Card 1 */}
              <div className={styles.skelCard}>
                <div className={styles.skelCardHeader}>
                  <div className={styles.skelDot} />
                  <div className={styles.skelLine} data-w="short" />
                </div>
                <div className={styles.skelCardBody}>
                  <div className={styles.skelLine} data-w="full" />
                  <div className={styles.skelLine} data-w="wide" />
                  <div className={styles.skelLine} data-w="mid" />
                </div>
              </div>
              {/* Card 2 */}
              <div className={styles.skelCard}>
                <div className={styles.skelCardHeader}>
                  <div className={styles.skelDot} />
                  <div className={styles.skelLine} data-w="mid" />
                </div>
                <div className={styles.skelCardBody}>
                  <div className={styles.skelRow}>
                    <div className={styles.skelLine} data-w="short" />
                    <div className={styles.skelLine} data-w="mid" />
                  </div>
                  <div className={styles.skelRow}>
                    <div className={styles.skelLine} data-w="short" />
                    <div className={styles.skelLine} data-w="wide" />
                  </div>
                  <div className={styles.skelRow}>
                    <div className={styles.skelLine} data-w="short" />
                    <div className={styles.skelLine} data-w="mid" />
                  </div>
                </div>
              </div>
              {/* Card 3 */}
              <div className={styles.skelCard}>
                <div className={styles.skelCardHeader}>
                  <div className={styles.skelDot} />
                  <div className={styles.skelLine} data-w="short" />
                </div>
                <div className={styles.skelCardBody}>
                  <div className={styles.skelLine} data-w="wide" />
                  <div className={styles.skelLine} data-w="full" />
                </div>
              </div>
            </div>
            <div className={styles.lockedOverlay}>
              <span className={styles.lockedIcon}>
                <TPLibraryIcon name="lock" variant="bulk" size={48} />
              </span>
              <p className={styles.lockedText}>
                Assign a patient to unlock clinical notes, transcript and tasks.
              </p>
              <Button
                variant="outline"
                theme="warning"
                onClick={() => setAssignPickerOpen(true)}
              >
                <span aria-hidden="true" style={{ display: "inline-block", width: 14, height: 14, flexShrink: 0, backgroundColor: "currentcolor", mask: 'url("https://pmdoctorportal.tatvacare.in/tp-icons/rounded/linear/essential/add.svg") center/contain no-repeat', WebkitMask: 'url("https://pmdoctorportal.tatvacare.in/tp-icons/rounded/linear/essential/add.svg") center/contain no-repeat' }} />
                Assign Patient
              </Button>
              {(encounter?.aiSummary || capture.snippet) && (
                <div className={styles.lockedSummary}>
                  <div className={styles.lockedSummaryKicker}>
                    <StatSparklesIcon size={12} color="#5856de" />
                    AI Summary
                  </div>
                  <p className={styles.lockedSummaryBody}>
                    {encounter?.aiSummary || capture.snippet}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
        </Tabs>
      </div>

      {/* Footer CTA */}
      {footerConfig.visible && (
        <footer className={`${styles.footer} ${inDrawer ? styles.footerSticky : ""}`}>
          <div className={styles.footerInner}>
            <Button
              variant="outline"
              theme="neutral"
              size="md"
              disabled={footerConfig.disabled}
              loading={copyingKey !== null}
              onClick={footerConfig.onClick}
              leftIcon={<TPLibraryIcon name={footerConfig.icon || "copy"} variant="bulk" size={18} />}
            >
              {footerConfig.label}
            </Button>
          </div>
        </footer>
      )}

      {/* Toast */}
      {toastMsg && (
        <div className={styles.toastWrap}>
          <Toast
            title={toastMsg.message}
            status={toastMsg.type === "error" ? "error" : toastMsg.type === "warning" ? "warning" : "success"}
            duration={3000}
            onDismiss={() => setToastMsg(null)}
          />
        </div>
      )}
    </>
  );

  if (inDrawer) return <DrawerBodyFix>{bodyContent}</DrawerBodyFix>;

  return (
    <TesseractThemeProvider>
      <div className={styles.page}>
        <header className={styles.header}>
          <Button variant="ghost" theme="neutral" leftIcon="arrow-left" aria-label="Back to captures" onClick={() => navigate("/ipd/neo-captures")} />
          <div className={styles.headerMeta}>
            {isAssigned ? (
              <>
                <h2 className={styles.headerName}>
                  {capture.patient}
                  <Badge size="xs" variant="soft" color={capture.type === "IPD" ? "primary" : "neutral"}>{capture.type}</Badge>
                </h2>
                <p className={styles.headerSub}>{capture.time} · {capture.duration}</p>
              </>
            ) : (
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Badge size="xs" variant="soft" color={capture.type === "IPD" ? "primary" : "neutral"}>{capture.type}</Badge>
                <span className={styles.headerSub}>{capture.time} · {capture.duration}</span>
              </div>
            )}
          </div>
        </header>
        {bodyContent}
      </div>
    </TesseractThemeProvider>
  );
}

export default NeoCaptureDetail;
