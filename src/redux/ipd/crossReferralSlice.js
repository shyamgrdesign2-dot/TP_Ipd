import { createAsyncThunk, createSlice, current } from "@reduxjs/toolkit";
import ApiCrossReferral from "../../api/services/ipd/ApiCrossReferral";

/** Always keep the list as an array (API / update payloads may return one object). */
const asCrossReferralList = (payload) => {
  if (Array.isArray(payload)) return payload;
  if (payload && typeof payload === "object" && (payload._id || payload.id)) {
    return [payload];
  }
  return [];
};

export const initialState = {
  crossReferralData: [],
  loading: false,
  currentCrossReferralId: null, //"68d26742d5f86080a3a6383a",
  currentCrossReferralFilledByDetails: null,
  crossReferralFormDetails: {
    referralInformation: {
      referringDepartment: "",
      referringTo: null,
      referralDate: "",
      reasonForReferral: [
        {
          type: "paragraph",
          children: [{ text: "" }],
        },
      ],
      relativesInformed: {
        informedByDoctor: null,
        informedTo: "",
        informedOnDate: "",
        informedOnTime: "",
      },
    },
    consultantNotesData: [],
  },
  selectedConsultantNoteId: 0,
};

export const getCrossReferralData = createAsyncThunk(
  "crossReferral/getCrossReferralData",
  async (data, { rejectWithValue }) => {
    try {
      let result = {};
      result = await ApiCrossReferral.getCrossReferral(data);
      if (Array.isArray(result)) {
        return result;
      } else {
        throw Error(result.error);
      }
    } catch (error) {
      console.log("error: ", error);
      return rejectWithValue({
        visible: false,
        message: error.response?.data?.message || error.message,
      });
    }
  }
);
export const addCrossReferralData = createAsyncThunk(
  "crossReferral/addCrossReferralData",
  async (data) => {
    try {
      let result = {};
      result = await ApiCrossReferral.addCrossReferral(data);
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
export const updateCrossReferralData = createAsyncThunk(
  "crossReferral/updateCrossReferralData",
  async (data) => {
    let result = {};
    result = await ApiCrossReferral.updateCrossReferral(data);
    if (
      result.message === "cross referral created successfully." ||
      result.message === "cross referral updated successfully."
    ) {
      return result.data;
    } else {
      return result.data;
    }
  }
);

export const cancelCrossReferralData = createAsyncThunk(
  "crossReferral/cancelCrossReferralData",
  async (data, { rejectWithValue }) => {
    try {
      let result = {};
      result = await ApiCrossReferral.cancelCrossReferral(data);
      if (result.message === "cancel cross referral updated successfully.") {
        return result.data;
      } else {
        return result.data;
      }
    } catch (error) {
      console.log("error: ", error);
      return rejectWithValue({
        visible: false,
        message: error.response?.data?.message || error.message,
      });
    }
  }
);

const crossReferralSlice = createSlice({
  name: "crossReferral",
  initialState,
  reducers: {
    setCrossReferralData: (state, action) => {
      state.crossReferralData = asCrossReferralList(action.payload);
    },
    setCrossReferralFormDetails: (state, action) => {
      state.crossReferralFormDetails = action.payload || {};
    },
    setCrossReferralInformationDetails: (state, action) => {
      state.crossReferralFormDetails.referralInformation = action.payload || {};
    },
    setCrossReferralConsultantNoteDetails: (state, action) => {
      if (!state.crossReferralFormDetails.consultantNotesData) {
        state.crossReferralFormDetails.consultantNotesData = [];
      }

      while (
        state.crossReferralFormDetails.consultantNotesData.length <=
        state.selectedConsultantNoteId
      ) {
        state.crossReferralFormDetails.consultantNotesData.push({});
      }

      state.crossReferralFormDetails.consultantNotesData[
        state.selectedConsultantNoteId
      ] = {
        ...state.crossReferralFormDetails.consultantNotesData[
          state.selectedConsultantNoteId
        ],
        ...(action.payload || {}),
      };
    },
    setCurrentCrossReferralFilledByDetails: (state, action) => {
      state.currentCrossReferralFilledByDetails = action.payload || null;
    },
    setSingleCrossReferralData: (state, action) => {
      const crossReferralArray = Array.isArray(state.crossReferralData)
        ? state.crossReferralData
        : [];
      const { _id } = action.payload;
      const foundCrossReferral = crossReferralArray.find(
        (referral) => referral._id === _id
      );

      if (foundCrossReferral) {
        state.currentCrossReferralFilledByDetails = {
          ...foundCrossReferral.filledByDetails,
          ...foundCrossReferral,
        };
      }

      const selectedCrossReferral = crossReferralArray.find(
        (referral) => referral._id === _id
      )?.crossReferral;

      if (!selectedCrossReferral) {
        console.warn(`Cross Referral with _id ${_id} not found`);
        return;
      }
      if (selectedCrossReferral.referralInformation) {
        const consultantNotesData = selectedCrossReferral.consultantNotes || [];
        state.crossReferralFormDetails = {
          ...selectedCrossReferral,
          consultantNotesData: consultantNotesData,
        };
      }
    },
    setCurrentCrossReferralId: (state, action) => {
      state.currentCrossReferralId = action.payload || null;
    },
    setSelectedConsultantNoteId: (state, action) => {
      state.selectedConsultantNoteId = action.payload || 0;
    },
    resetCrossReferralForm: (state) => {
      state.crossReferralFormDetails = {
        referralInformation: {
          referringDepartment: "",
          referringTo: null,
          referralDate: "",
          reasonForReferral: [
            {
              type: "paragraph",
              children: [{ text: "" }],
            },
          ],
          relativesInformed: {
            informedByDoctor: null,
            informedTo: "",
            informedOnDate: "",
            informedOnTime: "",
          },
        },
        consultantNotesData: [],
      };
      state.currentCrossReferralId = null;
      state.selectedConsultantNoteId = 0;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(getCrossReferralData.pending, (state) => {
        state.loading = true;
      })
      .addCase(getCrossReferralData.fulfilled, (state, action) => {
        state.loading = false;
        state.crossReferralData = asCrossReferralList(action.payload);
      })
      .addCase(getCrossReferralData.rejected, (state) => {
        state.crossReferralData = [];
        state.loading = false;
      })
      .addCase(addCrossReferralData.pending, (state) => {
        state.loading = true;
      })
      .addCase(addCrossReferralData.fulfilled, (state, action) => {
        state.loading = false;
        state.crossReferralData = asCrossReferralList(action.payload);
      })
      .addCase(addCrossReferralData.rejected, (state) => {
        state.crossReferralData = [];
        state.loading = false;
      })
      .addCase(updateCrossReferralData.pending, (state) => {
        state.loading = true;
      })
      .addCase(updateCrossReferralData.fulfilled, (state, action) => {
        state.loading = false;
        // Update may return one row or a full list — keep Redux as an array.
        const next = asCrossReferralList(action.payload);
        if (next.length === 1 && Array.isArray(state.crossReferralData)) {
          const updated = next[0];
          const id = String(updated._id || updated.id || "");
          const idx = state.crossReferralData.findIndex(
            (row) => String(row._id || row.id) === id
          );
          if (idx >= 0) {
            state.crossReferralData[idx] = updated;
          } else {
            state.crossReferralData = [...state.crossReferralData, updated];
          }
        } else {
          state.crossReferralData = next;
        }
      })
      .addCase(updateCrossReferralData.rejected, (state) => {
        state.crossReferralData = [];
        state.loading = false;
      })
      .addCase(cancelCrossReferralData.pending, (state) => {
        state.loading = true;
      })
      .addCase(cancelCrossReferralData.fulfilled, (state, action) => {
        state.loading = false;
        // state.crossReferralData = action.payload;
      })
      .addCase(cancelCrossReferralData.rejected, (state, action) => {
        state.loading = false;
      });
  },
});

export const {
  setCrossReferralData,
  setCrossReferralFormDetails,
  setCrossReferralInformationDetails,
  setCrossReferralConsultantNoteDetails,
  setCurrentCrossReferralFilledByDetails,
  setSingleCrossReferralData,
  setCurrentCrossReferralId,
  resetCrossReferralForm,
  setSelectedConsultantNoteId,
} = crossReferralSlice.actions;
export default crossReferralSlice.reducer;
