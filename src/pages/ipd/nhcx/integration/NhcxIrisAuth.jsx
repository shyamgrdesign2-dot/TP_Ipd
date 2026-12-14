/**
 * PMJAY iris presence for one stage (Preauth or Discharge).
 * init → iris RD CAPTURE → auth/verify. The PID is not kept after the call.
 */
import { useEffect, useRef, useState } from "react";
import { Alert, Button, Space, Typography } from "antd";
import { irisAuthInit, irisAuthVerify, readNhcxError } from "../api/nhcxService";
import { captureIrisPid } from "./rdCapture";

const { Text } = Typography;

function envelopeData(env) {
  return env?.data && typeof env.data === "object" ? env.data : {};
}

function verifyHeadline(message) {
  const text = String(message || "");
  if (/did not match|\b300\b/i.test(text)) return "Iris didn't match";
  if (/token is null|already used/i.test(text)) return "Start iris authentication again";
  if (/ABDM-1206|gateway is unavailable/i.test(text)) return "Couldn't verify the iris, try again";
  return "Couldn't verify the iris, try again";
}

export default function NhcxIrisAuth({
  uniqueId,
  process = "Preauth",
  stageLabel,
  onVerified,
  disabled = false,
}) {
  const [phase, setPhase] = useState("init");
  const [txnId, setTxnId] = useState("");
  const [err, setErr] = useState("");
  const [detail, setDetail] = useState("");
  const [sessionKey, setSessionKey] = useState(0);
  const pendingNotice = useRef(null);

  useEffect(() => {
    if (!uniqueId) return undefined;
    let alive = true;
    setPhase("init");
    setTxnId("");
    setErr("");
    setDetail("");
    (async () => {
      try {
        const env = await irisAuthInit({ unique_id: uniqueId, process });
        if (!alive) return;
        const data = envelopeData(env);
        if (env?.success === false || !data.txnId) {
          setErr(env?.message || "Couldn't start iris authentication.");
          setDetail(env?.message || "");
          setPhase("error");
          return;
        }
        setTxnId(data.txnId);
        const notice = pendingNotice.current;
        pendingNotice.current = null;
        if (notice) {
          setErr(notice.err);
          setDetail(notice.detail);
        }
        setPhase("ready");
      } catch (ex) {
        if (!alive) return;
        const info = readNhcxError(ex);
        setErr(info.message || "Couldn't start iris authentication.");
        setDetail(info.message || "");
        setPhase("error");
      }
    })();
    return () => {
      alive = false;
    };
  }, [uniqueId, process, sessionKey]);

  const capture = async () => {
    setErr("");
    setDetail("");
    setPhase("capturing");
    let pid = "";
    try {
      const captured = await captureIrisPid();
      pid = captured?.fullXmlBase64 || "";
      if (!pid) throw new Error("Capture failed");
    } catch (ex) {
      pid = "";
      setErr(ex?.message || "Capture failed");
      setPhase("ready");
      return;
    }
    setPhase("verifying");
    try {
      const env = await irisAuthVerify({
        unique_id: uniqueId,
        process,
        txnId,
        irisAuthPid: pid,
      });
      pid = "";
      const data = envelopeData(env);
      if (env?.success === true && data.tokenValid === true) {
        setPhase("done");
        onVerified?.({
          verified: true,
          method: "IRIS",
          verified_at: data.verifiedAt || new Date().toISOString(),
          reference_id: data.txnId || txnId,
          expires_in: data.expiresIn,
        });
        return;
      }
      const message = env?.message || "";
      pendingNotice.current = { err: verifyHeadline(message), detail: message };
      setSessionKey((n) => n + 1);
    } catch (ex) {
      pid = "";
      const info = readNhcxError(ex);
      pendingNotice.current = { err: verifyHeadline(info.message), detail: info.message || "" };
      setSessionKey((n) => n + 1);
    }
  };

  if (!uniqueId) {
    return <Alert type="warning" message="Open the NHCX episode before iris authentication." />;
  }

  return (
    <Space direction="vertical" style={{ width: "100%" }}>
      <Text strong>
        Iris · {stageLabel || (process === "Discharge" ? "Claim" : "Pre-auth")}
      </Text>
      {phase === "init" && <Text type="secondary">Starting an iris session…</Text>}
      {phase === "error" && (
        <Space direction="vertical">
          <Alert type="error" message={err || "Something went wrong."} />
          {detail && detail !== err ? <Text type="secondary">{detail}</Text> : null}
          <Button onClick={() => setSessionKey((n) => n + 1)} disabled={disabled}>Try again</Button>
        </Space>
      )}
      {(phase === "ready" || phase === "capturing" || phase === "verifying") && (
        <Space direction="vertical">
          <Text type="secondary">Look into the iris scanner, then capture.</Text>
          <Button type="primary" onClick={capture} loading={phase !== "ready"} disabled={disabled || phase !== "ready"}>
            {phase === "capturing" ? "Capturing…" : phase === "verifying" ? "Verifying…" : "Capture iris"}
          </Button>
          {err ? <Alert type="error" message={err} /> : null}
          {detail && detail !== err ? <Text type="secondary">{detail}</Text> : null}
        </Space>
      )}
      {phase === "done" ? <Alert type="success" message="Iris authentication complete" /> : null}
    </Space>
  );
}
