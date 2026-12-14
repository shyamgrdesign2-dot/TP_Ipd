import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import ApiResearchDashboard from "../../api/services/ipd/ApiResearchDashboard";
import { toIpdError } from "../../api/services/ipd/ipdApiClient";

export const markForResearch = createAsyncThunk(
  "researchDashboard/mark",
  async (data, { rejectWithValue }) => {
    try {
      return await ApiResearchDashboard.markForResearch(data);
    } catch (error) {
      return rejectWithValue(toIpdError(error));
    }
  }
);

const researchDashboardSlice = createSlice({
  name: "researchDashboard",
  initialState: {},
  reducers: {},
});

export default researchDashboardSlice.reducer;
