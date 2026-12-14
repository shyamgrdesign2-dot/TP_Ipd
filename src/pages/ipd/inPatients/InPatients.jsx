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
import { useInfiniteScroll } from "./hooks/useInfiniteScroll";
import { usePatientsData } from "./hooks/usePatientsData";
import { useFiltersData } from "./hooks/useFiltersData";
import { isDischargedByDischargeInfo } from "./dischargeStatusUtils";
import { filterPatients, resolveSearchTerm } from "./patientListFilters";
import {
  loadIPDFilters,
  saveIPDFilters,
  clearIPDFilters,
} from "../../../utils/localStorage";
import "./InPatients.scss";
import {
  fetchPatientUniqueId,
  resetPatientDetails,
  storePatientDetails,
} from "../../../redux/ipd/ipdSlice";
import { useDispatch } from "react-redux";
import {
  isGenxIntegratedIpdHospital,
  trackMoEngageEvent,
} from "../../../utils/utils";

const dateFormat = "YYYY-MM-DD";
const showDateFormat = "DD-MM-YYYY";

function InPatients() {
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
  const showDoctorFilter = true;
  const showWardFilter = !isGenxIntegratedIpdHospital();

  // const [stateValue, funcToUpdateState] = useState(initialState)

  // Function to save current filter state to session storage
  const saveFiltersToSession = useCallback(() => {
    const currentFilters = {
      dateStatus,
      dateRange,
      inputSearchQuery,
      selectedDoctors: showDoctorFilter ? selectedDoctors : [],
      selectedWards: showWardFilter ? selectedWards : [],
    };

    // Only save if there are active filters
    const hasActiveFilters =
      dateStatus !== null ||
      dateRange !== null ||
      inputSearchQuery !== "" ||
      (showDoctorFilter && selectedDoctors.length > 0) ||
      (showWardFilter && selectedWards.length > 0);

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
    showWardFilter,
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

  const allDoctorIds = useMemo(
    () => doctors.map((doctor) => doctor.id).join(","),
    [doctors]
  );

  useEffect(() => {
    const patientData = location.state?.patientDetails || null;
    trackMoEngageEvent(
      "IPD_InPatients_Mounted",
      {
        selected_doctor_ids: selectedDoctors,
        selected_doctors_count: selectedDoctors.length,
        selected_wards: selectedWards,
        date_range: dateRange,
        date_status: dateStatus,
      },
      patientData
    );
  }, []);

  useEffect(() => {
    saveFiltersToSession();
  }, [saveFiltersToSession]);

  const fetchParams = useMemo(
    () => ({
      ...filterParams,
      page: 1,
      limit: 100,
      search: "",
      startDate: "",
      endDate: "",
      doctorIdsFilter:
        selectedDoctors.length > 0 ? selectedDoctors.join(",") : allDoctorIds,
      ward: "",
      isDischarged: false,
      isIntimateDischarged: false,
    }),
    [filterParams, selectedDoctors, allDoctorIds]
  );

  useEffect(() => {
    if (loadingMore || patientsLoading) return;
    if (!allDoctorIds && selectedDoctors.length === 0) return;

    // Check if parameters have actually changed
    const paramsString = JSON.stringify(fetchParams);
    if (lastFetchParamsRef.current === paramsString) return;

    lastFetchParamsRef.current = paramsString;
    fetchData(fetchParams);
  }, [
    allDoctorIds,
    selectedDoctors.length,
    fetchParams,
    fetchData,
    loadingMore,
    patientsLoading,
  ]);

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
                patient_unique_id:
                  res?.payload?.patientUniqueId || patientData?.details?.id,
              },
              patient_data: {
                ...patient_data,
                patient_unique_id:
                  res?.payload?.patientUniqueId || patientData?.details?.id,
              },
              isEditable: false,
              activeTab: "assessment",
              fromTab: 'inPatients'
            },
          });
          dispatch(resetPatientDetails());
          dispatch(
            storePatientDetails({
              ...patientData,
              ...(res?.payload?.patientUniqueId && {
                patient_unique_id: res?.payload?.patientUniqueId,
              }),
            })
          );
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

  const onRangeChange = useCallback((dates, dateStrings = []) => {
    if (dates) {
      // Determine date status based on selected dates
      const today = moment().format(dateFormat);
      const startMoment = moment.isMoment(dates?.[0])
        ? dates[0]
        : moment(dates?.[0]?.toDate?.() || dateStrings?.[0], [
            showDateFormat,
            dateFormat,
          ]);
      const endMoment = moment.isMoment(dates?.[1])
        ? dates[1]
        : moment(dates?.[1]?.toDate?.() || dateStrings?.[1], [
            showDateFormat,
            dateFormat,
          ]);

      if (!startMoment.isValid() || !endMoment.isValid()) {
        setDateStatus(null);
        setDateRange(null);
        return;
      }

      const startDate = startMoment.format(dateFormat);
      const endDate = endMoment.format(dateFormat);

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
      trackMoEngageEvent(
        "IPD_InPatients_Updated",
        {
          filter_type: "admitted_on_date",
          date_status: newDateStatus,
          start_date: startDate,
          end_date: endDate,
          date_range_days: moment(endDate).diff(moment(startDate), "days") + 1,
        },
        patientData
      );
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
      trackMoEngageEvent(
        "IPD_InPatients_Updated",
        {
          filter_type: "doctor",
          selected_doctor_ids: doctorIds,
          selected_doctors_count: doctorIds.length,
        },
        patientData
      );
    },
    [location.state]
  );

  const handleWardFilterChange = useCallback(
    (wardIds) => {
      setSelectedWards(wardIds);

      // Track ward filter change
      const patientData = location.state?.patientDetails || null;
      trackMoEngageEvent(
        "IPD_InPatients_Updated",
        {
          filter_type: "ward",
          selected_wards: wardIds,
          selected_wards_count: wardIds.length,
        },
        patientData
      );
    },
    [location.state]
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

  const hasActiveFilters =
    (showDoctorFilter && selectedDoctors.length > 0) ||
    (showWardFilter && selectedWards.length > 0) ||
    dateRange !== null ||
    inputSearchQuery !== "";

  const inPatientsData = useMemo(
    () =>
      filterPatients({
        patients: patientsData,
        search: resolveSearchTerm(inputSearchQuery, debouncedSearchQuery),
        selectedDoctors,
        selectedWards,
        wards,
        dateRange,
        applyWardFilter: showWardFilter,
        basePredicate: (patient) => !isDischargedByDischargeInfo(patient),
      }),
    [
      patientsData,
      inputSearchQuery,
      debouncedSearchQuery,
      selectedDoctors,
      selectedWards,
      wards,
      dateRange,
      showWardFilter,
  ]);

  return (
    <>
      <SubHeader headerTitle="InPatients" />
      <div className="border rounded-4 appointment-wrap ipd-inpatients-page-wrap dateborder">
        <div className="inpatients-main">
          <Row className="justify-content-between align-items-center filters">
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
              showWardFilter={showWardFilter}
            />
          </Row>

          <PatientsTable
            tableFilters={{ doctors, wards, selectedDoctors, selectedWards, showDoctorFilter, showWardFilter, onDoctorFilterChange: handleDoctorFilterChange, onWardFilterChange: handleWardFilterChange }}
            data={inPatientsData}
            loading={patientsLoading}
            error={patientsError}
            onChange={handleChange}
            onViewDetails={onViewDetails}
            loadingMore={loadingMore}
            hasMore={hasMore}
            lastElementRef={lastElementRef}
            filterParams={filterParams}
            fetchParams={fetchParams}
            isInPatients={true}
            billingByAdmissionId={billingByAdmissionId}
            billDataByAdmissionId={billDataByAdmissionId}
            billingLoading={billingLoading}
          />
        </div>
      </div>
    </>
  );
}

export default React.memo(InPatients);
