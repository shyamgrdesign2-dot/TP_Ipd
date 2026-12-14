/**
 * Form-key adapters for Write Form persistence
 * (Progress / Consultant / OT / Admission Assessment / Cross Referral).
 * Digitize values stay in ocrData / reviewedData — never dual-written into typed modules.
 */
import ApiProgressNotes from "../../../../api/services/ipd/ApiProgressNotes";
import ApiConsultantNotes from "../../../../api/services/ipd/ApiConsultantNotes";
import ApiOtNotes from "../../../../api/services/ipd/ApiOtNotes";
import ApiAssessment from "../../../../api/services/ipd/ApiAssessment";
import ApiCrossReferral from "../../../../api/services/ipd/ApiCrossReferral";
import ApiDischargeSummary from "../../../../api/services/ipd/ApiDischargeSummary";
import { clinicalDischargeBody } from "../../../../utils/dischargeSummaryBody";

/** FormKeys that use Presco templates (not smart-sync letterheads). */
export const PRESCO_FORM_KEYS = [
  "progress",
  "consultantNotes",
  "otNotes",
  "assessment",
  "crossReferral",
  "dischargeSummary",
];

export const isPrescoFormKey = (formKey) => PRESCO_FORM_KEYS.includes(formKey);

const PROGRESS_TYPED_DEFAULTS = {
  vitals: {},
  chiefComplaint: [],
  findings: [],
  examination: {},
  additionalRemarks: [],
};

const CONSULTANT_TYPED_DEFAULTS = {
  vitals: {},
  clinicalAssessmentPlan: [],
  fluidBalance: {},
  examination: {},
  medication: [],
  medications: [],
  currentMedication: [],
  labInvestigation: [],
  additionalRemarks: [],
};

const OT_TYPED_DEFAULTS = {
  surgeryDetails: {},
  surgeryTeam: {},
  operativeNotes: {},
  intraOperativeNotes: {},
  postOperativeNotes: {},
};

// Assessment is single-entry: keep typed sections when handwriting is saved so an
// existing typed admission assessment is not wiped. Digitize still lives only in
// ocrData / reviewedData (empty typedDefaults = no clear on Write save).
const ASSESSMENT_TYPED_DEFAULTS = {};

const CROSS_REFERRAL_TYPED_DEFAULTS = {
  referralInformation: {},
  consultantNotes: [],
};

/**
 * @typedef {object} FormAdapter
 * @property {string} formKey
 * @property {string} bagKey - nested document key (progressNotes / consultationNotes / otNotes / assessment)
 * @property {(args) => Promise<any>} list
 * @property {(args) => Promise<any>} update
 * @property {object} typedDefaults - cleared on Write Form saves to avoid digitize leak
 */

/** @type {Record<string, FormAdapter>} */
export const FORM_ADAPTERS = {
  progress: {
    formKey: "progress",
    bagKey: "progressNotes",
    typedDefaults: PROGRESS_TYPED_DEFAULTS,
    list: async ({ patientId, admissionId }) => {
      const rows = await ApiProgressNotes.getProgressNotes({
        patientId,
        admissionId,
      });
      return Array.isArray(rows) ? rows : rows?.data || [];
    },
    update: ({ patientId, admissionId, _id, data }) =>
      ApiProgressNotes.updateProgressNotes({
        patientId,
        admissionId,
        _id,
        data,
      }),
  },
  consultantNotes: {
    formKey: "consultantNotes",
    bagKey: "consultationNotes",
    typedDefaults: CONSULTANT_TYPED_DEFAULTS,
    list: async ({ patientId, admissionId }) => {
      const rows = await ApiConsultantNotes.getConsultantNotes({
        patientId,
        admissionId,
      });
      return Array.isArray(rows) ? rows : rows?.data || [];
    },
    update: ({ patientId, admissionId, _id, data }) =>
      ApiConsultantNotes.updateConsultantNotes({
        patientId,
        admissionId,
        _id,
        data,
      }),
  },
  otNotes: {
    formKey: "otNotes",
    bagKey: "otNotes",
    typedDefaults: OT_TYPED_DEFAULTS,
    list: async ({ patientId, admissionId }) => {
      const rows = await ApiOtNotes.getOtNotes({ patientId, admissionId });
      return Array.isArray(rows) ? rows : rows?.data || [];
    },
    update: ({ patientId, admissionId, _id, data }) =>
      ApiOtNotes.updateOtNotes({
        patientId,
        admissionId,
        _id,
        data,
      }),
  },
  assessment: {
    formKey: "assessment",
    bagKey: "assessment",
    typedDefaults: ASSESSMENT_TYPED_DEFAULTS,
    list: async ({ patientId, admissionId }) => {
      try {
        const result = await ApiAssessment.getAssessmentsData({
          patientId,
          admissionId,
        });
        if (!result || result.error || !result._id) return [];
        const bag = result.assessment || {};
        return [
          {
            _id: result._id,
            id: result._id,
            createdByName: result.createdByName,
            createdByRole: result.createdByRole,
            createdAt: result.createdAt || bag.date || bag.time,
            createdBy: result.createdBy || result.doctorId,
            assessment: bag,
          },
        ];
      } catch (e) {
        return [];
      }
    },
    update: ({ patientId, admissionId, _id, data }) =>
      ApiAssessment.updateAssessmentsData({
        patientId,
        admissionId,
        _id,
        data,
      }),
  },
  crossReferral: {
    formKey: "crossReferral",
    bagKey: "crossReferral",
    typedDefaults: CROSS_REFERRAL_TYPED_DEFAULTS,
    list: async ({ patientId, admissionId }) => {
      try {
        const rows = await ApiCrossReferral.getCrossReferral({
          patientId,
          admissionId,
        });
        return Array.isArray(rows) ? rows : rows?.data || [];
      } catch (e) {
        return [];
      }
    },
    update: ({ patientId, admissionId, _id, data }) =>
      ApiCrossReferral.updateCrossReferral({
        patientId,
        admissionId,
        _id,
        data,
      }),
  },
  // One summary per admission. Handwriting is stored on that same document
  // (smartIpdFiles, template id). Clinical sections are not replaced here.
  dischargeSummary: {
    formKey: "dischargeSummary",
    bagKey: "dischargeSummary",
    typedDefaults: {},
    list: async ({ patientId, admissionId }) => {
      try {
        const loaded = await ApiDischargeSummary.getDischargeSummary({
          patientId,
          admissionId,
        });
        if (typeof loaded?.status === "number" && loaded.status >= 400) return [];
        const body = clinicalDischargeBody(loaded);
        if (!body || !Object.keys(body).length) return [];
        const id = loaded?._id || loaded?.id || admissionId;
        return [
          {
            _id: id,
            id,
            createdAt: body.date || null,
            dischargeSummary: body,
          },
        ];
      } catch (e) {
        return [];
      }
    },
    update: () => {
      throw new Error("Discharge summary writes go through saveWrittenDischargeSummary");
    },
  },
};

export const getFormAdapter = (formKey = "progress") =>
  FORM_ADAPTERS[formKey] || FORM_ADAPTERS.progress;

/** Nested bag or row-level smartIpdFiles. */
export const isWrittenNoteRow = (row, bagKey) => {
  if (Array.isArray(row?.smartIpdFiles) && row.smartIpdFiles.length > 0) {
    return true;
  }
  const bag = row?.[bagKey];
  return Array.isArray(bag?.smartIpdFiles) && bag.smartIpdFiles.length > 0;
};
