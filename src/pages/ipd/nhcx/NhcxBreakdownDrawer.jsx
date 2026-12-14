/**
 * Left drawer on the NHCX dashboard: one-page breakdown of a cashless episode —
 * patient, packages, documents sent, claim approved, payment received and the
 * full timeline.
 */
import React, { useEffect, useState } from "react";
import { Alert, Button, Drawer, Empty, Skeleton, Tag, Typography } from "antd";
import dayjs from "dayjs";
import { getClaimStatus, getPatientPaymentStatus, getPatientProgress, listNhcxDocuments } from "./api/nhcxService";
import { buildBreakdown } from "./integration/nhcxBreakdown";

const { Text } = Typography;

const inr = (v) => (v == null ? "—" : `₹${Number(v).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`);
const when = (v, withTime = true) => {
  if (!v) return "—";
  const d = dayjs(v);
  return d.isValid() ? d.format(withTime ? "DD MMM YYYY, hh:mm A" : "DD MMM YYYY") : String(v);
};

const STATE_BANNER = {
  cancelled: { cls: "bad", title: "Case cancelled", text: "All packages are cancelled. This case cannot be resumed or claimed." },
  closed: { cls: "ok", title: "Case closed", text: "Final payment received and no erroneous claim pending." },
  settled: { cls: "ok", title: "Payment received", text: "Payment is in. Waiting for final acknowledgement." },
  short_paid: { cls: "warn", title: "Short paid", text: "Part of the claim is unpaid. An erroneous claim can still be raised." },
  erroneous: { cls: "warn", title: "Erroneous claim in progress", text: "Balance claim has been raised with the payer." },
  open: { cls: "info", title: "Case in progress", text: "Final payment is not received yet." },
};

function Stat({ label, value, sub, tone }) {
  return (
    <div className={`nhcx-bd-stat${tone ? ` is-${tone}` : ""}`}>
      <div className="nhcx-bd-stat-label">{label}</div>
      <div className="nhcx-bd-stat-value">{value}</div>
      {sub ? <div className="nhcx-bd-stat-sub">{sub}</div> : null}
    </div>
  );
}

function Section({ title, extra, children }) {
  return (
    <section className="nhcx-bd-section">
      <div className="nhcx-bd-section-head">
        <span>{title}</span>
        {extra}
      </div>
      {children}
    </section>
  );
}

function Field({ label, value }) {
  return (
    <div className="nhcx-bd-field">
      <span>{label}</span>
      <b>{value || "—"}</b>
    </div>
  );
}

/** Money flow: each stage as a bar scaled against the largest amount. */
function MoneyFlow({ money }) {
  const steps = [
    { key: "pa", label: "Pre-auth approved", value: money.preauthApproved, cls: "blue" },
    { key: "cl", label: "Payer claim", value: money.claimed, cls: "violet" },
    { key: "ca", label: "Claim approved", value: money.claimApproved, cls: "green" },
    { key: "rc", label: "Received", value: money.received, cls: "teal" },
  ];
  const max = Math.max(...steps.map((s) => Number(s.value) || 0), 1);
  return (
    <div className="nhcx-bd-flow">
      {steps.map((s) => (
        <div className="nhcx-bd-flow-row" key={s.key}>
          <span className="nhcx-bd-flow-label">{s.label}</span>
          <div className="nhcx-bd-flow-track">
            <div className={`nhcx-bd-flow-bar ${s.cls}`} style={{ width: `${Math.max(((Number(s.value) || 0) / max) * 100, s.value ? 2 : 0)}%` }} />
          </div>
          <b className="nhcx-bd-flow-val">{inr(s.value)}</b>
        </div>
      ))}
    </div>
  );
}

export default function NhcxBreakdownDrawer({ open, row, onClose }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [data, setData] = useState(null);
  const uniqueId = row?.unique_id || row?.raw?.unique_id || "";

  useEffect(() => {
    if (!open || !uniqueId) return undefined;
    let alive = true;
    setLoading(true);
    setError("");
    setData(null);
    const rowPatientId = String(row?.patientId || row?.patient_unique_id || row?.raw?.patient_unique_id || "").trim();
    (async () => {
      try {
        const progressReq = getPatientProgress({ unique_id: uniqueId });
        // claim / payment status need patient_unique_id; take it from the row, else from patientDetails.
        const patientId = rowPatientId
          || String((await progressReq.catch(() => null))?.patient_unique_id || "").trim();
        const ids = { unique_id: uniqueId, ...(patientId ? { patient_unique_id: patientId } : {}) };
        const [progress, claim, payment, docs] = await Promise.allSettled([
          progressReq,
          getClaimStatus(ids),
          getPatientPaymentStatus(ids),
          listNhcxDocuments({ unique_id: uniqueId }),
        ]);
        if (!alive) return;
        if (progress.status !== "fulfilled") throw progress.reason || new Error("Could not load episode details");
        setData(buildBreakdown({
          progress: progress.value || {},
          // claim / payment may not exist yet; patientDetails still carries the totals
          claim: claim.status === "fulfilled" ? claim.value : null,
          payment: payment.status === "fulfilled" ? payment.value : null,
          documents: docs.status === "fulfilled" ? docs.value : [],
          row,
        }));
      } catch (err) {
        if (alive) setError(err?.message || "Could not load the breakdown");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [open, uniqueId]); // eslint-disable-line react-hooks/exhaustive-deps

  const banner = data ? STATE_BANNER[data.state] : null;
  const m = data?.money;

  return (
    <Drawer
      className="nhcx-breakdown-drawer"
      rootClassName="nhcx-breakdown-drawer-root"
      placement="right"
      width={720}
      open={open}
      onClose={onClose}
      destroyOnClose
      title={(
        <div>
          <div className="nhcx-drawer-title-main">Case breakdown</div>
          <div className="nhcx-drawer-title-sub">{row?.patientName || ""}{uniqueId ? ` · ${uniqueId}` : ""}</div>
        </div>
      )}
      extra={<Button size="small" onClick={() => window.print()}>Print</Button>}
    >
      {loading ? <Skeleton active paragraph={{ rows: 12 }} /> : null}
      {error ? <Alert type="error" showIcon message={error} /> : null}
      {data ? (
        <div className="nhcx-bd">
          <div className={`nhcx-bd-banner ${banner.cls}`}>
            <div>
              <div className="nhcx-bd-banner-title">{banner.title}</div>
              <div className="nhcx-bd-banner-text">{banner.text}</div>
            </div>
            <div className="nhcx-bd-banner-amt">
              <span>Received</span>
              <b>{inr(m.received)}</b>
            </div>
          </div>

          <div className="nhcx-bd-stats">
            <Stat label="Pre-auth approved" value={inr(m.preauthApproved)} sub={when(data.events.preauthApprovedAt, false)} />
            <Stat label="Payer claim" value={inr(m.claimed)} />
            <Stat label="Claim approved" value={inr(m.claimApproved)} sub={when(data.events.claimDecidedAt, false)} tone="green" />
            <Stat label="Payment received" value={inr(m.received)} sub={when(data.events.paymentNoticeAt, false)} tone="teal" />
          </div>
          {(m.shortfall > 0 || m.balance > 0) ? (
            <div className="nhcx-bd-note">
              {m.shortfall > 0 ? <span>Deducted by payer: <b>{inr(m.shortfall)}</b></span> : null}
              {m.balance > 0 ? <span>Approved but not received: <b>{inr(m.balance)}</b></span> : null}
            </div>
          ) : null}

          <Section title="Money flow">
            <MoneyFlow money={m} />
          </Section>

          <Section title="Patient">
            <div className="nhcx-bd-grid">
              <Field label="Name" value={data.patient.name} />
              <Field label="Admission ID" value={data.patient.admissionId} />
              <Field label="ABHA" value={data.patient.abha} />
              <Field label="Mobile" value={data.patient.mobile} />
              <Field label="Age / Gender" value={[data.patient.age, data.patient.gender].filter(Boolean).join(" / ")} />
              <Field label="Member ID" value={data.patient.memberId} />
              <Field label="Payer" value={data.patient.payer} />
              <Field label="Admitted" value={when(data.patient.admittedAt)} />
              <Field label="Diagnosis" value={data.patient.diagnosis} />
            </div>
          </Section>

          <Section title={`Selected packages (${data.packages.filter((p) => !p.removed).length})`}>
            {data.packages.length ? (
              <table className="nhcx-bd-table">
                <thead>
                  <tr><th>Package</th><th className="r">Requested</th><th className="r">Approved</th></tr>
                </thead>
                <tbody>
                  {data.packages.map((p) => (
                    <tr key={p.code} style={p.removed ? { opacity: 0.6 } : undefined}>
                      <td>
                        <div className="nm">{p.name} {p.removed ? <Tag>Removed</Tag> : null}</div>
                        <div className="sb">{p.code}{p.category ? ` · ${p.category}` : ""}</div>
                      </td>
                      <td className="r">{inr(p.requested)}</td>
                      <td className="r">
                        {p.approved != null ? inr(p.approved) : "—"}
                        {p.status ? <div className="sb">{p.status.replace(/_/g, " ")}</div> : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No package selected" />}
          </Section>

          <Section title={`Documents sent (${data.documents.length})`}>
            {data.documents.length ? (
              <ul className="nhcx-bd-docs">
                {data.documents.map((d) => (
                  <li key={d.key}>
                    <div>
                      <span className="nm">{d.name}</span>
                      <div className="sb">{[d.type, d.stage, d.at ? when(d.at) : ""].filter(Boolean).join(" · ")}</div>
                    </div>
                    {d.url ? (
                      <Button size="small" onClick={() => window.open(d.url, "_blank", "noopener,noreferrer")}>
                        View
                      </Button>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No documents listed" />}
          </Section>

          <Section
            title="Claim & payment"
            extra={data.claim.status ? <Tag>{data.claim.status}</Tag> : null}
          >
            <div className="nhcx-bd-grid">
              <Field label="Claim number" value={data.claim.number} />
              <Field label="Claim decided" value={when(data.events.claimDecidedAt)} />
              <Field label="Payment notice" value={when(data.events.paymentNoticeAt)} />
              <Field label="Payment status" value={data.payment.status} />
              <Field label="Bank Transfer Number" value={data.payment.bankTransferNumber} />
              <Field label="Acknowledged" value={data.payment.acknowledged ? "Yes" : "No"} />
            </div>
            {data.claim.reason ? <Text type="secondary" style={{ display: "block", marginTop: 8 }}>{data.claim.reason}</Text> : null}
            <div className="nhcx-bd-err">
              <b>Erroneous claim:</b>{" "}
              {data.erroneous && data.erroneous.status !== "not_raised"
                ? `${data.erroneous.status.replace(/_/g, " ")}${data.erroneous.amount != null ? ` · ${inr(data.erroneous.amount)}` : ""}`
                : data.erroneous?.eligible ? `Can be raised up to ${inr(data.erroneous.max)}` : "None"}
            </div>
          </Section>

          <Section title="Timeline">
            {data.timeline.length ? (
              <ol className="nhcx-bd-timeline">
                {data.timeline.map((t) => (
                  <li key={t.key} className={t.tone}>
                    <div className="tl-head">
                      <b>{t.label}</b>
                      {t.status ? <Tag color={t.tone === "violet" ? "purple" : t.tone}>{t.status.replace(/_/g, " ")}</Tag> : null}
                    </div>
                    <div className="sb">{when(t.at)}</div>
                  </li>
                ))}
              </ol>
            ) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No events yet" />}
          </Section>
        </div>
      ) : null}
    </Drawer>
  );
}
