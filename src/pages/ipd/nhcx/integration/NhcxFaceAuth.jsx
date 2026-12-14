/**
 * PMJAY face presence for one stage (Preauth or Discharge).
 * init → QR of data.qrUrl → poll capture every 5s → Aadhaar verify after COMPLETE.
 */
import { useEffect, useState } from "react";
import { Alert, Button, Input, Space, Typography } from "antd";
import { faceAuthCapturePid, faceAuthInit, faceAuthVerify, readNhcxError } from "../api/nhcxService";
import NhcxQrCode from "./NhcxQrCode";

const { Text } = Typography;
const POLL_MS = 5000;

function envelopeData(env) {
  return env?.data && typeof env.data === "object" ? env.data : {};
}

export default function NhcxFaceAuth({
  uniqueId,
  process = "Preauth",
  stageLabel,
  onVerified,
  disabled = false,
}) {
  const [phase, setPhase] = useState("init");
  const [txnId, setTxnId] = useState("");
  const [qrUrl, setQrUrl] = useState("");
  const [pidStatus, setPidStatus] = useState("");
  const [aadhaar, setAadhaar] = useState("");
  const [err, setErr] = useState("");
  const [sessionKey, setSessionKey] = useState(0);

  useEffect(() => {
    if (!uniqueId) return undefined;
    let alive = true;
    setPhase("init");
    setTxnId("");
    setQrUrl("");
    setPidStatus("");
    setAadhaar("");
    setErr("");
    (async () => {
      try {
        const env = await faceAuthInit({ unique_id: uniqueId, process });
        if (!alive) return;
        const data = envelopeData(env);
        if (env?.success === false || !data.txnId || !data.qrUrl) {
          setErr(env?.message || "Couldn't start face authentication.");
          setPhase("error");
          return;
        }
        setTxnId(data.txnId);
        setQrUrl(data.qrUrl);
        setPhase("scan");
      } catch (ex) {
        if (!alive) return;
        setErr(readNhcxError(ex).message || "Couldn't start face authentication.");
        setPhase("error");
      }
    })();
    return () => {
      alive = false;
    };
  }, [uniqueId, process, sessionKey]);

  useEffect(() => {
    if (phase !== "scan" || !txnId || !uniqueId) return undefined;
    let alive = true;
    const tick = async () => {
      try {
        const env = await faceAuthCapturePid({ unique_id: uniqueId, process, txnId });
        if (!alive) return;
        const data = envelopeData(env);
        const status = String(data.status || "").toUpperCase();
        const message = String(env?.message || data.message || "");
        if (status === "FAILED" || /expired/i.test(message)) {
          setErr(message || "This QR has expired. Start a new one.");
          setPhase("error");
          return;
        }
        setPidStatus(status || "PENDING");
        if (status === "COMPLETE") setPhase("ready");
      } catch (ex) {
        if (!alive) return;
        const info = readNhcxError(ex);
        if (/expired/i.test(info.message) || info.code === "FAILED") {
          setErr(info.message || "This QR has expired. Start a new one.");
          setPhase("error");
        }
      }
    };
    tick();
    const timer = setInterval(tick, POLL_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [phase, txnId, uniqueId, process]);

  const verify = async () => {
    const digits = String(aadhaar || "").replace(/\D/g, "");
    if (digits.length !== 12) {
      setErr("Enter the 12-digit Aadhaar number.");
      return;
    }
    setPhase("verifying");
    setErr("");
    try {
      const env = await faceAuthVerify({
        unique_id: uniqueId,
        process,
        txnId,
        aadhaar: digits,
      });
      setAadhaar("");
      const data = envelopeData(env);
      if (env?.success === true && data.tokenValid === true) {
        setPhase("done");
        onVerified?.({
          verified: true,
          method: "face_auth",
          verified_at: data.verifiedAt || new Date().toISOString(),
          reference_id: data.txnId || txnId,
          expires_in: data.expiresIn,
        });
        return;
      }
      setErr(env?.message || "Face verification failed. Scan a new QR.");
      setSessionKey((n) => n + 1);
    } catch (ex) {
      setAadhaar("");
      setErr(readNhcxError(ex).message || "Face verification failed. Scan a new QR.");
      setSessionKey((n) => n + 1);
    }
  };

  if (!uniqueId) {
    return <Alert type="warning" message="Open the NHCX episode before face authentication." />;
  }

  const statusLine = pidStatus === "VERIFIED"
    ? "Scan received — waiting for the phone to finish."
    : "Waiting for the face scan.";

  return (
    <Space direction="vertical" style={{ width: "100%" }}>
      <Text strong>
        Face authentication · {stageLabel || (process === "Discharge" ? "Claim" : "Pre-auth")}
      </Text>
      {phase === "init" && <Text type="secondary">Starting a face session…</Text>}
      {phase === "error" && (
        <Space direction="vertical">
          <Alert type="error" message={err || "Something went wrong."} />
          <Button onClick={() => setSessionKey((n) => n + 1)} disabled={disabled}>New QR</Button>
        </Space>
      )}
      {(phase === "scan" || phase === "ready" || phase === "verifying") && (
        <Space align="start" wrap>
          <NhcxQrCode text={qrUrl} />
          <Space direction="vertical" style={{ maxWidth: 360 }}>
            <Text>
              Scan this QR with the sandbox ABHA app (in.ndhm.phr.debug) and complete the face scan in FaceRD.
            </Text>
            {phase === "scan" && <Text type="secondary">{statusLine}</Text>}
            {phase === "ready" && (
              <>
                <Text>Aadhaar number</Text>
                <Input
                  value={aadhaar}
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="12 digits"
                  maxLength={12}
                  disabled={disabled}
                  onChange={(e) => setAadhaar(e.target.value.replace(/\D/g, "").slice(0, 12))}
                />
                <Button type="primary" onClick={verify} disabled={disabled || aadhaar.length !== 12}>
                  Verify
                </Button>
              </>
            )}
            {phase === "verifying" && <Text>Verifying face authentication…</Text>}
            {err ? <Alert type="error" message={err} /> : null}
          </Space>
        </Space>
      )}
    </Space>
  );
}
