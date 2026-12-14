import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import ApiDischargeSummary from "../../api/services/ipd/ApiDischargeSummary";
import { toIpdError } from "../../api/services/ipd/ipdApiClient";

const getCodeFromModule = (module) => {
  switch (module) {
    case "Cross Referral":
      return "CR";
    case "Consultant Notes":
      return "CN";
    case "OT Notes":
      return "OT";
    case "Progress Notes":
      return "PN";
    case "Assessment Form":
      return "AF";
    default:
      return "N/A";
  }
};

export const initialState = {
  dischargeSummaryData: {
    patientInformation: {},
    surgeriesPerformed: [],
    followUpDoctor: {},
    followUps: [],
  },
  mockValues: {},
  treatmentNotes: [],
  treatmentNotesLoading: false,
  chronologicalSummary: {},
  chronologicalSummaryLoading: false,
  loading: false,
  currentDischargeSummaryId: null,
  dischargeSummaryFormDetails: {},
  actualDischargeSummaryData: {},
  workflow: {
    status: "Draft",
    locked: false,
    printEnabled: false,
    finallyDischarged: false,
    billingCleared: false,
    finalPrintReady: false,
  },
  versions: [],
  versionsMeta: { documentVersion: 0, editionStatus: "DRAFT", status: null, locked: false, draft: null },
  versionsLoading: false,
  versionsNotFound: false,
  versionsError: null,
  historyVersionData: null,
  historyLoading: false,
};

const getWorkflowFromSummary = (summary = {}) => {
  const workflow = summary?.workflow || {};
  return {
    status: summary?.status || workflow?.status || "Draft",
    locked: summary?.locked ?? workflow?.locked ?? false,
    printEnabled: summary?.printEnabled ?? workflow?.printEnabled ?? false,
    finallyDischarged:
      workflow?.finallyDischarged ??
      summary?.finallyDischarged ??
      summary?.isDischarged ??
      false,
    // BILLING cleared == final bill paid; `finalPrintReady` is the composite the print
    // watermark binds to (approved AND (billing paid OR discharged)). v0.6 §2.1 additionally
    // makes `billingCleared` the DS LOCK point for MAHE (no approve/revoke/edit past it).
    billingCleared: summary?.billingCleared ?? workflow?.billingCleared ?? false,
    finalPrintReady:
      summary?.finalPrintReady ??
      workflow?.finalPrintReady ??
      summary?.finallyDischarged ??
      false,
    phrPublishStatus: summary?.phrPublishStatus ?? workflow?.phrPublishStatus,
    audit: summary?.audit || workflow?.audit || {},
  };
};

const shallowEqualList = (a = [], b = [], keys = ["id", "name", "note"]) => {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    for (const k of keys) {
      if ((a[i]?.[k] ?? null) !== (b[i]?.[k] ?? null)) return false;
    }
  }
  return true;
};

export const getDischargeSummaryData = createAsyncThunk(
  "dischargeSummary/getDischargeSummaryData",
  async (data, { rejectWithValue }) => {
    try {
      const result = await ApiDischargeSummary.getDischargeSummary(data);
      if (result) {
        return result;
      } else {
        throw Error(result.error);
      }
    } catch (error) {
      console.log("error: ", error);
      return rejectWithValue({
        visible: false,
        message: error.response?.data?.message,
      });
    }
  }
);

export const addDischargeSummaryData = createAsyncThunk(
  "dischargeSummary/addDischargeSummaryData",
  async (data) => {
    try {
      const result = await ApiDischargeSummary.addDischargeSummary(data);
      if (result.data?.length) {
        return result.data;
      } else {
        throw Error(result.error);
      }
    } catch (error) {
      console.log("error: ", error);
      throw Error(error);
    }
  }
);

export const updateDischargeSummaryData = createAsyncThunk(
  "dischargeSummary/updateDischargeSummaryData",
  async (data) => {
    const result = await ApiDischargeSummary.updateDischargeSummary(data);
    if (
      result.message === "discharge summary created successfully." ||
      result.message === "discharge summary updated successfully."
    ) {
      return result.data;
    } else {
      return result.data;
    }
  }
);

export const getMockValues = createAsyncThunk(
  "dischargeSummary/getMockValues",
  async (_, { rejectWithValue }) => {
    try {
      const result = await ApiDischargeSummary.getMockValues();
      if (result.data) {
        return result.data;
      } else {
        throw Error(result.error || "Failed to fetch mock values");
      }
    } catch (error) {
      console.log("error: ", error);
      return rejectWithValue({
        visible: false,
        message: error.response?.data?.message || "Failed to fetch mock values",
      });
    }
  }
);

// The mutating DS thunks reject with `toIpdError()` so the 409 conflict codes
// (DS_FROZEN_DISCHARGED — contract v0.5 §4a) reach the catch blocks in the UI.
export const approveDischargeSummary = createAsyncThunk(
  "dischargeSummary/approve",
  async (data, { rejectWithValue }) => {
    try {
      return await ApiDischargeSummary.approveDischargeSummary(data);
    } catch (error) {
      return rejectWithValue(toIpdError(error));
    }
  }
);

export const revokeDischargeSummary = createAsyncThunk(
  "dischargeSummary/revoke",
  async (data, { rejectWithValue }) => {
    try {
      return await ApiDischargeSummary.revokeDischargeSummary(data);
    } catch (error) {
      return rejectWithValue(toIpdError(error));
    }
  }
);

export const cancelDischarge = createAsyncThunk(
  "dischargeSummary/cancelDischarge",
  async (data, { rejectWithValue }) => {
    try {
      return await ApiDischargeSummary.cancelDischarge(data);
    } catch (error) {
      return rejectWithValue(toIpdError(error));
    }
  }
);

export const getDischargeSummaryVersions = createAsyncThunk(
  "dischargeSummary/getVersions",
  async (data, { rejectWithValue }) => {
    try {
      return await ApiDischargeSummary.getVersions(data);
    } catch (error) {
      return rejectWithValue({
        status: error?.response?.status,
        message: error?.response?.data?.message || error?.message,
        reason: error?.response?.data?.details?.reason,
      });
    }
  }
);

export const createDraftRevision = createAsyncThunk(
  "dischargeSummary/createDraftRevision",
  async (data, { rejectWithValue }) => {
    try {
      return await ApiDischargeSummary.createDraftRevision(data);
    } catch (error) {
      return rejectWithValue(toIpdError(error));
    }
  }
);

export const updateDraftRevision = createAsyncThunk(
  "dischargeSummary/updateDraftRevision",
  async (data, { rejectWithValue }) => {
    try {
      return await ApiDischargeSummary.updateDraftRevision(data);
    } catch (error) {
      return rejectWithValue(toIpdError(error));
    }
  }
);

export const sendDraftRevision = createAsyncThunk(
  "dischargeSummary/sendDraftRevision",
  async (data, { rejectWithValue }) => {
    try {
      return await ApiDischargeSummary.sendDraftRevision(data);
    } catch (error) {
      return rejectWithValue(toIpdError(error));
    }
  }
);

export const getDischargeSummaryHistoryVersion = createAsyncThunk(
  "dischargeSummary/getHistoryVersion",
  async (data) => ApiDischargeSummary.getHistoryVersion(data)
);

const dischargeSummarySlice = createSlice({
  name: "dischargeSummary",
  initialState,
  reducers: {
    setDischargeSummaryData: (state, action) => {
      state.dischargeSummaryData = action.payload;
    },
    setPatientCondition: (state, action) => {
      state.dischargeSummaryData.patientCondition = action.payload;
    },
    setDischargeSummaryFormDetails: (state, action) => {
      state.dischargeSummaryFormDetails = action.payload || {};
    },
    setDischargeWorkflow: (state, action) => {
      state.workflow = {
        ...state.workflow,
        ...(action.payload || {}),
      };
    },
    clearHistoryVersionData: (state) => {
      state.historyVersionData = null;
    },
    setCourseInHospital: (state, action) => {
      state.dischargeSummaryData.courseInHospital = action.payload;
    },
    setVitalsData: (state, action) => {
      state.dischargeSummaryData.vitalsData = action.payload;
    },
    setCurrentDischargeSummaryId: (state, action) => {
      state.currentDischargeSummaryId = action.payload || null;
    },
    resetDischargeSummaryForm: (state) => {
      state.dischargeSummaryFormDetails =
        initialState.dischargeSummaryFormDetails;
      state.currentDischargeSummaryId = null;
    },
    resetDischargeSummaryToInitialState: () => initialState,
    setDischargeDate: (state, action) => {
      if (!state.dischargeSummaryData?.patientInformation) {
        state.dischargeSummaryData.patientInformation = {};
      }
      state.dischargeSummaryData.patientInformation.dateOfDischarge =
        action.payload;
    },
    setProvisionalDiagnosis: (state, action) => {
      if (!state.dischargeSummaryData) {
        state.dischargeSummaryData = {};
      }
      if (!state.dischargeSummaryData.diagnosisAndSurgery) {
        state.dischargeSummaryData = {
          ...state.dischargeSummaryData,
          diagnosisAndSurgery: {},
        };
      }
      state.dischargeSummaryData.diagnosisAndSurgery = {
        ...state.dischargeSummaryData.diagnosisAndSurgery,
        provisionalDiagnosis: action.payload,
      };
    },
    resetDischargeSummaryData: (state, action) => {
      state.dischargeSummaryData = {};
    },
    setFinalDiagnosis: (state, action) => {
      if (!state.dischargeSummaryData) {
        state.dischargeSummaryData = {};
      }
      if (!state.dischargeSummaryData.diagnosisAndSurgery) {
        state.dischargeSummaryData.diagnosisAndSurgery = {};
      }
      state.dischargeSummaryData.diagnosisAndSurgery = {
        ...state.dischargeSummaryData.diagnosisAndSurgery,
        finalDiagnosis: action.payload,
      };
    },
    setDiet: (state, action) => {
      const curr = state.dischargeSummaryData.diet || [];
      const next = action.payload || [];
      if (!shallowEqualList(curr, next)) {
        state.dischargeSummaryData.diet = next;
      }
    },
    setDischargeSummaryDataViaPatch: (state, action) => {
      state.dischargeSummaryData = {
        ...state.dischargeSummaryData,
        ...action.payload,
      };
    },
    setPhysicalActivities: (state, action) => {
      const curr = state.dischargeSummaryData.physicalActivities || [];
      const next = action.payload || [];
      if (!shallowEqualList(curr, next)) {
        state.dischargeSummaryData.physicalActivities = next;
      }
    },
    setFollowUpDate: (state, action) => {
      state.dischargeSummaryData.followUpDate = action.payload;
    },
    setFollowUpDoctor: (state, action) => {
      state.dischargeSummaryData.followUpDoctor = action.payload;
    },
    setAdditionalNotes: (state, action) => {
      state.dischargeSummaryData.additionalNotes = action.payload;
    },
    setFollowUps: (state, action) => {
      state.dischargeSummaryData.followUps = Array.isArray(action.payload)
        ? action.payload
        : [];
    },
    addFollowUp: (state, action) => {
      if (!state.dischargeSummaryData.followUps) {
        state.dischargeSummaryData.followUps = [];
      }
      state.dischargeSummaryData.followUps.push(action.payload);
    },
    updateFollowUp: (state, action) => {
      const { id, updates } = action.payload;
      if (!state.dischargeSummaryData.followUps) {
        state.dischargeSummaryData.followUps = [];
        return;
      }
      const index = state.dischargeSummaryData.followUps.findIndex(
        (item) => item.id === id
      );
      if (index !== -1) {
        state.dischargeSummaryData.followUps[index] = {
          ...state.dischargeSummaryData.followUps[index],
          ...updates,
        };
      }
    },
    removeFollowUp: (state, action) => {
      const id = action.payload;
      if (!state.dischargeSummaryData.followUps) return;
      state.dischargeSummaryData.followUps =
        state.dischargeSummaryData.followUps.filter((item) => item.id !== id);
    },
    setPreparedBy: (state, action) => {
      state.dischargeSummaryData.preparedBy = Array.isArray(action.payload)
        ? action.payload
        : [];
    },
    setTreatmentNotes: (state, action) => {
      const list = Array.isArray(action.payload) ? action.payload : [];
      state.treatmentNotes = list.map((item, idx) => {
        if (item && item.key) return item;
        const base = item?.id ?? item?.objectID ?? item?.name ?? "row";
        return { ...item, key: `${base}-${idx}` };
      });
    },
    addTreatmentNote: (state, action) => {
      state.treatmentNotes.push(action.payload);
    },
    updateTreatmentNote: (state, action) => {
      const { key, updates } = action.payload;
      const index = state.treatmentNotes.findIndex((note) => note.key === key);
      if (index === -1) return;

      const current = state.treatmentNotes[index];

      let changed = false;
      for (const k in updates) {
        if (updates[k] !== current[k]) {
          changed = true;
          break;
        }
      }
      if (!changed) return;
      state.treatmentNotes[index] = {
        ...state.treatmentNotes[index],
        ...updates,
      };
    },
    removeTreatmentNote: (state, action) => {
      const key = action.payload;
      state.treatmentNotes = state.treatmentNotes.filter(
        (note) => note.key !== key
      );
    },
    setChronologicalSummary: (state, action) => {
      state.chronologicalSummary = Array.isArray(action.payload)
        ? action.payload
        : [];
    },
    setOTSurgeries: (state, action) => {
      if (!state.dischargeSummaryData) {
        state.dischargeSummaryData = {};
      }
      if (!state.dischargeSummaryData.otSurgeries) {
        state.dischargeSummaryData = {
          ...state.dischargeSummaryData,
          otSurgeries: {},
        };
      }
      state.dischargeSummaryData.otSurgeries = action.payload;
    },
    setSurgeriesPerformed: (state, action) => {
      state.dischargeSummaryData.surgeriesPerformed = Array.isArray(
        action.payload
      )
        ? action.payload
        : [];
    },
    resetActualDischargeSummaryData: (state, action) => {
      state.actualDischargeSummaryData = {};
    },
    // The workflow gates the whole clinical record (view-only past billing-clear / discharge),
    // so it must not survive a patient switch — a stale billingCleared would freeze the next
    // patient's forms until their own summary loads.
    resetDischargeWorkflow: (state) => {
      state.workflow = initialState.workflow;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(getDischargeSummaryData.pending, (state) => {
        state.loading = true;
      })
      .addCase(getDischargeSummaryData.fulfilled, (state, action) => {
        state.loading = false;
        state.actualDischargeSummaryData = action.payload;
        state.workflow = getWorkflowFromSummary(action.payload);
      })
      .addCase(getDischargeSummaryData.rejected, (state) => {
        state.dischargeSummaryData = [];
        state.actualDischargeSummaryData = [];
        // v0.6 — also drop the derived workflow: leaving it while wiping the data made the
        // status fallback chain serve a STALE state (e.g. "Approved" surviving a successful
        // revoke whose refetch failed on a cold backend), hiding Edit on an editable summary.
        state.workflow = null;
        state.loading = false;
      })
      .addCase(addDischargeSummaryData.pending, (state) => {
        state.loading = true;
      })
      .addCase(addDischargeSummaryData.fulfilled, (state, action) => {
        state.loading = false;
        state.dischargeSummaryData = action.payload;
      })
      .addCase(addDischargeSummaryData.rejected, (state) => {
        state.dischargeSummaryData = [];
        state.actualDischargeSummaryData = [];
        state.loading = false;
      })
      .addCase(updateDischargeSummaryData.pending, (state) => {
        state.loading = true;
      })
      .addCase(updateDischargeSummaryData.fulfilled, (state, action) => {
        state.loading = false;
        state.dischargeSummaryData = action.payload;
      })
      .addCase(updateDischargeSummaryData.rejected, (state) => {
        state.dischargeSummaryData = [];
        state.loading = false;
      })
      .addCase(getMockValues.pending, (state) => {
        state.loading = true;
      })
      .addCase(getMockValues.fulfilled, (state, action) => {
        state.loading = false;
        state.mockValues = action.payload;
      })
      .addCase(getMockValues.rejected, (state) => {
        state.mockValues = {};
        state.loading = false;
      })
      .addCase(approveDischargeSummary.fulfilled, (state, action) => {
        state.workflow = getWorkflowFromSummary(action.payload || {});
      })
      .addCase(revokeDischargeSummary.fulfilled, (state, action) => {
        state.workflow = getWorkflowFromSummary(action.payload || {});
      })
      .addCase(cancelDischarge.fulfilled, (state, action) => {
        state.workflow = getWorkflowFromSummary(action.payload || {});
      })
      .addCase(getDischargeSummaryVersions.pending, (state) => {
        state.versionsLoading = true;
        state.versionsNotFound = false;
        state.versionsError = null;
      })
      .addCase(getDischargeSummaryVersions.fulfilled, (state, action) => {
        state.versionsLoading = false;
        state.versionsNotFound = false;
        state.versionsError = null;
        /**
         * #82/#83 — Pm-IPD returns EDITIONS, not audit rows:
         *   { data: { documentVersion, editionStatus, status, locked, draft,
         *             versions: [{ version, status: APPROVED|DRAFT, approvedAt,
         *                          approvedByRole, current }] } }
         *
         * `version` is the number the doctor means (v0, v1, v2 …). The list includes the edition
         * currently being amended, which has no snapshot yet — it IS the live document — so it is
         * flagged DRAFT and labelled "(in progress)" rather than hidden.
         */
        const payload = action.payload?.data ?? action.payload ?? {};
        const editions = Array.isArray(payload?.versions) ? payload.versions : [];
        const documentVersion = payload?.documentVersion ?? 0;

        state.versions = editions.map((edition) => ({
          version: edition.version,
          status: edition.status,
          isDraft: edition.status === "DRAFT",
          current: !!edition.current || edition.version === documentVersion,
          approvedAt: edition.approvedAt ?? null,
          approvedByRole: edition.approvedByRole ?? null,
        }));
        state.versionsMeta = {
          documentVersion,
          editionStatus: payload?.editionStatus ?? "DRAFT",
          status: payload?.status ?? null,
          locked: !!payload?.locked,
          draft: payload?.draft ?? null,
        };
      })
      .addCase(getDischargeSummaryVersions.rejected, (state, action) => {
        state.versionsLoading = false;
        state.versionsNotFound = action.payload?.status === 404;
        state.versions = [];
        state.versionsMeta = {
          documentVersion: 0,
          editionStatus: "DRAFT",
          status: null,
          locked: false,
          draft: null,
        };
        state.versionsError =
          action.payload || {
            message: action.error?.message,
          };
      })
      .addCase(createDraftRevision.fulfilled, (state, action) => {
        const payload = action.payload || {};
        state.workflow = getWorkflowFromSummary(payload);
      })
      .addCase(getDischargeSummaryHistoryVersion.pending, (state) => {
        state.historyLoading = true;
      })
      .addCase(getDischargeSummaryHistoryVersion.fulfilled, (state, action) => {
        state.historyLoading = false;
        state.historyVersionData = action.payload;
      })
      .addCase(getDischargeSummaryHistoryVersion.rejected, (state) => {
        state.historyLoading = false;
        state.historyVersionData = null;
      });
  },
});

export const {
  setDischargeSummaryData,
  setPatientCondition,
  setDischargeSummaryFormDetails,
  setDischargeWorkflow,
  clearHistoryVersionData,
  setCurrentDischargeSummaryId,
  resetDischargeSummaryForm,
  setDischargeDate,
  setProvisionalDiagnosis,
  setFinalDiagnosis,
  setCourseInHospital,
  setVitalsData,
  setDiet,
  setPhysicalActivities,
  setDischargeSummaryDataViaPatch,
  setFollowUpDate,
  setFollowUpDoctor,
  setAdditionalNotes,
  setFollowUps,
  addFollowUp,
  updateFollowUp,
  removeFollowUp,
  setPreparedBy,
  setTreatmentNotes,
  addTreatmentNote,
  updateTreatmentNote,
  removeTreatmentNote,
  setChronologicalSummary,
  setSurgeriesPerformed,
  setOTSurgeries,
  resetActualDischargeSummaryData,
  resetDischargeWorkflow,
  resetDischargeSummaryToInitialState,
  resetDischargeSummaryData,
} = dischargeSummarySlice.actions;

export default dischargeSummarySlice.reducer;
