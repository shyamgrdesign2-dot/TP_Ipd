/**
 * Visits for one cyclic package. Biometric for the day is required before add.
 * Each cycle's biometric uses process "Discharge" (NHCX FAQ section 26 Q9).
 * Save sends bio_auth from patientDetails. The claim body is not involved.
 */
import { useCallback, useEffect, useState } from "react";
import { Alert, Button, DatePicker, Space, TimePicker, Typography, Upload, message } from "antd";
import dayjs from "dayjs";
import {
  deleteCyclicSession,
  getPatientProgress,
  listCyclicSessions,
  readNhcxError,
  saveCyclicSession,
  uploadNhcxDocument,
} from "../api/nhcxService";
import { isBiometricReauthError } from "./nhcxEnhancement";
import NhcxFaceAuth from "./NhcxFaceAuth";
import NhcxFingerprintAuth from "./NhcxFingerprintAuth";
import NhcxIrisAuth from "./NhcxIrisAuth";
import {
  cycleCalendarDate,
  cycleBioIsToday,
  cycleClock,
  cycleSessionError,
  cycleWire,
} from "./nhcxCyclic";

const { Text } = Typography;

function readCycleList(res) {
  const bag = Array.isArray(res?.sessions) ? res : (res?.data && typeof res.data === "object" ? res.data : {});
  // cycles_allowed = the approved cycles (else the plan maximum).
  const max = Number(bag.cycles_allowed ?? bag.max_cycles_allowed);
  return {
    sessions: Array.isArray(bag.sessions) ? bag.sessions : [],
    maxCycles: Number.isFinite(max) && max > 0 ? max : null,
    claimReady: bag.claim_ready === true,
    blockers: Array.isArray(bag.blockers) ? bag.blockers : [],
    openSession: bag.open_session || null,
  };
}

function BiometricMethodPicker({ value, onChange, disabled }) {
  const options = [
    { key: "face", label: "Face Auth" },
    { key: "fingerprint", label: "Fingerprint" },
    { key: "iris", label: "Iris" },
  ];
  return (
    <Space wrap>
      {options.map((opt) => (
        <Button
          key={opt.key}
          type={value === opt.key ? "primary" : "default"}
          disabled={disabled}
          onClick={() => onChange(value === opt.key ? "" : opt.key)}
        >
          {opt.label}
        </Button>
      ))}
    </Space>
  );
}

export default function NhcxCyclicSessions({
  uniqueId,
  packageCode,
  packageName = "",
  maxCycles = null,
  admissionAt,
  dischargeAt,
  disabled = false,
  initialBioAuth = null,
  initialSessions = null,
  onSessions,
  onBioAuth,
}) {
  const [sessions, setSessions] = useState(() => (Array.isArray(initialSessions) ? initialSessions : []));
  const [listedMax, setListedMax] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [cycleDate, setCycleDate] = useState(null);
  const [startClock, setStartClock] = useState(null);
  const [endClock, setEndClock] = useState(null);
  const [savedBio, setBioAuth] = useState(initialBioAuth || null);
  const bioAuth = cycleBioIsToday(savedBio) ? savedBio : null;
  const [cycleBio, setCycleBio] = useState("");
  const [report, setReport] = useState(null);
  const [busy, setBusy] = useState(false);
  const [updateDate, setUpdateDate] = useState("");
  const [updateEndClock, setUpdateEndClock] = useState(null);
  const [updateReport, setUpdateReport] = useState(null);

  const limit = listedMax ?? maxCycles ?? null;
  const publish = useCallback((bag) => {
    onSessions?.(packageCode, bag);
  }, [onSessions, packageCode]);

  const applyListed = useCallback((listed) => {
    setSessions(listed.sessions);
    setListedMax(listed.maxCycles);
    setLoaded(true);
    publish({
      loaded: true,
      sessions: listed.sessions,
      maxCycles: listed.maxCycles ?? maxCycles ?? null,
      claimReady: listed.claimReady,
      blockers: listed.blockers,
    });
  }, [maxCycles, publish]);

  useEffect(() => {
    if (!uniqueId || !packageCode) return undefined;
    let alive = true;
    setLoaded(false);
    setLoadError("");
    (async () => {
      try {
        const listed = readCycleList(await listCyclicSessions({ unique_id: uniqueId, package_code: packageCode }));
        if (!alive) return;
        applyListed(listed);
      } catch (ex) {
        if (!alive) return;
        if (Array.isArray(initialSessions) && initialSessions.length) {
          applyListed({
            sessions: initialSessions,
            maxCycles: maxCycles ?? null,
            claimReady: false,
            blockers: [],
          });
          return;
        }
        const info = readNhcxError(ex);
        setLoadError(info.message || "Couldn't load cycles");
        setLoaded(false);
        publish({ loaded: false, sessions: [], maxCycles: maxCycles ?? null });
      }
    })();
    return () => {
      alive = false;
    };
  }, [uniqueId, packageCode, reloadKey, applyListed, initialSessions, maxCycles, publish]);

  useEffect(() => {
    setBioAuth(initialBioAuth || null);
  }, [initialBioAuth]);

  // The server decides which biometric counts for today's cycle: only a Discharge (or Cyclic) one, never the
  // pre-auth biometric (NHCX FAQ section 26 Q9). Always ask once on open, so a cached pre-auth biometric does not
  // hide the scan; null means the patient must scan for this cycle day.
  useEffect(() => {
    if (!uniqueId) return undefined;
    let alive = true;
    getPatientProgress({ unique_id: uniqueId })
      .then((progress) => {
        if (!alive) return;
        const next = progress?.bio_auth || progress?.data?.bio_auth || null;
        const today = cycleBioIsToday(next) ? next : null;
        setBioAuth(today);
        onBioAuth?.(today);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [uniqueId]); // eslint-disable-line react-hooks/exhaustive-deps

  const refreshBioAuth = async () => {
    const progress = await getPatientProgress({ unique_id: uniqueId });
    const next = progress?.bio_auth || progress?.data?.bio_auth || null;
    setBioAuth(next);
    onBioAuth?.(next);
    return next;
  };

  const onVerified = async () => {
    setBusy(true);
    try {
      const next = await refreshBioAuth();
      if (!cycleBioIsToday(next)) {
        message.warning("Scan again. Today's biometric is not on the case yet.");
        setBioAuth(null);
        setCycleBio("");
        return;
      }
      message.success("Biometric recorded for today");
      setCycleBio("");
    } catch (ex) {
      message.error(readNhcxError(ex).message || "Couldn't refresh biometric status");
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!bioAuth?.verified) {
      message.warning("Complete Face, Fingerprint, or Iris for today before adding a cycle");
      return;
    }
    const startTime = cycleWire(cycleDate, startClock);
    const endTime = endClock ? cycleWire(cycleDate, endClock) : "";
    const localError = cycleSessionError({
      packageCode,
      startTime,
      endTime: endTime || undefined,
      sessions,
      maxCycles: limit,
      admissionAt,
      dischargeAt,
      requireEnd: false,
    });
    if (localError) {
      message.warning(localError);
      return;
    }
    setBusy(true);
    try {
      const saved = readCycleList(await saveCyclicSession({
        unique_id: uniqueId,
        package_code: packageCode,
        start_time: startTime,
        ...(endTime ? { end_time: endTime } : {}),
        bio_auth: bioAuth,
        ...(report?.url ? { report } : {}),
      }));
      applyListed(saved);
      setReport(null);
      message.success("Cycle saved");
    } catch (ex) {
      const info = readNhcxError(ex);
      if (isBiometricReauthError(info)) {
        setBioAuth(null);
        setCycleBio("");
        onBioAuth?.(null);
        message.warning("Scan the beneficiary again for today");
      } else {
        message.error(info.message || "Couldn't save the cycle");
      }
    } finally {
      setBusy(false);
    }
  };

  const saveUpdate = async () => {
    const sessionDate = cycleCalendarDate(updateDate);
    if (!sessionDate) {
      message.warning("Pick the cycle date to update");
      return;
    }
    const endTime = updateEndClock ? cycleWire(sessionDate, updateEndClock) : "";
    if (!endTime && !updateReport?.url) {
      message.warning("Add an end time or a report");
      return;
    }
    setBusy(true);
    try {
      const saved = readCycleList(await saveCyclicSession({
        unique_id: uniqueId,
        package_code: packageCode,
        session_date: sessionDate,
        ...(endTime ? { end_time: endTime } : {}),
        ...(updateReport?.url ? { report: updateReport } : {}),
      }));
      applyListed(saved);
      setUpdateEndClock(null);
      setUpdateReport(null);
      message.success("Cycle updated");
    } catch (ex) {
      message.error(readNhcxError(ex).message || "Couldn't update the cycle");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (sessionDate) => {
    setBusy(true);
    try {
      const saved = readCycleList(await deleteCyclicSession({
        unique_id: uniqueId,
        package_code: packageCode,
        session_date: sessionDate,
      }));
      applyListed(saved);
      message.success("Cycle removed");
    } catch (ex) {
      message.error(readNhcxError(ex).message || "Couldn't remove the cycle");
    } finally {
      setBusy(false);
    }
  };

  const uploadReportFor = (setter, dayValue) => async (file) => {
    const day = cycleCalendarDate(dayValue).replace(/-/g, "") || "NEW";
    try {
      const uploaded = await uploadNhcxDocument({
        unique_id: uniqueId,
        stage: "claim",
        package_code: packageCode,
        code: `CYCLE${day}`,
      }, file);
      if (!uploaded?.url) throw new Error("Upload did not return a file");
      setter({
        url: uploaded.url,
        fileName: uploaded.fileName || file.name,
        contentType: uploaded.contentType || file.type || "application/pdf",
      });
    } catch (ex) {
      message.error(readNhcxError(ex).message || ex?.message || "Upload failed");
    }
    return false;
  };

  const cycleDays = sessions.map((row) => cycleCalendarDate(row.session_date || row.start_time)).filter(Boolean);
  const dayTaken = cycleDays.includes(cycleCalendarDate(cycleDate));
  const openSessions = sessions.filter((row) => {
    const status = String(row.status || "").toLowerCase();
    return status === "in_progress" || (Array.isArray(row.pending) && row.pending.includes("end_time"));
  });

  return (
    <Space direction="vertical" style={{ width: "100%" }}>
      <Text strong>
        Cycles · {packageName || packageCode}
        {limit != null ? ` · up to ${limit}` : ""}
      </Text>
      <Text type="secondary">
        One visit per day. Scan Face, Fingerprint, or Iris for today, then add the session. The claim does not send these visits.
      </Text>
      {loadError ? (
        <Space direction="vertical">
          <Alert type="error" message={loadError} />
          <Button onClick={() => setReloadKey((n) => n + 1)} disabled={disabled}>Try again</Button>
        </Space>
      ) : null}
      {loaded && !sessions.length ? <Text type="secondary">No cycles recorded yet.</Text> : null}
      {sessions.map((row) => {
        const date = cycleCalendarDate(row.session_date || row.start_time);
        const pending = Array.isArray(row.pending) ? row.pending.filter(Boolean).join(", ") : "";
        return (
          <Space key={date || row.cycle_number} wrap>
            <Text>
              {row.cycle_number ? `Cycle ${row.cycle_number}` : "Cycle"}
              {` · ${date || "—"} · ${cycleClock(row.start_time) || "—"}–${cycleClock(row.end_time) || "—"}`}
              {row.status ? ` · ${String(row.status).replace(/_/g, " ")}` : ""}
              {pending ? ` · pending ${pending}` : ""}
              {row.bio_auth?.method ? ` · ${row.bio_auth.method}` : ""}
              {row.report?.fileName ? ` · ${row.report.fileName}` : ""}
            </Text>
            {disabled ? null : (
              <Button size="small" onClick={() => remove(date)} disabled={busy || !date}>Remove</Button>
            )}
          </Space>
        );
      })}
      {disabled ? (
        <Alert type="info" message="Cycles cannot be changed after the claim is submitted." />
      ) : (
        <Space direction="vertical" style={{ width: "100%" }}>
          {bioAuth?.verified ? (
            <Alert
              type="success"
              showIcon
              message={`Today's biometric recorded${bioAuth.method ? ` · ${bioAuth.method}` : ""}`}
            />
          ) : (
            <Space direction="vertical" style={{ width: "100%" }}>
              <Text strong>Biometric for today <span className="nhcx-required">*</span></Text>
              <BiometricMethodPicker value={cycleBio} onChange={setCycleBio} disabled={busy} />
              {cycleBio === "face" ? (
                <NhcxFaceAuth uniqueId={uniqueId} process="Discharge" stageLabel="Cycle" disabled={busy} onVerified={onVerified} />
              ) : null}
              {cycleBio === "fingerprint" ? (
                <NhcxFingerprintAuth uniqueId={uniqueId} process="Discharge" stageLabel="Cycle" disabled={busy} onVerified={onVerified} />
              ) : null}
              {cycleBio === "iris" ? (
                <NhcxIrisAuth uniqueId={uniqueId} process="Discharge" stageLabel="Cycle" disabled={busy} onVerified={onVerified} />
              ) : null}
            </Space>
          )}
          <DatePicker
            value={cycleDate}
            onChange={setCycleDate}
            placeholder="Cycle date"
            style={{ width: "100%" }}
            disabledDate={(current) => {
              if (!current) return false;
              if (current.isAfter(dayjs(), "day")) return true;
              if (cycleDays.includes(current.format("YYYY-MM-DD"))) return true;
              if (admissionAt && current.isBefore(dayjs(admissionAt), "day")) return true;
              if (dischargeAt && current.isAfter(dayjs(dischargeAt), "day")) return true;
              return false;
            }}
          />
          <Space wrap>
            <TimePicker value={startClock} onChange={setStartClock} format="HH:mm" placeholder="Start" />
            <TimePicker value={endClock} onChange={setEndClock} format="HH:mm" placeholder="End (optional now)" />
          </Space>
          <Upload beforeUpload={uploadReportFor(setReport, cycleDate)} maxCount={1} showUploadList={false} disabled={busy}>
            <Button disabled={busy}>{report?.fileName ? "Change report" : "Upload report (optional)"}</Button>
          </Upload>
          {report?.fileName ? <Text type="success">{report.fileName}</Text> : null}
          {dayTaken ? <Text type="warning">This date already has a cycle. Pick another date.</Text> : null}
          <Button
            type="primary"
            onClick={save}
            loading={busy}
            disabled={!loaded || !bioAuth?.verified || dayTaken}
          >
            Save cycle
          </Button>
          {openSessions.length > 0 || sessions.some((row) => Array.isArray(row.pending) && row.pending.length) ? (
            <CardLikeUpdate
              sessions={sessions}
              updateDate={updateDate}
              setUpdateDate={setUpdateDate}
              updateEndClock={updateEndClock}
              setUpdateEndClock={setUpdateEndClock}
              updateReport={updateReport}
              setUpdateReport={setUpdateReport}
              uploadReportFor={uploadReportFor}
              saveUpdate={saveUpdate}
              busy={busy}
            />
          ) : null}
        </Space>
      )}
    </Space>
  );
}

function CardLikeUpdate({
  sessions,
  updateDate,
  setUpdateDate,
  updateEndClock,
  setUpdateEndClock,
  updateReport,
  setUpdateReport,
  uploadReportFor,
  saveUpdate,
  busy,
}) {
  return (
    <Space direction="vertical" style={{ width: "100%" }}>
      <Text strong>Add end time or report to a saved cycle</Text>
      <Space wrap>
        {(sessions || []).map((row) => {
          const date = cycleCalendarDate(row.session_date || row.start_time);
          if (!date) return null;
          return (
            <Button
              key={date}
              size="small"
              type={updateDate === date ? "primary" : "default"}
              onClick={() => setUpdateDate(date)}
            >
              {date}
            </Button>
          );
        })}
      </Space>
      {updateDate ? (
        <>
          <TimePicker value={updateEndClock} onChange={setUpdateEndClock} format="HH:mm" placeholder="End time" />
          <Upload beforeUpload={uploadReportFor(setUpdateReport, updateDate)} maxCount={1} showUploadList={false} disabled={busy}>
            <Button disabled={busy}>{updateReport?.fileName ? "Change report" : "Upload report"}</Button>
          </Upload>
          {updateReport?.fileName ? <Text type="success">{updateReport.fileName}</Text> : null}
          <Button onClick={saveUpdate} loading={busy}>Update cycle</Button>
        </>
      ) : null}
    </Space>
  );
}
