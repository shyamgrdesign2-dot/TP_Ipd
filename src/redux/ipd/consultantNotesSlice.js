import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import ApiConsultantNotes from "../../api/services/ipd/ApiConsultantNotes";
import ApiOrderManagement from "../../api/services/ApiOrderManagement";
import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
import {
  isGenxIntegratedIpdHospital,
  mapCurrentMedicationToPrescription,
} from "../../utils/utils";
import { showZydusMedicineFrequency } from "../doctorsSlice";
dayjs.extend(customParseFormat);

const initialState = {
  consultantNotes: [],
  filteredConsultantNotes: [],
  clinicalAssessmentPlan: [],
  vitals: {},
  physicalExaminationBasicData: {},
  fluidBalance: {},
  examination: {},
  medication: [],
  labInvestigation: [],
  additionalRemarks: [],
  currentConsultantNote: null,
  loading: false,
  isUpdating: false,
  error: null,
  success: false,
};

const generateObjectIdLike = () => {
  const timestampHex = Math.floor(Date.now() / 1000)
    .toString(16)
    .padStart(8, "0")
    .slice(-8);
  const randomHex = Array.from({ length: 16 }, () =>
    Math.floor(Math.random() * 16).toString(16)
  ).join("");

  return `${timestampHex}${randomHex}`;
};

const getMedicationFrequencyId = (medication = {}) => {
  const frequencyId =
    medication?.genx_frequency_id ||
    medication?.tmm_freq_type ||
    medication?.frequencyId;
  return frequencyId && String(frequencyId) !== "0" ? frequencyId : "";
};

const normalizeMedicationRow = (medication = {}, frequencyTitleById = {}) => {
  const itemId =
    medication?.genx_item_id || medication?.tmm_id || medication?.itemId;
  const medicineName =
    medication?.tmm_medicine_name ||
    medication?.genx_item_name ||
    medication?.name ||
    "";
  const genericName =
    medication?.tmm_generic ||
    medication?.genx_generic_profile?.genericName ||
    medication?.unitPerDose ||
    "";
  const frequencyId = getMedicationFrequencyId(medication);
  const isGenxMedicine = medication?.is_genx_medicine ?? Boolean(itemId);
  // GenX rows only carry frequencyId; resolve its label from the GenX master.
  const genxFrequencyFields =
    isGenxMedicine && frequencyId
      ? {
          tmm_freq_type_name:
            frequencyTitleById[String(frequencyId)] ||
            medication?.frequencyName ||
            medication?.tmm_freq_type_name ||
            "",
          tmf_block: 1,
          tmf_block_val: frequencyId,
        }
      : {};
  const duration =
    medication?.tmm_days_duration_type || medication?.duration || "";
  const notes = medication?.tmm_remarks || medication?.notes || "";

  return {
    ...medication,
    is_genx_medicine: isGenxMedicine,
    genx_item_id: medication?.genx_item_id || itemId,
    genx_item_name: medication?.genx_item_name || medicineName,
    tmm_id: medication?.tmm_id || itemId || 0,
    tmm_medicine_name: medicineName,
    tmm_generic: genericName,
    tmm_freq_type: frequencyId || 0,
    ...genxFrequencyFields,
    genx_frequency_id: frequencyId || "",
    tmm_days_duration_type: duration,
    tmm_remarks: notes,
    itemId: itemId ? String(itemId) : "",
    frequencyId: frequencyId ? String(frequencyId) : "",
    duration,
    notes,
  };
};

const normalizeLabInvestigationRow = (investigation = {}) => {
  const serviceId =
    investigation?.genx_service_master_id ||
    investigation?.serviceId ||
    investigation?.serviceMasterId ||
    investigation?.service_master_id;
  const serviceName =
    investigation?.name ||
    investigation?.genx_service_name ||
    investigation?.investigation_name ||
    "";
  const serviceCode =
    investigation?.service_code || investigation?.genx_service_code || "";
  const notes = investigation?.notes || investigation?.note || "";

  return {
    ...investigation,
    name: serviceName,
    investigation_name: investigation?.investigation_name || serviceName,
    notes,
    note: investigation?.note || notes,
    service_code: serviceCode,
    genx_service_master_id: investigation?.genx_service_master_id || serviceId,
    genx_service_code: investigation?.genx_service_code || serviceCode,
    genx_service_name: investigation?.genx_service_name || serviceName,
    is_genx_investigation:
      investigation?.is_genx_investigation ?? Boolean(serviceId),
    serviceId: investigation?.serviceId || (serviceId ? String(serviceId) : ""),
  };
};

const isMeaningfulLabInvestigationRow = (investigation = {}) =>
  [
    investigation?.investigation_name,
    investigation?.name,
    investigation?.genx_service_name,
    investigation?.service_code,
    investigation?.genx_service_code,
    investigation?.genx_service_master_id,
    investigation?.serviceId,
    investigation?.note,
    investigation?.notes,
  ].some((value) => String(value || "").trim());

const normalizeConsultantNote = (note = {}, frequencyTitleById = {}) => {
  const consultationNotes = note?.consultationNotes || {};
  const hasServerId = Boolean(note?._id);
  const savedMedication =
    [consultationNotes?.medication, consultationNotes?.medications].find(
      (items) => Array.isArray(items) && items.length > 0
    ) || null;
  const medication = (
    savedMedication ||
    mapCurrentMedicationToPrescription(
      consultationNotes?.currentMedication ||
        consultationNotes?.currentMedications ||
        []
    )
  ).map((row) => normalizeMedicationRow(row, frequencyTitleById));
  const labInvestigation = Array.isArray(consultationNotes?.labInvestigation)
    ? consultationNotes.labInvestigation
        .map(normalizeLabInvestigationRow)
        .filter(isMeaningfulLabInvestigationRow)
    : [];

  return {
    ...note,
    _id: hasServerId ? note._id : generateObjectIdLike(),
    isGeneratedConsultantNoteId: !hasServerId,
    updates: Array.isArray(note?.updates) ? note.updates : [],
    consultationNotes: {
      clinicalAssessmentPlan: [],
      vitals: {},
      currentMedication: [],
      examination: {},
      fluidBalance: {},
      additionalRemarks: [],
      customModules: [],
      ...consultationNotes,
      medication,
      labInvestigation,
    },
  };
};

// GenX frequency master is static per session; share one request across fetches.
let genxFrequencyTitlesPromise = null;

const getGenxFrequencyTitleById = (dispatch) => {
  if (!genxFrequencyTitlesPromise) {
    genxFrequencyTitlesPromise = dispatch(showZydusMedicineFrequency())
      .unwrap()
      .then((list) =>
        (Array.isArray(list) ? list : []).reduce((titles, frequency) => {
          const id = frequency?.genx_frequency_id ?? frequency?.tmf_id;
          if (id !== undefined && id !== null && frequency?.tmf_title) {
            titles[String(id)] = frequency.tmf_title;
          }
          return titles;
        }, {})
      )
      .catch((error) => {
        genxFrequencyTitlesPromise = null;
        console.error("Failed to load GenX frequency master:", error);
        return {};
      });
  }
  return genxFrequencyTitlesPromise;
};

const hasMedicationFrequencyId = (note = {}) => {
  const consultationNotes = note?.consultationNotes || {};
  return [
    consultationNotes?.medication,
    consultationNotes?.medications,
    consultationNotes?.currentMedication,
    consultationNotes?.currentMedications,
  ].some(
    (items) =>
      Array.isArray(items) &&
      items.some((item) => Boolean(getMedicationFrequencyId(item)))
  );
};

// Async thunks
export const getConsultantNotes = createAsyncThunk(
  "consultantNotes/getConsultantNotes",
  async (data, { dispatch, rejectWithValue }) => {
    try {
      const result = await ApiConsultantNotes.getConsultantNotes(data);
      const rawNotes = Array.isArray(result) ? result : [];
      let notes = rawNotes;
      if (isGenxIntegratedIpdHospital()) {
        const frequencyTitleById = rawNotes.some(hasMedicationFrequencyId)
          ? await getGenxFrequencyTitleById(dispatch)
          : {};
        notes = rawNotes.map((note) =>
          normalizeConsultantNote(note, frequencyTitleById)
        );
      }
      const isFiltered = !!data.filterStartDate || !!data.filterEndDate;
      return { notes, isFiltered };
    } catch (error) {
      console.log("Error fetching consultant notes: ", error);
      return rejectWithValue(
        error.message || "Failed to fetch consultant notes"
      );
    }
  }
);

export const updateConsultantNotes = createAsyncThunk(
  "consultantNotes/updateConsultantNotes",
  async (data, { rejectWithValue }) => {
    try {
      const result = await ApiConsultantNotes.updateConsultantNotes(data);
      return { result, data, _id: data?._id };
    } catch (error) {
      console.log("Error updating consultant notes: ", error);
      return rejectWithValue(
        error.message || "Failed to update consultant notes"
      );
    }
  }
);

export const placeZydusIpdOrderMedicineAndInvestigation = createAsyncThunk(
  "consultantNotes/placeZydusIpdOrderMedicineAndInvestigation",
  async (
    {
      patientId,
      admissionId,
      consultationId,
      type,
      isCreated,
      medication,
      labInvestigation,
    },
    { rejectWithValue }
  ) => {
    try {
      const result =
        await ApiOrderManagement.genx2CpoeOrders({
          patientId,
          admissionId,
          consultationId,
          type,
          isCreated,
          medication,
          labInvestigation,
        });
      return result;
    } catch (error) {
      console.log("Error placing Zydus IPD order: ", error);
      return rejectWithValue(
        error?.response?.data?.message ||
          "Failed to sync medicine and investigation orders"
      );
    }
  }
);

const consultantNotesSlice = createSlice({
  name: "consultantNotes",
  initialState,
  reducers: {
    setCurrentConsultantNote: (state, action) => {
      state.currentConsultantNote = action.payload;
    },
    clearConsultantNotes: (state) => {
      state.consultantNotes = [];
      state.filteredConsultantNotes = [];
      state.currentConsultantNote = null;
      state.error = null;
      state.success = false;
    },
    clearFilteredConsultantNotes: (state) => {
      state.filteredConsultantNotes = [];
    },
    setPhysicalExaminationBasicData: (state, action) => {
      state.physicalExaminationBasicData = action.payload;
    },
    updateConsultantNoteInList: (state, action) => {
      const { _id, updatedData } = action.payload;
      const index = state.consultantNotes.findIndex((note) => note._id === _id);
      if (index !== -1) {
        state.consultantNotes[index] = {
          ...state.consultantNotes[index],
          consultationNotes: updatedData,
          updatedAt: new Date().toISOString(),
        };
      }
    },
    setClinicalAssessmentPlan: (state, action) => {
      state.clinicalAssessmentPlan = action.payload;
    },
    setVitals: (state, action) => {
      state.vitals = action.payload;
    },
    setFluidBalance: (state, action) => {
      state.fluidBalance = action.payload;
    },
    setExamination: (state, action) => {
      state.examination = action.payload;
    },
    setMedication: (state, action) => {
      state.medication = action.payload;
    },
    setLabInvestigation: (state, action) => {
      state.labInvestigation = action.payload;
    },
    setAdditionalRemarks: (state, action) => {
      state.additionalRemarks = action.payload;
    },
    resetConsultantNotes: (state) => {
      state.clinicalAssessmentPlan = [];
      state.vitals = {};
      state.physicalExaminationBasicData = {};
      state.medication = [];
      state.fluidBalance = {};
      state.examination = {};
      state.labInvestigation = [];
      state.additionalRemarks = [];
      state.currentConsultantNote = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // Get consultant notes
      .addCase(getConsultantNotes.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(getConsultantNotes.fulfilled, (state, action) => {
        state.loading = false;

        const payload = action.payload;
        const isFiltered = payload?.isFiltered || false;
        const notes = Array.isArray(payload?.notes)
          ? payload.notes
          : Array.isArray(payload)
          ? payload
          : [];
        const sorted = [...notes].sort((a, b) => {
          const ad = a?.consultationNotes || {};
          const bd = b?.consultationNotes || {};
          const aDT = dayjs(
            `${ad.date || ""} ${ad.time || ""}`.trim(),
            "YYYY-MM-DD HH:mm:ss",
            true
          );
          const bDT = dayjs(
            `${bd.date || ""} ${bd.time || ""}`.trim(),
            "YYYY-MM-DD HH:mm:ss",
            true
          );

          if (aDT.isValid() && bDT.isValid()) {
            return bDT.valueOf() - aDT.valueOf();
          }

          const aCreated = dayjs(a?.createdAt);
          const bCreated = dayjs(b?.createdAt);
          return bCreated.valueOf() - aCreated.valueOf(); // descending
        });

        if (isFiltered) {
          state.filteredConsultantNotes = sorted;
        } else {
          state.consultantNotes = sorted;
          state.filteredConsultantNotes = [];
        }
        state.error = null;
      })
      .addCase(getConsultantNotes.rejected, (state, action) => {
        state.loading = false;
        state.consultantNotes = [];
        state.filteredConsultantNotes = [];
        state.error = action.payload;
      })
      // Update consultant notes
      .addCase(updateConsultantNotes.pending, (state) => {
        state.isUpdating = true;
        state.error = null;
        state.success = false;
      })
      .addCase(updateConsultantNotes.fulfilled, (state, action) => {
        state.success = true;
        state.isUpdating = false;
        state.error = null;

        // Update the specific note in the list
        const { _id, data } = action.payload;
        const index = state.consultantNotes.findIndex(
          (note) => note._id === _id
        );
        if (index !== -1) {
          state.consultantNotes[index] = {
            ...state.consultantNotes[index],
            consultationNotes: data,
            updatedAt: new Date().toISOString(),
          };
        }
      })
      .addCase(updateConsultantNotes.rejected, (state, action) => {
        state.isUpdating = false;
        state.success = false;
        state.error = action.payload;
      });
  },
});

export const {
  setCurrentConsultantNote,
  clearConsultantNotes,
  clearFilteredConsultantNotes,
  setPhysicalExaminationBasicData,
  updateConsultantNoteInList,
  setClinicalAssessmentPlan,
  setVitals,
  setMedication,
  setLabInvestigation,
  setAdditionalRemarks,
  resetConsultantNotes,
  setFluidBalance,
  setExamination,
} = consultantNotesSlice.actions;

export default consultantNotesSlice.reducer;
