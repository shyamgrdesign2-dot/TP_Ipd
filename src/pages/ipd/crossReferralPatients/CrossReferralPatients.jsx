import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Spin, Table, Tag, message } from "antd";
import moment from "moment";
import { Col, Row } from "react-bootstrap";
import { useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import noData from "../../../assets/images/nodata-found.svg";
import IpdService from "../../../api/services/IpdService";
import { fetchPatientUniqueId, resetPatientDetails, storePatientDetails } from "../../../redux/ipd/ipdSlice";
import { getGenxAccessTokenData } from "../../../utils/utils";
import DateRangeFilter from "../components/DateRangeFilter";
import SearchInput from "../inPatients/components/SearchInput";
import SubHeader from "../inPatients/components/SubHeader";
import { useDebounce } from "../inPatients/hooks/useDebounce";
import "./CrossReferralPatients.scss";
import "../inPatients/InPatients.scss";

const dateFormat = "YYYY-MM-DD";
const showDateFormat = "DD-MM-YYYY";
const PAGE_SIZE = 10;

const normalizeCrossConsultationForPatientDetails = (consultation) => ({
  _id: consultation?.orderId,
  id: consultation?.orderId,
  orderId: consultation?.orderId,
  orderNumber: consultation?.orderNumber,
  serviceOrderId: consultation?.serviceOrderId,
  serviceOrderNumber: consultation?.serviceOrderNumber,
  patientId: consultation?.patientId || consultation?.patient?.id,
  uhid: consultation?.uhid || consultation?.patient?.uhid,
  mrno: consultation?.uhid || consultation?.patient?.uhid,
  visitId: consultation?.visitId,
  encounterId: consultation?.encounterId,
  admissionId: consultation?.admissionId,
  admissionNo: consultation?.admissionNo,
  details: {
    id: consultation?.patientId || consultation?.patient?.id,
    name: consultation?.patient?.name || "",
    gender: consultation?.patient?.gender || "",
    age: consultation?.patient?.age || "",
    contact: consultation?.patient?.contact || consultation?.patient?.mobile || "",
  },
  ward: consultation?.ward || {},
  room: consultation?.room || {},
  doctor: consultation?.admittingDoctor || {},
  referredDoctor: consultation?.referredDoctor || {},
  referral: false,
  isCrossReferralPatient: true,
  crossReferral: consultation,
  serviceName: consultation?.serviceName,
  serviceType: consultation?.serviceType,
  priority: consultation?.priority,
  orderStatus: consultation?.orderStatus,
  status: consultation?.status,
  clinicalQuestion: consultation?.clinicalQuestion,
  patientRemarks: consultation?.patientRemarks,
  responseNote: consultation?.responseNote,
  scheduleMode: consultation?.scheduleMode,
  expectedVisitAt: consultation?.expectedVisitAt,
  scheduledLabel: consultation?.scheduledLabel,
  orderDate: consultation?.orderDate,
  admittedOn: consultation?.orderDate,
});

const normalizeCrossConsultationForTable = (consultation) => {
  const patientData = normalizeCrossConsultationForPatientDetails(consultation);
  return {
    id: consultation?.orderId || `${consultation?.admissionId}-${consultation?.patientId}`,
    orderNumber: consultation?.orderNumber || "",
    patientName: consultation?.patient?.name || "N/A",
    gender: consultation?.patient?.gender || "N/A",
    patientId: consultation?.patientId || consultation?.patient?.id || "",
    uhid: consultation?.uhid || consultation?.patient?.uhid || "",
    admissionNo: consultation?.admissionNo || "",
    ward: consultation?.ward?.title || "",
    room: consultation?.room?.title || "",
    admittingDoctor: consultation?.admittingDoctor?.name || "",
    referredDoctor: consultation?.referredDoctor?.name || "",
    referredDepartment: consultation?.referredDoctor?.department || consultation?.referredDoctor?.speciality || "",
    serviceName: consultation?.serviceName || "",
    priority: consultation?.priority || "",
    orderStatus: consultation?.orderStatus || "",
    orderDate: consultation?.orderDate || "",
    clinicalQuestion: consultation?.clinicalQuestion || "",
    patientRemarks: consultation?.patientRemarks || "",
    patientData,
  };
};

const includesSearch = (value, search) =>
  String(value || "")
    .toLowerCase()
    .includes(search);

function CrossReferralPatients() {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [dateRange, setDateRange] = useState(null);
  const [dateStatus, setDateStatus] = useState(null);
  const [pickerModal, setPickerModal] = useState(false);
  const observerRef = useRef(null);
  const debouncedSearchQuery = useDebounce(searchQuery, 300);
  const referredDoctorUserId = getGenxAccessTokenData()?.userId;

  const fetchCrossConsultations = useCallback(
    async (nextPage = 0, shouldAppend = false) => {
      if (!referredDoctorUserId) {
        setRecords([]);
        setHasMore(false);
        setError("GenX doctor user ID is missing.");
        return;
      }

      if (shouldAppend) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }
      setError(null);

      try {
        const response = await IpdService.getCrossConsultations({
          referredDoctorUserId,
          page: nextPage,
          size: PAGE_SIZE,
          statusIn: "ORDERED,SCHEDULED",
        });
        const nextRecords = (response?.crossConsultations || []).map(
          normalizeCrossConsultationForTable
        );
        const totalPages = Number(response?.totalPages || 0);
        setRecords((prev) => (shouldAppend ? [...prev, ...nextRecords] : nextRecords));
        setPage(nextPage);
        setHasMore(totalPages ? nextPage + 1 < totalPages : nextRecords.length === PAGE_SIZE);
      } catch (err) {
        setError(err?.response?.data?.message || err?.message || "Unable to fetch cross referral patients.");
        setHasMore(false);
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [referredDoctorUserId]
  );

  useEffect(() => {
    fetchCrossConsultations(0, false);
  }, [fetchCrossConsultations]);

  const lastElementRef = useCallback(
    (node) => {
      if (loading || loadingMore) return;
      if (observerRef.current) observerRef.current.disconnect();
      observerRef.current = new IntersectionObserver((entries) => {
        if (entries[0]?.isIntersecting && hasMore) {
          fetchCrossConsultations(page + 1, true);
        }
      });
      if (node) observerRef.current.observe(node);
    },
    [fetchCrossConsultations, hasMore, loading, loadingMore, page]
  );

  const filteredRecords = useMemo(() => {
    const search = debouncedSearchQuery.trim().toLowerCase();
    return records.filter((record) => {
      const matchesSearch =
        !search ||
        includesSearch(record.patientName, search) ||
        includesSearch(record.patientId, search) ||
        includesSearch(record.uhid, search) ||
        includesSearch(record.admissionNo, search) ||
        includesSearch(record.orderNumber, search) ||
        includesSearch(record.ward, search) ||
        includesSearch(record.room, search) ||
        includesSearch(record.admittingDoctor, search) ||
        includesSearch(record.referredDoctor, search);

      if (!matchesSearch) return false;
      if (!dateRange?.startDate || !dateRange?.endDate) return true;

      const orderDate = moment(record.orderDate);
      return (
        orderDate.isValid() &&
        orderDate.isSameOrAfter(moment(dateRange.startDate).startOf("day")) &&
        orderDate.isSameOrBefore(moment(dateRange.endDate).endOf("day"))
      );
    });
  }, [dateRange, debouncedSearchQuery, records]);

  const handleViewDetails = useCallback(
    (record) => {
      const patientData = record?.patientData;
      const patient_data = {
        pm_contact_no: patientData?.details?.contact,
        pm_gender: patientData?.details?.gender,
        patient_unique_id: patientData?.details?.id,
      };

      dispatch(fetchPatientUniqueId({ mrno: patientData?.mrno })).then((res) => {
        const patientUniqueId =
          res?.payload?.patientUniqueId || patientData?.details?.id || patientData?.patientId;
        const nextPatientDetails = {
          ...patientData,
          patient_unique_id: patientUniqueId,
        };
        navigate("/ipd/patient-details", {
          state: {
            patientDetails: nextPatientDetails,
            patient_data: {
              ...patient_data,
              patient_unique_id: patientUniqueId,
            },
            isEditable: false,
            activeTab: "assessment",
            fromTab: "crossReferralPatients",
          },
        });
        dispatch(resetPatientDetails());
        dispatch(storePatientDetails(nextPatientDetails));
      });
    },
    [dispatch, navigate]
  );

  const disabledDate = useCallback(
    (current) => current && current >= moment().add(1, "days").startOf("day"),
    []
  );

  const onRangeChange = useCallback((dates, dateStrings) => {
    if (!dates) {
      setDateStatus(null);
      setDateRange(null);
      return;
    }

    const today = moment().format(dateFormat);
    const startDate = moment(dateStrings[0], showDateFormat).format(dateFormat);
    const endDate = moment(dateStrings[1], showDateFormat).format(dateFormat);
    let nextDateStatus = null;
    if (startDate === today && endDate === today) nextDateStatus = 1;
    setDateStatus(nextDateStatus);
    setDateRange({ startDate, endDate });
  }, []);

  const columns = [
    {
      title: "#",
      dataIndex: "srno",
      key: "srno",
      className: "col-sno fs-14",
      render: (_, __, index) => <span>{index + 1}</span>,
    },
    {
      title: "PATIENT DETAILS",
      dataIndex: "patientName",
      key: "patientName",
      className: "col-patient-details",
      render: (_, record) => (
        <div>
          <span className="text-primary cursor-pointer" onClick={() => handleViewDetails(record)}>
            {record.patientName}
          </span>
          <small>{record.gender || "N/A"}</small>
        </div>
      ),
    },
    {
      title: "Admission No / MRN No",
      dataIndex: "admissionNo",
      key: "admissionNo",
      className: "col-cross-admission",
      render: (_, record) => (
        <div>
          <span>{record.admissionNo || "--"}</span>
          <small>{record.uhid || "--"}</small>
        </div>
      ),
    },
    {
      title: "Ward/Bed No",
      dataIndex: "ward",
      key: "ward",
      className: "col-ward-bed",
      render: (_, record) => <span>{record.ward || record.room ? `${record.ward || "--"} / ${record.room || "--"}` : "--"}</span>,
    },
    {
      title: "Admitting Doctor",
      dataIndex: "admittingDoctor",
      key: "admittingDoctor",
      className: "col-admitting-doctor",
      render: (text) => <span>{text || "N/A"}</span>,
    },
    {
      title: "Referred To",
      dataIndex: "referredDoctor",
      key: "referredDoctor",
      className: "col-cross-referred",
      render: (_, record) => (
        <div>
          <span>{record.referredDoctor || "N/A"}</span>
          {record.referredDepartment ? <small>{record.referredDepartment}</small> : null}
        </div>
      ),
    },
    {
      title: "Service",
      dataIndex: "serviceName",
      key: "serviceName",
      className: "col-cross-service",
      render: (_, record) => (
        <div>
          <span>{record.serviceName || "--"}</span>
          <small>{record.priority || "--"}</small>
        </div>
      ),
    },
    {
      title: "Status",
      dataIndex: "orderStatus",
      key: "orderStatus",
      className: "col-cross-status",
      render: (status) => <Tag color="purple">{status || "Ordered"}</Tag>,
    },
    {
      title: "Ordered On",
      dataIndex: "orderDate",
      key: "orderDate",
      className: "col-admitted-on",
      sorter: (a, b) => moment(a.orderDate).valueOf() - moment(b.orderDate).valueOf(),
      defaultSortOrder: "descend",
      render: (value) => {
        const dateTime = moment(value);
        return dateTime.isValid() ? (
          <div className="admitted-on-cell">
            <span>{dateTime.format("DD-MM-YYYY")}</span>
            <small>{dateTime.format("h:mm A")}</small>
          </div>
        ) : (
          "--"
        );
      },
    },
    {
      title: "Action",
      key: "action",
      fixed: "right",
      className: "col-action",
      render: (_, record) => (
        <button className="view-details-btn" onClick={() => handleViewDetails(record)}>
          View Details
        </button>
      ),
    },
  ];

  const emptyText = (
    <div className="d-flex flex-column align-items-center justify-content-center" style={{ height: "calc(100vh - 350px)" }}>
      <img src={noData} alt="Warning" />
      <div className="mt-3 fontroboto fw-normal">
        {error || "There are no cross referral patients right now!"}
      </div>
    </div>
  );

  useEffect(() => {
    if (error) {
      message.warning(error);
    }
  }, [error]);

  const hasActiveFilters = !!searchQuery || !!dateRange;

  return (
    <>
      <SubHeader headerTitle="Cross Referral Patients" />
      <div className="border rounded-4 appointment-wrap ipd-inpatients-page-wrap cross-referral-patients-page-wrap dateborder">
        <div className="inpatients-main">
          <Row className="justify-content-between align-items-center filters">
            <Col xl={4} sm={3}>
              <SearchInput
                value={searchQuery}
                onChange={setSearchQuery}
                onClear={() => setSearchQuery("")}
                placeholder="Search by Patient Name/ID/MRN/Ward"
              />
            </Col>
            <Col md="auto">
              <div className="d-flex align-items-center gap-3">
                <DateRangeFilter
                  dateRange={dateRange}
                  dateStatus={dateStatus}
                  isOpen={pickerModal}
                  onRangeChange={onRangeChange}
                  onToggleModal={() => setPickerModal((prev) => !prev)}
                  onCancel={() => {
                    setDateStatus(null);
                    setDateRange(null);
                    setPickerModal(false);
                  }}
                  disabledDate={disabledDate}
                  placeholder="Filter by Ordered Date"
                />
                {hasActiveFilters ? (
                  <button
                    className="clear-filter-button"
                    onClick={() => {
                      setSearchQuery("");
                      setDateStatus(null);
                      setDateRange(null);
                    }}
                  >
                    Clear All Filter
                  </button>
                ) : null}
              </div>
            </Col>
          </Row>

          <div className="inpatients-table-container cross-referral-patients-table-container">
            <Table
              columns={columns}
              dataSource={filteredRecords}
              pagination={false}
              loading={loading}
              locale={{ emptyText }}
              rowKey="id"
              scroll={{ x: 1500 }}
            />
          </div>

          {loadingMore ? (
            <div className="cross-referral-loading-more">
              <Spin tip="Loading more..." />
            </div>
          ) : null}
          {!loading && !loadingMore && hasMore ? (
            <div ref={lastElementRef} style={{ height: 20 }} />
          ) : null}
        </div>
      </div>
    </>
  );
}

export default React.memo(CrossReferralPatients);
