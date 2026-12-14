// redux/ipd/ipdSlice.js
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import ApiIpdService from "../../api/services/ipd/ipdService";
import { toIpdError } from "../../api/services/ipd/ipdApiClient";
import { customizationMockData } from "../../utils/mockData";
import { IPD } from "../../utils/locale";

const initialState = {
  patientDetails: {},
  customization: {},
  loading: false,
  singleTemplate: null,
  doctorDepartmentRoles: null,
  transferMasters: {
    departments: [],
    specialitiesByDepartment: {},
    employeesBySpeciality: {},
    loadingDepartments: false,
    loadingSpecialities: false,
    loadingEmployees: false,
  },
  wards: null, // <-- NEW
  patientsSearch: {
    loading: false,
    list: [],
    error: null,
  },
};

export const fetchSingleTemplate = createAsyncThunk(
  "ipd/fetchSingleTemplate",
  async (data) => {
    let result = {};
    try {
      result = await ApiIpdService.fetchSingleTemplate(data);
      return result.data;
    } catch (error) {
      console.log("error: ", error);
      throw Error(error);
    }
  }
);

export const getCustomization = createAsyncThunk(
  "ipd/getCustomization",
  async ({ doctorId } = {}) => {
    try {
      let result = {};
      result = await ApiIpdService.getCustomization(doctorId);
      if (result?.settings) {
        return result?.settings;
      } else {
        throw Error(result.error);
      }
    } catch (error) {
      console.log("error: ", error);
      throw Error(error);
    }
  }
);

export const updateCustomization = createAsyncThunk(
  "ipd/updateCustomization",
  async ({ doctorId, customization } = {}) => {
    try {
      let result = {};
      result = await ApiIpdService.updateCustomization({
        doctorId,
        customization: {
          progressNotes: [],
          crossReferral: [],
          otNotes: [],
          dischargeSummary: [],
          ...customization,
        },
      });
      if (result.message === "form customization updated successfully.") {
        return customization;
      } else {
        throw Error(result.error);
      }
    } catch (error) {
      console.log("error: ", error);
      throw Error(error);
    }
  }
);

export const doctorDepartmentRoles = createAsyncThunk(
  "ipd/doctorDepartmentRoles",
  async () => {
    try {
      let result = {};
      result = await ApiIpdService.doctorDepartmentRoles();
      return result; // NOTE: stays consistent with your existing pattern
    } catch (error) {
      console.log("error: ", error);
      throw Error(error);
    }
  }
);

// ---------- NEW: Wards ----------
export const fetchWards = createAsyncThunk("ipd/fetchWards", async ({ includeAll = true } = {}) => {
  try {
    let result = {};
    result = await ApiIpdService.getWards({ includeAll });
    return result;
  } catch (error) {
    console.log("error: ", error);
    throw Error(error);
  }
});

export const fetchPatientUniqueId = createAsyncThunk(
  "ipd/fetchPatientUniqueId",
  async (data) => {
    try {
      let result = {};
      result = await ApiIpdService.getPatientUniqueId(data);
      return result;
    } catch (error) {
      console.log("error: ", error);
      throw Error(error);
    }
  }
);

export const checkPatientAdmitted = createAsyncThunk(
  "ipd/checkPatientAdmitted",
  async (data) => {
    try {
      let result = {};
      result = await ApiIpdService.checkPatientAdmitted(data);
      return result;
    } catch (error) {
      console.log("error: ", error);
      throw Error(error);
    }
  }
);

export const markPatientAsDischarged = createAsyncThunk(
  "ipd/markPatientAsDischarged",
  async (data, { rejectWithValue }) => {
    try {
      let result = {};
      result = await ApiIpdService.markPatientAsDischarged(data);
      return result;
    } catch (error) {
      console.log("error: ", error);
      // Keep the 409 conflict code (e.g. DISCHARGE_BLOCKED_CLEARANCE_PENDING) so the UI can
      // surface the friendly clearance message instead of a generic failure.
      return rejectWithValue(toIpdError(error));
    }
  }
);

export const editAdmission = createAsyncThunk(
  "ipd/editAdmission",
  async ({ admissionId, data }) => {
    try {
      let result = {};
      result = await ApiIpdService.editAdmission({ admissionId, data });
      return result;
    } catch (error) {
      console.log("error: ", error);
      throw Error(error);
    }
  }
);

export const sendForDischargeApproval = createAsyncThunk(
  "ipd/sendForDischargeApproval",
  async (data, { rejectWithValue }) => {
    try {
      let result = {};
      result = await ApiIpdService.sendForDischargeApproval(data);
      return result;
    } catch (error) {
      console.log("error: ", error);
      return rejectWithValue(toIpdError(error));
    }
  }
);

export const markIntimationDischarge = createAsyncThunk(
  "ipd/markIntimationDischarge",
  async (data, { rejectWithValue }) => {
    try {
      let result = {};
      result = await ApiIpdService.markIntimationDischarge(data);
      if (isSwallowedErrorResponse(result)) {
        return rejectWithValue(toIpdError(result));
      }
      return result;
    } catch (error) {
      console.log("error: ", error);
      // 409 INTIMATION_OWNED_BY_GENX for GENX-2 hospitals (contract v0.5 §4b).
      return rejectWithValue(toIpdError(error));
    }
  }
);

/**
 * MAHE v2 (contract v0.5 §2.1) — the doctor's "Initiate Discharge" / fit-for-discharge action.
 * One action, one click: records the clinical decision and notifies GenX to start nursing
 * discharge planning. Does not move the Discharge Queue (that is GenX's §3.1 callback).
 */
/**
 * The global axios interceptor RESOLVES 400/403 responses (returns `error.response` instead
 * of rejecting), so an authorization failure like initiate-discharge's 403
 * "not_admission_doctor" arrives here as a FULFILLED value shaped {status, data} — which
 * used to surface a success toast. Detect that shape and reject with the real reason.
 */
const isSwallowedErrorResponse = (result) =>
  result && typeof result.status === "number" && result.status >= 400;

export const initiateDischarge = createAsyncThunk(
  "ipd/initiateDischarge",
  async (data, { rejectWithValue }) => {
    try {
      const result = await ApiIpdService.initiateDischarge(data);
      if (isSwallowedErrorResponse(result)) {
        return rejectWithValue(toIpdError(result));
      }
      return result;
    } catch (error) {
      console.log("error: ", error);
      return rejectWithValue(toIpdError(error));
    }
  }
);

export const updateDischargeDetails = createAsyncThunk(
  "ipd/updateDischargeDetails",
  async (data, { rejectWithValue }) => {
    try {
      const result = await ApiIpdService.updateDischargeDetails(data);
      if (isSwallowedErrorResponse(result)) {
        return rejectWithValue(toIpdError(result));
      }
      return result;
    } catch (error) {
      console.log("error: ", error);
      return rejectWithValue(toIpdError(error));
    }
  }
);

export const voiceRx = createAsyncThunk("ipd/voiceRx", async (data) => {
  try {
    let result = {};
    result = await ApiIpdService.voiceRx(data);
    return result;
  } catch (error) {
    console.log("error: ", error);
    throw Error(error);
  }
});

export const magicPen = createAsyncThunk("ipd/magicPen", async (data) => {
  try {
    let result = {};
    result = await ApiIpdService.magicPen(data);
    return result;
  } catch (error) {
    console.log("error: ", error);
    throw Error(error);
  }
});

export const transferWardBed = createAsyncThunk(
  "ipd/transferWardBed",
  async ({ wardId, roomId, admissionId }) => {
    try {
      let result = {};
      result = await ApiIpdService.transferWardBed({
        wardId,
        roomId,
        admissionId,
      });
      return result;
    } catch (error) {
      console.log("error: ", error);
      throw Error(error);
    }
  }
);

export const transferDepartmentDoctor = createAsyncThunk(
  "ipd/transferDepartmentDoctor",
  async ({ dpId, umId, admissionId }) => {
    try {
      let result = {};
      result = await ApiIpdService.transferDepartmentDoctor({
        dpId,
        umId,
        admissionId,
      });
      return result;
    } catch (error) {
      console.log("error: ", error);
      throw Error(error);
    }
  }
);

export const fetchTransferDepartments = createAsyncThunk(
  "ipd/fetchTransferDepartments",
  async () => {
    try {
      let result = {};
      result = await ApiIpdService.getTransferDepartments();
      return result;
    } catch (error) {
      console.log("error: ", error);
      throw Error(error);
    }
  }
);

export const fetchTransferSpecialities = createAsyncThunk(
  "ipd/fetchTransferSpecialities",
  async ({ departmentId }) => {
    try {
      let result = {};
      result = await ApiIpdService.getTransferSpecialities({ departmentId });
      return { departmentId, data: result };
    } catch (error) {
      console.log("error: ", error);
      throw Error(error);
    }
  }
);

export const fetchTransferEmployees = createAsyncThunk(
  "ipd/fetchTransferEmployees",
  async ({ speciality }) => {
    try {
      let result = {};
      result = await ApiIpdService.getTransferEmployees({ speciality });
      return { speciality, data: result };
    } catch (error) {
      console.log("error: ", error);
      throw Error(error);
    }
  }
);

export const createCrossConsultation = createAsyncThunk(
  "ipd/createCrossConsultation",
  async (payload) => {
    try {
      let result = {};
      result = await ApiIpdService.createCrossConsultation(payload);
      return result;
    } catch (error) {
      console.log("error: ", error);
      throw Error(error);
    }
  }
);

const ipdSlice = createSlice({
  name: "ipd",
  initialState,
  reducers: {
    setPatientDetailsInOldFormat: (state, action) => {
      state.patientDetails = action.payload;
    },
    setCustomization: (state, action) => {
      state.customization = action.payload;
    },
    setDoctorDepartmentRoles: (state, action) => {
      state.doctorDepartmentRoles = action.payload;
    },
    // optional: setter for wards if you need it elsewhere
    setWards: (state, action) => {
      state.wards = action.payload;
    },
    clearPatientsSearch: (state) => {
      state.patientsSearch = { loading: false, list: [], error: null };
    },
    storePatientDetails: (state, action) => {
      state.patientDetails = action.payload;
    },
    resetPatientDetails: (state, action) => {
      state.patientDetails = {};
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(getCustomization.pending, (state) => {
        state.loading = true;
      })
      .addCase(getCustomization.fulfilled, (state, action) => {
        state.loading = false;
        state.customization = action.payload;
      })
      .addCase(getCustomization.rejected, (state) => {
        state.loading = false;
      })
      .addCase(updateCustomization.pending, (state) => {
        state.loading = true;
      })
      .addCase(updateCustomization.fulfilled, (state, action) => {
        state.loading = false;
        state.customization = action.payload;
      })
      .addCase(updateCustomization.rejected, (state) => {
        state.loading = false;
      })
      .addCase(fetchSingleTemplate.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchSingleTemplate.fulfilled, (state, action) => {
        state.loading = false;
        state.singleTemplate = action.payload;
      })
      .addCase(fetchSingleTemplate.rejected, (state) => {
        state.loading = false;
        state.singleTemplate = null;
      })
      .addCase(doctorDepartmentRoles.pending, (state) => {
        state.loading = true;
      })
      .addCase(doctorDepartmentRoles.fulfilled, (state, action) => {
        state.loading = false;
        state.doctorDepartmentRoles = action.payload;
      })
      .addCase(doctorDepartmentRoles.rejected, (state) => {
        state.loading = false;
        state.doctorDepartmentRoles = null;
      })
      .addCase(fetchWards.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchWards.fulfilled, (state, action) => {
        state.loading = false;
        state.wards = action.payload;
      })
      .addCase(fetchWards.rejected, (state) => {
        state.loading = false;
        state.wards = null;
      })
      .addCase(markPatientAsDischarged.pending, (state) => {
        state.loading = true;
      })
      .addCase(markPatientAsDischarged.fulfilled, (state, action) => {
        state.loading = false;
      })
      .addCase(markPatientAsDischarged.rejected, (state) => {
        state.loading = false;
      })
      .addCase(markIntimationDischarge.pending, (state) => {
        state.loading = true;
      })
      .addCase(markIntimationDischarge.fulfilled, (state) => {
        state.loading = false;
      })
      .addCase(markIntimationDischarge.rejected, (state) => {
        state.loading = false;
      })
      .addCase(voiceRx.pending, (state) => {
        state.loading = true;
      })
      .addCase(voiceRx.fulfilled, (state, action) => {
        state.loading = false;
      })
      .addCase(voiceRx.rejected, (state) => {
        state.loading = false;
      })
      .addCase(magicPen.pending, (state) => {
        state.loading = true;
      })
      .addCase(magicPen.fulfilled, (state, action) => {
        state.loading = false;
      })
      .addCase(magicPen.rejected, (state) => {
        state.loading = false;
      })
      .addCase(transferWardBed.pending, (state) => {
        state.loading = true;
      })
      .addCase(transferWardBed.fulfilled, (state) => {
        state.loading = false;
      })
      .addCase(transferWardBed.rejected, (state) => {
        state.loading = false;
      })
      .addCase(transferDepartmentDoctor.pending, (state) => {
        state.loading = true;
      })
      .addCase(transferDepartmentDoctor.fulfilled, (state) => {
        state.loading = false;
      })
      .addCase(transferDepartmentDoctor.rejected, (state) => {
        state.loading = false;
      })
      .addCase(fetchTransferDepartments.pending, (state) => {
        state.transferMasters.loadingDepartments = true;
      })
      .addCase(fetchTransferDepartments.fulfilled, (state, action) => {
        state.transferMasters.loadingDepartments = false;
        state.transferMasters.departments = action.payload;
      })
      .addCase(fetchTransferDepartments.rejected, (state) => {
        state.transferMasters.loadingDepartments = false;
        state.transferMasters.departments = [];
      })
      .addCase(fetchTransferSpecialities.pending, (state) => {
        state.transferMasters.loadingSpecialities = true;
      })
      .addCase(fetchTransferSpecialities.fulfilled, (state, action) => {
        const { departmentId, data } = action.payload || {};
        state.transferMasters.loadingSpecialities = false;
        if (departmentId) {
          state.transferMasters.specialitiesByDepartment[departmentId] = data;
        }
      })
      .addCase(fetchTransferSpecialities.rejected, (state) => {
        state.transferMasters.loadingSpecialities = false;
      })
      .addCase(fetchTransferEmployees.pending, (state) => {
        state.transferMasters.loadingEmployees = true;
      })
      .addCase(fetchTransferEmployees.fulfilled, (state, action) => {
        const { speciality, data } = action.payload || {};
        state.transferMasters.loadingEmployees = false;
        if (speciality) {
          state.transferMasters.employeesBySpeciality[speciality] = data;
        }
      })
      .addCase(fetchTransferEmployees.rejected, (state) => {
        state.transferMasters.loadingEmployees = false;
      })
      .addCase(createCrossConsultation.pending, (state) => {
        state.loading = true;
      })
      .addCase(createCrossConsultation.fulfilled, (state) => {
        state.loading = false;
      })
      .addCase(createCrossConsultation.rejected, (state) => {
        state.loading = false;
      });
  },
});

export const {
  setPatientDetailsInOldFormat,
  setCustomization,
  setDoctorDepartmentRoles,
  setWards,
  clearPatientsSearch,
  resetPatientDetails,
  storePatientDetails,
} = ipdSlice.actions;

export default ipdSlice.reducer;
