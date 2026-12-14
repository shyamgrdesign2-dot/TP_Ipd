import React, { useState, useCallback, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";
import {
  fetchPatientUniqueId,
  resetPatientDetails,
  storePatientDetails,
} from "../../../redux/ipd/ipdSlice";
import usePanelStore from "./stores/panelStore";
import usePatientContext from "./stores/patientContext";
import useWorkspaceStore from "./stores/workspaceStore";
import usePatientData from "./hooks/usePatientData";
import useWardData from "./hooks/useWardData";
import useSnapshotData from "./hooks/useSnapshotData";
import { WORKSPACE } from "./constants";
import { toFiniteNumber } from "./utils/vitals";
import { responseDotColor } from "./utils/responseStatus";
import { isGenxIntegratedIpdHospital } from "../../../utils/utils";
import VitalsCard from "./cards/VitalsCard";
import MedicationCard from "./cards/MedicationCard";
import FluidBalanceCard from "./cards/FluidBalanceCard";
import { NursingProgressNotesCard as NursingNotesChipCard, MOProgressNotesCard } from "./cards/ProgressNotesCard";
import FlaggedLabsCard from "./cards/FlaggedLabsCard";
import VitalTrendsCard from "./cards/VitalTrendsCard";
import CriticalLabTrendsCard from "./cards/CriticalLabTrendsCard";
import BloodTransfusionCard from "./cards/BloodTransfusionCard";
import ChemoCard from "./cards/ChemoCard";
import DialysisCard from "./cards/DialysisCard";
import InfectionControlCard from "./cards/InfectionControlCard";
import usePendantData from "./hooks/usePendantData";
import PendantNotesCard from "./cards/PendantNotesCard";
import PendantCanvasView from "./pendant/PendantCanvasView";

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

const MODULE_CHIPS = [
  { id: "vitals", label: "Latest vitals" },
  { id: "flaggedLabs", label: "Flagged lab results" },
  { id: "progressNotes", label: "Nursing progress notes" },
  { id: "moNotes", label: "MO progress notes" },
  { id: "fluid", label: "Fluid balance" },
  { id: "vitalTrends", label: "Vital trends" },
];

const CARD_MAP = {
  vitals: VitalsCard,
  mar: MedicationCard,
  fluid: FluidBalanceCard,
  flaggedLabs: FlaggedLabsCard,
  progressNotes: NursingNotesChipCard,
  moNotes: MOProgressNotesCard,
  vitalTrends: VitalTrendsCard,
  criticalLabTrends: CriticalLabTrendsCard,
  bloodTransfusion: BloodTransfusionCard,
  chemo: ChemoCard,
  dialysis: DialysisCard,
  infectionControl: InfectionControlCard,
};

const TP_ICON_CDN = "https://pmdoctorportal.tatvacare.in/tp-icons/rounded";

const TpIcon = ({ name, variant = "bulk", size = 10 }) => (
  <span
    aria-hidden="true"
    className="da-tp-icon"
    style={{
      display: "inline-block",
      width: size,
      height: size,
      flexShrink: 0,
      backgroundColor: "currentcolor",
      WebkitMaskImage: `url(${TP_ICON_CDN}/${variant}/${name}.svg)`,
      WebkitMaskRepeat: "no-repeat",
      WebkitMaskPosition: "center",
      WebkitMaskSize: "contain",
      maskImage: `url(${TP_ICON_CDN}/${variant}/${name}.svg)`,
      maskRepeat: "no-repeat",
      maskPosition: "center",
      maskSize: "contain",
    }}
  />
);

const AgentSparkIcon = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 375 375" fill="none" aria-hidden="true" className="da-agent-spark">
    <defs>
      <linearGradient id="da-spark-grad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="3%" stopColor="#d565ea" />
        <stop offset="67%" stopColor="#673aac" />
        <stop offset="100%" stopColor="#1a1994" />
      </linearGradient>
    </defs>
    <path d="M290.387 195.649C240.198 200.476 200.481 240.165 195.649 290.32L187.497 375L179.351 290.326C174.521 240.179 134.803 200.478 84.6131 195.642L0 187.503L84.6199 179.358C134.807 174.53 174.519 134.834 179.351 84.6805L187.503 0L195.649 84.6737C200.479 134.821 240.197 174.522 290.387 179.358L375 187.497L290.387 195.649Z" fill="url(#da-spark-grad)" />
  </svg>
);

const FlagArrow = ({ direction }) => (
  <svg width="8" height="8" viewBox="0 0 8 8" fill="none" style={{ display: "inline-block", verticalAlign: "middle", marginRight: 2 }}>
    {direction === "low" ? (
      <path d="M4 7L1 3h6L4 7Z" fill="#dc2626" />
    ) : (
      <path d="M4 1L7 5H1L4 1Z" fill="#dc2626" />
    )}
  </svg>
);

const FlagChip = ({ flag }) => (
  <span className={`da-ward-flag da-ward-flag--${flag.direction}`}>
    <svg width="7" height="7" viewBox="0 0 8 8" fill="none" className="da-ward-flag-arrow">
      {flag.direction === "low" ? (
        <path d="M4 7L1 3h6L4 7Z" fill="#dc2626" />
      ) : (
        <path d="M4 1L7 5H1L4 1Z" fill="#dc2626" />
      )}
    </svg>
    <span className="da-chip-lbl">{flag.label}:</span>
    <span className="da-chip-val">{flag.value}</span>
  </span>
);

const RoundsOverviewCard = ({ overview }) => {
  if (!overview) return null;
  const today = new Date().toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "2-digit" });

  return (
    <div className="da-overview-card">
      <div className="da-overview-header">
        <span className="da-overview-icon">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
            <path d="M16.75 3.56V2c0-.41-.34-.75-.75-.75s-.75.34-.75.75v1.5h-6.5V2c0-.41-.34-.75-.75-.75s-.75.34-.75.75v1.56c-2.7.25-4.01 1.86-4.21 4.25-.02.29.22.53.5.53h16.92c.29 0 .53-.25.5-.53-.2-2.39-1.51-4-4.21-4.25Z" fill="currentColor" />
            <path opacity=".4" d="M20 9.84c.55 0 1 .45 1 1V17c0 3-1.5 5-5 5H8c-3.5 0-5-2-5-5v-6.16c0-.55.45-1 1-1h16Z" fill="currentColor" />
          </svg>
        </span>
        <span className="da-overview-title">Today's IPD Rounds</span>
        <span className="da-overview-date">{today}</span>
      </div>
      <div className="da-overview-stats">
        <div className="da-overview-stat">
          <span className="da-overview-stat-value">{overview.total}</span>
          <span className="da-overview-stat-label">Patients</span>
        </div>
        <div className="da-overview-stat">
          <span className="da-overview-stat-value">{overview.wardCount}</span>
          <span className="da-overview-stat-label">Wards</span>
        </div>
        <div className="da-overview-stat">
          <span className="da-overview-stat-value">{overview.newToday}</span>
          <span className="da-overview-stat-label">New today</span>
        </div>
      </div>
      {(overview.flagged > 0 || overview.referrals > 0) && (
        <div className="da-overview-footer">
          {overview.flagged > 0 && (
            <span className="da-overview-badge da-overview-badge--flag">
              <svg width="10" height="10" viewBox="0 0 12 12" fill="none">
                <path d="M3 5L6 2L9 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M3 7L6 10L9 7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {overview.flagged} flagged
            </span>
          )}
          {overview.referrals > 0 && (
            <span className="da-overview-badge da-overview-badge--referral">
              <TpIcon name="arrow/arrow-transfer" variant="linear" size={10} />
              {overview.referrals} referral{overview.referrals !== 1 ? "s" : ""}
            </span>
          )}
        </div>
      )}
    </div>
  );
};

const MarChip = ({ chip }) => (
  <span className="da-chip da-chip--mar da-chip-tooltip-wrap">
    <TpIcon name="medical/give-pill" size={10} />
    <span className="da-mar-label">MAR</span>
    <span className="da-chip-lbl">Drug:</span>
    <span className="da-mar-fraction">
      <span className="da-mar-given">{chip.given}</span>
      <span className="da-mar-slash">/</span>
      <span className="da-mar-total">{chip.total}</span>
    </span>
    {chip.infusionTotal > 0 && (
      <>
        <span className="da-mar-dot">,</span>
        <span className="da-chip-lbl">Infusion:</span>
        <span className="da-mar-fraction">
          <span className="da-mar-given">{chip.infusions}</span>
          <span className="da-mar-slash">/</span>
          <span className="da-mar-total">{chip.infusionTotal}</span>
        </span>
      </>
    )}
    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" className="da-chip-info-icon">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" />
      <path d="M12 16v-4m0-4h.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
    <span className="da-chip-tooltip">
      <span className="da-chip-tooltip-row">
        <span className="da-chip-tooltip-name">Drugs given</span>
        <span className="da-chip-tooltip-val">{chip.given}/{chip.total}</span>
      </span>
      {chip.held > 0 && (
        <span className="da-chip-tooltip-row">
          <span className="da-chip-tooltip-name">Held</span>
          <span className="da-chip-tooltip-val">{chip.held}</span>
        </span>
      )}
      {chip.infusionTotal > 0 && (
        <span className="da-chip-tooltip-row">
          <span className="da-chip-tooltip-name">Infusions running</span>
          <span className="da-chip-tooltip-val">{chip.infusions}/{chip.infusionTotal}</span>
        </span>
      )}
    </span>
  </span>
);

const FluidChip = ({ chip }) => (
  <span className={`da-chip da-chip--${chip.color} da-chip-tooltip-wrap`}>
    {chip.icon && <TpIcon name={chip.icon} size={10} />}
    <span className="da-chip-lbl">{chip.chipLabel}:</span>
    <span className="da-chip-val">{chip.chipValue}</span>
    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" className="da-chip-info-icon">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" />
      <path d="M12 16v-4m0-4h.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
    {chip.tooltipData && (
      <span className="da-chip-tooltip">
        <span className="da-chip-tooltip-row">
          <span className="da-chip-tooltip-name">Total intake</span>
          <span className="da-chip-tooltip-val">{chip.tooltipData.intake} mL</span>
        </span>
        <span className="da-chip-tooltip-row">
          <span className="da-chip-tooltip-name">Total output</span>
          <span className="da-chip-tooltip-val">{chip.tooltipData.output} mL</span>
        </span>
        <span className="da-chip-tooltip-row">
          <span className="da-chip-tooltip-name">Net balance</span>
          <span className="da-chip-tooltip-val">{chip.tooltipData.net}</span>
        </span>
      </span>
    )}
  </span>
);

const RbsChip = ({ chip }) => {
  const readingTime = chip.tooltipData?.readingAt
    ? new Date(chip.tooltipData.readingAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })
    : null;
  return (
    <span className={`da-chip da-chip--${chip.color} da-chip-tooltip-wrap`}>
      {chip.icon && <TpIcon name={chip.icon} size={10} />}
      <span className="da-chip-lbl">{chip.chipLabel}:</span>
      <span className="da-chip-val">{chip.chipValue}</span>
      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" className="da-chip-info-icon">
        <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" />
        <path d="M12 16v-4m0-4h.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
      {chip.tooltipData && (
        <span className="da-chip-tooltip">
          <span className="da-chip-tooltip-row">
            <span className="da-chip-tooltip-name">Latest RBS</span>
            <span className="da-chip-tooltip-val">{chip.tooltipData.rbs}</span>
          </span>
          {chip.tooltipData.insulin && (
            <span className="da-chip-tooltip-row">
              <span className="da-chip-tooltip-name">Insulin</span>
              <span className="da-chip-tooltip-val">{chip.tooltipData.insulin}</span>
            </span>
          )}
          {readingTime && (
            <span className="da-chip-tooltip-row">
              <span className="da-chip-tooltip-name">Recorded at</span>
              <span className="da-chip-tooltip-val">{readingTime}</span>
            </span>
          )}
        </span>
      )}
    </span>
  );
};

const LabChipWithTooltip = ({ count, labs }) => (
  <span className="da-chip da-chip--amber da-chip-tooltip-wrap">
    <TpIcon name="health/flask" size={10} />
    {count} abnormal lab{count !== 1 ? "s" : ""}
    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" className="da-chip-info-icon">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" />
      <path d="M12 16v-4m0-4h.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
    <span className="da-chip-tooltip">
      {labs.map((lab, i) => (
        <span key={i} className="da-chip-tooltip-row">
          <span className="da-chip-tooltip-name">{lab.name}</span>
          <span className="da-chip-tooltip-val">
            {lab.direction && (
              <svg width="8" height="8" viewBox="0 0 8 8" fill="none" className="da-tooltip-arrow">
                {lab.direction === "low" ? (
                  <path d="M4 7L1 3h6L4 7Z" fill="currentColor" />
                ) : (
                  <path d="M4 1L7 5H1L4 1Z" fill="currentColor" />
                )}
              </svg>
            )}
            {lab.value}
          </span>
        </span>
      ))}
    </span>
  </span>
);

const WardPatientCard = ({ patient, onClick }) => {
  const initials = (patient.name || "")
    .split(" ")
    .map((w) => w[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const genderLabel = String(patient.gender || "").charAt(0).toUpperCase();

  const hasFlags = patient.flags?.length > 0;
  const hasLabs = patient.abnormalLabCount > 0;
  const hasClinical = patient.clinicalChips?.length > 0;
  const hasReferral = patient.isReferral && patient.referralReason;
  const hasContent = patient.diagnosis || hasFlags || hasLabs || hasClinical || hasReferral;

  return (
    <div className="da-ward-card" onClick={onClick} role="button" tabIndex={0}>
      {/* Header */}
      <div className="da-ward-card-header">
        <span className="da-ward-card-avatar">{initials || "?"}</span>
        <div className="da-ward-card-identity">
          <div className="da-ward-card-name">
            {patient.name}
            {patient.isReferral && <span className="da-ward-card-badge-referral">REFERRAL</span>}
          </div>
          <div className="da-ward-card-meta">
            {(genderLabel || patient.age) && (
              <span>{genderLabel}{patient.age ? `/${patient.age}` : ""}</span>
            )}
            {patient.bed && (
              <>
                {(genderLabel || patient.age) && <span className="da-ward-card-pipe">|</span>}
                <span>Bed {patient.bed}</span>
              </>
            )}
          </div>
        </div>
        <div className="da-ward-card-header-right">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" className="da-ward-card-chevron">
            <path d="M9 18l6-6-6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      </div>

      {/* Content */}
      {hasContent && (
        <div className="da-ward-card-content">
          {patient.diagnosis && (
            <div className="da-ward-card-dx">
              <span className="da-ward-card-dx-label">Dx:</span>
              <span className="da-ward-card-dx-value">{patient.diagnosis}</span>
            </div>
          )}

          {(hasFlags || hasLabs || hasClinical) && (
            <div className="da-ward-card-chips">
              {patient.flags.map((flag, i) => (
                <FlagChip key={i} flag={flag} />
              ))}
              {hasLabs && (
                <LabChipWithTooltip count={patient.abnormalLabCount} labs={patient.abnormalLabs} />
              )}
              {patient.clinicalChips?.map((chip, i) =>
                chip.type === "mar" ? (
                  <MarChip key={i} chip={chip} />
                ) : chip.type === "fluid" ? (
                  <FluidChip key={i} chip={chip} />
                ) : chip.type === "rbs" ? (
                  <RbsChip key={i} chip={chip} />
                ) : (
                  <span key={i} className={`da-chip da-chip--${chip.color}`}>
                    {chip.icon && <TpIcon name={chip.icon} size={10} />}
                    <span className="da-chip-lbl">{chip.chipLabel}:</span>
                    <span className="da-chip-val">{chip.chipValue}</span>
                  </span>
                )
              )}
            </div>
          )}

          {hasReferral && (
            <div className="da-ward-card-referral-inline">
              <TpIcon name="arrow/arrow-transfer" variant="linear" size={10} />
              <span className="da-ward-card-referral-text">Referral: {patient.referralReason}</span>
            </div>
          )}
        </div>
      )}

      {/* Footer */}
      <div className="da-ward-card-footer">
        <div className="da-ward-card-footer-left">
          {patient.responseToTreatment && (
            <span className="da-ward-card-footer-item">
              <span className="da-ward-footer-label">Response:</span>
              <span className={`da-ward-card-response da-ward-card-response--${patient.responseToTreatment.toLowerCase().replace(/\s+/g, "-")}`}>
                {patient.responseToTreatment}
              </span>
            </span>
          )}
        </div>
        {patient.dayCount && (
          <span className="da-ward-card-stay-badge">
            Stayed: <strong>{patient.dayCount}d</strong>
          </span>
        )}
      </div>
    </div>
  );
};

const WardGroupCard = ({ wardName, patients, onPatientClick }) => {
  const [collapsed, setCollapsed] = useState(true);

  return (
    <div className="da-card">
      <div className="da-card-header" role="button" tabIndex={0} onClick={() => setCollapsed((c) => !c)}>
        <span className="da-card-icon-wrap">
          <TpIcon name="building/building-4" size={14} />
        </span>
        <span className="da-card-title">{wardName}</span>
        <span className="da-ward-group-count">{patients.length}</span>
        <span className={`da-card-collapse-btn ${collapsed ? "da-card-collapse-btn--collapsed" : ""}`}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
            <path d="M18 15l-6-6-6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </div>
      {!collapsed && (
        <div className="da-card-body da-ward-group-body">
          {patients.map((p) => (
            <WardPatientCard key={p.id} patient={p} onClick={() => onPatientClick(p)} />
          ))}
        </div>
      )}
    </div>
  );
};

// The ward view reads whatever patient list the IPD page loaded into redux, and each queue
// page fetches its own scope (the discharge queue asks for sentForApproval, and so on). Naming
// the queue keeps the count in the header from reading as "all my admitted patients".
const QUEUE_LABELS = {
  "/ipd/approveToDischagePatients": "in the discharge queue",
  "/ipd/intimate-discharge": "in the intimate-discharge queue",
  "/ipd/dischargedPatients": "in the discharged list",
};

const WardView = () => {
  const { patients, wardGroups, overview } = useWardData();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { pathname } = useLocation();
  const queueLabel = QUEUE_LABELS[pathname] || "";

  const handlePatientClick = useCallback(
    (patient) => {
      const raw = patient._raw || {};
      const patientData = {
        ...raw,
        details: raw.details || {
          id: patient.id,
          name: patient.name,
          gender: patient.gender,
          age: patient.age ? parseInt(patient.age) : undefined,
        },
        admissionId: patient.admissionId || raw.admissionId,
        admissionNo: patient.admissionNo || raw.admissionNo,
        room: raw.room || { title: patient.bed },
        ward: raw.ward || { title: patient.ward },
        doctor: raw.doctor || { name: patient.doctorName },
        admittedOn: patient.admittedOn || raw.admittedOn,
        mrno: raw.mrno || patient.uhid,
      };

      const mrno = patientData.mrno;
      const doNavigate = (uniqueId) => {
        navigate("/ipd/patient-details", {
          state: {
            patientDetails: {
              ...patientData,
              patient_unique_id: uniqueId || patientData.details?.id,
            },
            patient_data: {
              pm_contact_no: patientData.details?.contact,
              pm_gender: patientData.details?.gender,
              patient_unique_id: uniqueId || patientData.details?.id,
            },
            isEditable: false,
            activeTab: "assessment",
            fromTab: "inPatients",
          },
        });
        dispatch(resetPatientDetails());
        dispatch(
          storePatientDetails({
            ...patientData,
            ...(uniqueId && { patient_unique_id: uniqueId }),
          })
        );
      };

      if (mrno) {
        dispatch(fetchPatientUniqueId({ mrno }))
          .then((res) => doNavigate(res?.payload?.patientUniqueId))
          .catch(() => doNavigate(null));
      } else {
        doNavigate(null);
      }
    },
    [navigate, dispatch]
  );

  const greeting = getGreeting();

  if (patients.length === 0) {
    return (
      <div className="da-ward-view">
        <div className="da-ward-bubble">
          <div className="da-agent-msg">
            <AgentSparkIcon />
            <p className="da-agent-text">{greeting}, Dr. You currently have no admitted patients under your care.</p>
          </div>
        </div>
      </div>
    );
  }

  const wardNames = Object.keys(wardGroups);
  const totalPatients = patients.length;

  return (
    <div className="da-ward-view">
      <div className="da-ward-bubble">
        <div className="da-agent-msg">
          <AgentSparkIcon />
          <p className="da-agent-text">{greeting}, Dr. Here is your ward overview for today. You have {totalPatients} patient{totalPatients !== 1 ? "s" : ""} across {wardNames.length} ward{wardNames.length !== 1 ? "s" : ""}{queueLabel ? " " + queueLabel : ""}.</p>
        </div>
        <div className="da-ward-bubble-content">
          <RoundsOverviewCard overview={overview} />
        </div>
        <FeedbackRow sourceKey="overview" />
      </div>

      <div className="da-ward-bubble">
        <div className="da-agent-msg">
          <AgentSparkIcon />
          <p className="da-agent-text">Below are your patients organized by ward. Tap on any patient to view their round details.</p>
        </div>
        <div className="da-ward-bubble-content">
          {wardNames.map((wardName) => (
            <WardGroupCard
              key={wardName}
              wardName={wardName}
              patients={wardGroups[wardName]}
              onPatientClick={handlePatientClick}
            />
          ))}
        </div>
        <FeedbackRow sourceKey="ward" />
      </div>
    </div>
  );
};

function formatSectionTs(isoStr) {
  if (!isoStr) return null;
  var d = new Date(isoStr);
  if (isNaN(d)) return null;
  var h = d.getHours();
  var m = String(d.getMinutes()).padStart(2, "0");
  var ampm = h >= 12 ? "PM" : "AM";
  var h12 = h % 12 || 12;
  var day = d.getDate();
  var mon = d.toLocaleString("en-IN", { month: "short" });
  return h12 + ":" + m + " " + ampm + ", " + day + " " + mon;
}

var RBS_RANGES = {
  FBS: { low: 70, high: 110 },
  PPBS: { low: 70, high: 140 },
  RBS: { low: 70, high: 140 },
  "Pre-Dinner": { low: 70, high: 140 },
};

const SectionBar = ({ icon, label, ts }) => (
  <div className="da-section-bar">
    <TpIcon name={icon} variant="bulk" size={16} />
    <span className="da-section-bar-label">{label}</span>
    {ts && <span className="da-section-bar-ts">{formatSectionTs(ts)}</span>}
  </div>
);


const InlineVal = ({ label, value, flagged, arrow }) => (
  <span className="da-iv-item">
    <span className="da-iv-label">{label}:&nbsp;</span>
    {flagged && arrow && <FlagArrow direction={arrow} />}
    <span className={flagged ? "da-iv-val da-iv-val--flagged" : "da-iv-val"}>{value}</span>
  </span>
);

const InlineSep = () => <span className="da-iv-sep">|</span>;

const InlineRow = ({ children }) => (
  <div className="da-iv-row">{children}</div>
);

const RoundsSnapshotCard = ({ ctx, snapshotData }) => {
  const [collapsed, setCollapsed] = useState(false);

  const dayCount = ctx.admissionDate
    ? Math.max(1, Math.ceil((Date.now() - new Date(ctx.admissionDate).getTime()) / 86400000))
    : null;

  const vitals = snapshotData?.vitals;
  const fluid = snapshotData?.fluid;
  const keyLabs = snapshotData?.keyLabs;
  const nursingNote = snapshotData?.nursingNote;
  const mar = snapshotData?.mar;
  const riskScores = snapshotData?.riskScores;
  const bloodSugar = snapshotData?.bloodSugar;
  const chemoSessions = snapshotData?.chemo;
  const clinicalSummary = snapshotData?.clinicalSummary;
  const arrivalAssessment = snapshotData?.arrivalAssessment;
  const painTrend = snapshotData?.painTrend;
  const rawResponse = snapshotData?.latestResponse;
  const latestResponse = typeof rawResponse === "string" ? rawResponse : (rawResponse?.status || rawResponse?.narrative || "");

  const systolicBP = toFiniteNumber(vitals?.systolicBP);
  const diastolicBP = toFiniteNumber(vitals?.diastolicBP);
  const heartRate = toFiniteNumber(vitals?.heartRate);
  const spO2 = toFiniteNumber(vitals?.spO2);
  const temperature = toFiniteNumber(vitals?.temperature);
  const respiratoryRate = toFiniteNumber(vitals?.respiratoryRate);

  const isBpHigh = systolicBP !== null && systolicBP >= 140;
  const isBpLow = systolicBP !== null && systolicBP <= 90;
  const isHrHigh = heartRate !== null && heartRate >= 100;
  const isHrCrit = heartRate !== null && heartRate >= 130;
  const isSpo2Low = spO2 !== null && spO2 < 95;
  const isSpo2Crit = spO2 !== null && spO2 < 90;
  const isTempHigh = temperature !== null && temperature >= 38;
  const isRrHigh = respiratoryRate !== null && respiratoryRate > 22;

  const hasCritical = isSpo2Crit || isHrCrit;
  const hasWarning = isBpHigh || isBpLow || isHrHigh || isSpo2Low || isTempHigh || isRrHigh || (keyLabs?.length > 0);
  const tier = hasCritical ? "critical" : hasWarning ? "warning" : "stable";
  const tierLabel = tier === "critical" ? "Critical" : tier === "warning" ? "Warning" : "Stable";

  const redFlags = [];
  if (isSpo2Crit) redFlags.push("SpO2 " + spO2 + "%");
  if (isHrCrit) redFlags.push("Tachycardia (HR " + heartRate + ")");

  const vitalItems = [];
  if (systolicBP !== null || diastolicBP !== null) {
    vitalItems.push({
      label: "BP",
      value: (systolicBP ?? "-") + "/" + (diastolicBP ?? "-") + " mmHg",
      flagged: isBpHigh || isBpLow,
      arrow: isBpHigh ? "high" : isBpLow ? "low" : undefined,
    });
  }
  if (heartRate !== null) {
    vitalItems.push({
      label: "HR",
      value: heartRate + " bpm",
      flagged: isHrHigh,
      arrow: isHrHigh ? "high" : undefined,
    });
  }
  if (spO2 !== null) {
    vitalItems.push({
      label: "SpO2",
      value: spO2 + "%",
      flagged: isSpo2Low,
      arrow: isSpo2Low ? "low" : undefined,
    });
  }
  if (temperature !== null) {
    vitalItems.push({
      label: "Temp",
      value: temperature + " °C",
      flagged: isTempHigh,
      arrow: isTempHigh ? "high" : undefined,
    });
  }
  if (respiratoryRate !== null) {
    vitalItems.push({
      label: "RR",
      value: respiratoryRate + "/min",
      flagged: isRrHigh,
      arrow: isRrHigh ? "high" : undefined,
    });
  }

  const marList = Array.isArray(mar) ? mar : [];
  const marDrugs = marList.filter((m) => m.route !== "IV");
  const marInfusions = marList.filter((m) => m.route === "IV");
  const drugsGiven = marDrugs.filter((m) => m.status === "administered").length;
  const infGiven = marInfusions.filter((m) => m.status === "administered").length;
  const fluidIntake = fluid?.totalIntake ?? fluid?.total_intake ?? fluid?.total_intake_ml ?? null;
  const fluidOutput = fluid?.totalOutput ?? fluid?.total_output ?? fluid?.total_output_ml ?? null;
  const fluidNet = fluid?.net != null ? fluid.net : (fluidIntake != null && fluidOutput != null ? fluidIntake - fluidOutput : null);
  const bsList = Array.isArray(bloodSugar) ? bloodSugar : [];
  const latestRbs = bsList[bsList.length - 1] || null;
  const chemoList = Array.isArray(chemoSessions) ? chemoSessions : [];
  const activeChemo = chemoList[0] || null;

  var latestNursing = snapshotData?.nursingProgressNotes?.[0];
  var latestMO = snapshotData?.moProgressNotes?.[0];
  var snapshotSources = [];
  if (latestNursing) snapshotSources.push({ name: "Nursing progress note", desc: formatSectionTs(latestNursing.date + "T" + (latestNursing.time || "")) });
  if (latestMO) snapshotSources.push({ name: "MO progress note", desc: formatSectionTs(latestMO.date + "T" + (latestMO.time || "")) });
  if (keyLabs?.length > 0) snapshotSources.push({ name: "Lab results", desc: "LIMS" });
  if (marList.length > 0) snapshotSources.push({ name: "MAR", desc: "Pharmacy system" });
  if (activeChemo) snapshotSources.push({ name: "Chemotherapy", desc: "Oncology records" });
  var dialysisList = snapshotData?.dialysis;
  if (Array.isArray(dialysisList) && dialysisList.length > 0) snapshotSources.push({ name: "Dialysis", desc: formatSectionTs(dialysisList[0].completedAt) || "Dialysis unit" });

  var now = new Date();
  var headerTime = now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });
  var headerDate = now.toLocaleDateString("en-IN", { day: "numeric", month: "short" });

  return (
    <div className="da-ward-bubble">
      <div className="da-agent-msg">
        <AgentSparkIcon />
        <p className="da-agent-text">
          Here is your round snapshot for {ctx.patientName || "this patient"} since your last visit.
        </p>
      </div>
      <div className="da-ward-bubble-content">
        <div className="da-card">
          <div className="da-card-header" role="button" tabIndex={0} onClick={() => setCollapsed((c) => !c)}>
            <span className="da-card-icon-wrap">
              <TpIcon name="medical/clipboard-activity" variant="bulk" size={15} />
            </span>
            <div className="da-card-title-group">
              <span className="da-card-title">Rounds Snapshot</span>
              <span className="da-snapshot-ts">{headerTime}, {headerDate}</span>
            </div>
            <span className={`da-tier-badge da-tier-badge--${tier}`}>{tierLabel}</span>
            <span className={`da-card-collapse-btn ${collapsed ? "da-card-collapse-btn--collapsed" : ""}`}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                <path d="M18 15l-6-6-6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
          </div>
          {!collapsed && <div className="da-card-body">
            {redFlags.length > 0 && (
              <div className="da-red-flags">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
                  <path d="M12 9v4m0 4h.01M4.93 19h14.14c1.34 0 2.18-1.45 1.5-2.6L13.5 3.8a1.74 1.74 0 00-3 0L3.43 16.4c-.68 1.15.16 2.6 1.5 2.6z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                {redFlags.join(", ")}
              </div>
            )}

            {vitals && vitalItems.length > 0 && (
              <>
                <SectionBar icon="medical/heart-rate" label="Vitals" ts={vitals.recordedAt} />
                <InlineRow>
                  {vitalItems.map((item, index) => (
                    <React.Fragment key={item.label}>
                      {index > 0 && <InlineSep />}
                      <InlineVal
                        label={item.label}
                        value={item.value}
                        flagged={item.flagged}
                        arrow={item.arrow}
                      />
                    </React.Fragment>
                  ))}
                </InlineRow>
              </>
            )}

            {fluidNet != null && (
              <>
                <SectionBar icon="weather/drop" label="Fluid Balance" ts={fluid?.recordedAt || fluid?.recorded_at} />
                <InlineRow>
                  <InlineVal label="Intake" value={fluidIntake + " mL"} />
                  <InlineSep />
                  <InlineVal label="Output" value={fluidOutput + " mL"} />
                  <InlineSep />
                  <InlineVal label="Net" value={(fluidNet > 0 ? "+" : "") + fluidNet + " mL"} />
                </InlineRow>
              </>
            )}

            {marList.length > 0 && (
              <>
                <SectionBar icon="medical/tablets" label="Medications (MAR)" ts={marList[0]?.recordedAt} />
                <InlineRow>
                  <InlineVal label="Drugs" value={drugsGiven + " of " + marDrugs.length} flagged={drugsGiven < marDrugs.length} />
                  <InlineSep />
                  <InlineVal label="Infusions" value={infGiven + " of " + marInfusions.length} flagged={infGiven < marInfusions.length} />
                </InlineRow>
              </>
            )}

            {latestRbs && (() => {
              var rbsRange = RBS_RANGES[latestRbs.readingType] || RBS_RANGES.RBS;
              var rbsVal = latestRbs.bloodSugar;
              var rbsHigh = rbsVal > rbsRange.high;
              var rbsLow = rbsVal < rbsRange.low;
              var rbsFlagged = rbsHigh || rbsLow;
              return (
                <>
                  <SectionBar icon="medical/health" label="Blood Sugar (RBS)" ts={latestRbs.recordedAt} />
                  <InlineRow>
                    <InlineVal label={latestRbs.readingType} value={rbsVal + " mg/dL"} flagged={rbsFlagged} arrow={rbsHigh ? "high" : rbsLow ? "low" : undefined} />
                    <InlineSep />
                    <InlineVal label="Range" value={rbsRange.low + "-" + rbsRange.high + " mg/dL"} />
                  </InlineRow>
                </>
              );
            })()}

            {keyLabs?.length > 0 && (
              <>
                <SectionBar icon="medical/lab" label="Key Labs" />
                <InlineRow>
                  {keyLabs.map((lab, i) => (
                    <React.Fragment key={lab.name}>
                      {i > 0 && <InlineSep />}
                      <InlineVal label={lab.name} value={lab.value + " " + lab.unit} flagged={!!lab.flag} arrow={lab.flag === "high" ? "high" : lab.flag === "low" ? "low" : undefined} />
                    </React.Fragment>
                  ))}
                </InlineRow>
              </>
            )}

            {riskScores && (
              <>
                <SectionBar icon="security/shield-tick" label="Risk Scores" ts={riskScores.recordedAt} />
                <InlineRow>
                  {riskScores.bradenScore != null && (
                    <>
                      <InlineVal label="Braden" value={riskScores.bradenScore + (riskScores.bradenRisk ? " (" + riskScores.bradenRisk + ")" : riskScores.bradenScore <= 12 ? " (High risk)" : riskScores.bradenScore <= 18 ? " (At risk)" : "")} flagged={riskScores.bradenScore <= 12} />
                      <InlineSep />
                    </>
                  )}
                  {riskScores.fallScore != null && (
                    <>
                      <InlineVal label="Falls" value={riskScores.fallScore + (riskScores.fallRisk ? " (" + riskScores.fallRisk + ")" : "")} flagged={riskScores.fallScore >= 25} />
                      <InlineSep />
                    </>
                  )}
                  {riskScores.painScore != null && (
                    <InlineVal label="Pain" value={riskScores.painScore + "/10" + (riskScores.painSeverity ? " - " + riskScores.painSeverity : "")} flagged={riskScores.painScore >= 7} arrow={riskScores.painScore >= 7 ? "high" : undefined} />
                  )}
                </InlineRow>
                {riskScores.adlScore != null && (
                  <InlineRow>
                    <InlineVal label="ADL" value={riskScores.adlScore + (riskScores.adlLevel ? " (" + riskScores.adlLevel + ")" : "")} />
                  </InlineRow>
                )}
              </>
            )}

            {clinicalSummary && (
              <>
                <SectionBar icon="content-edit/clipboard-text" label="Clinical Summary" />
                <InlineRow>
                  <span className="da-iv-item" style={{ fontStyle: "italic" }}>{clinicalSummary}</span>
                </InlineRow>
              </>
            )}

            {painTrend && (
              <>
                <SectionBar icon="medical/health" label="Pain Trend" />
                <InlineRow>
                  <InlineVal label="Latest" value={painTrend.latest_score + "/10"} flagged={painTrend.latest_score >= 7} />
                  <InlineSep />
                  <InlineVal label="Highest" value={painTrend.highest_score + "/10"} flagged={painTrend.highest_score >= 7} />
                  {painTrend.trend && (
                    <>
                      <InlineSep />
                      <InlineVal label="Trend" value={painTrend.trend} />
                    </>
                  )}
                </InlineRow>
              </>
            )}

            {latestResponse && (
              <>
                <SectionBar icon="content-edit/task-square" label="Response to Treatment" />
                <InlineRow>
                  <span className="da-iv-item">
                    <span className="da-pn-response-dot" style={{ background: responseDotColor(latestResponse), display: "inline-block", width: 6, height: 6, borderRadius: "50%", marginRight: 4 }} />
                    {latestResponse}
                  </span>
                </InlineRow>
              </>
            )}

            {activeChemo && (
              <>
                <SectionBar icon="medical/microscope" label="Chemotherapy" ts={activeChemo.recordedAt} />
                <InlineRow>
                  <InlineVal label="Regimen" value={activeChemo.regimen} />
                  <InlineSep />
                  <InlineVal label="Cycle" value={activeChemo.cycle} />
                </InlineRow>
              </>
            )}

            {(!vitals || vitalItems.length === 0) && !keyLabs?.length && !marList.length && fluidNet == null && !latestRbs && !riskScores && !activeChemo && !clinicalSummary && !painTrend && !latestResponse && (
              <div className="da-card-empty-state">
                <TpIcon name="essential/info-circle" variant="bulk" size={16} />
                <p className="da-card-empty-text">No data available yet. Clinical data will appear here once nursing charts, lab results, or progress notes are recorded.</p>
              </div>
            )}

          </div>}
        </div>
      </div>
      {snapshotSources.length > 0 && (
        <FeedbackRow sourceKey="snapshot" sources={snapshotSources} />
      )}
    </div>
  );
};

function getOnDemandMessage(key, name) {
  var n = name || "this patient";
  var msgs = {
    moNotes: "Here are the MO (RMO) progress notes for " + n + ".",
    progressNotes: "Here are the nursing progress notes for " + n + ".",
    vitals: "Here are the latest vitals for " + n + ", aggregated from all available sources.",
    flaggedLabs: "Here are the flagged lab results for " + n + ".",
    vitalTrends: "Here are the vital trends for " + n + ".",
    criticalLabTrends: "Here are the critical lab trends for " + n + ".",
    mar: "Here is the medication administration record for " + n + ".",
    fluid: "Here is the fluid balance for " + n + " over the last 24 hours.",
    bloodTransfusion: "Here are the blood transfusion records for " + n + ".",
    chemo: "Here is the chemotherapy summary for " + n + ".",
    dialysis: "Here are the dialysis records for " + n + ".",
    infectionControl: "Here is the infection control summary for " + n + ".",
  };
  return msgs[key] || "Here is the " + key + " data for " + n + ".";
}

const SOURCE_DEFS = {
  snapshot: [
    { name: "Nursing chart", desc: "Recorded by nursing on the ward" },
    { name: "Lab results", desc: "From laboratory information system" },
  ],
  progressNotes: [
    { name: "Nursing chart", desc: "Recorded by nursing on the ward" },
  ],
  overview: [
    { name: "Admission register", desc: "IPD admission records" },
  ],
  ward: [
    { name: "Ward census", desc: "Real-time bed occupancy data" },
  ],
  vitals: [
    { name: "Nursing chart", desc: "Recorded by nursing on the ward" },
  ],
  mar: [
    { name: "Pharmacy system", desc: "Medication administration records" },
  ],
  fluid: [
    { name: "Nursing chart", desc: "Intake/output charted by nursing" },
  ],
  labs: [
    { name: "Lab results", desc: "From laboratory information system" },
  ],
  bloodTransfusion: [
    { name: "Blood bank", desc: "Blood transfusion records" },
  ],
  chemo: [
    { name: "Oncology system", desc: "Chemotherapy administration records" },
  ],
  dialysis: [
    { name: "Dialysis unit", desc: "Dialysis session records" },
  ],
  infectionControl: [
    { name: "Infection control", desc: "Screening and isolation records" },
  ],
};

const SOURCE_KEY_FOR_CHIP = {
  moNotes: "progressNotes",
  progressNotes: "progressNotes",
  vitals: "vitals",
  flaggedLabs: "labs",
  vitalTrends: "vitals",
  criticalLabTrends: "labs",
  mar: "mar",
  fluid: "fluid",
  bloodTransfusion: "bloodTransfusion",
  chemo: "chemo",
  dialysis: "dialysis",
  infectionControl: "infectionControl",
};

const FeedbackRow = ({ sourceKey, sources: customSources }) => {
  const [showSource, setShowSource] = useState(false);
  const sources = customSources || SOURCE_DEFS[sourceKey] || SOURCE_DEFS.snapshot;
  const btnRef = useRef(null);
  const tipRef = useRef(null);
  const [tipPos, setTipPos] = useState({ top: 0, left: 0 });

  useEffect(() => {
    if (!showSource) return;
    const handler = (e) => {
      if (
        btnRef.current && !btnRef.current.contains(e.target) &&
        tipRef.current && !tipRef.current.contains(e.target)
      ) setShowSource(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [showSource]);

  useEffect(() => {
    if (!showSource || !btnRef.current) return;
    const rect = btnRef.current.getBoundingClientRect();
    setTipPos({
      top: rect.top - 6,
      left: rect.left + rect.width / 2,
    });
  }, [showSource]);

  return (
    <div className="da-feedback-row">
      <button type="button" className="da-feedback-btn da-feedback-btn--up" aria-label="Helpful">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
          <path d="m7.48 18.35 3.1 2.4c.4.4 1.3.6 1.9.6h3.8c1.2 0 2.5-.9 2.8-2.1l2.4-7.3c.5-1.4-.4-2.6-1.9-2.6h-4c-.6 0-1.1-.5-1-1.2l.5-3.2c.2-.9-.4-1.9-1.3-2.2-.8-.3-1.8.1-2.2.7l-4.1 6.1" stroke="currentColor" strokeWidth="1.5" strokeMiterlimit="10" />
          <path d="M2.38 18.35v-9.8c0-1.4.6-1.9 2-1.9h1c1.4 0 2 .5 2 1.9v9.8c0 1.4-.6 1.9-2 1.9h-1c-1.4 0-2-.5-2-1.9Z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <button type="button" className="da-feedback-btn da-feedback-btn--down" aria-label="Not helpful">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
          <path d="m16.52 5.65-3.1-2.4c-.4-.4-1.3-.6-1.9-.6h-3.8c-1.2 0-2.5.9-2.8 2.1l-2.4 7.3c-.5 1.4.4 2.6 1.9 2.6h4c.6 0 1.1.5 1 1.2l-.5 3.2c-.2.9.4 1.9 1.3 2.2.8.3 1.8-.1 2.2-.7l4.1-6.1" stroke="currentColor" strokeWidth="1.5" strokeMiterlimit="10" />
          <path d="M21.62 5.65v9.8c0 1.4-.6 1.9-2 1.9h-1c-1.4 0-2-.5-2-1.9v-9.8c0-1.4.6-1.9 2-1.9h1c1.4 0 2 .5 2 1.9Z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <div className="da-feedback-divider" />
      <button
        ref={btnRef}
        type="button"
        className={"da-feedback-source" + (showSource ? " da-feedback-source--active" : "")}
        aria-label="View data sources"
        onClick={() => setShowSource((s) => !s)}
      >
        <TpIcon name="content-edit/note-2" variant="linear" size={13} />
        Source
      </button>
      {showSource && createPortal(
        <div
          ref={tipRef}
          className="da-source-tooltip"
          style={{ top: tipPos.top, left: tipPos.left }}
        >
          <div className="da-source-tooltip-arrow" />
          <div className="da-source-popup-header">
            Compiled from {sources.length} source{sources.length !== 1 ? "s" : ""}
          </div>
          <div className="da-source-popup-list">
            {sources.map((src, i) => (
              <div key={i} className="da-source-popup-item">
                <span className="da-source-popup-dot" />
                <p className="da-source-popup-text">
                  <span className="da-source-popup-name">{src.name}</span>
                  <span className="da-source-popup-sep">&middot;</span>
                  <span className="da-source-popup-desc">{src.desc}</span>
                </p>
              </div>
            ))}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

const PrivacyBar = () => (
  <div className="da-privacy-bar">
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" className="da-privacy-icon">
      <path opacity=".4" d="M20.91 11.12c0 4.89-3.55 9.47-8.4 10.81-.33.09-.69.09-1.02 0-4.85-1.34-8.4-5.92-8.4-10.81V6.73c0-.82.62-1.75 1.39-2.06l5.57-2.28c1.25-.51 2.66-.51 3.91 0l5.57 2.28c.76.31 1.39 1.24 1.39 2.06l-.01 4.39Z" fill="currentColor" />
      <path d="M14.5 10.5a2.5 2.5 0 00-5 0c0 1.12.74 2.05 1.75 2.37v2.63c0 .41.34.75.75.75s.75-.34.75-.75v-2.63a2.488 2.488 0 001.75-2.37Z" fill="currentColor" />
    </svg>
    <span className="da-privacy-text">Data stays private. AI-assisted, you decide</span>
  </div>
);

const PatientChip = ({ patientName, gender, age }) => {
  const genderLabel = String(gender || "").charAt(0).toUpperCase();
  const ageLabel = age ? `${age}` : "";
  const metaParts = [genderLabel, ageLabel].filter(Boolean);

  return (
    <span className="da-patient-chip">
      <span className="da-patient-chip-avatar">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
          <path opacity="0.4" d="M12 12a5 5 0 100-10 5 5 0 000 10Z" fill="currentColor" />
          <path d="M12 14.5c-5.01 0-9.09 3.36-9.09 7.5 0 .28.22.5.5.5h17.18c.28 0 .5-.22.5-.5 0-4.14-4.08-7.5-9.09-7.5Z" fill="currentColor" />
        </svg>
      </span>
      <span className="da-patient-chip-name">{patientName}</span>
      {metaParts.length > 0 && (
        <span className="da-patient-chip-meta">
          <span className="da-patient-chip-paren">(</span>
          <span className="da-patient-chip-meta-val">{metaParts[0]}</span>
          {metaParts.length > 1 && (
            <>
              <span className="da-patient-chip-sep">|</span>
              <span className="da-patient-chip-meta-val">{metaParts[1]}</span>
            </>
          )}
          <span className="da-patient-chip-paren">)</span>
        </span>
      )}
    </span>
  );
};

const TypingLoader = ({ hint }) => (
  <div className="da-typing-loader">
    <span className="da-spark-loader">
      <span className="da-spark-halo" />
      <AgentSparkIcon size={22} />
    </span>
    <span className="da-typing-text">
      {hint}
      <span className="da-typing-dots" aria-hidden="true">
        <span className="da-typing-dot" style={{ animationDelay: "0ms" }}>.</span>
        <span className="da-typing-dot" style={{ animationDelay: "180ms" }}>.</span>
        <span className="da-typing-dot" style={{ animationDelay: "360ms" }}>.</span>
      </span>
    </span>
  </div>
);

const PlaceholderCard = ({ title }) => {
  const [collapsed, setCollapsed] = useState(false);
  return (
    <div className="da-card">
      <div className="da-card-header" role="button" tabIndex={0} onClick={() => setCollapsed((c) => !c)}>
        <span className="da-card-icon-wrap">
          <TpIcon name="essential/document-text" variant="bulk" size={15} />
        </span>
        <span className="da-card-title">{title}</span>
        <span className={`da-card-collapse-btn ${collapsed ? "da-card-collapse-btn--collapsed" : ""}`}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
            <path d="M18 15l-6-6-6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </div>
      {!collapsed && (
        <div className="da-card-body">
          <p className="da-card-empty">No data available</p>
        </div>
      )}
    </div>
  );
};

const PatientView = ({ pendant, onViewNotes, pillBarHost }) => {
  const ctx = usePatientContext();
  const { patientId, admissionId, admissionNo, patientName, gender } = ctx;
  const { sections, fetchSection, prefetchAll } = usePatientData(
    patientId,
    admissionId,
    gender,
    admissionNo
  );
  const snapshot = useSnapshotData(patientId, admissionId, admissionNo);
  // One entry per chip click — { instanceId, chipId } — so clicking the same chip again
  // appends another card instead of being swallowed. Keyed by instanceId everywhere.
  const [activatedChips, setActivatedChips] = useState([]);
  const [loadedChips, setLoadedChips] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showSnapshot, setShowSnapshot] = useState(false);
  const cardRefs = useRef({});
  const clickedChipsRef = useRef(new Set());
  const chipInstanceRef = useRef(0);
  const pendingScrollRef = useRef(null);

  useEffect(() => {
    setIsLoading(true);
    setShowSnapshot(false);
    setActivatedChips([]);
    setLoadedChips([]);
    clickedChipsRef.current = new Set();
    cardRefs.current = {};
    pendingScrollRef.current = null;
    const timer = setTimeout(() => setIsLoading(false), 1200);
    return () => clearTimeout(timer);
  }, [patientId]);

  useEffect(() => {
    if (isLoading) return;
    const t = setTimeout(() => setShowSnapshot(true), 1800);
    return () => clearTimeout(t);
  }, [isLoading]);

  // Clinical rounds data (nursing/GenX APIs) exists only for Zydus/MAHE. Other hospitals
  // show just the pendant cards — no snapshot bubble, no module chips, no prefetch.
  const hasGenxClinicalData = isGenxIntegratedIpdHospital();

  useEffect(() => {
    if (patientId && admissionId && hasGenxClinicalData) prefetchAll();
  }, [patientId, admissionId, prefetchAll, hasGenxClinicalData]);

  // A card taller than the chat viewport is aligned to the top, so the doctor starts reading at
  // the agent's message; one that fits is scrolled until its end is visible, which keeps the
  // whole answer on screen. The sticky pill bar floats over the bottom of the scroller, so its
  // height comes off the usable viewport — otherwise a short card ends up behind the chips.
  const scrollChipIntoView = useCallback((instanceId) => {
    const el = cardRefs.current[instanceId];
    if (!el) return;
    const scroller = el.closest(".da-chat-scroll");
    if (!scroller) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    const pillBar = scroller.parentElement?.querySelector(".da-pill-bar-sticky");
    const pillHeight = pillBar ? pillBar.getBoundingClientRect().height : 0;
    const elRect = el.getBoundingClientRect();
    const scrollerRect = scroller.getBoundingClientRect();
    const elTop = elRect.top - scrollerRect.top + scroller.scrollTop;
    const usableHeight = Math.max(0, scroller.clientHeight - pillHeight);
    const target =
      elRect.height >= usableHeight ? elTop : elTop + elRect.height - usableHeight;
    const maxScroll = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
    scroller.scrollTo({
      top: Math.max(0, Math.min(target, maxScroll)),
      behavior: "smooth",
    });
  }, []);

  // Scrolling has to happen after React commits — a rAF scheduled next to setState can run
  // before the bubble exists. The pending instance is re-scrolled as it mounts, as its card
  // replaces the loader, and once its data settles (each step changes the card's height).
  useEffect(() => {
    const pending = pendingScrollRef.current;
    if (pending == null) return;
    const entry = activatedChips.find((c) => c.instanceId === pending);
    if (!entry) return;
    scrollChipIntoView(pending);
    const section = sections[entry.chipId];
    if (loadedChips.includes(pending) && section && !section.loading) {
      pendingScrollRef.current = null;
    }
  }, [activatedChips, loadedChips, sections, scrollChipIntoView]);

  const handleChipClick = useCallback(
    (chip) => {
      // Every click appends its own card and re-fetches, so the doctor always gets current
      // data — the first click keeps the short "thinking" pause, repeats answer immediately.
      const isFirstClick = !clickedChipsRef.current.has(chip.id);
      clickedChipsRef.current.add(chip.id);
      const instanceId = ++chipInstanceRef.current;
      // The effect above owns the scrolling: it follows this instance from the moment its
      // bubble mounts until its data settles, so the reply is never left below the fold.
      pendingScrollRef.current = instanceId;
      setActivatedChips((prev) => [...prev, { instanceId, chipId: chip.id }]);
      setTimeout(
        () => {
          // force: the section was already marked fetched by any earlier click on this chip.
          fetchSection(chip.id, { force: true });
          setLoadedChips((prev) =>
            prev.includes(instanceId) ? prev : [...prev, instanceId]
          );
        },
        isFirstClick ? 3000 : 0
      );
    },
    [fetchSection]
  );

  if (!patientName) return <WardView />;

  // Every chip stays in the bar for the whole session — a chip that has already been opened is
  // still the way back to its card, and chips that become available later simply join the row.
  const pillBar = hasGenxClinicalData && !isLoading && MODULE_CHIPS.length > 0 ? (
    <div className="da-pill-bar-sticky">
      <div className="da-pill-bar">
        {MODULE_CHIPS.map((chip) => (
          <button
            key={chip.id}
            type="button"
            className="da-pill"
            onClick={() => handleChipClick(chip)}
          >
            <span className="da-pill-text">{chip.label}</span>
          </button>
        ))}
      </div>
    </div>
  ) : null;

  return (
    <>
      <div className="da-patient-view">
        {isLoading ? (
          <TypingLoader hint="Fetching clinic data" />
        ) : (
          <>
            {pendant?.hasCaptures && !pendant?.isLoading && (
              <PendantNotesCard onViewNotes={onViewNotes} captureTime={pendant.consultation?.createdAt} />
            )}

            {!pendant?.hasCaptures && !pendant?.isLoading && pendant?.unmatchedCapture && (
              <PendantNotesCard
                unmatchedCapture={pendant.unmatchedCapture}
                patientId={patientId}
                patientName={patientName}
                onAssigned={() => {
                  pendant.refetchCaptures?.();
                }}
              />
            )}

            {hasGenxClinicalData &&
              (showSnapshot && !snapshot.loading ? (
                <RoundsSnapshotCard ctx={ctx} snapshotData={snapshot} />
              ) : (
                <TypingLoader hint="Preparing rounds data" />
              ))}

            <div className="da-cards-list">
              {activatedChips.map(({ instanceId, chipId }) => {
                const CardComponent = CARD_MAP[chipId];
                const section = sections[chipId];
                const chipDef = MODULE_CHIPS.find((c) => c.id === chipId);
                const isChipLoading = !loadedChips.includes(instanceId);
                return (
                  <div key={instanceId} className="da-ward-bubble" ref={(el) => { cardRefs.current[instanceId] = el; }}>
                    {isChipLoading ? (
                      <TypingLoader hint={"Loading " + (chipDef?.label || chipId)} />
                    ) : (
                      <>
                        <div className="da-agent-msg">
                          <AgentSparkIcon />
                          <p className="da-agent-text">{getOnDemandMessage(chipId, patientName)}</p>
                        </div>
                        <div className="da-ward-bubble-content">
                          {CardComponent ? (
                            <CardComponent
                              data={section?.data ?? null}
                              loading={section?.loading ?? true}
                              error={section?.error ?? null}
                            />
                          ) : (
                            <PlaceholderCard title={chipDef?.label || chipId} />
                          )}
                        </div>
                        {section?.data && (
                          <FeedbackRow
                            sourceKey={SOURCE_KEY_FOR_CHIP[chipId] || "snapshot"}
                            // Vital trends lists the sources that actually contributed points
                            sources={
                              chipId === "vitalTrends" &&
                              section.data?.sourcesUsed?.length
                                ? section.data.sourcesUsed
                                : undefined
                            }
                          />
                        )}
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {pillBarHost && pillBar ? createPortal(pillBar, pillBarHost) : pillBar}
    </>
  );
};

const DoctorAgentPanel = () => {
  const { isOpen, close } = usePanelStore();
  const mode = useWorkspaceStore((s) => s.mode);
  const { patientName, patientId, gender, age } = usePatientContext();
  const [showPendantCanvas, setShowPendantCanvas] = useState(false);
  const [pillBarLayerEl, setPillBarLayerEl] = useState(null);
  const pendant = usePendantData(mode === WORKSPACE.PATIENT ? patientId : null);

  useEffect(() => {
    setShowPendantCanvas(false);
  }, [patientId]);

  useEffect(() => {
    document.body.classList.toggle("da-panel-active", isOpen);
    return () => document.body.classList.remove("da-panel-active");
  }, [isOpen]);

  const isFlipped = showPendantCanvas && pendant.hasCaptures;

  return (
    <div className={`da-root da-panel ${!isOpen ? "da-panel--hidden" : ""}`}>
      <div className="da-panel-inner">
        <div className="da-gradient-wash" aria-hidden style={{ background: "url('/icons/dr-agent/agent-bg.svg') center top / cover no-repeat" }} />

        <div className="da-chat-area">
          <div className={`da-flip-container ${isFlipped ? "da-flip-container--flipped" : ""}`}>
            {/* ── Front face: normal Dr. Agent ── */}
            <div className="da-flip-front">
              <div className="da-chat-scroll">
                <div className="da-header-sticky">
                  <div className="da-header-bar">
                    <div className="da-header-left">
                      <span className="da-brand-tag">
                        <span className="da-brand-icon-wrap">
                          <svg width="14" height="14" viewBox="0 0 375 375" fill="none" aria-hidden="true" className="da-brand-spark">
                            <defs>
                              <linearGradient id="da-brand-spark-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                                <stop offset="3%" stopColor="#d565ea" />
                                <stop offset="67%" stopColor="#673aac" />
                                <stop offset="100%" stopColor="#1a1994" />
                              </linearGradient>
                            </defs>
                            <path d="M290.387 195.649C240.198 200.476 200.481 240.165 195.649 290.32L187.497 375L179.351 290.326C174.521 240.179 134.803 200.478 84.6131 195.642L0 187.503L84.6199 179.358C134.807 174.53 174.519 134.834 179.351 84.6805L187.503 0L195.649 84.6737C200.479 134.821 240.197 174.522 290.387 179.358L375 187.497L290.387 195.649Z" fill="url(#da-brand-spark-grad)" />
                          </svg>
                        </span>
                        <span className="da-brand-title">Dr. Agent</span>
                      </span>
                    </div>
                    <div className="da-header-right">
                      <button
                        type="button"
                        className="da-collapse-btn"
                        onClick={close}
                        aria-label="Minimize agent"
                      >
                        <svg width={18} height={18} viewBox="0 0 24 24" fill="none" aria-hidden>
                          <rect x="3" y="3" width="18" height="18" rx="4" stroke="currentColor" strokeWidth="1.5" />
                          <path d="M9 3v18" stroke="currentColor" strokeWidth="1.5" />
                          <path d="M13 9l3 3-3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </button>
                    </div>
                  </div>
                  {mode === WORKSPACE.PATIENT && patientName && (
                    <div className="da-patient-chip-row">
                      <PatientChip patientName={patientName} gender={gender} age={age} />
                    </div>
                  )}
                </div>

                {mode === WORKSPACE.WARD ? <WardView /> : (
                  <PatientView
                    pendant={pendant}
                    onViewNotes={() => setShowPendantCanvas(true)}
                    pillBarHost={pillBarLayerEl}
                  />
                )}
              </div>
              <div className="da-pill-bar-layer" ref={setPillBarLayerEl} />
            </div>

            {/* ── Back face: Clinical Notes (pendant canvas) ── */}
            <div className="da-flip-back">
              <div className="da-flip-back-layout">
                <div className="da-header-sticky">
                  <div className="da-header-bar">
                    <div className="da-header-left">
                      <button
                        type="button"
                        className="da-pendant-back-btn"
                        onClick={() => setShowPendantCanvas(false)}
                        aria-label="Back to Dr. Agent"
                      >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                          <path
                            d="M15 19.92L8.48 13.4c-.77-.77-.77-2.03 0-2.8L15 4.08"
                            stroke="currentColor"
                            strokeWidth="1.5"
                            strokeMiterlimit="10"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </button>
                      <span className="da-pendant-canvas-title">Pendant Notes</span>
                    </div>
                    <div className="da-header-right">
                      <button
                        type="button"
                        className="da-collapse-btn"
                        onClick={close}
                        aria-label="Minimize agent"
                      >
                        <svg width={18} height={18} viewBox="0 0 24 24" fill="none" aria-hidden>
                          <rect x="3" y="3" width="18" height="18" rx="4" stroke="currentColor" strokeWidth="1.5" />
                          <path d="M9 3v18" stroke="currentColor" strokeWidth="1.5" />
                          <path d="M13 9l3 3-3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </button>
                    </div>
                  </div>
                  {patientName && (
                    <div className="da-patient-chip-row">
                      <PatientChip patientName={patientName} gender={gender} age={age} />
                    </div>
                  )}
                </div>

                {isFlipped && (
                  <PendantCanvasView
                    conversation={pendant.conversation}
                    digitizedOutput={pendant.digitizedOutput}
                    consultation={pendant.consultation}
                  />
                )}
              </div>
            </div>
          </div>
        </div>

        {!isFlipped && <PrivacyBar />}
      </div>
    </div>
  );
};

export default DoctorAgentPanel;
