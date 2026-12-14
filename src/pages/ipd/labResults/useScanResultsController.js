/**
 * useScanResultsController: behaviour of the Scan Results tab of the Lab Results page, shared by
 * the legacy view (ScanResults.jsx) and the v2 view (v2/aux/ScanResultsV2.jsx).
 * Moved VERBATIM from ScanResults.jsx lines 21-122 (git HEAD 69d3d75dc): redux selectors, the
 * scan error toast, the getScanResults read (category, date range, 1500 days, mrno), the GenX
 * hospital gate and the category / date range handlers.
 * Do not edit behaviour here. Presentation lives in the views.
 */
import { message } from "antd";
import { useEffect, useState, useCallback } from "react";
import { useSelector, useDispatch } from "react-redux";
import {
  selectScanResults,
  selectScanLoading,
  selectScanError,
  clearError,
  getScanResults,
} from "../../../redux/ipd/labResultsSlice";
import moment from "moment";
import { useLocation } from "react-router-dom";
import { isGenxIntegratedIpdHospital } from "../../../utils/utils";

export default function useScanResultsController() {
  const dispatch = useDispatch();
  const { state } = useLocation();
  const { patientDetails } = state || {};
  const patientId = patientDetails?.details?.id;
  const { admissionId, mrno } = patientDetails;

  const scanResults = useSelector(selectScanResults);
  const scanLoading = useSelector(selectScanLoading);
  const scanError = useSelector(selectScanError);

  const [selectedDateRange, setSelectedDateRange] = useState(null);
  const [dateStatus, setDateStatus] = useState(null);
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const [activeScanCategory, setActiveScanCategory] = useState("all");

  const scanResultsNoOfDays = 1500;
  const isGenxIntegratedHospital = isGenxIntegratedIpdHospital();

  const categoryOptionHandler = (id) => {
    setActiveScanCategory(id);
  };

  // Handle scan errors
  useEffect(() => {
    if (scanError) {
      message.error(`Error loading scan results: ${scanError}`);
      dispatch(clearError());
    }
  }, [scanError, dispatch]);

  useEffect(() => {
    if (patientId && admissionId) {
      dispatch(
        getScanResults({
          patientId,
          admissionId,
          subCategory: activeScanCategory === "all" ? null : activeScanCategory,
          filterStartDate: selectedDateRange?.startDate,
          filterEndDate: selectedDateRange?.endDate,
          noOfDays: scanResultsNoOfDays,
          mrno,
        })
      );
    }
  }, [
    dispatch,
    patientId,
    admissionId,
    activeScanCategory,
    selectedDateRange,
    mrno,
  ]);

  const onDatePickerToggle = () => {
    setIsDatePickerOpen(!isDatePickerOpen);
  };

  const onDateCancel = () => {
    setDateStatus(null);
    setIsDatePickerOpen(!isDatePickerOpen);
    setSelectedDateRange(null);
  };

  const onDateRangeChange = useCallback((dates, dateStrings) => {
    if (dates) {
      // Determine date status based on selected dates
      const today = moment().format("YYYY-MM-DD");
      const startDate = moment(dateStrings[0], "DD-MM-YYYY").format(
        "YYYY-MM-DD"
      );
      const endDate = moment(dateStrings[1], "DD-MM-YYYY").format("YYYY-MM-DD");

      if (startDate === today && endDate === today) {
        setDateStatus(1);
      } else if (
        startDate === moment().add(-1, "d").format("YYYY-MM-DD") &&
        endDate === today
      ) {
        setDateStatus(2);
      } else if (
        startDate === moment().add(-7, "d").format("YYYY-MM-DD") &&
        endDate === today
      ) {
        setDateStatus(3);
      } else if (
        startDate === moment().add(-1, "M").format("YYYY-MM-DD") &&
        endDate === today
      ) {
        setDateStatus(4);
      } else {
        setDateStatus(null);
      }

      setSelectedDateRange({
        startDate: startDate,
        endDate: endDate,
      });
    } else {
      setDateStatus(null);
      setSelectedDateRange(null);
    }
  }, []);

  return {
    dispatch,
    state,
    patientDetails,
    patientId,
    admissionId,
    mrno,
    scanResults,
    scanLoading,
    scanError,
    selectedDateRange,
    setSelectedDateRange,
    dateStatus,
    setDateStatus,
    isDatePickerOpen,
    setIsDatePickerOpen,
    activeScanCategory,
    setActiveScanCategory,
    scanResultsNoOfDays,
    isGenxIntegratedHospital,
    categoryOptionHandler,
    onDatePickerToggle,
    onDateCancel,
    onDateRangeChange,
  };
}
