import React, { useEffect, useMemo, useState } from "react";
import { Provider, useDispatch, useSelector } from "react-redux";
import { getAssessmentsData } from "../../../../redux/ipd/assessmentsFormSlice";
import { configureStore } from "@reduxjs/toolkit";
import { rootReducer, store as appStore } from "../../../../redux/store";
import { RemoteComponents } from "../../../../shared/remoteComponents";
import { IPD } from "../../../../utils/locale";
import AssessmentsForm from "../../assessmentForm/AssessmentsForm";
import ConsultantNotesPreview from "../../consultantNotes/ConsultantNotesPreview";
import OtNotesReadable from "../../otNotes/OtNotesReadable";
import CrossReferralReadable from "../../crossReferral/CrossReferralReadable";
import PNExaminationSection from "../../assessmentForm/PNExaminationSection";
import { useAssessmentDataStore } from "../../../../hooks/useAssessmentDataStore";
import StructuredPreview from "../review/StructuredPreview";
import DischargeSummaryReadonly from "../../dischargeSummary/DischargeSummaryReadonly";
import { buildInitialValues } from "../review/reviewSchemas";

const { ReusableProgressCard, RichTextEditor } = RemoteComponents;

// Renders digitized data through the same readable components the typed IPD
// forms use, so the Digital tab looks exactly like the existing previews (section
// icons, vitals row, examination list, medication box ...). The digitized data is
// already in the shape those components read (it is what the Snap Rx autofill
// feeds into the forms).

const stripMeta = (data) => {
  if (!data || typeof data !== "object") return {};
  const { __reviewed, __values, ...rest } = data;
  // AI output can carry custom-module stubs without content; the readable
  // previews expect { moduleId, moduleName, content: [] }.
  if (Array.isArray(rest.customModules)) {
    rest.customModules = rest.customModules.filter((m) => Array.isArray(m?.content));
  }
  return rest;
};

// A malformed AI payload must never take the patient page down: fall back to
// the plain structured sections if a readable preview throws.
class PreviewBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    console.error("[LegacyDigitalPreview] readable preview failed", error);
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

// Admission Assessment's readable view reads from Redux, so it gets its own
// throwaway store: the digitized assessment never touches the typed one.
const AssessmentSandboxContent = ({ data, entry }) => {
  const { addDataToStore } = useAssessmentDataStore();
  const dispatch = useDispatch();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    // The readable view's "Filled By" card and date come from the fetched
    // assessment record; give it the written entry's author and time, the same
    // as the Written tab (who digitized it does not change who filled it).
    const at = entry?.entryDate || entry?.createdAt;
    dispatch({
      type: getAssessmentsData.fulfilled.type,
      payload: {
        _id: entry?.id,
        createdByName: entry?.createdBy?.name || "",
        createdByRole: entry?.createdBy?.role || "",
        assessment: { date: at, time: at },
      },
    });
    addDataToStore(data, true);
    setReady(true);
  }, [data, entry, addDataToStore, dispatch]);
  if (!ready) return null;
  return (
    <div className="ipd-adm-assess-container-readable">
      <AssessmentsForm isEditable={false} />
    </div>
  );
};

const AssessmentDigital = ({ data, entry }) => {
  // The readable view only shows sections in the doctor's assessment layout
  // (ipd.customization) and maps history by the medical-history list; rebuild the
  // sandbox once those load in the app store.
  const layout = useSelector((state) => state.ipd?.customization);
  const historyList = useSelector((state) => state.medicalhistory?.defaultList);
  const sandbox = useMemo(() => {
    const shared = appStore.getState();
    return configureStore({
      reducer: rootReducer,
      preloadedState: {
        doctors: shared.doctors,
        ipd: shared.ipd,
        printSettings: shared.printSettings,
        medicalhistory: shared.medicalhistory,
      },
      middleware: (getDefaultMiddleware) =>
        getDefaultMiddleware({ immutableCheck: false, serializableCheck: false }),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout, historyList]);
  return (
    <Provider store={sandbox}>
      <AssessmentSandboxContent data={data} entry={entry} />
    </Provider>
  );
};

const ProgressDigital = ({ data, entry }) => (
  <ReusableProgressCard
    record={{
      id: entry.id,
      sections: [
        { key: "chiefComplaint", title: "Chief Complaint", data: data.chiefComplaint, type: "richtext" },
        { key: "findings", title: "Findings", data: data.findings, type: "richtext" },
        { key: "vitals", title: "Vitals", data: data.vitals, type: "richtext" },
        {
          key: "examination",
          title: null,
          data: {
            examinationData: data.examination,
            sectionData: IPD.DEFAULT_PROGRESS_NOTES_FORM_STRUCTURE[3],
          },
          type: "examination",
        },
        { key: "additionalRemarks", title: "Additional Remarks", data: data.additionalRemarks, type: "richtext" },
      ],
      filledBy: entry.createdBy?.name,
      role: entry.createdBy?.role,
      timeOfDay: entry.timePeriod,
      timestamp: entry.entryDate,
    }}
    components={{ RichTextEditor, PNExaminationSection }}
    actions={[]}
  />
);

const LegacyDigitalPreview = ({ entry }) => {
  const raw = entry?.digitization?.data;
  const data = useMemo(() => stripMeta(raw), [raw]);
  const structured = (
    <StructuredPreview
      formKey={entry.formKey}
      values={raw?.__values || buildInitialValues(entry.formKey, data)}
    />
  );
  return (
    <PreviewBoundary key={entry.digitization?.digitizedAt} fallback={structured}>
      {renderReadable(entry, data, structured)}
    </PreviewBoundary>
  );
};

const renderReadable = (entry, data, structured) => {
  switch (entry.formKey) {
    case "assessment":
      return <AssessmentDigital data={data} entry={entry} />;
    case "consultantNotes":
      return (
        <ConsultantNotesPreview
          entry={{
            consultationNotes: data,
            updates: [],
            createdByName: entry.createdBy?.name,
            createdByRole: entry.createdBy?.role,
            createdAt: entry.entryDate,
          }}
        />
      );
    case "progress":
      return <ProgressDigital data={data} entry={entry} />;
    case "otNotes":
      return (
        <div className="ot-notes-timeline-container tabrx-legacy-ot">
          <OtNotesReadable
            entry={{
              _id: entry.id,
              otNotes: data.otNotes && typeof data.otNotes === "object" ? data.otNotes : data,
              updates: [],
              createdByName: entry.createdBy?.name,
              createdByRole: entry.createdBy?.role,
              createdAt: entry.entryDate,
            }}
          />
        </div>
      );
    case "crossReferral":
      return (
        <div className="cross-referral-timeline-container tabrx-legacy-cr">
          <CrossReferralReadable
            readOnly
            entry={{
              _id: entry.id,
              crossReferral:
                data.crossReferral && typeof data.crossReferral === "object" ? data.crossReferral : data,
            }}
          />
        </div>
      );
    case "dischargeSummary":
      // The same summary document the Automated summary shows, built from the
      // digitized data (already in the discharge summary shape).
      return (
        <div className="ipd-adm-assess-container-readable ipd-discharge-summary-container-readable">
          <DischargeSummaryReadonly data={data} />
        </div>
      );
    default:
      return structured;
  }
};

export default LegacyDigitalPreview;
