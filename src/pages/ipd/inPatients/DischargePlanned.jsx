import React, {
  useState,
  useCallback,
  useEffect,
  useMemo,
  useRef,
} from "react";
import moment from "moment";
import { Row } from "react-bootstrap";
import { useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";
import { useFeatureIsOn } from "@growthbook/growthbook-react";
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
} from "../../../redux/ipd/ipdSlice";
import {
  getIpdShowOnlyDoctorIds,
  isGenxIntegratedIpdHospital,
  getTokenData,
  shouldShowOnlyCurrentDoctorInIpd,
} from "../../../utils/utils";
import { env } from "../../../EnvironmentConfig";
import { GB_ZYDUS_USER, GB_NEW_IPD_ZYDUS } from "../../../utils/constants";

const dateFormat = "YYYY-MM-DD";
const showDateFormat = "DD-MM-YYYY";

function DischargePlanned() {
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const isZydusUserAccessableFromGB = useFeatureIsOn(GB_ZYDUS_USER);
  const isNewIpdZydusEnabled = useFeatureIsOn(GB_NEW_IPD_ZYDUS);
  const izZydusUser =
    String(getTokenData()?.hospital_business_id) ===
      String(env.zydus_business_id) && isZydusUserAccessableFromGB;
  // Zydus and MAHE share a business id now — access for any GenX-integrated hospital,
  // not "GenX but not Zydus" (that was always false after the id merge).
  const isMaheUser = isGenxIntegratedIpdHospital();
  const canAccess = (izZydusUser && isNewIpdZydusEnabled) || isMaheUser;

  useEffect(() => {
    if (!canAccess) {
      navigate("/ipd/inPatients", { replace: true });
    }
  }, [canAccess, navigate]);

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

  const saveFiltersToSession = useCallback(() => {
    const currentFilters = {
      dateStatus,
      dateRange,
      inputSearchQuery,
      selectedDoctors: showDoctorFilter ? selectedDoctors : [],
      selectedWards,
    };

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

  const { lastElementRef } = useInfiniteScroll({
    hasMore,
    isLoading: patientsLoading || loadingMore,
    onLoadMore: loadMore,
  });

  const allDoctorIds = useMemo(() => {
    return doctors.map((doctor) => doctor.id).join(",");
  }, [doctors]);

  useEffect(() => {
    saveFiltersToSession();
  }, [saveFiltersToSession]);

  useEffect(() => {
    if (!showDoctorFilter && selectedDoctors.length > 0) {
      setSelectedDoctors([]);
    }
  }, [showDoctorFilter, selectedDoctors.length]);

  // Search, ward and date are applied client-side (see
  // dischargePlannedPatientsData), so they are deliberately not sent to the
  // API. Only the doctor scope is, because it also carries the caller's
  // visibility permission.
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
      isIntimateDischarged: false,
      // v0.8 — GenX's DISCHARGE_PLANNED bucket (pre-discharge-planning): patients put there by
      // TP's Initiate Discharge or by their nurse directly on the GenX portal.
      isDischargePlanned: true,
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
    if (!canAccess) return;
    if (loadingMore || patientsLoading) return;

    const paramsString = JSON.stringify(fetchParams);
    if (lastFetchParamsRef.current === paramsString) return;

    lastFetchParamsRef.current = paramsString;
    fetchData(fetchParams);
  }, [fetchParams, fetchData, loadingMore, patientsLoading, canAccess]);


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
                patient_unique_id: res?.payload?.patientUniqueId,
              },
              patient_data: {
                ...patient_data,
                patient_unique_id: res?.payload?.patientUniqueId,
              },
              isEditable: false,
              activeTab: "assessment",
              fromTab: "dischargePlanned",
            },
          });
        }
      );
    },
    [dispatch, navigate]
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
      const today = moment().format(dateFormat);
      const startDate = moment(dateStrings[0], showDateFormat).format(
        dateFormat
      );
      const endDate = moment(dateStrings[1], showDateFormat).format(dateFormat);

      if (startDate === today && endDate === today) {
        setDateStatus(1);
      } else if (
        startDate === moment().add(-1, "d").format(dateFormat) &&
        endDate === today
      ) {
        setDateStatus(2);
      } else if (
        startDate === moment().add(-7, "d").format(dateFormat) &&
        endDate === today
      ) {
        setDateStatus(3);
      } else if (
        startDate === moment().add(-1, "M").format(dateFormat) &&
        endDate === today
      ) {
        setDateStatus(4);
      } else {
        setDateStatus(null);
      }

      setDateRange({
        startDate: startDate,
        endDate: endDate,
      });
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

  // Ward and date no longer form part of fetchParams, so resetting the store
  // here would empty the table without triggering a refetch. The doctor scope
  // still changes fetchParams, which refetches on its own.
  const handleDoctorFilterChange = useCallback((doctorIds) => {
    setSelectedDoctors(doctorIds);
  }, []);

  const handleWardFilterChange = useCallback((wardIds) => {
    setSelectedWards(wardIds);
  }, []);

  const handleClearAllFilters = useCallback(() => {
    setSelectedDoctors([]);
    setSelectedWards([]);
    setDateRange(null);
    setDateStatus(null);
    setInputSearchQuery("");
    setFilterResetKey((prev) => prev + 1);
    clearIPDFilters();
  }, []);

  const hasActiveFilters =
    (showDoctorFilter && selectedDoctors.length > 0) ||
    selectedWards.length > 0 ||
    dateRange !== null ||
    inputSearchQuery !== "";

  const dischargePlannedPatientsData = useMemo(
    () =>
      filterPatients({
        patients: patientsData,
        search: resolveSearchTerm(inputSearchQuery, debouncedSearchQuery),
        selectedDoctors,
        selectedWards,
        wards,
        dateRange,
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
    ]
  );

  if (!canAccess) {
    return null;
  }

  return (
    <>
      <SubHeader showAddAdmission={false} headerTitle="Discharge Planned" />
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
            />
          </Row>

          <PatientsTable
            tableFilters={{ doctors, wards, selectedDoctors, selectedWards, showDoctorFilter, showWardFilter: true, onDoctorFilterChange: handleDoctorFilterChange, onWardFilterChange: handleWardFilterChange }}
            data={dischargePlannedPatientsData}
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
            isDischargePlannedList={true}
            billingByAdmissionId={billingByAdmissionId}
            billDataByAdmissionId={billDataByAdmissionId}
            billingLoading={billingLoading}
          />
        </div>
      </div>
    </>
  );
}

export default React.memo(DischargePlanned);
