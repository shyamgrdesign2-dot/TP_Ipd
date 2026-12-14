import React, {
  useState,
  useCallback,
  useEffect,
  useMemo,
  useRef,
} from "react";
import moment from "moment";
import { Row } from "react-bootstrap";
import { useNavigate, useLocation } from "react-router-dom";
import SubHeader from "./components/SubHeader";
import FilterControls from "./components/FilterControls";
import PatientsTable from "./components/PatientsTable";
import { useDebounce } from "./hooks/useDebounce";
import { filterPatients, resolveSearchTerm } from "./patientListFilters";
import { useInfiniteScroll } from "./hooks/useInfiniteScroll";
import { usePatientsData } from "./hooks/usePatientsData";
import { useFiltersData } from "./hooks/useFiltersData";
import {
  loadIPDFilters,
  saveIPDFilters,
  clearIPDFilters,
} from "../../../utils/localStorage";
import "./InPatients.scss";
import { fetchPatientUniqueId } from "../../../redux/ipd/ipdSlice";
import { useDispatch } from "react-redux";
import {
  getIpdShowOnlyDoctorIds,
  shouldShowOnlyCurrentDoctorInIpd,
  trackMoEngageEvent,
} from "../../../utils/utils";

const dateFormat = "YYYY-MM-DD";
const showDateFormat = "DD-MM-YYYY";

function ApproveToDischargePatients() {
  const navigate = useNavigate();
  const location = useLocation();

  // Initialize state from session storage
  const initializeFiltersFromSession = () => {
    const savedFilters = loadIPDFilters();
    if (savedFilters) {
      return {
        dateStatus: savedFilters.dateStatus || null,
        dateRange: savedFilters.dateRange || null,
        inputSearchQuery: savedFilters.inputSearchQuery || "",
        selectedDoctors: savedFilters.selectedDoctors || [],
        selectedWards: savedFilters.selectedWards || [],
      };
    }
    return {
      dateStatus: null,
      dateRange: null,
      inputSearchQuery: "",
      selectedDoctors: [],
      selectedWards: [],
    };
  };

  const initialFilters = initializeFiltersFromSession();

  // Local state
  const [dateStatus, setDateStatus] = useState(initialFilters.dateStatus);
  const [dateRange, setDateRange] = useState(initialFilters.dateRange);
  const [pickerModal, setPickerModal] = useState(false);
  const [inputSearchQuery, setInputSearchQuery] = useState(
    initialFilters.inputSearchQuery
  );
  const [selectedDoctors, setSelectedDoctors] = useState(
    initialFilters.selectedDoctors
  );
  const [selectedWards, setSelectedWards] = useState(
    initialFilters.selectedWards
  );
  const [filterResetKey, setFilterResetKey] = useState(0);
  const lastFetchParamsRef = useRef(null);
  const shouldRestrictDoctorFilter = useMemo(
    () => shouldShowOnlyCurrentDoctorInIpd(),
    []
  );
  const showOnlyDoctorIds = useMemo(() => getIpdShowOnlyDoctorIds(), []);
  const showDoctorFilter = !shouldRestrictDoctorFilter;
  const showOnlyDoctorIdsFilter = showOnlyDoctorIds.join(",");

  // const [stateValue, funcToUpdateState] = useState(initialState)

  // Function to save current filter state to session storage
  const saveFiltersToSession = useCallback(() => {
    const currentFilters = {
      dateStatus,
      dateRange,
      inputSearchQuery,
      selectedDoctors: showDoctorFilter ? selectedDoctors : [],
      selectedWards,
    };

    // Only save if there are active filters
    const hasActiveFilters =
      dateStatus !== null ||
      dateRange !== null ||
      inputSearchQuery !== "" ||
      (showDoctorFilter && selectedDoctors.length > 0) ||
      selectedWards.length > 0;

    if (hasActiveFilters) {
      saveIPDFilters(currentFilters);
    } else {
      clearIPDFilters();
    }
  }, [
    dateStatus,
    dateRange,
    inputSearchQuery,
    selectedDoctors,
    selectedWards,
    showDoctorFilter,
  ]);

  // Custom hooks
  const debouncedSearchQuery = useDebounce(inputSearchQuery, 500);
  const {
    patientsData,
    patientsLoading,
    patientsError,
    hasMore,
    billingByAdmissionId,
    billDataByAdmissionId,
    billingLoading,
    filterParams,
    loadingMore,
    fetchData,
    resetData,
    loadMore,
    updateFilters,
  } = usePatientsData();

  const { doctors, wards } = useFiltersData();
  const dispatch = useDispatch();

  const { lastElementRef } = useInfiniteScroll({
    hasMore,
    isLoading: patientsLoading || loadingMore,
    onLoadMore: loadMore,
  });

  // Memoize doctor IDs to prevent infinite loops
  const allDoctorIds = useMemo(() => {
    return doctors.map((doctor) => doctor.id).join(",");
  }, [doctors]);

  
  useEffect(() => {
    const patientData = location.state?.patientDetails || null;
    trackMoEngageEvent("IPD_ApproveToDischargePatients_Mounted", {
      selected_doctor_ids: selectedDoctors,
      selected_doctors_count: selectedDoctors.length,
      selected_wards: selectedWards,
      date_range: dateRange,
      date_status: dateStatus,
    }, patientData);
  }, []);

  useEffect(() => {
    saveFiltersToSession();
  }, [saveFiltersToSession]);

  useEffect(() => {
    if (!showDoctorFilter && selectedDoctors.length > 0) {
      setSelectedDoctors([]);
    }
  }, [showDoctorFilter, selectedDoctors.length]);

  // Search, ward and date are applied client-side (see dischargeQueueData), so
  // they are deliberately not sent to the API. Only the doctor scope is,
  // because it also carries the caller's visibility permission.
  const fetchParams = useMemo(
    () => ({
      ...filterParams,
      page: 1,
      limit: 100,
      search: "",
      startDate: "",
      endDate: "",
      doctorIdsFilter:
        !showDoctorFilter
          ? showOnlyDoctorIdsFilter
          : selectedDoctors.length > 0
          ? selectedDoctors.join(",")
          : allDoctorIds,
      ward: "",
      isDischarged: false,
      sentForApproval: true,
    }),
    [
      filterParams,
      selectedDoctors,
      allDoctorIds,
      showOnlyDoctorIdsFilter,
      showDoctorFilter,
    ]
  );

  useEffect(() => {
    if (loadingMore || patientsLoading) return;

    // Check if parameters have actually changed
    const paramsString = JSON.stringify(fetchParams);
    if (lastFetchParamsRef.current === paramsString) return;

    lastFetchParamsRef.current = paramsString;
    fetchData(fetchParams);
  }, [fetchParams, fetchData, loadingMore, patientsLoading]);


  // Event handlers
  const onSearch = useCallback((query) => {
    setInputSearchQuery(query);
  }, []);

  const onViewDetails = useCallback(
    (patientData) => {
      const patient_data = {
        pm_contact_no: patientData?.details?.contact,
        pm_gender: patientData?.details?.gender,
        patient_unique_id: patientData?.details?.id,
      };
      dispatch(fetchPatientUniqueId({ mrno: patientData?.mrno })).then(
        (res) => {
          navigate(`/ipd/patient-details`, {
            state: {
              patientDetails: {
                ...patientData,
                ...(res?.payload?.patientUniqueId && {
                  patient_unique_id: res?.payload?.patientUniqueId,
                }),
              },
              patient_data: {
                ...patient_data,
                ...(res?.payload?.patientUniqueId && {
                  patient_unique_id: res?.payload?.patientUniqueId,
                }),
              },
              isEditable: false,
              activeTab: "assessment",
              fromTab: 'dischargeQueue'
            },
          });
        }
      );
    },
    [navigate]
  );

  const handleChange = useCallback(
    (pagination, filters, sorter) => {
      if (sorter && sorter.order) {
        const sortField = sorter.field;
        const sortOrder = sorter.order === "ascend" ? "asc" : "desc";
        updateFilters({ sort: `${sortField}:${sortOrder}` });
      }
    },
    [updateFilters]
  );

  const disabledDate = useCallback((current) => {
    return current && current >= moment().add(1, "days").startOf("day");
  }, []);

  const onRangeChange = useCallback((dates, dateStrings) => {
    if (dates) {
      // Determine date status based on selected dates
      const today = moment().format(dateFormat);
      const startDate = moment(dateStrings[0], showDateFormat).format(
        dateFormat
      );
      const endDate = moment(dateStrings[1], showDateFormat).format(dateFormat);

      let newDateStatus = null;
      if (startDate === today && endDate === today) {
        newDateStatus = 1;
      } else if (
        startDate === moment().add(-1, "d").format(dateFormat) &&
        endDate === today
      ) {
        newDateStatus = 2;
      } else if (
        startDate === moment().add(-7, "d").format(dateFormat) &&
        endDate === today
      ) {
        newDateStatus = 3;
      } else if (
        startDate === moment().add(-1, "M").format(dateFormat) &&
        endDate === today
      ) {
        newDateStatus = 4;
      }

      setDateStatus(newDateStatus);
      setDateRange({
        startDate: startDate,
        endDate: endDate,
      });

      // Track date filter change
      const patientData = location.state?.patientDetails || null;
      trackMoEngageEvent("IPD_ApproveToDischargePatients_Updated", {
        filter_type: "admitted_on_date",
        date_status: newDateStatus,
        start_date: startDate,
        end_date: endDate,
        date_range_days: moment(endDate).diff(moment(startDate), 'days') + 1,
      }, patientData);
    } else {
      setDateStatus(null);
      setDateRange(null);
    }
  }, []);

  const handlePickerModal = useCallback(() => {
    setPickerModal(!pickerModal);
  }, [pickerModal]);

  const handleDateCancel = useCallback(() => {
    setDateStatus(null);
    setDateRange(null);
    setPickerModal(false);
  }, []);

  const handleDoctorFilterChange = useCallback(
    (doctorIds) => {
      setSelectedDoctors(doctorIds);
      
      // Track doctor filter change
      const patientData = location.state?.patientDetails || null;
      trackMoEngageEvent("IPD_ApproveToDischargePatients_Updated", {
        filter_type: "doctor",
        selected_doctor_ids: doctorIds,
        selected_doctors_count: doctorIds.length,
      }, patientData);
    },
    [resetData]
  );

  const handleWardFilterChange = useCallback(
    (wardIds) => {
      setSelectedWards(wardIds);
      
      // Track ward filter change
      const patientData = location.state?.patientDetails || null;
      trackMoEngageEvent("IPD_ApproveToDischargePatients_Updated", {
        filter_type: "ward",
        selected_wards: wardIds,
        selected_wards_count: wardIds.length,
      }, patientData);
    },
    [resetData]
  );

  const handleClearAllFilters = useCallback(() => {
    setSelectedDoctors([]);
    setSelectedWards([]);
    setDateRange(null);
    setDateStatus(null);
    setInputSearchQuery("");
    setFilterResetKey((prev) => prev + 1);
    clearIPDFilters(); // Clear session storage
  }, []);

  // Computed values
  const hasActiveFilters =
    (showDoctorFilter && selectedDoctors.length > 0) ||
    selectedWards.length > 0 ||
    dateRange !== null ||
    inputSearchQuery !== "";

  const dischargeQueueData = useMemo(
    () =>
      filterPatients({
        patients: patientsData,
        search: resolveSearchTerm(inputSearchQuery, debouncedSearchQuery),
        selectedDoctors,
        selectedWards,
        wards,
        dateRange,
      }),
    [
      patientsData,
      inputSearchQuery,
      debouncedSearchQuery,
      selectedDoctors,
      selectedWards,
      wards,
      dateRange,
    ]
  );

  return (
    <>
      <SubHeader headerTitle={"Discharge Queue"} />
      <div className="border rounded-4 appointment-wrap ipd-inpatients-page-wrap dateborder">
        <div className="inpatients-main">
          <Row
            className="justify-content-between align-items-center filters"
          >
            <FilterControls
              searchQuery={inputSearchQuery}
              appliedSearchQuery={resolveSearchTerm(inputSearchQuery, debouncedSearchQuery)}
              onSearchChange={onSearch}
              onSearchClear={() => onSearch("")}
              doctors={doctors}
              wards={wards}
              onDoctorFilterChange={handleDoctorFilterChange}
              onWardFilterChange={handleWardFilterChange}
              selectedDoctors={selectedDoctors}
              selectedWards={selectedWards}
              dateRange={dateRange}
              dateStatus={dateStatus}
              pickerModal={pickerModal}
              onDateRangeChange={onRangeChange}
              onDatePickerToggle={handlePickerModal}
              onDateCancel={handleDateCancel}
              disabledDate={disabledDate}
              filterResetKey={filterResetKey}
              hasActiveFilters={hasActiveFilters}
              onClearAllFilters={handleClearAllFilters}
              showDoctorFilter={showDoctorFilter}
            />
          </Row>

          <PatientsTable
            tableFilters={{ doctors, wards, selectedDoctors, selectedWards, showDoctorFilter, showWardFilter: true, onDoctorFilterChange: handleDoctorFilterChange, onWardFilterChange: handleWardFilterChange }}
            data={dischargeQueueData}
            loading={patientsLoading}
            error={patientsError}
            onChange={handleChange}
            onViewDetails={onViewDetails}
            loadingMore={loadingMore}
            hasMore={hasMore}
            lastElementRef={lastElementRef}
            filterParams={filterParams}
            fetchParams={fetchParams}
            isDischargeQueue={true}
            billingByAdmissionId={billingByAdmissionId}
            billDataByAdmissionId={billDataByAdmissionId}
            billingLoading={billingLoading}
          />
        </div>
      </div>
    </>
  );
}

export default React.memo(ApproveToDischargePatients);
