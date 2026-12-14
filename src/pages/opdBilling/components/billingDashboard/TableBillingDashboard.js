import { Tabs as TpTabs, TabsList, TabsTrigger, TPIcon } from "@dhspl-tatvacare/tesseract-ui";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useRef,
  useImperativeHandle,
  forwardRef,
} from "react";
import moment from "moment";
import {
  getReceptionistDashboardDoctors,
  isReceptionistDashboard,
} from "../../../../utils/receptionistDashboard";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  isAndroid,
  isBrowser,
  isChrome,
  isMobile,
  isSafari,
} from "react-device-detect";
import { Tabs, Select, Input } from "antd";
import { useFeatureIsOn } from "@growthbook/growthbook-react";
import { Row, Col, ButtonGroup } from "react-bootstrap";
import BillingTable from "./BillingTable/BillingTable";
import AdvanceDeposit from "./AdvanceDepositTable/AdvanceDepositTable";
import AdvanceDepositTable from "./AdvanceDepositTable/AdvanceDepositTable";
import depositIcon from "./../../../../assets/images/deposit-icon.svg";
import depositSelectedIcon from "./../../../../assets/images/deposit-selected-icon.svg";
import {
  fetchAdvancedDepositDashboard,
  fetchBillingDashboard,
  fetchBillsByPatient,
  listAdvancedDepositByPatient,
} from "../../service";
import { useSelector } from "react-redux";
import { db } from "../../../../firebase";
import { deleteDoc, doc, getDoc, onSnapshot } from "firebase/firestore";
import { useDispatch } from "react-redux";
import { deleteDocsUploadedFromAndroid } from "../../../medicalRecords/service";
import { setLoadingStatus } from "../../../../redux/uploadDocSlice";
import {
  GB_NEW_IPD,
  GB_NEW_IPD_HOS_BUSINESS_ID,
} from "../../../../utils/constants";
import { getDecodedToken } from "../../../../utils/localStorage.js";
import { listDoctor } from "../../../../redux/bulkMessagesSlice.js";

const dateFormat = "YYYY-MM-DD";
const TableBillingDashboard = forwardRef(
  (
    {
      onTabChange,
      patientData,
      handleTotalAdvanceUpdate,
      totalAdvanceBalance,
      createBillDrawer,
      setCreateBillDrawer,
      addAdvanceDrawer,
      showHideSubModal,
      fromPath = "opdDashboard",
      source,
      ipdFilterPresentation = false,
      ipdAdmissionId = null,
      billData,
      setBillData,
    },
    ref
  ) => {
    const isIpdBillingHistory = ipdAdmissionId || fromPath === "ipdDashboard";
    const billType = isIpdBillingHistory ? "ipd" : "opd";
    const navigate = useNavigate();
    const dispatch = useDispatch();
    const { doctorList, doctorListSettled } = useSelector(
      (state) => state.bulkMessages
    );
    const { userId } = useSelector((state) => state.doctors);
    const isAdmin = getDecodedToken()?.result?.admin;
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedTab, setSelectedTab] = useState(isIpdBillingHistory ? 2 : 1);
    const [isAdvanceDepositTab, setIsAdvanceDepositTab] = useState(false);
    const [isBillingTab, setIsBillingTab] = useState(false);
    const [pageNo, setPageNo] = useState(0);
    const [visitTypeFilters, setVisitTypeFilters] = useState("");
    const [isHovered, setIsHovered] = useState(false);
    const [billingCount, setBillingCount] = useState(0);
    const [ipdBillingCount, setIpdBillingCount] = useState(0);
    const [advanceCount, setAdvanceCount] = useState(0);
    const [dateStatus, setDateStatus] = useState(1);
    const [dateRange, setDateRange] = useState({
      startDate: moment().format(dateFormat),
      endDate: moment().format(dateFormat),
    });
    const [selectedDoctors, setSelectedDoctors] = useState([]);
    const deviceUid = localStorage.getItem("app_device_unique_id");
    // Latched, not read off the URL: IPD navigates with NavLink, which drops the
    // query string, so a URL-derived flag silently flips back off mid-session.
    const isReceptionist = isReceptionistDashboard();

    // Kea's OPD billing iframe names the doctors on the entry URL; its IPD
    // iframe does not. Where it stays silent the doctor list the API returns for
    // this token is the correct scope — a receptionist must never fall back to
    // [userId], because their own um_id owns no bills and every query would come
    // back empty.
    const keaDoctorList = getReceptionistDashboardDoctors();
    const hasKeaDoctorList = keaDoctorList.length > 0;
    const apiDoctorIds = doctorList.map((doctor) => doctor.um_id);
    const doctorIds = hasKeaDoctorList
      ? keaDoctorList.map((doctor) => doctor.um_id)
      : apiDoctorIds.length > 0
      ? apiDoctorIds
      : isReceptionist || !userId
      ? []
      : [userId];
    const needsApiDoctorList = isReceptionist && !hasKeaDoctorList;
    //   const [date, setDate] = useState({
    //     startDate: moment().format(dateFormat),
    //     endDate: moment().format(dateFormat),
    //   });

    // The GrowthBook IPD flags whitelist doctor user_ids and two hospital
    // business ids, so a receptionist token can never satisfy them. Inside the
    // Kea receptionist iframe IPD is enabled by definition — Kea only renders
    // the IPD touchpoint for clinics that have it — so the IPD Billing tab is
    // shown unconditionally there.
    const isNewIPDAccessableFromGB = useFeatureIsOn(GB_NEW_IPD);
    const isNewIPDHosBusinessIdAccessableFromGB = useFeatureIsOn(
      GB_NEW_IPD_HOS_BUSINESS_ID
    );

    // Which billing tabs the strip actually renders. The counts below drive
    // those labels, so a tab that is not rendered must not cost a request.
    const showOpdBillingTab = fromPath === "opdDashboard";
    const showIpdBillingTab =
      (isNewIPDAccessableFromGB ||
        isNewIPDHosBusinessIdAccessableFromGB ||
        isReceptionist) &&
      fromPath !== "opdDashboard";

    // doctorIds falls back to [userId] until the doctor list arrives, so for an
    // admin the first render would fire a full set of count requests with the
    // wrong ids and repeat them a moment later with the real ones. Wait for the
    // list to settle instead (it settles on failure too, so this cannot hang).
    // A receptionist whose doctors Kea already named has nothing to wait for.
    const isWaitingForDoctorList =
      ((isAdmin && !isReceptionist) || needsApiDoctorList) &&
      doctorList.length === 0 &&
      !doctorListSettled;

    // BillingTable asks for this list too, but only while a billing tab is
    // mounted — a receptionist landing on Advance Deposit would never get one.
    useEffect(() => {
      if (needsApiDoctorList) dispatch(listDoctor());
    }, []);

    // Identifies one set of count requests. Redux hands back a fresh doctorList
    // array on every store update, which used to re-run this effect and refetch
    // identical counts; comparing the values it produces stops that.
    const countRequestKey = JSON.stringify({
      startDate: dateRange.startDate,
      endDate: dateRange.endDate,
      selectedDoctors,
      doctorIds,
      patientId: patientData?.patient_unique_id ?? "",
      showOpdBillingTab,
      showIpdBillingTab,
    });
    const lastCountRequestKey = useRef(null);
    const anyDrawerOpen = createBillDrawer || addAdvanceDrawer;
    const wasAnyDrawerOpen = useRef(anyDrawerOpen);

    useEffect(() => {
      // A drawer closing means a bill or deposit may have been created, so the
      // counts are refreshed even though the filters themselves are untouched.
      // Opening one changes nothing, which is why only the closing edge counts.
      const drawerJustClosed = wasAnyDrawerOpen.current && !anyDrawerOpen;
      wasAnyDrawerOpen.current = anyDrawerOpen;

      if (createBillDrawer && addAdvanceDrawer) return;
      if (isWaitingForDoctorList) return;
      // The API rejects a request with no doctorIds outright (400), so there is
      // nothing to ask for until the scope resolves.
      if (doctorIds.length === 0) return;
      if (lastCountRequestKey.current === countRequestKey && !drawerJustClosed) {
        return;
      }
      lastCountRequestKey.current = countRequestKey;
      getBillAndAdvanceCount();
    }, [
      countRequestKey,
      createBillDrawer,
      addAdvanceDrawer,
      anyDrawerOpen,
      isWaitingForDoctorList,
    ]);

    useEffect(() => {
      const checkInFireBase = async () => {
        if (deviceUid) {
          const docCapturedImage = doc(db, "billing", deviceUid);
          try {
            const docCapturedImageSnap = await getDoc(docCapturedImage);
            if (docCapturedImageSnap.exists()) {
              onSnapshot(
                doc(db, "billing", deviceUid),
                async (docSnapshotOfCapturedImage) => {
                  const res = docSnapshotOfCapturedImage?.data();
                  if (res?.clicked === "no") {
                    dispatch(setLoadingStatus(false));
                    deleteDoc(doc(db, "billing", deviceUid));
                    deleteDocsUploadedFromAndroid(
                      patientData ? patientData?.patient_unique_id : ""
                    );
                  }
                }
              );
            }
          } catch (error) {
            console.error("Error updating document:", error);
          }
        } else {
          console.error("Device UID not found");
        }
      };

      return () => checkInFireBase();
    }, [db, deviceUid]);

    const getBillAndAdvanceCount = async () => {
      const billParams = {
        page: 1,
        limit: 25,
        sortBy: "date",
        sortOrder: "desc",
        startDate: dateRange.startDate,
        endDate: dateRange.endDate,
        doctorIds:
          selectedDoctors.length > 0 ? [...selectedDoctors] : [...doctorIds],
        patientId: patientData?.patient_unique_id
          ? patientData?.patient_unique_id
          : "",
      };
      const advanceParams = {
        page: 1,
        limit: 25,
        sortBy: "date",
        sortOrder: "desc",
        startDate: dateRange.startDate,
        endDate: dateRange.endDate,
        doctorIds: [...doctorIds],
        patientId: patientData?.patient_unique_id
          ? patientData?.patient_unique_id
          : "",
      };   
      
      const fetchBillCount = (type) =>
        patientData
          ? fetchBillsByPatient(billParams, type)
          : fetchBillingDashboard(billParams, type);

      // These only feed the tab labels and are independent of each other, so
      // they go out together rather than as a three-request waterfall. A count
      // for a tab the strip does not render is not requested at all.
      const [opdBillResponse, ipdBillResponse, advanceResponse] =
        await Promise.all([
          showOpdBillingTab ? fetchBillCount("opd") : null,
          showIpdBillingTab ? fetchBillCount("ipd") : null,
          patientData
            ? listAdvancedDepositByPatient(advanceParams)
            : fetchAdvancedDepositDashboard(advanceParams),
        ]);

      if (showOpdBillingTab) {
        setBillingCount(opdBillResponse?.summary?.count || 0);
      }
      if (showIpdBillingTab) {
        setIpdBillingCount(ipdBillResponse?.summary?.count || 0);
      }
      setAdvanceCount(
        advanceResponse?.summary?.totalCount ||
          advanceResponse?.summary?.count ||
          0
      );
    };

    // Move items into the component body and make them depend on selectedTab
    const items = useMemo(() => {
      const baseItems = [
        ...(showOpdBillingTab
          ? [
              {
                key: 1,
                label: (
                  <div className="d-flex align-items-center">
                    <i className="icon-billings"></i>
                    {`OPD Billing (${billingCount})`}
                  </div>
                ),
              },
            ]
          : []),
      ];

      // Only show IPD Billing tab if either feature flag is true
      if (showIpdBillingTab) {
        baseItems.push({
          key: 2,
          label: (
            <div className="d-flex align-items-center">
              <i className="icon-billings"></i>
              {`IPD Billing (${ipdBillingCount})`}
            </div>
          ),
        });
      }

      baseItems.push({
        key: 3,
        label: (
          <div
            className="d-flex align-items-center"
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
          >
            <img
              src={
                selectedTab === 3 || isHovered
                  ? depositSelectedIcon
                  : depositIcon
              }
              className="me-2"
              alt={selectedTab === 3 ? "selected-deposit" : "default-deposit"}
              style={{
                width: "20px",
                height: "20px",
                display: "block",
              }}
            />
            {`Advance Deposit (${advanceCount})`}
          </div>
        ),
      });

      return baseItems;
    }, [
      selectedTab,
      isHovered,
      billingCount,
      ipdBillingCount,
      advanceCount,
      showOpdBillingTab,
      showIpdBillingTab,
    ]); // Add feature flags as dependencies

    // selectedTab defaults to the IPD Billing tab on the IPD billing history
    // screen, but that tab only exists when the IPD feature flags are on. If it
    // is absent the strip renders with nothing selected and the wrong table
    // below it, so fall back to the first tab that actually exists.
    useEffect(() => {
      if (!items.length) return;
      if (items.some((item) => item.key === selectedTab)) return;
      const fallbackKey = items[0].key;
      setSelectedTab(fallbackKey);
      onTabChange(
        fallbackKey === 1
          ? "billingtable"
          : fallbackKey === 2
          ? "ipdbillingtable"
          : "advancetable"
      );
    }, [items, selectedTab]);

    // Create a ref for the AdvanceDepositTable
    const advanceTableRef = useRef(null);

    // Expose the refresh function to parent
    useImperativeHandle(ref, () => ({
      refreshData: () => {
        if (advanceTableRef.current?.refreshData) {
          advanceTableRef.current.refreshData();
        }
      },
    }));

    const onChange = useCallback(
      (key) => {
        setPageNo(0);
        setVisitTypeFilters("");
        setSelectedTab(key);

        if (key === 1) {
          onTabChange("billingtable");
          setIsBillingTab(true);
        } else if (key === 2) {
          onTabChange("ipdbillingtable");
        } else {
          onTabChange("advancetable");
          setIsAdvanceDepositTab(false);
        }
      },
      [selectedTab]
    );

    return (
      <>
        <div
          className={`${
            ipdAdmissionId
              ? ""
              : "border rounded-4 appointment-wrap dateborder"
          }`}
        >
          {!ipdAdmissionId && (
            ipdFilterPresentation ? (
              <TpTabs value={selectedTab} onValueChange={onChange} size="md" variant="line" className="ipd-billing-tabs">
                <TabsList aria-label="Billing type">
                  {items.map((item) => <TabsTrigger key={item.key} value={item.key}
                    leftIcon={<TPIcon name={item.key === 3 ? "wallet-money" : "receipt-text"} size={18} />}
                    tag={item.key === 1 ? billingCount : item.key === 2 ? ipdBillingCount : advanceCount} tagTone="neutral">
                    {item.key === 1 ? "OPD Billing" : item.key === 2 ? "IPD Billing" : "Advance Deposit"}
                  </TabsTrigger>)}
                </TabsList>
              </TpTabs>
            ) : (
            <Tabs
              defaultActiveKey={1}
              items={items}
              onChange={onChange}
              activeKey={selectedTab}
            />
            )
          )}
          <div className="appointment-data">
            {selectedTab === 1 ? (
              <BillingTable
                ipdFilterPresentation={ipdFilterPresentation}
                billData={billData}
                setBillData={setBillData}
                patientData={patientData}
                handleTotalAdvanceUpdate={handleTotalAdvanceUpdate}
                setBillingCount={setBillingCount}
                dateRange={dateRange}
                setDateRange={setDateRange}
                dateStatus={dateStatus}
                setDateStatus={setDateStatus}
                selectedDoctors={selectedDoctors}
                setSelectedDoctors={setSelectedDoctors}
                createBillDrawer={createBillDrawer}
                setCreateBillDrawer={setCreateBillDrawer}
                totalAdvanceBalance={totalAdvanceBalance}
                showHideSubModal={showHideSubModal}
                ipdAdmissionId={ipdAdmissionId}
                billType={billType}
              />
            ) : selectedTab === 2 ? (
              <BillingTable
                ipdFilterPresentation={ipdFilterPresentation}
                billData={billData}
                setBillData={setBillData}
                patientData={patientData}
                handleTotalAdvanceUpdate={handleTotalAdvanceUpdate}
                setBillingCount={setIpdBillingCount}
                dateRange={dateRange}
                setDateRange={setDateRange}
                dateStatus={dateStatus}
                setDateStatus={setDateStatus}
                selectedDoctors={selectedDoctors}
                setSelectedDoctors={setSelectedDoctors}
                createBillDrawer={createBillDrawer}
                setCreateBillDrawer={setCreateBillDrawer}
                totalAdvanceBalance={totalAdvanceBalance}
                showHideSubModal={showHideSubModal}
                ipdAdmissionId={ipdAdmissionId}
                billType={billType}
                fromPath={fromPath}
                source={source}
              />
            ) : (
              <AdvanceDepositTable
                ipdFilterPresentation={ipdFilterPresentation}
                ref={advanceTableRef}
                patientData={patientData}
                dateRange={dateRange}
                setDateRange={setDateRange}
                dateStatus={dateStatus}
                setDateStatus={setDateStatus}
                totalAdvanceBalance={totalAdvanceBalance}
                showHideSubModal={showHideSubModal}
              />
            )}
          </div>
        </div>
      </>
    );
  }
);

export default React.memo(TableBillingDashboard);
