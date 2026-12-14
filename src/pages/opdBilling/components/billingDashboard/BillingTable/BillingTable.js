import IpdActiveFilterBar from "../../../../ipd/presentation/IpdActiveFilterBar";
import IpdSearchInput from "../../../../ipd/inPatients/components/SearchInput";
import { Button as TButton, TPLibraryIcon } from "@dhspl-tatvacare/tesseract-ui";
import React, { useState, useCallback, useRef, useEffect } from "react";
import {
  Select,
  Checkbox,
  Row,
  Input,
  DatePicker,
  Button,
  Dropdown,
  message,
  Radio,
} from "antd";
import moment from "moment";
import dayjs from "dayjs";
import "./BillingTable.scss";
import DownloadBill from "../DownloadBill/DownloadBill.js";
import {
  fetchBillingDashboard,
  fetchBillsByPatient,
  listAdvancedDepositByPatient,
  fetchItemizedBillData,
} from "../../../service.js";
import BillTable from "./BillTable.js";
import ItemizedBillChart from "../ItemizedBillChart/ItemizedBillChart.js";
import { listDoctor } from "../../../../../redux/bulkMessagesSlice.js";
import {
  getReceptionistDashboardDoctors,
  isReceptionistDashboard,
} from "../../../../../utils/receptionistDashboard";
import { useDispatch } from "react-redux";
import { useSelector } from "react-redux";
import { getDecodedToken } from "../../../../../utils/localStorage.js";
import { setLoadingStatus } from "../../../../../redux/uploadDocSlice.js";
import { handleDownload } from "../../../utils/helper.js";
import html2pdf from "html2pdf.js";
import { getClinic, trackEvent } from "../../../../../utils/utils.js";
import { MESSAGE_KEY } from "../../../../../utils/constants.js";
import imgCloseVisit from "../../../../../assets/images/close-visit.svg";
const { RangePicker } = DatePicker;

const { Option } = Select;

const cardsStaticData = [
  {
    id: 1,
    title: "Total Paid Bill Amount",
    color: "#fff",
    fontColor: "#5A6774",
    amountKey: "totalPaidAmount",
    countKey: "count",
  },
  {
    id: 2,
    title: "Paid fully",
    color: "#A5D6A7",
    fontColor: "#3D8C40",
    amountKey: "paidFullyAmount",
    countKey: "paidFullyCount",
  },
  {
    id: 3,
    title: "Due",
    color: "#FFCC80",
    fontColor: "#ED8A00",
    amountKey: "dueAmount",
    countKey: "dueCount",
  },
  {
    id: 4,
    title: "Refunded",
    color: "#EF9A9A",
    fontColor: "#B73A3A",
    amountKey: "refundedAmount",
    countKey: "refundedCount",
  },
];

const dateFormat = "YYYY-MM-DD";
const showDateFormat = "DD MMM YYYY";

export default function BillingTable({
  ipdFilterPresentation = false,
  patientData,
  handleTotalAdvanceUpdate,
  handleRefundComplete,
  dateRange,
  setDateRange,
  dateStatus,
  setDateStatus,
  selectedDoctors,
  setSelectedDoctors,
  createBillDrawer,
  setCreateBillDrawer,
  totalAdvanceBalance,
  showHideSubModal,
  ipdAdmissionId,
  billData,
  setBillData,
  billType = "ipd",
  setBillingCount,
  fromPath,
  source
}) {
  const decodedToken = getDecodedToken();
  const isAdmin = decodedToken?.result?.admin;
  const [selectAll, setSelectAll] = useState(true);
  const [pageNo, setPageNo] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [pickerModal, setPickerModal] = useState(false);
  const [selectedCard, setSelectedCard] = useState(1);
  const [selectedOptions, setSelectedOptions] = useState([
    "FullyPaid",
    "Due",
    "Refunded",
  ]);
  const [selectedSummaryType, setSelectedSummaryType] =
    useState("patient-level");
  const [downloadData, setDownloadData] = useState([]);
  // The table previously rendered antd's "No data" empty state while the first
  // fetch was still in flight, which reads as "there are no bills".
  const [isTableLoading, setIsTableLoading] = useState(true);
  const [itemizedBillData, setItemizedBillData] = useState(null);
  const printableRef = useRef(null);
  const [tabLoader, setTabLoader] = useState(false);

  const [sortConfig, setSortConfig] = useState({ field: null, order: null });
  const [data, setData] = useState(null);
  const [cards, setCards] = useState([]);
  const [totalBillCount, setTotalBillCount] = useState(null);
  const [form3cTriggered, setForm3cTriggered] = useState(false);
  const { userId } = useSelector((state) => state.doctors);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const tableRef = useRef(null);

  // Drawer states
  const [openDownloadModal, setOpenDownloadModal] = useState(false);

  // Latched, not read off the URL: IPD navigates with NavLink, which drops the
  // query string, so a URL-derived flag silently flips back off mid-session.
  const isReceptionist = isReceptionistDashboard();

  // Kea's OPD billing iframe names the doctors on the entry URL; its IPD iframe
  // does not. Where it stays silent the doctor list the API returns for this
  // token is the correct scope — a receptionist must never fall back to
  // [userId], because their own um_id owns no bills and every query for them
  // would come back empty.
  const doctorsListFromKea = getReceptionistDashboardDoctors();
  const hasKeaDoctorList = doctorsListFromKea.length > 0;
  const { doctorList, doctorListSettled } = useSelector(
    (state) => state.bulkMessages
  );
  const finalDoctorList = hasKeaDoctorList ? doctorsListFromKea : doctorList;
  const apiDoctorIds = doctorList.map((doctor) => doctor.um_id);
  const doctorIds = hasKeaDoctorList
    ? doctorsListFromKea.map((doctor) => doctor.um_id)
    : apiDoctorIds.length > 0
    ? apiDoctorIds
    : isReceptionist || !userId
    ? []
    : [userId];
  const needsApiDoctorList = isReceptionist && !hasKeaDoctorList;
  // For an admin doctorIds is a placeholder until listDoctor() below resolves,
  // so firing now would only produce a request that the real list immediately
  // supersedes. doctorListSettled also flips on failure, so this cannot hang.
  const isWaitingForDoctorList =
    ((isAdmin && !isReceptionist) || needsApiDoctorList) &&
    doctorList.length === 0 &&
    !doctorListSettled;
  const dispatch = useDispatch();
  const { profile } = useSelector((state) => state.doctors);

  useEffect(() => {
    // TableBillingDashboard already asks for the receptionist's list, so this
    // only covers the doctor-facing screens.
    if (isAdmin && !isReceptionist) {
      dispatch(listDoctor());
    }
  }, []);

  useEffect(() => {
    // Update cards state whenever the summary prop changes
    const updatedCards = cardsStaticData.map((card) => ({
      ...card,
      amount: data?.summary[card?.amountKey] || 0,
      count: data?.summary[card?.countKey] || 0,
    }));
    // Calculate totalBillCount excluding refunded bills (card 4)
    // Only include cards 2 (Paid fully) and 3 (Due)
    const totalBillCount = updatedCards
      .slice(1, 3) // Extracts cards 2 and 3 only (excludes card 4 - Refunded)
      .reduce((sum, card) => sum + (card.count || 0), 0);
    setTotalBillCount(totalBillCount);
    setCards(updatedCards);
    
    // Update billing count in parent component when data changes
    if (setBillingCount && data?.summary?.count !== undefined) {
      setBillingCount(data.summary.count);
    }
  }, [data, setBillingCount]);

  const handleSelectAll = () => {
    setSelectedDoctors(finalDoctorList.map((doctor) => doctor.um_id));
    setSelectAll(true);
  };

  const handleDoctorSelection = (doctorId, checked) => {
    if (checked) {
      setSelectedDoctors([...selectedDoctors, doctorId]);
    } else {
      setSelectedDoctors(selectedDoctors.filter((id) => id !== doctorId));
    }
    setSelectAll(false); // Uncheck "All Doctors" if any specific doctor is selected
  };

  const onSearch = useCallback(
    (query) => {
      setPageNo(0);
      setSearchQuery(query);
    },
    [searchQuery]
  );

  const handlePickerModal = useCallback(() => {
    setPickerModal(!pickerModal);
  }, [pickerModal]);

  // Download Options Modal
  const handleOpenDownloadModal = () => {
    setOpenDownloadModal(!openDownloadModal);
  };

  const handleCheckboxChange = async (checkedValues) => {
    if (checkedValues?.includes("Due")) {
      checkedValues = ["CarriedForward", ...checkedValues];
    }
    setSelectedOptions(checkedValues);

    // Only fetch all data if there are selected options
    if (checkedValues.length > 0) {
      dispatch(setLoadingStatus(true));
      try {
        const allBills = await fetchAllData(checkedValues);
        setDownloadData([...allBills]);
      } catch (error) {
        console.error("Error fetching all bills for download:", error);
        message.error("Failed to prepare download data. Please try again.");
      } finally {
        dispatch(setLoadingStatus(false));
      }
    }
  };

  useEffect(() => {
    setDownloadData(
      data?.bills?.filter((item) =>
        selectedOptions.includes(item.paymentStatus)
      )
    );
  }, [selectedOptions, data]);

  const handleSortChange = (field, order) => {
    setSortConfig({ field, order }); // Update state
  };

  const handleDownloadData = async () => {
    if (selectedSummaryType === "item-level") {
      // Call fetchItemizedBillData API for Item-Level Bill Summary
      try {
        setStartLoader();
        const response = await fetchItemizedBillData(
          dateRange.startDate,
          dateRange.endDate,
          billType
        );

        if (response?.totalPaidAmount > 0) {
          // Handle the itemized bill data response
          setItemizedBillData(response);

          // Wait for state update and then generate PDF
          setTimeout(() => {
            const element = printableRef.current;
            const options = {
              filename: `billing_item_level_${userId || "report"}.pdf`,
              image: { type: "jpeg", quality: 0.98 },
              html2canvas: { scale: 3, useCORS: true, letterRendering: true },
              margin: [0.3, 0.3, 0.1, 0.3],
              jsPDF: { unit: "in", format: "letter", orientation: "portrait" },
            };

            html2pdf()
              ?.from(element)
              ?.set(options)
              ?.output("blob")
              ?.then((blob) => {
                const url = URL.createObjectURL(blob);
                handleDownload(
                  url,
                  blob,
                  patientData ? patientData.patient_unique_id : userId,
                  setStartLoader,
                  !patientData
                );
              })
              .catch((err) => {
                console.error("Error generating PDF:", err);
                dispatch(setLoadingStatus(false));
              });
          }, 100);
        } else {
          message.open({
            key: MESSAGE_KEY,
            type: "",
            className: "message-appointment",
            content: (
              <div className="d-flex align-items-center">
                <div className="title-common text-start fontroboto">
                  {"No Data available"}
                </div>
                <img
                  src={imgCloseVisit}
                  alt="close-visit"
                  className="ms-3"
                  onClick={() => message.destroy()}
                />
              </div>
            ),
            duration: 5,
          });
          dispatch(setLoadingStatus(false));
        }
      } catch (error) {
        console.error("Error fetching itemized bill data:", error);
        dispatch(setLoadingStatus(false));
      }
    } else {
      // Handle Patient-Level Bill Summary (existing logic)
      const element = printableRef.current;
      const options = {
        filename: `billing_patient_level_${userId || "report"}.pdf`,
        image: { type: "jpeg", quality: 0.98 },
        html2canvas: { scale: 3, useCORS: true, letterRendering: true },
        margin: [0.3, 0.3, 0.1, 0.3],
        jsPDF: { unit: "in", format: "letter", orientation: "portrait" },
      };

      html2pdf()
        ?.from(element)
        ?.set(options)
        ?.output("blob")
        ?.then((blob) => {
          const url = URL.createObjectURL(blob);
          handleDownload(
            url,
            blob,
            patientData ? patientData.patient_unique_id : userId,
            setStartLoader,
            !patientData
          );
        })
        .catch((err) => {
          console.error("Error generating PDF:", err);
        });
    }
  };

  const setStartLoader = () => {
    dispatch(setLoadingStatus(true));
  };

  const handleDownloadAll = async () => {
    const clinic = getClinic();
    const urlParams = new URLSearchParams(window.location.search);
    const receptionistId = urlParams.get("receptionistId");
    const receptionistName = urlParams.get("receptionistName");
    trackEvent("TP_download_report", {
      doctorSpeciality: profile?.dp_name,
      doctorId: profile?.doctor_unique_id,
      doctorContact: profile?.um_contact,
      city: clinic?.hm_city,
      pincode: clinic?.hm_pincode,
      receptionistId: receptionistId,
      receptionistName: receptionistName,
    });
    dispatch(setLoadingStatus(true));
    try {
      const allStatuses = ["FullyPaid", "CarriedForward", "Due", "Refunded"];
      const allBills = await fetchAllData(allStatuses);

      setDownloadData([...allBills]);

      // Ensure handleDownload runs after state is updated
      setTimeout(() => {
        handleDownloadData();
      }, 50);
    } catch (error) {
      console.error("Error in downloading all data:", error);
      message.error("Failed to download data. Please try again.");
    } finally {
      dispatch(setLoadingStatus(false));
    }
  };

  const disabledDate = (current) => {
    return current && current > dayjs().endOf("day");
  };

  const rangePresets = [
    {
      label: <div className={`${dateStatus === 1 ? "active" : ""}`}>Today</div>,
      value: [dayjs(), dayjs().endOf("day")],
    },
    {
      label: (
        <div className={`${dateStatus === 2 ? "active" : ""}`}>Last 7 days</div>
      ),
      value: [dayjs().add(-7, "d"), dayjs()],
    },
    {
      label: (
        <div className={`${dateStatus === 3 ? "active" : ""}`}>
          Last 30 days
        </div>
      ),
      value: [dayjs().add(-1, "M"), dayjs()],
    },
    {
      label: (
        <div
          className={`${!dateStatus ? "active" : ""}`}
          onClick={() => onRangeChange(null)}
        >
          Custom range
        </div>
      ),
      value: null,
    },
  ];

  const onRangeChange = (dates, dateStrings) => {
    if (dates) {
      if (
        dayjs().format(dateFormat) ==
          moment(dateStrings[0], showDateFormat).format(dateFormat) &&
        dayjs().format(dateFormat) ==
          moment(dateStrings[1], showDateFormat).format(dateFormat)
      ) {
        setDateStatus(1);
      } else if (
        dayjs().add(-7, "d").format(dateFormat) ==
          moment(dateStrings[0], showDateFormat).format(dateFormat) &&
        dayjs().format(dateFormat) ==
          moment(dateStrings[1], showDateFormat).format(dateFormat)
      ) {
        setDateStatus(2);
      } else if (
        dayjs().add(-1, "M").format(dateFormat) ==
          moment(dateStrings[0], showDateFormat).format(dateFormat) &&
        dayjs().format(dateFormat) ==
          moment(dateStrings[1], showDateFormat).format(dateFormat)
      ) {
        setDateStatus(3);
      } else {
        setDateStatus(null);
      }
      setDateRange({
        startDate: moment(dateStrings[0], showDateFormat).format(dateFormat),
        endDate: moment(dateStrings[1], showDateFormat).format(dateFormat),
      });
    } else {
      setDateStatus(null);
      setDateRange({
        startDate: moment().format(dateFormat),
        endDate: moment().format(dateFormat),
      });
    }
  };

  // Dropdown content
  const menu = (
    <div
      className="download-options-container billing-table-wrapper"
      style={{
        background: "#fff",
        borderRadius: "8px",
        boxShadow: "0 4px 6px rgba(0, 0, 0, 0.1)",
        padding: "20px",
        width: "320px",
      }}
    >
      {/* Patient-Level Bill Summary */}
      <div style={{ marginBottom: "20px" }}>
        <Radio
          value="patient-level"
          checked={selectedSummaryType === "patient-level"}
          onChange={(e) => setSelectedSummaryType(e.target.value)}
          style={{ fontSize: "16px", fontWeight: "500" }}
        >
          Patient-Level Bill Summary
        </Radio>

        {selectedSummaryType === "patient-level" && (
          <div style={{ marginLeft: "24px", marginTop: "15px" }}>
            <div
              style={{
                fontSize: "14px",
                color: "#666",
                marginBottom: "10px",
                fontWeight: "400",
              }}
            >
              Selected Specific Status
            </div>
            <Checkbox.Group
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "8px",
              }}
              value={selectedOptions}
              onChange={handleCheckboxChange}
            >
              <Checkbox value="FullyPaid">
                <span className="color-paid">Fully Paid</span>
              </Checkbox>
              <Checkbox value="Due">
                <span className="color-due">Due</span>
              </Checkbox>
              <Checkbox value="Refunded">
                <span className="color-refunded">Refunded</span>
              </Checkbox>
            </Checkbox.Group>
          </div>
        )}
      </div>

      {/* Divider */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          margin: "20px 0",
          color: "#999",
        }}
      >
        <div style={{ flex: 1, height: "1px", background: "#e8e8e8" }}></div>
        <span style={{ margin: "0 15px", fontSize: "14px" }}>or</span>
        <div style={{ flex: 1, height: "1px", background: "#e8e8e8" }}></div>
      </div>

      {/* Item-Level Bill Summary */}
      <div style={{ marginBottom: "25px" }}>
        <Radio
          value="item-level"
          checked={selectedSummaryType === "item-level"}
          onChange={(e) => setSelectedSummaryType(e.target.value)}
          style={{ fontSize: "16px", fontWeight: "500" }}
        >
          Item-Level Bill Summary
        </Radio>
      </div>

      {/* Download Button */}
      <Button
        type="primary"
        className="ant-btn-download"
        style={{
          width: "100%",
          display: `${
            selectedSummaryType === "item-level" || selectedOptions.length > 0
              ? ""
              : "none"
          }`,
        }}
        onClick={handleDownloadData}
      >
        Download
        <i className="icon-download fs-18" style={{ paddingLeft: "8px" }} />
      </Button>
    </div>
  );

  // Function to handle form3c messages
  const handleMessageForm3c = () => {
    setForm3cTriggered((prev) => !prev); // Toggle state to trigger useEffect
  };

  // Every summary card asks the API for a different set of statuses, and the
  // list is paginated 25 rows at a time, so one card's page cannot be derived
  // from another's. Remember what each card has already loaded instead: going
  // back to a card is then instant and costs no request. Anything that changes
  // the underlying query throws the whole cache away.
  const cardCacheSignature = JSON.stringify({
    billType,
    startDate: dateRange.startDate,
    endDate: dateRange.endDate,
    searchQuery,
    sortConfig,
    doctorIds: selectedDoctors.length > 0 ? selectedDoctors : doctorIds,
    patientId: patientData?.patient_unique_id ?? null,
    ipdAdmissionId: ipdAdmissionId ?? null,
    form3cTriggered,
  });
  const cardCacheRef = useRef({ signature: null, byCard: new Map() });
  // Read by in-flight requests when they come back, to compare what the filters
  // are *now* against what they were when the request went out.
  const cardCacheSignatureRef = useRef(cardCacheSignature);
  cardCacheSignatureRef.current = cardCacheSignature;
  // Card clicks can outrun their responses; only the newest one may write.
  const latestRequestIdRef = useRef(0);

  const readCardCache = (cardId) =>
    cardCacheRef.current.signature === cardCacheSignature
      ? cardCacheRef.current.byCard.get(cardId)
      : undefined;

  // Creating, refunding or clearing a bill can move it between cards, so every
  // cached card is stale, not just the one on screen.
  const invalidateCardCache = () => {
    cardCacheRef.current = { signature: null, byCard: new Map() };
  };

  // `signature` is the one captured when the request went out: a response that
  // lands after the filters moved on describes a query nobody is asking for any
  // more, and must not be filed under the new signature.
  const writeCardCache = (signature, cardId, entry) => {
    if (signature !== cardCacheSignatureRef.current) return;
    if (cardCacheRef.current.signature !== signature) {
      cardCacheRef.current = { signature, byCard: new Map() };
    }
    cardCacheRef.current.byCard.set(cardId, entry);
  };

  const loadData = async (resetData = true) => {
    if (!hasMore && !resetData) return;
    const requestId = ++latestRequestIdRef.current;
    const requestedCard = selectedCard;
    const requestedSignature = cardCacheSignature;
    setIsTableLoading(true);
    const params = {
      status:
        selectedCard === 1
          ? ["FullyPaid", "Due", "CarriedForward"] // Exclude Refunded from card 1
          : selectedCard === 2
          ? ["FullyPaid"]
          : selectedCard === 3
          ? ["Due", "CarriedForward"]
          : ["Refunded"],
      sortBy: sortConfig?.field || "date",
      sortOrder: sortConfig?.order || "desc",
      page: resetData ? 1 : page,
      limit: 25,
      startDate: dateRange.startDate,
      endDate: dateRange.endDate,
      doctorIds:
        selectedDoctors.length > 0 ? [...selectedDoctors] : [...doctorIds],
      search: searchQuery || "",
    };

    try {
      const response = await fetchBillingDashboard(params, billType);
      const nextPage = resetData ? 2 : page + 1;
      const nextHasMore = response.bills.length >= 25;
      const bills = resetData
        ? response.bills
        : [...(data?.bills || []), ...response.bills];
      const nextData = { ...response, bills };

      writeCardCache(requestedSignature, requestedCard, {
        data: nextData,
        page: nextPage,
        hasMore: nextHasMore,
      });
      if (requestId !== latestRequestIdRef.current) return;

      setPage(nextPage);
      setHasMore(nextHasMore);
      setData(nextData);
    } catch (error) {
      console.error("Error loading dashboard data:", error);
    } finally {
      if (requestId === latestRequestIdRef.current) setIsTableLoading(false);
    }
  };

  const patientAdvanceData = async () => {
    // setLoading(true);
    const params = {
      status: "Deposit",
      sortBy: sortConfig?.field || "date",
      sortOrder: sortConfig?.order || "desc",
      page: 1,
      limit: 25,
      startDate: dateRange.startDate,
      endDate: dateRange.endDate,
      doctorIds:
        selectedDoctors.length > 0 ? [...selectedDoctors] : [...doctorIds],
      search: searchQuery || "",
      patientId: patientData?.patient_unique_id ?? "",
      // appointmentId: patientData?.pam_id,
    };
    try {
      const response = await listAdvancedDepositByPatient(params);
      handleTotalAdvanceUpdate(response?.summary?.totalAdvanceBalance);
    } catch (error) {
      console.error("Error loading dashboard data:", error);
    } finally {
      // setLoading(false);
    }
  };

  useEffect(() => {
    if (patientData && finalDoctorList?.length > 0 && !createBillDrawer) {
      patientAdvanceData();
    }
  }, []);

  const patientBillingData = async (resetData = true) => {
    if (!hasMore && !resetData) return;
    const requestId = ++latestRequestIdRef.current;
    const requestedCard = selectedCard;
    const requestedSignature = cardCacheSignature;
    setIsTableLoading(true);

    const params = {
      ...(!ipdAdmissionId && {
        status:
          selectedCard === 1
            ? ["FullyPaid", "Due", "CarriedForward"]
            : selectedCard === 2
            ? ["FullyPaid"]
            : selectedCard === 3
            ? ["Due", "CarriedForward"]
            : ["Refunded"],
      }),
      sortBy: sortConfig?.field || "date",
      sortOrder: sortConfig?.order || "desc",
      page: resetData ? 1 : page,
      limit: 25,
      ...(!ipdAdmissionId && {
        startDate: dateRange.startDate,
        endDate: dateRange.endDate,
      }),
      doctorIds:
        selectedDoctors.length > 0 ? [...selectedDoctors] : [...doctorIds],
      search: searchQuery || "",
      patientId: patientData?.patient_unique_id,
      // appointmentId: patientData?.pam_id,
    };
    try {
      const response = await fetchBillsByPatient(params, billType);
      const pageBills = ipdAdmissionId
        ? response.bills.filter((bill) => bill.admissionId !== ipdAdmissionId)
        : response.bills;
      const nextPage = resetData ? 2 : page + 1;
      const nextHasMore = response.bills.length >= 25;
      const bills = resetData
        ? pageBills
        : [...(data?.bills || []), ...pageBills];
      const nextData = { ...response, bills };

      writeCardCache(requestedSignature, requestedCard, {
        data: nextData,
        page: nextPage,
        hasMore: nextHasMore,
      });
      if (requestId !== latestRequestIdRef.current) return;

      setPage(nextPage);
      setHasMore(nextHasMore);
      setData(nextData);
    } catch (error) {
      console.error("Error loading dashboard data:", error);
    } finally {
      if (requestId === latestRequestIdRef.current) setIsTableLoading(false);
    }
  };

  // Handed to the rows so a refund or a cleared due reloads from the API
  // instead of restoring the cache it has just invalidated.
  const refreshBills = () => {
    invalidateCardCache();
    setPage(1);
    setHasMore(true);
    (patientData ? patientBillingData : loadData)(true);
  };

  const wasCreateBillDrawerOpen = useRef(createBillDrawer);

  useEffect(() => {
    const createBillDrawerJustClosed =
      wasCreateBillDrawerOpen.current && !createBillDrawer;
    wasCreateBillDrawerOpen.current = createBillDrawer;
    if (createBillDrawerJustClosed) invalidateCardCache();

    if (createBillDrawer) return;
    if (isWaitingForDoctorList) return;
    // The API rejects a request with no doctorIds outright (400), so there is
    // nothing to ask for until the scope resolves.
    if (doctorIds.length === 0) return;

    resetTableScroll();

    // Switching back to a card that is already loaded: show it straight away
    // rather than clearing the table, spinning, and asking for the same rows.
    const cached = readCardCache(selectedCard);
    if (cached) {
      latestRequestIdRef.current += 1; // discard anything still in flight
      setPage(cached.page);
      setHasMore(cached.hasMore);
      setData(cached.data);
      setIsTableLoading(false);
      return;
    }

    // Reset data and pagination when billType changes
    setPage(1);
    setHasMore(true);
    const fetchData = patientData ? patientBillingData : loadData;
    fetchData(true); // Always reset data when fetching
  }, [
    selectedCard,
    cardCacheSignature, // dateRange, search, doctors, sorting, billType, form3c
    createBillDrawer,
    isWaitingForDoctorList,
  ]);

  const handleRefundSuccess = () => {
    handleRefundComplete && handleRefundComplete();
  };

  const resetTableScroll = () => {
    // Using document.querySelector with a more specific selector
    const tableBody = document.querySelector(".billing-table .ant-table-body");
    if (tableBody) {
      tableBody.scrollTo({
        top: 0,
        behavior: "smooth", // Optional: adds smooth scrolling
      });
    }
  };

  // Add this new function to fetch all data
  const fetchAllData = async (selectedOptions) => {
    let allBills = [];
    let currentPage = 1;
    let hasMoreData = true;

    while (hasMoreData) {
      const params = {
        status: selectedOptions,
        sortBy: sortConfig?.field || "date",
        sortOrder: sortConfig?.order || "desc",
        page: currentPage,
        limit: 100, // Maximum limit per page
        startDate: dateRange.startDate,
        endDate: dateRange.endDate,
        doctorIds:
          selectedDoctors.length > 0 ? [...selectedDoctors] : [...doctorIds],
        search: searchQuery || "",
      };

      try {
        const response = patientData
          ? await fetchBillsByPatient(
              {
                ...params,
                patientId: patientData?.patient_unique_id,
              },
              billType
            )
          : await fetchBillingDashboard(params, billType);
        if (response?.bills?.length > 0) {
          allBills = [...allBills, ...response.bills];
          currentPage += 1;
          hasMoreData = response.bills.length === 100; // Check if we got maximum records
        } else {
          hasMoreData = false;
        }
      } catch (error) {
        console.error("Error fetching all bills:", error);
        hasMoreData = false;
      }
    }

    return allBills;
  };

  return (
    <div>
      <div className="billing-table-wrapper">
        <Row className="justify-content-between align-items-center my-2 px-4">
          <div>
            {ipdFilterPresentation ? (
              <IpdSearchInput
                value={searchQuery}
                placeholder={patientData ? "Search by bill number" : "Search by patient name / phone no / bill no"}
                onChange={onSearch}
                onClear={() => onSearch("")}
              />
            ) : (
            <Input
              value={searchQuery}
              placeholder={
                patientData
                  ? "Search by bill number"
                  : "Search by patient name / phone no / bill no"
              }
              className="inputheight38"
              prefix={<i className="icon-search" />}
              suffix={
                searchQuery.length > 0 && (
                  <i className="icon-Cross" onClick={() => onSearch("")}></i>
                )
              }
              onChange={(e) => onSearch(e.target.value)}
            />
            )}
          </div>
          <div className="d-flex flex-row gap-2">
            {!ipdAdmissionId && (
              <>
                {(isAdmin || isReceptionist) && finalDoctorList?.length > 1 ? (
                  <div className="doctor-select-container">
                    <Select
                      className="doctor-select"
                      dropdownRender={(menu) => (
                        <div className="doctor-select-dropdown">
                          <div className="d-flex justify-content-between align-items-center w-100">
                            <button
                              className="all-doctors-button"
                              onClick={() => handleSelectAll()}
                            >
                              All Doctors
                            </button>
                          </div>

                          <div className="doctor-select-divider">
                            <span>or</span>
                          </div>

                          <div className="custom-doctors-section">
                            <div className="section-title fs-16">
                              Select Custom Doctors
                            </div>
                            <div className="doctor-select-list">
                              {finalDoctorList.map((doctor) => (
                                <div
                                  key={doctor.um_id}
                                  style={{ padding: "8px 0" }}
                                >
                                  <Checkbox
                                    checked={selectedDoctors.includes(
                                      doctor.um_id
                                    )}
                                    onChange={(e) =>
                                      handleDoctorSelection(
                                        doctor.um_id,
                                        e.target.checked
                                      )
                                    }
                                  >
                                    {doctor.um_name}
                                  </Checkbox>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      )}
                      value="placeholder"
                    >
                      <Option value="placeholder">
                        <div className="select-value-content">
                          {ipdFilterPresentation ? (
                            <span>{selectedDoctors.length === 0 || finalDoctorList.every((doctor) => selectedDoctors.includes(doctor.um_id)) ? "All doctors" : `${selectedDoctors.length} doctors`}</span>
                          ) : selectedDoctors.length > 0 ? (
                            <div className="selected-doctors-wrapper">
                              <div className="selected-doctors-tags">
                                {selectedDoctors.map((doctorId) => {
                                  const doctor = finalDoctorList.find(
                                    (d) => d.um_id === doctorId
                                  );
                                  return (
                                    <span key={doctorId} className="doctor-tag">
                                      {doctor?.um_name}
                                      <i
                                        className="icon-Cross"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleDoctorSelection(
                                            doctorId,
                                            false
                                          );
                                        }}
                                      />
                                    </span>
                                  );
                                })}
                              </div>
                            </div>
                          ) : (
                            <span>Select Doctors</span>
                          )}
                        </div>
                      </Option>
                    </Select>
                  </div>
                ) : null}
                <div className="massage-date-wrapper">
                  <div
                    className="fs-14 h-100 w-100 d-flex align-items-center justify-content-between"
                    onClick={handlePickerModal}
                  >
                    <span>
                      {dateStatus === 1 ? (
                        "Today"
                      ) : dateStatus === 2 ? (
                        "Last week"
                      ) : dateStatus === 3 ? (
                        "Last month"
                      ) : (
                        <>
                          {moment(dateRange.startDate).format(showDateFormat)} -{" "}
                          {moment(dateRange.endDate).format(showDateFormat)}
                        </>
                      )}
                    </span>
                    {ipdFilterPresentation ? <TPLibraryIcon name="chevron-down" size={16} /> : <i className="mx-2 fs-18 icon-calendar"></i>}
                  </div>
                  <RangePicker
                    disabledDate={(current) => disabledDate(current)}
                    open={pickerModal}
                    presets={rangePresets}
                    format={showDateFormat}
                    onChange={onRangeChange}
                    popupClassName="massage-date"
                    className="massage-input"
                    inputReadOnly
                    renderExtraFooter={() => (
                      <div className="d-flex align-items-center justify-content-between py-1">
                        <div>
                          {moment(dateRange.startDate).format(showDateFormat)} -{" "}
                          {moment(dateRange.endDate).format(showDateFormat)}
                        </div>
                        <div>
                          <button
                            className="btn btn-text me-3 px-0"
                            onClick={() => {
                              setDateStatus(1);
                              setDateRange({
                                startDate: moment().format(dateFormat),
                                endDate: moment().format(dateFormat),
                              });
                              handlePickerModal();
                            }}
                          >
                            <span>Cancel</span>
                          </button>
                          <Button
                            className="px-4"
                            type="primary"
                            onClick={handlePickerModal}
                          >
                            Done
                          </Button>
                        </div>
                      </div>
                    )}
                    onOpenChange={() => {}}
                    value={[
                      dateRange.startDate != dateRange.endDate
                        ? dayjs(
                            moment(dateRange.startDate).format(showDateFormat),
                            showDateFormat
                          )
                        : "",
                      dateRange.startDate != dateRange.endDate
                        ? dayjs(
                            moment(dateRange.endDate).format(showDateFormat),
                            showDateFormat
                          )
                        : "",
                    ]}
                  />
                </div>
              </>
            )}
            <div className="download-modal-container">
              <Dropdown
                overlay={menu}
                trigger={["click"]}
                placement="bottomRight" // Positions the dropdown below the button
              >
                {ipdFilterPresentation ? (
                  <TButton
                    variant="tonal"
                    theme="neutral"
                    size="sm"
                    aria-label="Download"
                    data-ipd-download=""
                    icon={<TPLibraryIcon name="document-download" variant="linear" size={18} />}
                  />
                ) : (
                <div className="d-flex justify-content-between align-items-center billing-download">
                  <i
                    className="icon-download"
                    style={{ cursor: "pointer", color: "#4B4AD5" }}
                  ></i>
                </div>
                )}
              </Dropdown>
            </div>
          </div>
        </Row>
        {ipdFilterPresentation && (
          <IpdActiveFilterBar
            items={[
              ...(searchQuery.trim() ? [{ id: "search", label: "Search", value: searchQuery, onRemove: () => onSearch("") }] : []),
              ...(!ipdAdmissionId && (isAdmin || isReceptionist) && finalDoctorList?.length > 1 && selectedDoctors.length > 0 && !finalDoctorList.every((doctor) => selectedDoctors.includes(doctor.um_id))
                ? selectedDoctors.map((doctorId) => ({ id: `doctor-${doctorId}`, label: "Doctor", value: finalDoctorList.find((doctor) => doctor.um_id === doctorId)?.um_name || String(doctorId), onRemove: () => handleDoctorSelection(doctorId, false) })) : []),
              ...(!ipdAdmissionId && dateStatus !== 1 ? [{ id: "date", label: "Date", value: `${moment(dateRange.startDate).format(showDateFormat)} to ${moment(dateRange.endDate).format(showDateFormat)}`, onRemove: () => { setDateStatus(1); setDateRange({ startDate: moment().format(dateFormat), endDate: moment().format(dateFormat) }); } }] : []),
              ...(selectedCard !== 1 ? [{ id: "status", label: "Status", value: cardsStaticData.find((card) => card.id === selectedCard)?.title || String(selectedCard), onRemove: () => setSelectedCard(1) }] : []),
            ]}
            onClearAll={() => {
              onSearch("");
              setSelectedCard(1);
              if (!ipdAdmissionId) {
                setDateStatus(1);
                setDateRange({ startDate: moment().format(dateFormat), endDate: moment().format(dateFormat) });
                if ((isAdmin || isReceptionist) && finalDoctorList?.length > 1) handleSelectAll();
              }
            }}
          />
        )}
        <Row className="justify-content-between align-items-center px-4">
          {!ipdAdmissionId && (
            <div className="card-container">
              {cards.map((card) => (
                <div
                  key={card.id}
                  className={`card ${
                    selectedCard === card.id ? "selected" : ""
                  }`}
                  onClick={() => setSelectedCard(card.id)}
                  style={{
                    borderColor: "transparent",
                    background: `linear-gradient(180deg, ${card.color}4D 0%, ${card.color}00 35%)`,
                    position: "relative",
                  }}
                >
                  <div
                    className="card-title"
                    style={{ "--dynamic-color": card.fontColor }}
                  >
                    {card.title}
                    {"("}
                    {card.id === 1 && data ? totalBillCount : card.count}
                    {")"}
                  </div>
                  <div className="card-amount">
                    ₹{parseFloat(card.amount).toFixed(2)}
                    {card.id === 1 && data && (
                      <span style={{ fontSize: "16px", fontWeight: 500 }}>
                        {"/"}₹
                        {parseFloat(data?.summary?.totalBillAmount).toFixed(2)}
                      </span>
                    )}
                  </div>
                  {selectedCard === card.id && (
                    <div
                      className="arrow-down"
                      style={{
                        position: "absolute",
                        bottom: "-10px",
                        left: "50%",
                        transform: "translateX(-50%)",
                        width: 0,
                        height: 0,
                        borderLeft: "10px solid transparent",
                        borderRight: "10px solid transparent",
                        borderTop: "10px solid #fff",
                        filter: "drop-shadow(0px 2px 2px rgba(0, 0, 0, 0.1))",
                        zIndex: 1,
                      }}
                    />
                  )}
                </div>
              ))}
            </div>
          )}

          <BillTable
            ipdFilterPresentation={ipdFilterPresentation}
            billData={billData}
            setBillData={setBillData}
            selectedCard = {selectedCard}
            createBillDrawer={createBillDrawer}
            setCreateBillDrawer={setCreateBillDrawer}
            data={
              (patientData
                ? data?.bills?.map((item) => ({
                    ...item,
                    patient: data?.patient,
                  }))
                : data?.bills
              )?.filter((bill) => 
                // Filter out refunded bills when card 1 is selected
                selectedCard === 1 ? bill?.paymentStatus !== "Refunded" : true
              ) || []
            }
            isPatientScreen={patientData ? true : false}
            isLoading={isTableLoading}
            handleMessageForm3c={handleMessageForm3c}
            onSortChange={handleSortChange}
            getPatientBills={refreshBills}
            loadData={loadData}
            hasMore={hasMore}
            tableRef={tableRef}
            patientAdvanceData={patientData ? patientAdvanceData : ""}
            totalAdvanceBalance={totalAdvanceBalance}
            showHideSubModal={showHideSubModal}
            billType={billType}
            fromPath={fromPath}
            source={source}
          />
        </Row>

        {
          <div style={{ display: "none" }}>
            <div ref={printableRef}>
              <DownloadBill
                downloadData={downloadData}
                parent={"billing"}
                dateRange={dateRange}
                isDoctorDashboard={!patientData}
                paymentSummary={data?.summary?.paymentModeSummary}
              />
            </div>
          </div>
        }

        {/* Hidden div for Itemized Bill Chart PDF generation */}
        {selectedSummaryType === "item-level" && itemizedBillData && (
          <div style={{ display: "none" }}>
            <div ref={printableRef}>
              <ItemizedBillChart
                billData={itemizedBillData}
                profile={profile}
                dateRange={dateRange}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
