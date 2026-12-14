import React from "react";
import dayjs from "dayjs";
import ConsultantNotesPreview from "../../consultantNotes/ConsultantNotesPreview";
import MedicationReadonlyTable from "../../components/MedicationReadonlyTable";
import { defaultIcons as consultantIcons } from "../../../../assets/images/consultantNotesIcons";
import { defaultIcons as dsIcons } from "../../../../assets/images/dischargeSummaryIcons";
import ResearchNoteDateHeader from "./ResearchNoteDateHeader";
import {
  InlinePairs,
  RichText,
  SectionHeader,
  SimpleTable,
  formatDateTime,
  isNonEmptyArray,
} from "./clinicalSnapshotHelpers";

const VITALS_LABELS = {
  pulse: "Pulse",
  bloodPressure: "Blood Pressure",
  temperature: "Temperature",
  spo2: "SpO2",
  respiratoryRate: "Respiratory Rate",
  weight: "Weight",
  height: "Height",
  generalRbs: "General RBS",
};

const VITALS_UNITS = {
  pulse: "/min",
  bloodPressure: "mmHg",
  temperature: "°F",
  spo2: "%",
  respiratoryRate: "/min",
  weight: "kg",
  height: "cms",
  generalRbs: "mg/dl",
};

const sortByDate = (arr) =>
  [...(arr || [])].sort((a, b) => {
    const aTime = dayjs(`${a?.date || ""} ${a?.time || ""}`.trim());
    const bTime = dayjs(`${b?.date || ""} ${b?.time || ""}`.trim());
    if (!aTime.isValid() || !bTime.isValid()) return 0;
    return bTime.valueOf() - aTime.valueOf();
  });

const ConsultationNoteEntry = ({ note }) => (
  <div className="research-entry-wrapper">
    <ResearchNoteDateHeader dateText={formatDateTime(note?.date, note?.time)} />
    <ConsultantNotesPreview
      entry={{
        consultationNotes: note,
        updates: [],
        createdByRole: undefined,
        createdByName: undefined,
        createdAt: undefined,
      }}
    />
  </div>
);

const AssessmentEntry = ({ assessment }) => {
  const basicInfo = assessment?.basicInfo || {};
  const physicalExam = assessment?.physicalExamination || {};
  return (
    <div className="research-entry-wrapper">
      <ResearchNoteDateHeader
        dateText={formatDateTime(assessment?.date, assessment?.time)}
      />
      <div className="consultant-notes-preview-wrapper">
        <div className="consultant-notes-preview-content expanded">
          {isNonEmptyArray(basicInfo?.presentingComplaints) && (
            <div className="cnp-section">
              <SectionHeader
                icon={dsIcons.chiefComplaintPc}
                title="Presenting Complaints"
              />
              <div className="cnp-section-content">
                <RichText content={basicInfo.presentingComplaints} />
              </div>
            </div>
          )}
          {isNonEmptyArray(basicInfo?.historyOfPresentIllness) && (
            <div className="cnp-section">
              <SectionHeader
                icon={dsIcons.patientHistoryPc}
                title="History of Present Illness"
              />
              <div className="cnp-section-content">
                <RichText content={basicInfo.historyOfPresentIllness} />
              </div>
            </div>
          )}
          {isNonEmptyArray(basicInfo?.currentMedications) && (
            <MedicationReadonlyTable
              medications={basicInfo.currentMedications}
              title="Current Medications"
              variant="consultant"
            />
          )}
          {isNonEmptyArray(basicInfo?.pastMedicalHistory) && (
            <div className="cnp-section">
              <SectionHeader
                icon={dsIcons.patientHistoryPc}
                title="Past Medical History"
              />
              <div className="cnp-section-content">
                <RichText content={basicInfo.pastMedicalHistory} />
              </div>
            </div>
          )}
          {isNonEmptyArray(basicInfo?.labResults) &&
            basicInfo.labResults.map((labResult, i) => (
              <div className="cnp-section" key={i}>
                <SectionHeader
                  icon={consultantIcons.labInvestigationPc}
                  title={`Lab Results${labResult?.date ? ` (${labResult.date})` : ""}`}
                />
                <div className="cnp-section-content cnp-no-left-pad">
                  <SimpleTable
                    columns={[
                      { key: "testName", title: "Test" },
                      { key: "value", title: "Value" },
                      { key: "units", title: "Units" },
                      { key: "arrowDirection", title: "Trend" },
                    ]}
                    data={labResult?.inputs}
                  />
                </div>
              </div>
            ))}
          {Object.keys(physicalExam?.vitals || {}).length > 0 && (
            <div className="cnp-section">
              <SectionHeader icon={consultantIcons.vitalsPc} title="Vitals" />
              <div className="cnp-section-content">
                <InlinePairs
                  data={physicalExam.vitals}
                  labels={VITALS_LABELS}
                  units={VITALS_UNITS}
                />
              </div>
            </div>
          )}
          {isNonEmptyArray(assessment?.provisionalDiagnosis) && (
            <div className="cnp-section">
              <SectionHeader
                icon={dsIcons.provisionalDiagnosisPc}
                title="Provisional Diagnosis"
              />
              <div className="cnp-section-content cnp-no-left-pad">
                <SimpleTable
                  columns={[
                    { key: "icd_code", title: "ICD Code" },
                    { key: "tds_name", title: "Diagnosis" },
                    { key: "notes", title: "Notes" },
                  ]}
                  data={assessment.provisionalDiagnosis}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const ProgressNoteEntry = ({ note }) => (
  <div className="research-entry-wrapper">
    <ResearchNoteDateHeader
      dateText={formatDateTime(note?.date, note?.time)}
      timeText={note?.period}
    />
    <div className="consultant-notes-preview-wrapper">
      <div className="consultant-notes-preview-content expanded">
        {Object.keys(note?.vitals || {}).length > 0 && (
          <div className="cnp-section">
            <SectionHeader icon={consultantIcons.vitalsPc} title="Vitals" />
            <div className="cnp-section-content">
              <InlinePairs
                data={note.vitals}
                labels={VITALS_LABELS}
                units={VITALS_UNITS}
              />
            </div>
          </div>
        )}
        {isNonEmptyArray(note?.chiefComplaint) && (
          <div className="cnp-section">
            <SectionHeader
              icon={dsIcons.chiefComplaintPc}
              title="Chief Complaint"
            />
            <div className="cnp-section-content">
              <RichText content={note.chiefComplaint} />
            </div>
          </div>
        )}
        {isNonEmptyArray(note?.findings) && (
          <div className="cnp-section">
            <SectionHeader icon={dsIcons.examinationsPc} title="Findings" />
            <div className="cnp-section-content">
              <RichText content={note.findings} />
            </div>
          </div>
        )}
      </div>
    </div>
  </div>
);

const OtNoteEntry = ({ note }) => {
  const surgery = note?.surgeryDetails || {};
  const intraOp = note?.intraOperativeNotes || {};
  const postOp = note?.postOperativeNotes || {};
  return (
    <div className="research-entry-wrapper">
      <ResearchNoteDateHeader dateText={formatDateTime(note?.date, note?.time)} />
      <div className="consultant-notes-preview-wrapper">
        <div className="consultant-notes-preview-content expanded">
          <div className="cnp-section">
            <SectionHeader icon={dsIcons.surgeryDetailsPc} title="Surgery Details" />
            <div className="cnp-section-content">
              <InlinePairs
                data={{
                  procedureName: Array.isArray(surgery?.procedureName)
                    ? surgery.procedureName.flat(Infinity).filter(Boolean).join(", ")
                    : surgery?.procedureName || "",
                  anaesthesiaType: surgery?.anaesthesiaType,
                  surgeryDate: surgery?.surgeryDate,
                  surgeryStartTime: surgery?.surgeryStartTime,
                  surgeryEndTime: surgery?.surgeryEndTime,
                  surgeryClassification: surgery?.surgeryClassification?.lookupName,
                  surgeryGrade: surgery?.surgeryGrade?.lookupName,
                }}
              />
            </div>
          </div>
          {isNonEmptyArray(surgery?.diagnosis) && (
            <div className="cnp-section">
              <SectionHeader icon={dsIcons.diagnosisAndSurgeryPc} title="Diagnosis" />
              <div className="cnp-section-content">
                <RichText content={surgery.diagnosis} />
              </div>
            </div>
          )}
          <div className="cnp-section">
            <SectionHeader icon={dsIcons.otNotesPc} title="Intra-Operative Notes" />
            <div className="cnp-section-content">
              <InlinePairs
                data={{
                  estimatedBloodLoss: intraOp?.estimatedBloodLoss,
                  swabCount: intraOp?.swabCount,
                  fluidCount: intraOp?.fluidCount,
                  sutureType: intraOp?.sutureType,
                }}
              />
              {isNonEmptyArray(intraOp?.implantsUsed) && (
                <RichText content={intraOp.implantsUsed} />
              )}
            </div>
          </div>
          {postOp?.postOpDestination && (
            <div className="cnp-section">
              <SectionHeader icon={dsIcons.otNotesPc} title="Post-Operative Notes" />
              <div className="cnp-section-content">
                <InlinePairs data={{ postOpDestination: postOp.postOpDestination }} />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const MedicalRecordEntry = ({ record }) => {
  const thumbnail = record?.thumbnailFileUrl || record?.thubmnailFileUrl;
  return (
    <div className="research-attachment-card">
      {thumbnail && (
        <img
          className="research-attachment-thumb"
          src={thumbnail}
          alt={record?.name || "attachment"}
        />
      )}
      <div>
        <div className="research-attachment-name">{record?.name}</div>
        <div className="research-attachment-meta">
          {[record?.category, record?.subCategory, record?.date]
            .filter(Boolean)
            .join(" • ")}
        </div>
        {record?.fileUrl && (
          <a href={record.fileUrl} target="_blank" rel="noopener noreferrer">
            View attachment
          </a>
        )}
      </div>
    </div>
  );
};

const ClinicalSnapshotView = ({ clinicalSnapshot }) => {
  const snapshot = clinicalSnapshot || {};

  return (
    <div>
      {isNonEmptyArray(snapshot.consultationNotes) && (
        <>
          <div className="research-group-title">Consultation Notes</div>
          {sortByDate(snapshot.consultationNotes).map((note, i) => (
            <ConsultationNoteEntry key={i} note={note} />
          ))}
        </>
      )}
      {isNonEmptyArray(snapshot.assessments) && (
        <>
          <div className="research-group-title">Assessments</div>
          {sortByDate(snapshot.assessments).map((assessment, i) => (
            <AssessmentEntry key={i} assessment={assessment} />
          ))}
        </>
      )}
      {isNonEmptyArray(snapshot.progressNotes) && (
        <>
          <div className="research-group-title">Progress Notes</div>
          {sortByDate(snapshot.progressNotes).map((note, i) => (
            <ProgressNoteEntry key={i} note={note} />
          ))}
        </>
      )}
      {isNonEmptyArray(snapshot.otNotes) && (
        <>
          <div className="research-group-title">OT Notes</div>
          {sortByDate(snapshot.otNotes).map((note, i) => (
            <OtNoteEntry key={i} note={note} />
          ))}
        </>
      )}
      {isNonEmptyArray(snapshot.medicalRecords) && (
        <>
          <div className="research-group-title">Medical Records</div>
          {snapshot.medicalRecords.map((record, i) => (
            <MedicalRecordEntry key={i} record={record} />
          ))}
        </>
      )}
    </div>
  );
};

export default ClinicalSnapshotView;
