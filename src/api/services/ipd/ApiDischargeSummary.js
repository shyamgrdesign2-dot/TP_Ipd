import config from "../../../config";
import api from "../axiosService";
const baseUrl = { customBaseUrl: config.ipd_api_url };

const ApiDischargeSummary = {};

ApiDischargeSummary.getDischargeSummary = function ({
  patientId,
  admissionId,
  filterStartDate,
  filterEndDate,
  _id,
}) {
  let url = `/discharged-summary?patientId=${patientId}&admissionId=${admissionId}`;
  if (filterStartDate) url += `&filterStartDate=${filterStartDate}`;
  if (filterEndDate) url += `&filterEndDate=${filterEndDate}`;
  if (_id) url += `&_id=${_id}`;
  return api.get(url, { ...baseUrl, timeout: 120000 });
};

ApiDischargeSummary.addDischargeSummary = function ({
  patientId,
  admissionId,
  data,
}) {
  return api.post(
    `/discharged-summary?patientId=${patientId}&admissionId=${admissionId}`,
    data,
    baseUrl
  );
};

ApiDischargeSummary.updateDischargeSummary = function ({
  patientId,
  admissionId,
  _id,
  data,
}) {
  return api.put(
    `/discharged-summary?patientId=${patientId}&admissionId=${admissionId}${
      _id ? `&_id=${_id}` : ""
    }`,
    data,
    baseUrl
  );
};

ApiDischargeSummary.getMockValues = function () {
  return api.get(`/discharged-summary/mock-values`, baseUrl);
};

ApiDischargeSummary.getMrdLegalHold = function ({ admissionId }) {
  return api.get(
    `/genx2/mrd/legal-hold?admissionId=${encodeURIComponent(admissionId)}`,
    baseUrl
  );
};

ApiDischargeSummary.approveDischargeSummary = function ({
  patientId,
  admissionId,
}) {
  return api.post(
    `/discharged-summary/approve`,
    { patientId, admissionId },
    baseUrl
  );
};

ApiDischargeSummary.revokeDischargeSummary = function ({
  patientId,
  admissionId,
  reason,
}) {
  return api.post(
    `/discharged-summary/revoke`,
    { patientId, admissionId, reason },
    baseUrl
  );
};

ApiDischargeSummary.cancelDischarge = function ({
  patientId,
  admissionId,
  reason,
}) {
  return api.post(
    `/discharged-summary/cancel-discharge`,
    { patientId, admissionId, reason },
    baseUrl
  );
};

ApiDischargeSummary.getVersions = function ({ patientId, admissionId }) {
  return api.get(
    `/discharged-summary/versions?patientId=${patientId}&admissionId=${admissionId}`,
    baseUrl
  );
};

ApiDischargeSummary.createDraftRevision = function ({ patientId, admissionId }) {
  return api.post(
    `/discharged-summary/draft-revision`,
    { patientId, admissionId },
    baseUrl
  );
};

// WS-O — save the DRAFT revision's content (the approved live document stays untouched/locked).
ApiDischargeSummary.updateDraftRevision = function ({ patientId, admissionId, dischargedSummary }) {
  return api.put(
    `/discharged-summary/draft-revision`,
    { patientId, admissionId, dischargedSummary },
    baseUrl
  );
};

/**
 * WS-O (#82/#83) — submit the draft revision to the admitting consultant.
 *
 * REQUIRED step: Pm-IPD's `promoteDraft` refuses a draft that is still `Draft`
 * (`409 revision_draft_not_sent`), so without this the new version can be created and edited but
 * never approved — the flow dead-ends. Gated on `IPD_DS_SEND`.
 */
ApiDischargeSummary.sendDraftRevision = function ({ patientId, admissionId }) {
  return api.post(
    `/discharged-summary/draft-revision/send`,
    { patientId, admissionId },
    baseUrl
  );
};

ApiDischargeSummary.getHistoryVersion = function ({
  patientId,
  admissionId,
  version,
}) {
  return api.get(
    `/discharged-summary/history/${version}?patientId=${patientId}&admissionId=${admissionId}&reconstruct=true`,
    baseUrl
  );
};

export default ApiDischargeSummary;
