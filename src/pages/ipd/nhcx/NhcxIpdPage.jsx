/**
 * IPD entry for NHCX cashless.
 * The first screen is the hospital dashboard (GET /dashboard). A new episode
 * starts from the same patient search as Create Admission (searchPatient).
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Alert, AutoComplete, Badge, Button, Card, Drawer, Dropdown, Empty, Input, Modal, Radio, Select, Space, Spin, Table, Tag, Typography, message } from "antd";
import { BellOutlined, MoreOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import ApiAppointments from "../../../api/services/ApiAppointments";
import ApiIpdService from "../../../api/services/ipd/ipdService";
import IpdService from "../../../api/services/IpdService";
import { extractIpdPatientsFromResponse } from "../neoCaptures/utils/patientPickerUtils";
import { digitsAbha, NHCX_IPD_DOCTOR_IDS } from "./integration/nhcxHelpers";
import {
  admissionNewbornBody,
  beneficiaryAdmissionFields,
  beneficiaryLabel,
  defaultBeneficiary,
  newbornAdmissionError,
  relationLabel,
  twinEpisodeWarning,
  wirePatientDob,
} from "./integration/nhcxNewborn";
import { NHCX_SANDBOX_ABHA, NHCX_PROVIDER_ID, isNhcxMock } from "./api/nhcxClient";
import {
  admitPatient,
  cancelPreAuth,
  getNewbornParents,
  deletePatient,
  getDashboard,
  getPatientProgress,
  getPreAuthStatus,
  getNotificationUnreadCount,
  listNotifications,
  markNotificationRead,
  markAllNotificationsRead,
} from "./api/nhcxService";
import {
  normalizeDashboardRows,
  mapDashboardRow,
  canAcknowledgePayment,
  dashboardCashlessCategory,
  dashboardRowMayCancelPreauth,
  isCancelledEpisode,
  isDeletedDashboardRow,
  prefillFromProgress,
  beatPatchesFromProgress,
  metaFromProgress,
} from "./integration/nhcxDashboardMap";
import {
  canOfferPreauthCancel,
  claimAlreadySubmitted,
  normalizePreauthCancelOutcome,
  PREAUTH_CANCEL_REASONS,
  preauthCancelIntimation,
} from "./integration/nhcxEnhancement";
import { normalizeOutcome } from "./integration/nhcxStatus";
import { tatEntityLabel, tatFlagColor, tatRemainingLabel } from "./integration/nhcxTat";
import {
  isInsurancePlanNotification,
  notificationOpensCase,
  notificationSeverityColor,
  notificationStepHint,
} from "./integration/nhcxNotifications";
import { caseEnsured, caseEpisodeSet, caseMetaPatched, caseBeatUpdated, caseReset } from "./case/cashlessCaseSlice";
import { BEAT_STATUS } from "./case/cashlessCaseModel";
import { locateCase, resolveCaseKey } from "./case/caseKey";
import NhcxCashlessWizard from "./NhcxCashlessWizard";
import NhcxBreakdownDrawer from "./NhcxBreakdownDrawer";
import "./nhcx.css";

const { Title, Text } = Typography;
const PAGE_SIZE = 10;
const NOTIF_POLL_MS = 35000;
const NOTIF_PAGE_SIZE = 30;

const CASHLESS_CHIPS = [
  { key: "all", label: "All" },
  { key: "not_started", label: "Not started" },
  { key: "in_progress", label: "In progress" },
  { key: "done", label: "Approved / settled" },
  { key: "cancelled", label: "Cancelled" },
  { key: "attention", label: "Needs attention" },
  { key: "deleted", label: "Deleted" },
];

const CHIP_COLOR = {
  done: "green",
  attention: "orange",
  in_progress: "blue",
  cancelled: "default",
  not_started: "default",
  deleted: "default",
};

function cashlessLabel(row) {
  if (isDeletedDashboardRow(row)) return "Deleted";
  const cat = dashboardCashlessCategory(row);
  if (cat === "done") return "Approved / settled";
  if (cat === "cancelled") return "Cancelled";
  if (cat === "attention") return "Needs attention";
  if (cat === "in_progress") {
    return row.current_stage
      ? `In progress · ${String(row.current_stage).replace(/_/g, " ")}`
      : "In progress";
  }
  return "Not started";
}

function isCompletedEpisode(row) {
  return String(row?.overall_status || "").toLowerCase() === "completed";
}

/** Approved / settled (done chip) or overall completed — hide Restart steps. */
function isDoneOrSettledEpisode(row) {
  if (!row) return false;
  return dashboardCashlessCategory(row) === "done" || isCompletedEpisode(row);
}

function patientKeys(patient) {
  return [patient?.patientUniqueId, patient?.patientId, patient?.uhid, patient?.id]
    .map((value) => String(value || "").trim().toLowerCase())
    .filter(Boolean);
}

function sameDashboardPatient(row, patient) {
  const wanted = new Set(patientKeys(patient));
  if (!wanted.size) return false;
  return patientKeys(row).some((key) => wanted.has(key));
}

/** Active on the dashboard, including payment that is not yet acknowledged. */
const DEAD_STATUS = /cancel|reject|declin|denied|withdraw|closed/;

/** Every package (or the pre-auth itself) is cancelled/rejected, so nothing is left to resume. */
function isDeadPolicy(row) {
  const raw = row?.raw && typeof row.raw === "object" ? { ...row.raw, ...row } : row || {};
  if (DEAD_STATUS.test(String(raw.overall_status || "").toLowerCase())) return true;
  const step = raw.steps?.pre_authorization || raw.pre_authorization || {};
  const explicit = String(
    raw.pre_auth_status || raw.preauth_status || raw.pre_authorization_status || step.status || "",
  ).toLowerCase();
  const pkgs = Array.isArray(step.packages) ? step.packages : [];
  const live = pkgs.filter((p) => String(p?.package_status || p?.status || "").toLowerCase() !== "superseded");
  if (live.length && live.every((p) => DEAD_STATUS.test(String(p?.package_status || p?.status || "").toLowerCase()))) return true;
  return !live.length && /cancel|reject/.test(explicit) && !claimAlreadySubmitted(raw);
}

function isOpenPolicy(row) {
  return Boolean(row?.isActive) && !isCompletedEpisode(row) && !isDeadPolicy(row);
}

function latestOpenPolicy(patient, dashboardRows) {
  const matches = (dashboardRows || []).filter((row) => sameDashboardPatient(row, patient) && isOpenPolicy(row));
  matches.sort((a, b) => {
    const left = dayjs(a.updatedAt || a.admitted_at).valueOf() || 0;
    const right = dayjs(b.updatedAt || b.admitted_at).valueOf() || 0;
    return right - left;
  });
  return matches[0] || null;
}

function policyStepLabel(row) {
  const stage = String(row?.current_stage || "").replace(/_/g, " ").trim();
  return stage || "the current step";
}

function formatWhen(value) {
  if (!value) return "—";
  const d = dayjs(value);
  return d.isValid() ? d.format("DD MMM YYYY, HH:mm") : String(value);
}

function boldMatch(name, boldWord) {
  const text = String(name || "");
  const needle = String(boldWord || "").trim();
  if (!needle) return text;
  const parts = text.split(new RegExp(`(${needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "i"));
  return parts.map((part, index) => (
    part.toLowerCase() === needle.toLowerCase()
      ? <span key={index} className="fw-medium">{part}</span>
      : <span key={index}>{part}</span>
  ));
}

/** Same fields Create Admission reads from POST /api/v1/appointment/searchPatient. */
function mapSearchPatient(patient) {
  const patientUniqueId = String(patient?.patient_unique_id || patient?.pm_pid || "").trim();
  const fullName = [patient?.pm_salutation, patient?.pm_fullname].filter(Boolean).join(" ").trim()
    || patient?.name
    || "Patient";
  return {
    id: patientUniqueId,
    patientUniqueId,
    name: fullName,
    patientName: patient?.pm_fullname || fullName,
    uhid: patient?.pm_pid || patient?.uhid || "",
    mobile: patient?.pm_contact_no || "",
    mobileNo: patient?.pm_contact_no || "",
    age: patient?.ageYears ?? patient?.age,
    gender: patient?.pm_gender || "",
    abhaNumber: patient?.abhaNumber || patient?.abha_number || patient?.abhanumber || "",
    dob: patient?.pm_dob || patient?.dob || patient?.dateOfBirth || patient?.date_of_birth || "",
    admissionNo: patient?.admissionNo || patient?.admission_no || "",
    ward: patient?.ward || patient?.currentWardName || "",
    bed: patient?.bed || patient?.bedNumber || "",
    raw: patient,
  };
}

export default function NhcxIpdPage() {
  const dispatch = useDispatch();
  const byPatient = useSelector((s) => s.cashlessCase?.byPatient || {});

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [q, setQ] = useState("");
  const [cashlessFilter, setCashlessFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [openingId, setOpeningId] = useState(null);
  const [selected, setSelected] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [breakdownRow, setBreakdownRow] = useState(null);
  /** Dashboard row used for drawer header CTAs (Restart vs Breakdown). */
  const [drawerSourceRow, setDrawerSourceRow] = useState(null);
  const [starterQ, setStarterQ] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [pendingPatient, setPendingPatient] = useState(null);
  const [admissionLoading, setAdmissionLoading] = useState(false);
  const pickedLabelRef = useRef("");
  const restartStepsRef = useRef(null);
  const [abhaBusy, setAbhaBusy] = useState(false);
  const [abhaNote, setAbhaNote] = useState("");
  /** newborn-parents response for the picked patient when it is a linked newborn, else null. */
  const [newbornInfo, setNewbornInfo] = useState(null);
  const [newbornLoading, setNewbornLoading] = useState(false);
  /** Beneficiary parent's patient_unique_id for a newborn case. */
  const [beneficiaryId, setBeneficiaryId] = useState("");
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifItems, setNotifItems] = useState([]);
  const [notifLoading, setNotifLoading] = useState(false);
  const [notifBusyId, setNotifBusyId] = useState("");
  const [markAllBusy, setMarkAllBusy] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelBusy, setCancelBusy] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelRemarks, setCancelRemarks] = useState("");
  const [cancelTarget, setCancelTarget] = useState(null);
  /** unique_id → cancellation requested (button stays disabled until dashboard refresh shows cancelled). */
  const [cancelInFlightIds, setCancelInFlightIds] = useState({});

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const raw = await getDashboard();
      setRows(normalizeDashboardRows(raw).map(mapDashboardRow));
    } catch (err) {
      setRows([]);
      setLoadError(err?.message || "Couldn't load NHCX admitted patients.");
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshUnreadCount = useCallback(async () => {
    try {
      const res = await getNotificationUnreadCount();
      setUnreadCount(Number(res?.count) || 0);
    } catch {
      /* soft-fail: leave the last known count */
    }
  }, []);

  const loadNotifications = useCallback(async () => {
    setNotifLoading(true);
    try {
      const res = await listNotifications({ page: 1, page_size: NOTIF_PAGE_SIZE });
      setNotifItems(Array.isArray(res?.items) ? res.items : []);
    } catch {
      setNotifItems([]);
    } finally {
      setNotifLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    let alive = true;
    const tick = async () => {
      try {
        const res = await getNotificationUnreadCount();
        if (alive) setUnreadCount(Number(res?.count) || 0);
      } catch {
        /* soft-fail while the page stays mounted */
      }
    };
    tick();
    const timer = setInterval(tick, NOTIF_POLL_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    const searched = !query
      ? rows
      : rows.filter((r) => {
          const hay = [r.patientName, r.uhid, r.mobile, r.abhaNumber, r.patientId, r.unique_id, r.policyNo]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();
          return hay.includes(query);
        });
    if (cashlessFilter === "deleted") {
      return searched.filter((r) => isDeletedDashboardRow(r));
    }
    const active = searched.filter((r) => !isDeletedDashboardRow(r));
    if (cashlessFilter === "all") return active;
    return active.filter((r) => dashboardCashlessCategory(r) === cashlessFilter);
  }, [rows, q, cashlessFilter]);

  useEffect(() => {
    if (!drawerOpen || selected) return undefined;
    const query = starterQ.trim();
    if (!query || query === pickedLabelRef.current) {
      if (!query) {
        setSearchResults([]);
        setSearchError("");
      }
      setSearching(false);
      return undefined;
    }
    let alive = true;
    const timer = setTimeout(async () => {
      setSearching(true);
      setSearchError("");
      try {
        const result = await ApiAppointments.searchPatients(query, "");
        if (!alive) return;
        if (result?.status) {
          setSearchResults(Array.isArray(result.data) ? result.data : []);
          if (!result.data?.length) setSearchError("No patients found.");
        } else {
          setSearchResults([]);
          setSearchError(result?.error || "No patients found.");
        }
      } catch (err) {
        if (!alive) return;
        setSearchResults([]);
        setSearchError(err?.message || "Patient search failed.");
      } finally {
        if (alive) setSearching(false);
      }
    }, 500);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [starterQ, drawerOpen, selected]);

  const patientsByLabel = useRef(new Map());
  const searchOptions = useMemo(() => {
    const byLabel = new Map();
    const options = searchResults.map((patient, index) => {
      const mapped = mapSearchPatient(patient);
      const value = [mapped.name, mapped.uhid || mapped.mobile].filter(Boolean).join(" · ") || `patient-${index}`;
      byLabel.set(value, patient);
      return {
        key: `${value}-${index}`,
        value,
        patient,
        label: (
          <div className="d-flex align-items-center flex-wrap">
            <span className="me-4">
              <i className="icon-patients backbar me-2" />
              {boldMatch(patient.pm_fullname, starterQ)}
              {patient.pm_gender || patient.ageYears != null
                ? ` (${[patient.pm_gender, patient.ageYears != null ? `${patient.ageYears}y` : ""].filter(Boolean).join(", ")})`
                : ""}
            </span>
            {patient.pm_contact_no ? (
              <span className="me-4">
                <i className="icon-phone backbar me-2" />
                {boldMatch(patient.pm_contact_no, starterQ)}
              </span>
            ) : null}
            {patient.pm_pid ? (
              <span>
                <i className="icon-Id backbar me-2" />
                {boldMatch(patient.pm_pid, starterQ)}
              </span>
            ) : null}
          </div>
        ),
      };
    });
    patientsByLabel.current = byLabel;
    return options;
  }, [searchResults, starterQ]);

  const resetPriorCase = (row) => {
    const patientId = String(row.patientUniqueId || row.id || "");
    const uhid = row.uhid ? String(row.uhid) : "";
    const src = { patientId, admissionNo: row.admissionNo, uhid };
    const keys = new Set(
      [locateCase(byPatient, src)?.key, resolveCaseKey(src), patientId, uhid].filter(Boolean),
    );
    Object.entries(byPatient).forEach(([storageKey, kase]) => {
      const meta = kase?.meta || {};
      const samePatient =
        (patientId && String(meta.patient_unique_id || "") === patientId) ||
        (uhid && String(kase?.uhid || "") === uhid);
      if (!samePatient) return;
      keys.add(storageKey);
      const oldEpisode = kase?.episodeId || meta.unique_id;
      if (oldEpisode) keys.add(`epi:${oldEpisode}`);
    });
    keys.forEach((storageKey) => dispatch(caseReset(storageKey)));
  };

  const openPolicy = useMemo(
    () => (pendingPatient ? latestOpenPolicy(pendingPatient, rows) : null),
    [pendingPatient, rows],
  );

  /** Current (not discharged) IPD admission for the picked patient; the NHCX admission call carries it. */
  const loadAdmission = async (mapped, label) => {
    const patientId = mapped.patientUniqueId || mapped.uhid;
    if (!patientId) return;
    const fetchList = async () => extractIpdPatientsFromResponse(await IpdService.getPatients({
      page: 1,
      limit: 100,
      search: "",
      ward: "",
      patientId,
      startDate: "",
      endDate: "",
      doctorIdsFilter: NHCX_IPD_DOCTOR_IDS,
      sort: "admittedOn:desc",
      isDischarged: false,
      sentForApproval: false,
      isIntimateDischarged: false,
    }));
    setAdmissionLoading(true);
    try {
      const list = await fetchList();
      const hit = list.find((row) => [row?.details?.id, row?.details?.pm_pid].map(String).includes(String(patientId))) || list[0];
      if (pickedLabelRef.current !== label) return;
      setPendingPatient((cur) => {
        if (!cur || cur.patientUniqueId !== mapped.patientUniqueId) return cur;
        if (!hit?.admissionId) return { ...cur, admissionId: "", admitted: 0 };
        return {
          ...cur,
          admissionId: hit.admissionId,
          admitted: 1,
          ward: hit.ward?.title || cur.ward,
          bed: hit.room?.title || cur.bed,
        };
      });
    } catch {
      /* admission lookup is optional; Continue still works without it */
    } finally {
      setAdmissionLoading(false);
    }
  };

  const clearNewborn = () => {
    setNewbornInfo(null);
    setBeneficiaryId("");
    setNewbornLoading(false);
  };

  /** Is the picked patient a linked newborn (tbl_patient_relation)? A failure falls back to the normal flow. */
  const loadNewborn = async (mapped, label) => {
    clearNewborn();
    if (!mapped?.patientUniqueId) return;
    setNewbornLoading(true);
    try {
      const np = await getNewbornParents(mapped.patientUniqueId);
      if (pickedLabelRef.current !== label) return;
      if (np?.is_newborn) {
        setNewbornInfo(np);
        setBeneficiaryId(String(defaultBeneficiary(np)?.patient_unique_id || ""));
      }
    } catch {
      /* not a newborn as far as the screen knows; Continue opens a normal case */
    } finally {
      if (pickedLabelRef.current === label) setNewbornLoading(false);
    }
  };

  const continueNewEpisode = async () => {
    const row = pendingPatient;
    if (!row?.patientUniqueId && !row?.id) return;
    if (latestOpenPolicy(row, rows)) return;
    /* Linked newborn: the case is the baby's (id + admission); the identity,
       ABHA and policy are the beneficiary parent's. */
    const beneficiary = newbornInfo
      ? (newbornInfo.parents || []).find((p) => String(p.patient_unique_id) === String(beneficiaryId))
      : null;
    const newbornInput = newbornInfo
      ? {
        is_newborn: true,
        parent_patient_unique_id: beneficiary?.patient_unique_id || "",
        parent_relation: beneficiary?.relation || "",
      }
      : null;
    const newbornError = newbornAdmissionError(newbornInput || {});
    if (newbornError) {
      message.warning(newbornError);
      return;
    }
    const newborn = newbornInput ? admissionNewbornBody(newbornInput) : null;
    setAbhaBusy(true);
    setAbhaNote("");
    const abhaPatientId = beneficiary ? beneficiary.patient_unique_id : row.patientUniqueId;
    let abha = beneficiary ? "" : digitsAbha(row.abhaNumber);
    try {
      if (ApiIpdService?.fetchAbhaDetails && abhaPatientId) {
        const res = await ApiIpdService.fetchAbhaDetails({ patientUniqueId: abhaPatientId });
        const payload = res?.data?.data || res?.data || res;
        const fromApi =
          payload?.abhaNumber ||
          payload?.abha_number ||
          payload?.abhanumber ||
          payload?.healthIdNumber ||
          "";
        if (fromApi) abha = digitsAbha(fromApi);
      }
    } catch {
      setAbhaNote("ABHA fetch unavailable — using sandbox/fallback number for NHCX.");
    }
    if (!abha) {
      abha = NHCX_SANDBOX_ABHA;
      setAbhaNote((n) => n || (beneficiary
        ? "No ABHA on file for the beneficiary parent — using NHCX sandbox ABHA for UAT."
        : "No ABHA on file — using NHCX sandbox ABHA for UAT."));
    }
    const patientId = String(row.patientUniqueId || row.id);
    const parsedAge = Number(String(row.age ?? "").match(/\d+/)?.[0]);
    const identity = beneficiary
      ? beneficiaryAdmissionFields(beneficiary)
      : {
        patientName: row.name || row.patientName || "IPD Patient",
        mobile: row.mobile || row.mobileNo || "",
        gender: row.gender || "",
        ...(Number.isFinite(parsedAge) ? { age: parsedAge } : {}),
        ...(wirePatientDob(row) ? { dob: wirePatientDob(row) } : {}),
      };
    const displayName = newbornInfo?.child?.name || row.name || row.patientName || "";
    try {
      resetPriorCase(row);
      const admitted = await admitPatient({
        patient_unique_id: patientId,
        ...identity,
        abhaNumber: abha,
        ward: row.ward || "",
        bed: row.bed || "",
        admissionNo: row.admissionNo || "",
        ...(row.admissionId ? { admissionId: row.admissionId, admitted: 1 } : {}),
        ...(newborn ? { newborn } : {}),
      });
      const episodeId = admitted?.unique_id || admitted?.data?.unique_id;
      if (!episodeId) throw new Error("NHCX admission did not return a policy id.");
      /* The response's newborn carries the child's details as saved plus the parent fields. */
      const savedNewborn = admitted?.newborn || admitted?.data?.newborn || newborn;
      const caseKey = resolveCaseKey({
        episodeId,
        patientId,
        admissionNo: row.admissionNo,
        uhid: row.uhid,
      });
      const at = new Date().toISOString();
      dispatch(caseEnsured({
        patientUniqueId: caseKey,
        patientName: displayName,
        uhid: row.uhid || "",
        scheme: "NHCX",
      }));
      dispatch(caseEpisodeSet({ patientUniqueId: caseKey, episodeId: String(episodeId) }));
      dispatch(caseMetaPatched({
        patientUniqueId: caseKey,
        meta: {
          unique_id: String(episodeId),
          patient_unique_id: patientId,
          abhanumber: abha,
          providerId: NHCX_PROVIDER_ID,
          ...(row.admissionNo ? { admissionNo: row.admissionNo } : {}),
          ...(row.ward ? { ward: row.ward } : {}),
          ...(row.bed ? { bed: row.bed } : {}),
          ...(identity.mobile ? { mobile: identity.mobile } : {}),
          ...(identity.gender ? { gender: identity.gender } : {}),
          ...(identity.age != null ? { age: identity.age } : {}),
          ...(identity.dob ? { dob: identity.dob } : {}),
          ...(savedNewborn ? { newborn: savedNewborn } : {}),
          ...(beneficiary
            ? { beneficiary: { ...beneficiary }, beneficiaryName: beneficiary.name || "" }
            : {}),
        },
      }));
      dispatch(caseBeatUpdated({
        patientUniqueId: caseKey,
        beatKey: "registration",
        patch: { status: BEAT_STATUS.DONE, label: "Episode opened" },
        at,
      }));
      setSelected({
        ...row,
        id: patientId,
        patientUniqueId: patientId,
        abhaNumber: abha,
        episodeId: String(episodeId),
      });
    } catch (err) {
      message.error(err?.message || "Couldn't open the NHCX policy. Retry Continue.");
    } finally {
      setAbhaBusy(false);
    }
  };

  const openCancelForRow = async (row) => {
    const uniqueId = String(row?.unique_id || row?.raw?.unique_id || "").trim();
    if (!uniqueId) {
      message.error("This row has no NHCX episode id.");
      return;
    }
    if (cancelInFlightIds[uniqueId]) {
      message.info("Cancellation requested");
      return;
    }
    setCancelBusy(true);
    try {
      const status = await getPreAuthStatus({
        unique_id: uniqueId,
        patient_unique_id: row.patientId || row.raw?.patient_unique_id,
        abhanumber: row.abhaNumber || row.raw?.abhaNumber || row.raw?.abhanumber,
      });
      const outcome = normalizePreauthCancelOutcome(
        normalizeOutcome(status?.status ?? status?.outcome, "preauth"),
      ) || normalizePreauthCancelOutcome(status?.status);
      const intimation = preauthCancelIntimation(status);
      if (!canOfferPreauthCancel({
        outcome,
        authReference: intimation,
        claimSubmitted: false,
        cancelInFlight: Boolean(cancelInFlightIds[uniqueId]),
      })) {
        message.warning(
          !intimation
            ? "Payer reference is not available yet. Open the episode and refresh status first."
            : "Cancel is not available for this pre-auth status.",
        );
        return;
      }
      setCancelTarget({
        unique_id: uniqueId,
        intimationNumber: intimation,
        patientName: row.patientName || row.patient_name || "",
      });
      setCancelReason("");
      setCancelRemarks("");
      setCancelOpen(true);
    } catch (err) {
      message.error(err?.message || "Could not load pre-auth status for cancel");
    } finally {
      setCancelBusy(false);
    }
  };

  const confirmDashboardCancel = async () => {
    const reason = PREAUTH_CANCEL_REASONS.find((row) => row.code === cancelReason);
    if (!reason) {
      message.warning("Select a cancellation reason");
      return;
    }
    if (!cancelTarget?.unique_id || !cancelTarget?.intimationNumber) {
      message.warning("Missing episode or payer reference");
      return;
    }
    setCancelBusy(true);
    try {
      await cancelPreAuth({
        unique_id: cancelTarget.unique_id,
        intimationNumber: cancelTarget.intimationNumber,
        reasonCode: reason.code,
        reasonDisplay: reason.display,
        remarks: cancelRemarks,
      });
      setCancelInFlightIds((prev) => ({ ...prev, [cancelTarget.unique_id]: true }));
      setCancelOpen(false);
      setCancelTarget(null);
      setCancelRemarks("");
      message.info("Cancellation requested");
      loadDashboard();
    } catch (err) {
      message.error(err?.message || "Cancel pre-auth failed");
    } finally {
      setCancelBusy(false);
    }
  };

  const confirmDeleteRow = (row) => {
    const uniqueId = String(row?.unique_id || row?.raw?.unique_id || "").trim();
    if (!uniqueId) {
      message.error("This row has no NHCX episode id.");
      return;
    }
    if (!row?.can_delete) {
      message.warning("Cancel the pre-authorization first before deleting.");
      return;
    }
    const patientLabel = row.patientName || row.patient_name || "This patient";
    Modal.confirm({
      title: "Delete this case?",
      content: `${patientLabel} will be deleted from NHCX and moved to the Deleted list.`,
      okText: "Delete",
      okButtonProps: { danger: true },
      cancelText: "Keep",
      onOk: async () => {
        try {
          await deletePatient({ unique_id: uniqueId });
          message.success(`${patientLabel} entry is deleted from NHCX`);
          await loadDashboard();
        } catch (err) {
          message.error(err?.message || "Couldn't delete this patient entry from NHCX");
          throw err;
        }
      },
    });
  };

  const openDashboardRow = async (row) => {
    if (isDeletedDashboardRow(row)) {
      message.info("This patient entry was deleted from NHCX.");
      return;
    }
    const uniqueId = row.unique_id || row.raw?.unique_id;
    if (!uniqueId) {
      message.error("This row has no NHCX episode id.");
      return;
    }
    setSelected(null);
    setDrawerSourceRow(row);
    setDrawerOpen(true);
    setOpeningId(uniqueId);
    try {
      const progress = await getPatientProgress({ unique_id: uniqueId });
      if (!progress?.unique_id && !progress?.patient_unique_id) {
        throw new Error("No episode details returned for this patient.");
      }
      const prefill = prefillFromProgress(progress);
      const patientId = String(prefill.patientId || row.patientId || "");
      const episodeId = String(progress.unique_id || uniqueId);
      const caseKey = resolveCaseKey({
        episodeId,
        patientId,
        uhid: prefill.uhid || row.uhid,
      });
      if (caseKey) {
        dispatch(caseEnsured({
          patientUniqueId: caseKey,
          patientName: prefill.patientName || row.patientName,
          uhid: prefill.uhid || row.uhid || "",
          scheme: row.planName || "NHCX",
        }));
        dispatch(caseEpisodeSet({ patientUniqueId: caseKey, episodeId }));
        dispatch(caseMetaPatched({
          patientUniqueId: caseKey,
          meta: {
            unique_id: episodeId,
            patient_unique_id: String(progress.patient_unique_id || patientId || ""),
            abhanumber: digitsAbha(progress.abhaNumber || progress.abhanumber || prefill.abhaNumber || row.abhaNumber),
            providerId: NHCX_PROVIDER_ID,
            memberid: progress.pmjayMemberId || prefill.memberId || row.pmjayMemberId || "",
            nhcxPolicySelected: true,
            nhcxResume: true,
            ward: progress.ward || "",
            bed: progress.bed || "",
            mobile: prefill.patientMobile || row.mobile || "",
            ...metaFromProgress(progress),
            paymentCanAcknowledge: canAcknowledgePayment(row) || canAcknowledgePayment(progress),
          },
        }));
        const { patches } = beatPatchesFromProgress(progress);
        Object.entries(patches).forEach(([beatKey, patch]) => {
          dispatch(caseBeatUpdated({ patientUniqueId: caseKey, beatKey, patch }));
        });
      }
      setAbhaNote("");
      setSelected({
        id: patientId || episodeId,
        patientUniqueId: patientId || episodeId,
        name: prefill.patientName || row.patientName || "Patient",
        patientName: prefill.patientName || row.patientName || "",
        uhid: prefill.uhid || row.uhid || "",
        mobile: prefill.patientMobile || row.mobile || "",
        mobileNo: prefill.patientMobile || row.mobile || "",
        age: prefill.age || row.age,
        gender: prefill.gender || row.gender || "",
        abhaNumber: digitsAbha(prefill.abhaNumber || row.abhaNumber) || NHCX_SANDBOX_ABHA,
        ward: progress.ward || "",
        bed: progress.bed || "",
        episodeId,
      });
    } catch (err) {
      setDrawerOpen(false);
      message.error(err?.message || "Couldn't load NHCX patient progress.");
    } finally {
      setOpeningId(null);
    }
  };

  const closeDrawer = () => {
    setDrawerOpen(false);
    setSelected(null);
    setDrawerSourceRow(null);
    setPendingPatient(null);
    clearNewborn();
    setStarterQ("");
    setSearchResults([]);
    setSearchError("");
    setAbhaNote("");
    pickedLabelRef.current = "";
    loadDashboard();
  };

  const openNewPolicy = () => {
    setSelected(null);
    setDrawerSourceRow(null);
    setPendingPatient(null);
    clearNewborn();
    setStarterQ("");
    setSearchResults([]);
    setSearchError("");
    setAbhaNote("");
    pickedLabelRef.current = "";
    setDrawerOpen(true);
  };

  const openNotifications = () => {
    setNotifOpen(true);
    loadNotifications();
    refreshUnreadCount();
  };

  const closeNotifications = () => {
    setNotifOpen(false);
  };

  const handleMarkAllRead = async () => {
    setMarkAllBusy(true);
    try {
      await markAllNotificationsRead();
      setNotifItems((prev) => prev.map((row) => ({ ...row, is_read: true })));
      setUnreadCount(0);
      message.success("All notifications marked read");
    } catch (err) {
      message.error(err?.message || "Couldn't mark notifications read");
    } finally {
      setMarkAllBusy(false);
    }
  };

  const handleNotificationClick = async (item) => {
    if (!item?.id) return;
    setNotifBusyId(String(item.id));
    try {
      if (!item.is_read) {
        await markNotificationRead({ id: item.id });
        setNotifItems((prev) => prev.map((row) => (
          row.id === item.id ? { ...row, is_read: true } : row
        )));
        setUnreadCount((n) => Math.max(0, (Number(n) || 0) - 1));
      }
      if (isInsurancePlanNotification(item.type)) {
        message.info(item.message || "Insurance plan update recorded");
        return;
      }
      if (!notificationOpensCase(item)) {
        message.warning("This notification has no episode to open");
        return;
      }
      const uniqueId = String(item.unique_id).trim();
      const dashRow = rows.find((r) => String(r.unique_id || "") === uniqueId) || {
        unique_id: uniqueId,
        patientId: item.patient_unique_id || "",
        patientName: item.patient_name || item.title || "Patient",
      };
      setNotifOpen(false);
      await openDashboardRow(dashRow);
      refreshUnreadCount();
    } catch (err) {
      message.error(err?.message || "Couldn't open notification");
    } finally {
      setNotifBusyId("");
    }
  };

  const columns = [
    {
      title: "Patient",
      dataIndex: "patientName",
      render: (_, row) => (
        <div>
          <Text strong>{row.patientName || "—"}</Text>
          <br />
          <Text type="secondary" style={{ fontSize: 12 }}>
            {row.uhid ? `UHID ${row.uhid}` : `ID ${row.patientId || "—"}`}
          </Text>
        </div>
      ),
    },
    {
      title: "Stage",
      dataIndex: "current_stage",
      render: (_, row) => {
        // A cancelled case has nothing left to track, so it shows no TAT.
        const urgentTat = !isCancelledEpisode(row) && Array.isArray(row.tat) && row.tat[0] ? row.tat[0] : null;
        const remainingText = urgentTat ? tatRemainingLabel(urgentTat.remaining_minutes) : "";
        const tatLabel = urgentTat
          ? [tatEntityLabel(urgentTat.entity_type), remainingText].filter(Boolean).join(" · ")
          : "";
        return (
        <div>
          <Tag>{row.current_stage ? String(row.current_stage).replace(/_/g, " ") : (row.unique_id || "—")}</Tag>
          {urgentTat ? (
            <div><Tag color={tatFlagColor(urgentTat.flag)}>{tatLabel}</Tag></div>
          ) : null}
          {row.enhancement_pending ? (
            <div><Tag color="blue">Enhancement pending</Tag></div>
          ) : null}
          {Number(row.pending_communications) > 0 ? (
            <div><Tag color="orange">Query pending</Tag></div>
          ) : null}
          {row.newborn ? (
            <div><Tag color="magenta">Newborn</Tag></div>
          ) : null}
          {row.newborn && row.beneficiaryName ? (
            <div>
              <Text type="secondary" style={{ fontSize: 12 }}>
                {beneficiaryLabel(row.raw?.newborn, row.beneficiaryName)}
              </Text>
            </div>
          ) : null}
          <div>
            <Text type="secondary" style={{ fontSize: 12 }}>{formatWhen(row.admitted_at || row.updatedAt)}</Text>
          </div>
        </div>
        );
      },
    },
    {
      title: "Payer / plan",
      render: (_, row) => (
        <div>
          <Text>{row.payerName || "—"}</Text>
          <br />
          <Text type="secondary" style={{ fontSize: 12 }}>
            {row.planName || "—"} · {row.policyType || "—"}
          </Text>
          {row.abhaNumber ? (
            <div><Text type="secondary" style={{ fontSize: 12 }}>ABHA {row.abhaNumber}</Text></div>
          ) : null}
        </div>
      ),
    },
    {
      title: "Member",
      render: (_, row) => (
        <div>
          <Text>{row.pmjayMemberId || row.patientId || "—"}</Text>
          <br />
          <Text type="secondary" style={{ fontSize: 12 }}>
            {row.overall_status ? String(row.overall_status).replace(/_/g, " ") : "—"}
          </Text>
        </div>
      ),
    },
    {
      title: "Amount",
      width: 120,
      render: (_, row) => (
        <Text>{row.approved_amount != null && row.approved_amount !== "" ? `₹${Number(row.approved_amount).toLocaleString("en-IN")}` : "—"}</Text>
      ),
    },
    {
      title: "Cashless",
      width: 180,
      render: (_, row) => {
        const deleted = isDeletedDashboardRow(row);
        const cat = deleted ? "deleted" : dashboardCashlessCategory(row);
        return (
          <Tag
            color={CHIP_COLOR[cat] || "default"}
            style={{ cursor: deleted ? "default" : "pointer" }}
            onClick={deleted ? undefined : () => openDashboardRow(row)}
          >
            {cashlessLabel(row)}
          </Tag>
        );
      },
    },
    {
      title: "Status",
      width: 110,
      render: (_, row) => (
        openingId && openingId === row.unique_id
          ? <Text type="secondary">Opening…</Text>
          : isDeletedDashboardRow(row)
            ? <Tag>Deleted</Tag>
          : isCancelledEpisode(row)
            ? <Tag color="red">Cancelled</Tag>
          : isCompletedEpisode(row)
            ? <Tag color="green">Completed</Tag>
            : <Tag color={row.isActive ? "green" : "default"}>{row.isActive ? "Active" : "Inactive"}</Tag>
      ),
    },
    {
      title: "Actions",
      width: 140,
      render: (_, row) => {
        const uniqueId = String(row.unique_id || "");
        const deleted = isDeletedDashboardRow(row);
        if (deleted) {
          return (
            <Space size={0} align="center" wrap={false}>
              <span className="nhcx-row-action-slot">
                <span className="nhcx-row-action-placeholder" aria-hidden="true" />
              </span>
            </Space>
          );
        }
        const cancelRequested = Boolean(cancelInFlightIds[uniqueId]);
        const cancelled = isCancelledEpisode(row);
        // Same gate as before: only enable Cancel when the episode can cancel (or request is in flight).
        const cancelAllowed = !cancelled && (dashboardRowMayCancelPreauth(row) || cancelRequested);
        const cancelDisabled = !cancelAllowed || cancelRequested || cancelBusy;
        const deleteDisabled = row.can_delete !== true;
        const menuItems = [
          {
            key: "breakdown",
            label: "Breakdown",
            onClick: () => setBreakdownRow(row),
          },
          {
            key: "cancel",
            label: cancelRequested ? "Cancellation requested" : "Cancel",
            danger: true,
            disabled: cancelDisabled,
            onClick: () => {
              if (!cancelDisabled) openCancelForRow(row);
            },
          },
          {
            key: "delete",
            label: "Delete",
            danger: true,
            disabled: deleteDisabled,
            onClick: () => {
              if (!deleteDisabled) confirmDeleteRow(row);
            },
          },
        ];
        return (
          <Space size={0} align="center" wrap={false}>
            {/* Fixed-width slot keeps the ⋮ aligned when Resume/View is hidden (e.g. cancelled). */}
            <span className="nhcx-row-action-slot">
              {cancelled ? (
                <span className="nhcx-row-action-placeholder" aria-hidden="true" />
              ) : (
                <Button
                  type="link"
                  className="nhcx-row-action"
                  loading={openingId === uniqueId}
                  onClick={() => openDashboardRow(row)}
                >
                  {isCompletedEpisode(row) ? "View" : "Resume"}
                </Button>
              )}
            </span>
            <Dropdown
              menu={{ items: menuItems }}
              trigger={["click"]}
              placement="bottomRight"
              overlayClassName="nhcx-row-actions-dropdown"
            >
              <Button
                type="link"
                className="nhcx-row-action nhcx-row-more"
                aria-label="More actions"
                icon={<MoreOutlined />}
              />
            </Dropdown>
          </Space>
        );
      },
    },
  ];

  return (
    <div className="nhcx-page">
      <Space direction="vertical" size="middle" style={{ width: "100%" }}>
        <div className="d-flex justify-content-between align-items-start flex-wrap gap-2">
          <div>
            <Title level={3} style={{ marginBottom: 4 }}>
              NHCX Cashless
            </Title>
            <Text type="secondary">
              Admitted NHCX episodes from the hospital dashboard.
              Provider {NHCX_PROVIDER_ID}
              {isNhcxMock() ? " · mock APIs on localhost" : ""}.
            </Text>
          </div>
          <Space>
            <Badge count={unreadCount} size="small" offset={[-2, 2]}>
              <Button
                icon={<BellOutlined />}
                onClick={openNotifications}
                aria-label="NHCX notifications"
              />
            </Badge>
            <Button onClick={loadDashboard} loading={loading}>Refresh</Button>
            <Button type="primary" onClick={openNewPolicy}>
              Add new patient
            </Button>
          </Space>
        </div>

        <Card size="small" title={`NHCX episodes (${filtered.length})`}>
              <Space direction="vertical" size="middle" style={{ width: "100%" }}>
                <Input
                  allowClear
                  placeholder="Search by name, mobile, UHID, ABHA, or episode id"
                  value={q}
                  onChange={(e) => {
                    setQ(e.target.value);
                    setPage(1);
                  }}
                />
                <Space wrap>
                  <Text type="secondary">Cashless:</Text>
                  {CASHLESS_CHIPS.map((chip) => (
                    <Button
                      key={chip.key}
                      size="small"
                      type={cashlessFilter === chip.key ? "primary" : "default"}
                      onClick={() => {
                        setCashlessFilter(chip.key);
                        setPage(1);
                      }}
                    >
                      {chip.label}
                    </Button>
                  ))}
                </Space>
                {loadError ? <Alert type="error" showIcon message={loadError} /> : null}
                <Table
                  rowKey={(row) => row.id || row.unique_id}
                  columns={columns}
                  dataSource={filtered}
                  loading={loading}
                  pagination={{
                    current: page,
                    pageSize: PAGE_SIZE,
                    total: filtered.length,
                    showSizeChanger: false,
                    onChange: setPage,
                    hideOnSinglePage: filtered.length <= PAGE_SIZE,
                  }}
                  locale={{
                    emptyText: (
                      <Empty
                        description={
                          q.trim()
                            ? "No matching episodes"
                            : "No admitted NHCX patients yet"
                        }
                      >
                        <Text type="secondary">
                          {q.trim()
                            ? "Try a different name, mobile, ABHA, or episode id."
                            : "Patients appear here after an NHCX admission."}
                        </Text>
                      </Empty>
                    ),
                  }}
                />
              </Space>
            </Card>
      </Space>

      <Modal
        title="Cancel pre-auth"
        open={cancelOpen}
        okText="Cancel pre-auth"
        okButtonProps={{ danger: true, disabled: !cancelReason || cancelBusy }}
        confirmLoading={cancelBusy}
        onCancel={() => {
          if (cancelBusy) return;
          setCancelOpen(false);
          setCancelTarget(null);
        }}
        onOk={confirmDashboardCancel}
      >
        <Space direction="vertical" style={{ width: "100%" }}>
          {cancelTarget?.patientName ? (
            <Text type="secondary">{cancelTarget.patientName} · {cancelTarget.unique_id}</Text>
          ) : null}
          <Text>Reason</Text>
          <Select
            style={{ width: "100%" }}
            placeholder="Select a reason"
            value={cancelReason || undefined}
            onChange={setCancelReason}
            options={PREAUTH_CANCEL_REASONS.map((row) => ({ value: row.code, label: row.display }))}
          />
          <Text>Remarks (optional)</Text>
          <Input.TextArea
            rows={3}
            maxLength={250}
            value={cancelRemarks}
            onChange={(e) => setCancelRemarks(e.target.value)}
            placeholder="Up to 250 characters"
          />
        </Space>
      </Modal>

      <Drawer
        title={
          selected ? (
            <div className="nhcx-drawer-title">
              <div className="nhcx-drawer-title-main">
                NHCX cashless — {selected.name || selected.patientName || "Patient"}
              </div>
              <div className="nhcx-drawer-title-sub">
                UHID {selected.uhid || "—"} · episode {selected.episodeId || "not opened"} · provider {NHCX_PROVIDER_ID}
                {isNhcxMock() ? " · mock mode" : ""}
              </div>
            </div>
          ) : openingId ? null : "Add a new policy"
        }
        // extra={selected ? (
        //   isDoneOrSettledEpisode(drawerSourceRow) ? (
        //     <Button
        //       className="nhcx-restart-steps"
        //       size="small"
        //       onClick={() => setBreakdownRow(drawerSourceRow)}
        //     >
        //       Breakdown
        //     </Button>
        //   ) : (
        //     <Button className="nhcx-restart-steps" size="small" onClick={() => restartStepsRef.current?.()}>
        //       Restart steps
        //     </Button>
        //   )
        // ) : null}
        closeIcon={<i className="icon-right" />}
        rootClassName="nhcx-policy-drawer"
        placement="right"
        width="100%"
        push={false}
        open={drawerOpen}
        onClose={closeDrawer}
        destroyOnClose
      >
        {selected ? (
          <Space direction="vertical" size="middle" style={{ width: "100%" }}>
            {abhaNote ? <Alert type="info" message={abhaNote} showIcon /> : null}
            <NhcxCashlessWizard patient={selected} restartStepsRef={restartStepsRef} />
          </Space>
        ) : openingId ? (
          <div className="d-flex justify-content-center py-5">
            <Spin tip="Opening…" />
          </div>
        ) : (
          <Space direction="vertical" size={20} style={{ width: "100%" }}>
            <Text type="secondary">
              Search a patient by name, mobile, or id, then Continue. That opens a new NHCX policy before policy discovery.
            </Text>
            <AutoComplete
                    className="w-100"
                    value={starterQ}
                    options={searchOptions}
                    filterOption={false}
                    onSearch={(value) => {
                      setStarterQ(value);
                      if (value !== pickedLabelRef.current) {
                        pickedLabelRef.current = "";
                        setPendingPatient(null);
                        clearNewborn();
                      }
                    }}
                    onSelect={(_, option) => {
                      const source = option?.patient || patientsByLabel.current.get(option?.value);
                      const mapped = mapSearchPatient(source);
                      if (!mapped.patientUniqueId) {
                        message.error("This patient has no id to start an NHCX policy.");
                        return;
                      }
                      pickedLabelRef.current = option.value;
                      setPendingPatient(mapped);
                      loadAdmission(mapped, option.value);
                      loadNewborn(mapped, option.value);
                      setStarterQ(option.value);
                      setSearchResults([]);
                      setSearchError("");
                    }}
                    notFoundContent={
                      starterQ.trim()
                        ? (searching ? <Spin size="small" /> : searchError || "No patients found")
                        : null
                    }
                  >
                    <Input
                      allowClear
                      placeholder="Search by Patient's Name, Mobile number or Id"
                      prefix={<i className="icon-search" />}
                      onChange={(e) => {
                        if (!e.target.value) {
                          pickedLabelRef.current = "";
                          setStarterQ("");
                          setPendingPatient(null);
                          clearNewborn();
                          setSearchResults([]);
                          setSearchError("");
                        }
                      }}
                    />
                  </AutoComplete>
                  {searching ? <Spin tip="Searching patients…" /> : null}
                  {abhaBusy ? <Spin tip="Opening NHCX policy…" /> : null}
                  {pendingPatient && newbornInfo && twinEpisodeWarning({
                    childId: pendingPatient.patientUniqueId,
                    episodes: rows,
                  }) ? (
                    <Alert
                      type="warning"
                      showIcon
                      message={twinEpisodeWarning({
                        childId: pendingPatient.patientUniqueId,
                        episodes: rows,
                      })}
                    />
                  ) : null}
                  {pendingPatient && newbornLoading ? <Spin size="small" tip="Checking newborn…" /> : null}
                  {pendingPatient && newbornInfo ? (
                    <Card size="small">
                      <Space direction="vertical" style={{ width: "100%" }}>
                        <Space wrap>
                          <Tag color="magenta">Newborn</Tag>
                          <Text strong>{newbornInfo.child?.name || pendingPatient.name}</Text>
                          {Number(newbornInfo.child?.birth_order) > 1 ? <Tag>Twin {newbornInfo.child.birth_order}</Tag> : null}
                        </Space>
                        <Text type="secondary">
                          {[
                            newbornInfo.child?.gender,
                            newbornInfo.child?.dob ? `Born ${dayjs(newbornInfo.child.dob).format("DD MMM YYYY")}` : "",
                          ].filter(Boolean).join(" · ")}
                        </Text>
                        <Text>Beneficiary</Text>
                        <Radio.Group
                          value={beneficiaryId || undefined}
                          onChange={(e) => setBeneficiaryId(e.target.value)}
                        >
                          <Space direction="vertical">
                            {(newbornInfo.parents || []).map((parent) => (
                              <Radio key={parent.patient_unique_id} value={parent.patient_unique_id}>
                                {parent.name || parent.patient_unique_id} ({relationLabel(parent.relation)})
                              </Radio>
                            ))}
                          </Space>
                        </Radio.Group>
                        <Text type="secondary" style={{ fontSize: 12 }}>
                          The claim goes on this parent&apos;s PMJAY card. It cannot be changed after the case is opened.
                        </Text>
                        {!admissionLoading && !pendingPatient.admissionId ? (
                          <Alert type="warning" showIcon message="No IPD admission found for the baby - admit the baby first" />
                        ) : null}
                      </Space>
                    </Card>
                  ) : null}
                  {admissionLoading ? <Spin size="small" tip="Checking admission…" /> : null}
                  {pendingPatient ? (
                    <Alert
                      type="info"
                      showIcon
                      message={pendingPatient.name}
                      description={[
                        pendingPatient.gender,
                        pendingPatient.age != null && pendingPatient.age !== "" ? `${pendingPatient.age}y` : "",
                        pendingPatient.mobile ? `Mobile ${pendingPatient.mobile}` : "",
                        pendingPatient.uhid ? `Id ${pendingPatient.uhid}` : "",
                        pendingPatient.admissionId ? `Admitted · ${pendingPatient.admissionId}` : "",
                        pendingPatient.admissionId && pendingPatient.ward ? `Ward ${pendingPatient.ward}` : "",
                        pendingPatient.admissionId && pendingPatient.bed ? `Room ${pendingPatient.bed}` : "",
                      ].filter(Boolean).join(" · ")}
                    />
                  ) : null}
                  {openPolicy ? (
                    <>
                      <Alert
                        type="warning"
                        showIcon
                        message={`A policy already exists for this patient. It is at ${policyStepLabel(openPolicy)}. Please resume it.`}
                      />
                      <Button
                        type="primary"
                        loading={openingId === openPolicy.unique_id}
                        onClick={() => openDashboardRow(openPolicy)}
                      >
                        Resume
                      </Button>
                    </>
                  ) : (
                    <Button
                      type="primary"
                      disabled={!pendingPatient?.patientUniqueId || abhaBusy || newbornLoading}
                      loading={abhaBusy}
                      onClick={continueNewEpisode}
                    >
                      Continue
                    </Button>
                  )}
                </Space>
        )}
      </Drawer>

      <NhcxBreakdownDrawer
        open={Boolean(breakdownRow)}
        row={breakdownRow}
        onClose={() => setBreakdownRow(null)}
      />

      <Drawer
        title="Notifications"
        placement="right"
        width={420}
        open={notifOpen}
        onClose={closeNotifications}
        destroyOnClose={false}
        extra={(
          <Button
            size="small"
            loading={markAllBusy}
            disabled={!notifItems.some((row) => !row.is_read) || markAllBusy}
            onClick={handleMarkAllRead}
          >
            Mark all read
          </Button>
        )}
      >
        {notifLoading ? (
          <div className="d-flex justify-content-center py-5">
            <Spin tip="Loading…" />
          </div>
        ) : notifItems.length === 0 ? (
          <Empty description="No notifications yet" />
        ) : (
          <Space direction="vertical" size="small" style={{ width: "100%" }}>
            {notifItems.map((item) => {
              const hint = notificationStepHint(item.type);
              const unread = item.is_read !== true;
              const busy = notifBusyId === String(item.id);
              return (
                <Card
                  key={item.id || `${item.type}-${item.created_at}`}
                  size="small"
                  hoverable
                  loading={busy}
                  onClick={() => handleNotificationClick(item)}
                  style={{
                    cursor: "pointer",
                    borderLeft: unread ? "3px solid #1677ff" : undefined,
                    opacity: unread ? 1 : 0.85,
                  }}
                >
                  <Space direction="vertical" size={2} style={{ width: "100%" }}>
                    <Space wrap size={[4, 4]}>
                      <Tag color={notificationSeverityColor(item.severity)}>
                        {String(item.severity || "update")}
                      </Tag>
                      {hint ? <Tag>{hint}</Tag> : null}
                      {unread ? <Tag color="blue">Unread</Tag> : null}
                    </Space>
                    {item.patient_name ? (
                      <Text strong style={{ fontSize: 13 }}>{item.patient_name}</Text>
                    ) : null}
                    {item.beneficiary_name ? (
                      <Text type="secondary" style={{ fontSize: 12 }}>Beneficiary: {item.beneficiary_name}</Text>
                    ) : null}
                    <Text strong>{item.title || item.type || "Notification"}</Text>
                    {item.message ? (
                      <Text type="secondary" style={{ fontSize: 12 }}>{item.message}</Text>
                    ) : null}
                    <Text type="secondary" style={{ fontSize: 11 }}>
                      {formatWhen(item.created_at)}
                    </Text>
                  </Space>
                </Card>
              );
            })}
          </Space>
        )}
      </Drawer>
    </div>
  );
}
