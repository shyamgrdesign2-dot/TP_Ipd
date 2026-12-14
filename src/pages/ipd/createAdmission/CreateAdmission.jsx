import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AutoComplete,
  DatePicker,
  Input,
  Select,
  Spin,
  TimePicker,
  Tooltip,
} from "antd";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useDispatch, useSelector } from "react-redux";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import dayjs from "dayjs";
import {
  doctorDepartmentRoles as fetchDoctorDeptRoles,
  fetchWards,
  checkPatientAdmitted,
  editAdmission,
} from "../../../redux/ipd/ipdSlice";
import {
    clearSearch,
    placeIctOrder,
    searchPatients,
  } from "../../../redux/appointmentsSlice";
import { fetchFilters } from "../../../redux/ipd/inPatientsSlice";
import "./CreateAdmission.scss";
import ApiIpdService from "../../../api/services/ipd/ipdService";
import {
  getClinicName,
  getTokenData,
  isGenxIntegratedIpdHospital,
  isParentLinkEnabled,
} from "../../../utils/utils";
import AddPatientDrawer from "../../add-patient/AddPatientDrawer";
import { isMobile } from "react-device-detect";
import message from "antd/es/message";
import SubHeader from "./components/SubHeader";
import WardBedDrawer from "./components/WardBedDrawer";
import { Button, TPIcon } from "@dhspl-tatvacare/tesseract-ui";
import IpdEmptyState from "../presentation/IpdEmptyState";
import { patientDemographics } from "../presentation/IpdPatientIdentity";
import { withDr } from "../presentation/ipdNames";
import { ipdPickerAlignment } from "../presentation/ipdPickerAlignment";
import popupStyles from "../presentation/IpdPopup.module.scss";
import styles from "../presentation/IpdAdmission.module.scss";

const POPUP_CLASS = `${popupStyles.scope} ${styles.popup}`;

const FIELD_SCHEMA = [
  { id: "departmentId", label: "Department*", type: "select-departments", placeholder:"Search & Select Department" },
  { id: "admittingDoctorId", label: "Admitting Doctor*", type: "select-admit-doc", placeholder:"Search & Select Doctor" },
  { id: "admissionDate", label: "Admission Date*", type: "date", placeholder:"Select Admission Date" },
  { id: "admissionTime", label: "Admission Time*", type: "time", placeholder:"Select Admission Time" },
  { id: "wardBed", label: "Ward & Bed*", type: "ward-bed-select", placeholder:"Select Ward & Bed" },
  {
    id: "patientCategory",
    label: "Patient Category",
    type: "select-static",
    placeholder:"Select Patient Category",
    options: ["Emergency", "Insurance", "Cash", "Corporate"],
  },
//   { id: "admissionNo", label: "Admission Number", type: "input", placeholder:"Enter Admission Number" },
  { id: "mlcNumber", label: "MLC Number", type: "input", placeholder:"Enter MLC Number" },
  { id: "careTaker", label: "Care Taker Name*", type: "input", placeholder:"Enter Care Taker Name" },
  { id: "contactNo", label: "Care Taker Mobile number*", type: "input", placeholder:"Enter Care Taker Mobile Number" },
  {
    id: "relationship",
    label: "Relation With the Patient*",
    type: "select-static",
    placeholder:"Search & select relation",
    options: ["Father", "Mother", "Spouse", "Sibling", "Friend", "Guardian", "Other"],
  },
  {
    id: "payer",
    label: "Payer",
    type: "select-static",
    placeholder: "Select Payer",
    options: ["Patient", "Government Scheme"],
  },
  {
    id: "payerType",
    label: "Payer Type",
    type: "select-payer-type",
    placeholder: "Select Payer Type",
  },
  { id: "insuranceNumber", label: "Insurance Number", type: "input", placeholder:"Enter Insurance Number" },
  { id: "policyNumber", label: "Policy Number", type: "input", placeholder:"Enter Policy Number" },
  { id: "tpaNumber", label: "TPA Number", type: "input", placeholder:"Enter TPA Number" },
  { id: "preApprovalId", label: "Pre-Approval ID", type: "input", placeholder:"Enter Pre-Approval ID" },
  { id: "abhaId", label: "ABHA ID", type: "input-readonly", placeholder: "" },
  { id: "abhaRegistrationNumber", label: "ABHA Registration Number", type: "input-readonly", placeholder: "" },
  { id: "pmjayId", label: "PMJAY ID", type: "input", placeholder: "Enter PMJAY ID" },
];

const REQUIRED_FIELD_IDS = [
  "departmentId",
  "wardBed",
  "admittingDoctorId",
  "admissionDate",
  "admissionTime",
  "contactNo",
  "relationship",
  "careTaker",
];

const SECTION_LAYOUT = [
  {
    key: "admission-details",
    title: "Admission Details",
    description: "Assign the right department, doctor, ward and timing.",
    icon: "hospital-bed",
    fieldIds: [
      "departmentId",
      "admittingDoctorId",
      "admissionDate",
      "admissionTime",
      "wardBed",
      "patientCategory",
      "mlcNumber",
    ],
  },
  {
    key: "care-taker",
    title: "Care Taker Details",
    description: "Primary contact person during the stay.",
    icon: "profile-2user",
    fieldIds: ["contactNo", "careTaker", "relationship"],
  },
  {
    key: "insurance",
    title: "Insurance Details",
    icon: "shield-tick",
    description: "Optional insurance & policy information.",
    fieldIds: ["payer", "payerType", "insuranceNumber", "policyNumber", "tpaNumber", "preApprovalId"],
  },
  {
    key: "abha",
    title: "ABHA Details",
    icon: "personalcard",
    description: "ABHA and PMJAY information.",
    fieldIds: ["abhaId", "abhaRegistrationNumber", "pmjayId"],
  },
//   {
//     key: "surgery-procedure",
//     title: "SurgerycProcedure Details",
//     icon: dischargeSummaryIcons.otNotesDark,
//     description: "Optional surgery/procedure details.",
//     fieldIds: ["surgeryProcedure"],
//   }
];

function toUpperSafe(val, fallback = "") {
  if (!val || typeof val !== "string") return fallback;
  return val.toUpperCase();
}

function combineToAdmittedOn(dateISO, timeISO) {
  const d = dateISO ? dayjs(dateISO) : null;
  const t = timeISO ? dayjs(timeISO) : null;
  if (d && t)
    return d
      .hour(t.hour())
      .minute(t.minute())
      .second(0)
      .millisecond(0)
      .toISOString();
  return (d || t || dayjs()).toISOString();
}

function calcAgeFromDOB(dobISO) {
  if (!dobISO) return null;
  const dob = dayjs(dobISO);
  if (!dob.isValid()) return null;
  const now = dayjs();
  const years = now.diff(dob, "year");
  const months = now.diff(dob.add(years, "year"), "month");
  return { years, months: Math.max(months, 0) };
}

function FieldRenderer({
  field,
  control,
  wards,
  departmentsRoles,
  selectedDepartmentId,
  selectedWardId,
  doctorsList,
  onDepartmentChange,
  onWardChange,
  onSearchDoctors,
  onWardBedClick,
  selectedWardBed,
  payerValue,
  payerTypeValue,
  invalid,
}) {
//   const haveAMLC = useWatch({ control, name: "haveAMLC" });
//   if (field.id === "mlcNumber" && haveAMLC !== "Yes") return null;

  const rules = REQUIRED_FIELD_IDS.includes(field.id)
    ? { required: `${field.label.replace("*", "")} is required` }
    : {};
  const label = field.label.replace("*", "").trim();
  const fieldAccessibility = {
    "aria-label": label,
    "aria-required": REQUIRED_FIELD_IDS.includes(field.id) || undefined,
    "aria-invalid": invalid || undefined,
  };

  const renderSelect = (
    list = [],
    rhf,
    mapItem = (x) => ({ value: x, label: x }),
    extraProps = {}
  ) => (
    <Select
      {...fieldAccessibility}
      value={rhf.value}
      onChange={rhf.onChange}
      onBlur={rhf.onBlur}
      allowClear
      placeholder={field.placeholder || "Select"}
      popupMatchSelectWidth={false}
      options={list.map(mapItem)}
      optionLabelProp="label"
      showSearch
      filterOption={(input, option) =>
        (option?.label || "").toLowerCase().includes(input.toLowerCase())
      }
      className="w-100"
      popupClassName={POPUP_CLASS}
      {...extraProps}
    />
  );

  if (field.id === "contactNo") {
    return (
      <Controller
        name="contactNo"
        control={control}
        rules={{
          required: "Care Taker Mobile number is required",
          validate: {
            digitsOnly: (v) =>
              !v || /^\d+$/.test(v) || "Only numbers are allowed",
            exactlyTen: (v) =>
              !v || v.length === 10 || "Contact number must be exactly 10 digits",
          },
        }}
        render={({ field: rhf }) => (
          <Input
            {...fieldAccessibility}
            placeholder={field.placeholder || "Enter Care Taker Mobile Number"}
            inputMode="numeric"
            pattern="\d*"
            value={rhf.value ?? ""}
            onChange={(e) => {
              const onlyDigits = e.target.value.replace(/\D/g, "");
              rhf.onChange(onlyDigits);
            }}
            onPaste={(e) => {
              const text = e.clipboardData.getData("text");
              const onlyDigits = text.replace(/\D/g, "");
              e.preventDefault();
              rhf.onChange(`${rhf.value ?? ""}${onlyDigits}`);
            }}
          />
        )}
      />
    );
  }

  switch (field.type) {
    case "select-departments":
      return (
        <Controller
          name={field.id}
          control={control}
          rules={rules}
          render={({ field: rhf }) =>
            renderSelect(
              departmentsRoles || [],
              {
                ...rhf,
                onChange: (val) => {
                  onDepartmentChange?.(val);
                  rhf.onChange(val);
                },
              },
              (d) => ({ value: d.departmentId, label: d.department })
            )
          }
        />
      );

    case "select-admit-doc": {
      const selectedDept = (departmentsRoles || []).find(
        (d) => d.departmentId === selectedDepartmentId
      );
      const doctors = selectedDept?.doctors || [];
      const selectComponent = (
        <Controller
          key={selectedDepartmentId}
          name={field.id}
          control={control}
          rules={rules}
          render={({ field: rhf }) =>
            renderSelect(
              doctors,
              rhf,
              (doc) => ({
                value: doc.doctorId,
                label: withDr(doc.doctorName),
                search: `${doc.doctorName}`,
              }),
              {
                disabled: !selectedDepartmentId,
                // Search the stored name: the "Dr." prefix is display only.
                filterOption: (input, option) =>
                  (option?.search || "").toLowerCase().includes(input.toLowerCase()),
              }
            )
          }
        />
      );

      if (selectedDepartmentId) return selectComponent;

      return (
        <Tooltip
          title="Please select a Department"
          placement="topLeft"
          trigger={["hover", "focus"]}
        >
          <div>{selectComponent}</div>
        </Tooltip>
      );
    }

    case "ward-bed-select":
      return (
        <Controller
          name={field.id}
          control={control}
          rules={rules}
          render={({ field: rhf }) => {
            return (
              <>
                <input type="hidden" {...rhf} />
                <button
                  type="button"
                  aria-label={selectedWardBed ? `${label}: ${selectedWardBed}` : label}
                  aria-haspopup="dialog"
                  aria-invalid={invalid || undefined}
                  className={styles.wardBed}
                  data-empty={selectedWardBed ? undefined : ""}
                  onClick={() => {
                    rhf.onBlur();
                    onWardBedClick?.();
                  }}
                >
                  <span title={selectedWardBed || undefined}>
                    {selectedWardBed || "Select Ward & Bed"}
                  </span>
                  <TPIcon name={selectedWardBed ? "edit-2" : "arrow-down4"} size={16} />
                </button>
              </>
            );
          }}
        />
      );

    case "select-static": {
      const opts = field.options || [];
      return (
        <Controller
          name={field.id}
          control={control}
          rules={rules}
          render={({ field: rhf }) =>
            renderSelect(opts, rhf, (x) => ({ value: x, label: x }))
          }
        />
      );
    }

    case "select-payer-type": {
      const isPatient = payerValue === "Patient";
      if (isPatient) {
        return (
          <Controller
            name={field.id}
            control={control}
            render={({ field: rhf }) => (
              <Input
                {...fieldAccessibility}
                value={rhf.value || "Self"}
                disabled
                readOnly
                className="w-100"
              />
            )}
          />
        );
      }
      const govOptions = ["PMJAY", "ESI", "CGHS"];
      return (
        <Controller
          name={field.id}
          control={control}
          render={({ field: rhf }) =>
            renderSelect(
              govOptions,
              { ...rhf, value: rhf.value ?? undefined },
              (x) => ({ value: x, label: x }),
              { placeholder: field.placeholder || "Select Payer Type" }
            )
          }
        />
      );
    }

    case "input-readonly":
      return (
        <Controller
          name={field.id}
          control={control}
          render={({ field: rhf }) => (
            <Input
              {...fieldAccessibility}
              placeholder={field.placeholder || field.label}
              value={rhf.value || ""}
              disabled
              readOnly
              className="w-100"
            />
          )}
        />
      );

    case "date":
      return (
        <Controller
          name={field.id}
          control={control}
          rules={rules}
          render={({ field: rhf }) => (
            <DatePicker
              {...fieldAccessibility}
              popupAlign={ipdPickerAlignment}
              value={rhf.value ? dayjs(rhf.value) : null}
              onChange={(d) => rhf.onChange(d ? d.toISOString() : null)}
              format="DD MMM YYYY"
              className="w-100"
              popupClassName={POPUP_CLASS}
            />
          )}
        />
      );

    case "time":
      return (
        <Controller
          name={field.id}
          control={control}
          rules={rules}
          render={({ field: rhf }) => (
            <TimePicker
              {...fieldAccessibility}
              popupAlign={ipdPickerAlignment}
              value={rhf.value ? dayjs(rhf.value) : null}
              onChange={(t) =>
                rhf.onChange(
                  t
                    ? dayjs()
                        .hour(t.hour())
                        .minute(t.minute())
                        .second(0)
                        .toISOString()
                    : null
                )
              }
              format="hh:mm A"
              use12Hours
              className="w-100"
              popupClassName={POPUP_CLASS}
            />
          )}
        />
      );

    default:
      return (
        <Controller
          name={field.id}
          control={control}
          rules={rules}
          render={({ field: rhf }) => (
            <Input
              {...fieldAccessibility}
              placeholder={field.placeholder || field.label}
              value={rhf.value || ""}
              onChange={(e) => rhf.onChange(e.target.value)}
            />
          )}
        />
      );
  }
}

export default function CreateAdmission({
  embedded = false,
  seedPatient = null,
  seedForm = null,
  onAdmitted,
} = {}) {
  const navigate = useNavigate();
  const location = useLocation();
  const { state } = location;
  const [searchParams] = useSearchParams();
  const { isEditMode, admissionData, patient_data } = state || {};
  const dispatch = useDispatch();

  const { filters } = useSelector((s) => s.inPatients);
  const doctorsList = filters?.doctor || [];
  const departmentsRoles = useSelector(
    (s) => s.ipd?.doctorDepartmentRoles || []
  );
  const wardsState = useSelector((s) => s.ipd?.wards);

  const wards = Array.isArray(wardsState)
    ? wardsState
    : wardsState?.data || wardsState || [];


  const { patients, error } = useSelector((state) => state.records);
  const { profile } = useSelector((state) => state.doctors);
  const [addPatientOpen, setAddPatientOpen] = useState(false);

  const [loadingInitial, setLoadingInitial] = useState(true);
  const [isEditingName, setIsEditingName] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [patientSearchOptions, setPatientSearchOptions] = useState([]);
  const [searchQueryName, setSearchQueryName] = useState("");
  const [searchQueryMobile, setSearchQueryMobile] = useState("");
  const [autoCompleteFlagName, setAutoCompleteFlagName] = useState(false);
  const nameAutoCompleteRef = useRef(null);
  const [patientDetails, setPatientDetails] = useState(null);
  const [patientData, setPatientData] = useState(null);
  const [wardBedDrawerOpen, setWardBedDrawerOpen] = useState(false);
  const [selectedWardBed, setSelectedWardBed] = useState("");
  const [isEditModeState, setIsEditModeState] = useState(isEditMode || false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitLockRef = useRef(false);
//   const [selectedTab, setSelectedTab] = useState(1);
//   const [page, setPage] = useState(1);
//   const [hasMore, setHasMore] = useState(true);
//   const tableRef = useRef(null);

  const {
    handleSubmit,
    control,
    setValue,
    watch,
    formState: { errors, touchedFields, isSubmitted },
  } = useForm({
    mode: "onChange",
    defaultValues: {
      admissionDate: dayjs().toISOString(),
      admissionTime: dayjs().toISOString(),
      haveAMLC: "",
      departmentId: undefined,
      wardBed: undefined,
      admittingDoctorId: undefined,
      attendingDoctor: undefined,
      contactNo: patientDetails?.contact,
      payer: undefined,
      payerType: undefined,
      abhaId: "",
      abhaRegistrationNumber: "",
      pmjayId: "",
    },
  });

  const selectedDepartmentId = useWatch({ control, name: "departmentId" });
  const selectedWardBedValue = useWatch({ control, name: "wardBed" });
  const payerValue = useWatch({ control, name: "payer" });
  const payerTypeValue = useWatch({ control, name: "payerType" });
  const watchedValues = watch();
  
  // Parse wardBed value to get wardId and roomId
  const [selectedWardId, selectedRoomId] = useMemo(() => {
    if (!selectedWardBedValue) return [null, null];
    try {
      const parsed = JSON.parse(selectedWardBedValue);
      return [parsed.wardId, parsed.roomId];
    } catch {
      return [null, null];
    }
  }, [selectedWardBedValue]);

  // Update selectedWardBed display when form value changes
  useEffect(() => {
    if (selectedWardId && selectedRoomId && wards.length > 0) {
      const ward = wards.find((w) => w._id === selectedWardId);
      const room = ward?.rooms?.find((r) => r._id === selectedRoomId);
      if (ward && room) {
        setSelectedWardBed(`${ward.name} - ${room.name}`);
      }
    } else if (!selectedWardBedValue) {
      setSelectedWardBed("");
    }
  }, [selectedWardId, selectedRoomId, wards, selectedWardBedValue]);

  const requiredFieldLabels = useMemo(() => {
    return REQUIRED_FIELD_IDS.reduce((acc, fieldId) => {
      const field = FIELD_SCHEMA.find((f) => f.id === fieldId);
      if (field) {
        acc[fieldId] = field.label.replace("*", "").trim();
      }
      return acc;
    }, {});
  }, []);

  const isPatientSelected = Boolean(
    patientData?.pm_pid ||
      patientData?.pm_fullname ||
      patientData?.patient_unique_id ||
      patientDetails?.patientId ||
      patientDetails?.patientName ||
      patientDetails?.id ||
      patientDetails?.name
  );

  const missingRequiredFields = useMemo(() => {
    if (!isPatientSelected) return [];
    return REQUIRED_FIELD_IDS.filter((fieldId) => {
      const value = watchedValues?.[fieldId];
      if (typeof value === "string") {
        return value.trim() === "";
      }
      return value == null || value === false;
    });
  }, [watchedValues, isPatientSelected]);

  const missingFieldLabels = missingRequiredFields.map(
    (id) => requiredFieldLabels[id] || id
  );

  const helperMessage = !isPatientSelected
    ? "Please select a patient to proceed."
    : missingFieldLabels.length > 1
    ? "Please fill all required details."
    : missingFieldLabels.length === 1
    ? `Please fill ${missingFieldLabels[0]}.`
    : "";

  const isConfirmDisabled = !isPatientSelected || missingFieldLabels.length > 0;

  const ageFromDOB = calcAgeFromDOB(patientDetails?.dob || patientData?.DOB);
  const ageYears =
    ageFromDOB?.years ?? 
    patientData?.ageYears ?? 
    patientDetails?.age ?? 
    patientDetails?.ageYears ?? 
    "-";
  const ageMonths = ageFromDOB?.months ?? patientData?.ageMonths ?? patientDetails?.ageMonths;
  const name = 
    patientData?.pm_fullname ?? 
    patientDetails?.name ?? 
    patientDetails?.patientName ?? 
    "-";
  const gender = 
    patientData?.pm_gender ?? 
    patientDetails?.gender ?? 
    "-";
  const prefix = 
    patientData?.pm_salutation ?? 
    patientDetails?.prefix ?? 
    "";
  // Initialize edit mode data
  useEffect(() => {
    if (isEditMode && admissionData && departmentsRoles.length > 0) {
      const details = admissionData?.details || {};
      const metadata = admissionData?.metadata || {};
      const ward = admissionData?.ward || {};
      const room = admissionData?.room || {};
      const doctor = admissionData?.doctor || {};

      // Set patient data
      const patientInfo = {
        pm_fullname: details?.name || "",
        pm_salutation: details?.prefix || "",
        pm_gender: details?.gender || "",
        pm_contact_no: details?.contact || "",
        patient_unique_id: details?.id || "",
        pm_pid: details?.pm_pid || "",
        patient_address: details?.address || "",
        pm_address: details?.address || "",
        pm_blood_group: details?.bloodGroup || "",
        ageYears: details?.age || "",
      };

      setPatientData(patientInfo);
      setPatientDetails({
        patientName: details?.name || "",
        mobileNumber: details?.contact || "",
        patientUniqueId: details?.id || "",
        patientId: details?.pm_pid || "",
      });

      // Parse admission date and time
      const admittedOn = admissionData?.admittedOn;
      let admissionDate = dayjs().toISOString();
      let admissionTime = dayjs().toISOString();
      
      if (admittedOn) {
        const dateTime = dayjs(admittedOn);
        admissionDate = dateTime.toISOString();
        admissionTime = dateTime.toISOString();
      }

      // Find department that contains this doctor
      const doctorId = doctor?.id || doctor?.doctorId;
      let foundDepartmentId = undefined;
      
      if (doctorId) {
        for (const dept of departmentsRoles) {
          const foundDoctor = dept?.doctors?.find(
            (doc) => doc.doctorId === doctorId || doc.doctorId === String(doctorId)
          );
          if (foundDoctor) {
            foundDepartmentId = dept.departmentId;
            break;
          }
        }
      }

      // Set form values
      setValue("departmentId", foundDepartmentId);
      setValue("admittingDoctorId", doctorId);
      setValue("admissionDate", admissionDate);
      setValue("admissionTime", admissionTime);
      
      // Set ward and bed
      if (ward?.id && room?.id) {
        setValue("wardBed", JSON.stringify({ wardId: ward.id, roomId: room.id }));
        setSelectedWardBed(`${ward.title || ward.name || ""} - ${room.title || room.name || ""}`);
      }
      
      setValue("patientCategory", metadata?.category || "");
      setValue("admissionNo", admissionData?.admissionNo || "");
      setValue("mlcNumber", metadata?.mlcno === "0" ? "" : metadata?.mlcno || "");
      setValue("careTaker", metadata?.caretaker || "");
      setValue("contactNo", metadata?.contactno || "");
      setValue("relationship", metadata?.relationship || "");
      setValue("insuranceNumber", metadata?.insuranceno || "");
      setValue("policyNumber", metadata?.policyno || "");
      setValue("tpaNumber", metadata?.tpano || "");
      setValue("preApprovalId", metadata?.preApprovalId || "");
      setValue("payer", metadata?.payer || "");
      setValue("payerType", metadata?.payerType || "");
      setValue("abhaId", details?.abha_address || metadata?.abhaId || "");
      setValue("abhaRegistrationNumber", details?.abha_number || metadata?.abhaRegistrationNumber || "");
      setValue("pmjayId", details?.pmjay_id || metadata?.pmjayId || "");

      setIsEditingName(false); // Disable patient search in edit mode
    }
  }, [isEditMode, admissionData, departmentsRoles, setValue]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        await Promise.all([
          dispatch(fetchDoctorDeptRoles()),
          dispatch(fetchFilters({ field: "doctor" })),
          dispatch(fetchWards({ includeAll: true })),
        ]);
      } finally {
        if (mounted) setLoadingInitial(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [dispatch]);

  const handleDepartmentChange = () => {
    setValue("admittingDoctorId", undefined);
  };

  const fetchAbhaDetailsAndSetForm = useCallback(
    async (patientUniqueId) => {
      if (!patientUniqueId) return;
      try {
        const data = await ApiIpdService.fetchAbhaDetails({
          patientUniqueId: String(patientUniqueId),
        });
        const abhaAddress = data?.abha_address || "";
        const abhaNumber = data?.abha_number || "";
        setValue("abhaId", abhaAddress);
        setValue("abhaRegistrationNumber", abhaNumber);
      } catch (err) {
        console.warn("ABHA details fetch failed:", err);
        setValue("abhaId", "");
        setValue("abhaRegistrationNumber", "");
      }
    },
    [setValue]
  );

  const lastPayerRef = useRef(payerValue);
  useEffect(() => {
    if (lastPayerRef.current === payerValue) return;
    const previous = lastPayerRef.current;
    lastPayerRef.current = payerValue;
    if (payerValue === "Patient") {
      setValue("payerType", "Self");
    } else if (payerValue === "Government Scheme" && previous) {
      setValue("payerType", undefined);
    }
  }, [payerValue, setValue]);

  const seedAppliedRef = useRef(false);
  const formSeededRef = useRef(false);
  const lockPatient = Boolean(patient_data) || isEditModeState || (embedded && Boolean(seedPatient));

  useEffect(() => {
    if (!embedded || !seedPatient || seedAppliedRef.current || isEditModeState) return undefined;
    seedAppliedRef.current = true;
    const raw = seedPatient.raw && typeof seedPatient.raw === "object" ? seedPatient.raw : {};
    const fullName = raw.pm_fullname || seedPatient.patientName || seedPatient.name || "";
    const contact = raw.pm_contact_no || seedPatient.mobile || seedPatient.mobileNo || "";
    const uniqueId = raw.patient_unique_id || seedPatient.patientUniqueId || seedPatient.id || "";
    const pid = raw.pm_pid || seedPatient.uhid || "";
    setPatientData({
      ...raw,
      pm_fullname: fullName,
      pm_salutation: raw.pm_salutation || "",
      pm_gender: raw.pm_gender || seedPatient.gender || "",
      pm_contact_no: contact,
      patient_unique_id: uniqueId,
      pm_pid: pid,
      ageYears: raw.ageYears ?? seedPatient.age,
    });
    setPatientDetails({
      patientName: fullName,
      mobileNumber: contact,
      patientUniqueId: uniqueId,
      patientId: pid,
      gender: raw.pm_gender || seedPatient.gender || "",
      age: raw.ageYears ?? seedPatient.age,
      ageYears: raw.ageYears ?? seedPatient.age,
    });
    setIsEditingName(false);
    const abhaNumber = seedPatient.abhaNumber || raw.abha_number || raw.abhanumber || "";
    fetchAbhaDetailsAndSetForm(uniqueId || pid).finally(() => {
      if (abhaNumber) setValue("abhaRegistrationNumber", String(abhaNumber));
    });
    return undefined;
  }, [embedded, seedPatient, isEditModeState, fetchAbhaDetailsAndSetForm, setValue]);

  useEffect(() => {
    if (!embedded || !seedForm || formSeededRef.current || loadingInitial) return undefined;
    formSeededRef.current = true;
    if (seedForm.admissionDate) {
      const when = dayjs(seedForm.admissionDate);
      if (when.isValid()) {
        setValue("admissionDate", when.toISOString());
        setValue("admissionTime", when.toISOString());
      }
    }
    if (seedForm.patientCategory) setValue("patientCategory", seedForm.patientCategory);
    if (seedForm.payer) setValue("payer", seedForm.payer);
    if (seedForm.payerType) setValue("payerType", seedForm.payerType);
    if (seedForm.policyNumber) setValue("policyNumber", seedForm.policyNumber);
    if (seedForm.pmjayId) setValue("pmjayId", seedForm.pmjayId);
    if (seedForm.preApprovalId) setValue("preApprovalId", seedForm.preApprovalId);
    return undefined;
  }, [embedded, seedForm, loadingInitial, setValue]);

  const handleWardBedConfirm = (wardId, roomId) => {
    const ward = wards.find((w) => w._id === wardId);
    const room = ward?.rooms?.find((r) => r._id === roomId);
    
    if (ward && room) {
      const displayValue = `${ward.name} - ${room.name}`;
      setSelectedWardBed(displayValue);
      setValue("wardBed", JSON.stringify({ wardId, roomId }));
    }
  };

  const handleWardBedClick = () => {
    setWardBedDrawerOpen(true);
  };

  const onSubmit = async (formData) => {
    if (submitLockRef.current) return;
    submitLockRef.current = true;
    setIsSubmitting(true);
    // console.log(formData,"formData");
    try {
      const admittedOn = combineToAdmittedOn(
        formData.admissionDate,
        formData.admissionTime
      );

      // Parse wardBed to get wardId and roomId
      let wardId, roomId;
      try {
        const wardBedData = JSON.parse(formData.wardBed || "{}");
        wardId = wardBedData.wardId;
        roomId = wardBedData.roomId;
      } catch {
        wardId = null;
        roomId = null;
      }

      // In edit mode, fall back to admissionData if form lookup fails
      let ward = (wards || []).find((w) => w._id === wardId);
      let room = ward?.rooms?.find((r) => r._id === roomId);
      
      // If not found and in edit mode, use data from admissionData
      if (isEditModeState && admissionData) {
        if (!ward && admissionData?.ward?.id) {
          ward = {
            _id: admissionData.ward.id,
            name: admissionData.ward.title,
          };
        }
        if (!room && admissionData?.room?.id) {
          room = {
            _id: admissionData.room.id,
            name: admissionData.room.title,
          };
        }
      }
      const dept = (departmentsRoles || []).find(
        (d) => d.departmentId === formData.departmentId
      );
      const doctor = (dept?.doctors || []).find(
        (doc) => doc.doctorId === formData.admittingDoctorId
      );
      const tokenData = getTokenData();
      const hospitalId = tokenData?.clinic_id;

      const payload = {
        details: {
          id: String(patientDetails?.patientUniqueId ?? patientDetails?.patientUniqueId ?? ""),
          pm_pid: patientDetails?.patientId || "",
          name: name === "-" ? "" : name,
          gender: toUpperSafe(gender, ""),
          prefix: prefix || "",
          age: typeof ageYears === "number" ? ageYears : "",
          contact:
            patientData?.pm_contact_no ??
            patientDetails?.contact ?? 
            patientDetails?.contactNumber ?? 
            "",
          address:
            patientData?.patient_address ??
            patientData?.pm_address ??
            patientDetails?.address ?? 
            "",
          bloodGroup:
            patientData?.pm_blood_group ??
            patientDetails?.bloodGroup ??
            patientData?.pm_blood_group ??
            "",
          abha_number: formData.abhaRegistrationNumber || "",
          abha_address: formData.abhaId || "",
          pmjay_id: formData.pmjayId || "",
        },
        ward: {
          id: ward?._id || admissionData?.ward?.id || "",
          title: ward?.name || admissionData?.ward?.title || "",
        },
        room: {
          id: room?._id || admissionData?.room?.id || "",
          title: room?.name || admissionData?.room?.title || "",
        },
        doctor: {
          id:
            doctor?.doctorId ||
            patientDetails?.primaryConsultant?.id ||
            patientDetails?.doctorId ||
            "",
          name:
            doctor?.doctorName || patientDetails?.primaryConsultant?.name || "",
          speciality:
            doctor?.speciality ||
            patientDetails?.primaryConsultant?.speciality ||
            "",
          role: doctor?.role || patientDetails?.primaryConsultant?.role || "",
        },
        doctorId: tokenData?.user_id || null,
        hospitalId: hospitalId || 0,
        admittedOn,
        referral: admissionData?.referral || false,
        isDischarged: admissionData?.isDischarged || false,
        sentForApproval: admissionData?.sentForApproval || false,
        mrno:"0",
        visitno:"0",
        encounterno:"0",
        admissionNo:admissionData?.admissionNo || "",
        metadata: {
          category: formData.patientCategory || "",
          haveMLC: formData.mlcNumber && formData.mlcNumber.trim() !== "" ? true : false,
          mlcno: formData.mlcNumber || "0",
          caretaker: formData.careTaker || "",
          contactno: formData.contactNo || "",
          relationship: formData.relationship || "",
          insuranceno: formData.insuranceNumber || "",
          policyno: formData.policyNumber || "",
          tpano: formData.tpaNumber || "",
          preApprovalId: formData.preApprovalId || "",
          payer: formData.payer || "",
          payerType: formData.payerType || "",
        },
      };

    //   console.log(payload,"payload");

      if (isEditModeState && admissionData?.admissionId) {
        // Edit mode - call edit API
        // Remove fields that shouldn't be in edit payload based on curl:
        const editPayload = { ...payload };
        delete editPayload.sentForApproval;

        // console.log(editPayload,"editPayload");
        
        await dispatch(editAdmission({
          admissionId: admissionData.admissionId,
          data: editPayload,
        }));
        message.success("Admission updated successfully");
      } else {
        // Create mode
        const checkIfAdmitted = await dispatch(
          checkPatientAdmitted({
            patientId: patientDetails?.patientUniqueId ?? patientDetails?.patientId ?? "",
          })
        );
        if (!!checkIfAdmitted.payload.alreadyAdmitted) {
          message.error("Patient is already admitted");
          return;
        }

        const createPayload = { ...payload };
        delete createPayload.admissionNo;
        const created = await ApiIpdService.createAdmission(createPayload);
        if (embedded && typeof onAdmitted === "function") {
          const body = created?.data?.data || created?.data || created || {};
          const admissionId = body.admissionId || body.admission_id || "";
          try {
            await onAdmitted({
              admissionId,
              admissionNo: body.admissionNo || body.admission_no || body.details?.admissionNo || admissionId || "",
              ward: body.ward?.title || payload.ward?.title || "",
              bed: body.room?.title || payload.room?.title || "",
              admittedOn: payload.admittedOn,
              payload,
            });
            message.success("Admission created successfully");
          } catch (linkErr) {
            message.error(linkErr?.message || "Could not update the NHCX admission");
          }
          return;
        }
        message.success("Admission created successfully");
      }

      navigate(`/ipd/inPatients`, {
        replace: true,
      });
    } catch (err) {
      console.error("Create/Edit Admission Error:", err);
      message.error(
        err?.response?.data?.message ||
          `Unable to ${isEditModeState ? "update" : "create"} admission. Please try again.`
      );
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  const renderSectionFields = (fieldIds) =>
    fieldIds.map((fieldId) => {
      if (fieldId === "pmjayId" && payerTypeValue !== "PMJAY") return null;
      const field = FIELD_SCHEMA.find((f) => f.id === fieldId);
      if (!field) return null;
      const fieldValue = watch(field.id);
      const shouldMarkMissing =
        isPatientSelected &&
        REQUIRED_FIELD_IDS.includes(field.id) &&
        (!fieldValue || (typeof fieldValue === "string" && !fieldValue.trim())) &&
        (isSubmitted || touchedFields?.[field.id]);

      return (
          <div
            key={field.id}
            className={`${styles.field} ${
              errors[field.id] || shouldMarkMissing ? styles.missing : ""
            }`}
          >
            <span className={styles.label}>
              {field.label.replace("*", "")}
              {/\*/.test(field.label) && <span> *</span>}
            </span>
            <FieldRenderer
              field={field}
              invalid={Boolean(errors[field.id] || shouldMarkMissing)}
              control={control}
              wards={wards}
              departmentsRoles={departmentsRoles}
              selectedDepartmentId={selectedDepartmentId}
              selectedWardId={selectedWardId}
              doctorsList={doctorsList}
              onDepartmentChange={handleDepartmentChange}
              onWardChange={handleDepartmentChange}
              onSearchDoctors={(q) =>
                dispatch(fetchFilters({ field: "doctor", search: q }))
              }
              onWardBedClick={handleWardBedClick}
              selectedWardBed={selectedWardBed}
              payerValue={payerValue}
              payerTypeValue={payerTypeValue}
            />
            {errors[field.id] && (
              <div className={styles.error} role="alert">{errors[field.id]?.message}</div>
            )}
          </div>
      );
    });

  const BoldWordInName = ({ name, boldWord }) => {
    // Split the name into parts based on the bold word
    const parts = name.split(new RegExp(`(${boldWord})`, "i"));

    // Map through the parts and apply different styles to the bold word
    const formattedName = parts.map((part, index) => {
      if (part.toLowerCase() === boldWord.toLowerCase()) {
        // If the part matches the bold word, render it in bold
        return (
          <b key={index}>{part}</b>
        );
      } else {
        return <span key={index}>{part}</span>;
      }
    });

    return formattedName;
  };

  const PatientPlank = (patient) => (
    <div
      className={styles.option}
      onClick={() => {
        setAutoCompleteFlagName(false);
        onSelect(patient);
      }}
    >
      <span className={styles.optionName}>
        {patient.pm_salutation && patient.pm_salutation}{" "}
        <BoldWordInName name={patient.pm_fullname} boldWord={searchQuery} />{" "}
        ({patientDemographics(patient.pm_gender, patient.ageYears)})
      </span>
      <span>
        <em>Mobile </em>
        <BoldWordInName name={patient.pm_contact_no} boldWord={searchQuery} />
      </span>
      <span>
        <em>ID </em>
        <BoldWordInName name={patient.pm_pid} boldWord={searchQuery} />
      </span>
    </div>
  );

  const onSearchName = useCallback(
    (query) => {
      setSearchQueryName(query);
    },
    [setSearchQueryName]
  );

  const onSearchMobile = useCallback(
    (query) => {
      setSearchQueryMobile(query);
    },
    [setSearchQueryMobile]
  );

  useEffect(() => {
    if (searchQueryName || searchQueryMobile) {
      const timeOutId = setTimeout(() => {
        dispatch(
          searchPatients({
            searchQuery: searchQueryName || searchQueryMobile,
            company: "",
          })
        );
      }, 500);
      return () => {
        clearTimeout(timeOutId);
      };
    } else {
      dispatch(clearSearch());
    }
  }, [searchQueryName, searchQueryMobile]);

  useEffect(() => {
    const data = [];
    if (patients) {
      if (patients.length === 0 && searchQuery.length > 0) {
        data.push({
          key: -2,
          label: <div>{error}</div>,
        });
      } else {
        patients.map((patient) => {
          return data.push({
            key: JSON.stringify(patient),
            value: patient.pm_pid,
            label: PatientPlank(patient),
          });
        });
      }
    }
    // Add "Add New Patient" option for non-Zydus users
    if (!isGenxIntegratedIpdHospital()) {
      data.push({
        key: -1,
        value: "Add New Patient",
        label: (
          <span className={styles.addPatientOption}>
            <TPIcon name="essential:add" size={18} aria-hidden="true" />
            Add New Patient
          </span>
        ),
      });
    }
    setPatientSearchOptions(data);
  }, [patients, searchQuery, error]);

  const goToAddPatient = () => {
    setAutoCompleteFlagName(false);
    // The sidebar has no Parent Link section yet: those hospitals keep the page.
    if (!isParentLinkEnabled()) {
      setAddPatientOpen(true);
      return;
    }
    navigate("/ipd/add-new-patient", {
      state: {
        from: "/ipd/create-admission",
        returnPath: "/ipd/create-admission",
      },
    });
  };

  const onSelect = (value, option) => {
    // Check if "Add New Patient" was selected
    if (option?.key === -1 || value === "Add New Patient") {
      goToAddPatient();
      return;
    }

    // Handle patient selection
    try {
      const patient = typeof option?.key === 'string' ? JSON.parse(option.key) : option?.key;
      if (patient && patient.pm_pid) {
        setPatientDetails({
          patientName: patient.pm_fullname,
          mobileNumber: patient.pm_contact_no,
          patientUniqueId: patient.patient_unique_id,
          patientId: patient.pm_pid,
        });
        setPatientData(patient);
        setPatientSearchOptions([]);
        setSearchQueryMobile("");
        setSearchQueryName("");
        setIsEditingName(false);
        fetchAbhaDetailsAndSetForm(patient.patient_unique_id || patient.pm_pid);
      }
    } catch (error) {
      console.error("Error parsing patient data:", error);
    }
  };

  useEffect(() => {
    if (isEditingName && nameAutoCompleteRef.current) {
      nameAutoCompleteRef.current.focus();
    }
  }, [isEditingName]);

  // Handle patient data from URL query parameters (cross-domain)
  useEffect(() => {
    const patientDataParam = searchParams.get('patientData');
    if (patientDataParam && !patient_data && !isEditModeState && !patientData) {
      try {
        // Decode base64 and parse JSON
        const decodedData = decodeURIComponent(atob(patientDataParam));
        const parsedPatientData = JSON.parse(decodedData);

        // console.log(parsedPatientData,"parsedPatientData");
        // console.log(patientData,"patientData");
        if (parsedPatientData) {
          setPatientData(parsedPatientData);
          setPatientDetails({
            patientName: parsedPatientData.pm_fullname || parsedPatientData.name || "",
            mobileNumber: parsedPatientData.pm_contact_no || parsedPatientData.contact || "",
            patientUniqueId: parsedPatientData.patient_unique_id || parsedPatientData.id || "",
            patientId: parsedPatientData.pm_pid || parsedPatientData.patientId || "",
          });
          setIsEditingName(false);
          fetchAbhaDetailsAndSetForm(
            parsedPatientData.patient_unique_id || parsedPatientData.pm_pid || parsedPatientData.id || parsedPatientData.patientId
          );

          // Clean up URL after reading the data
          const newSearchParams = new URLSearchParams(searchParams);
          newSearchParams.delete('patientData');
          navigate(
            { pathname: location.pathname, search: newSearchParams.toString() },
            { replace: true }
          );
        }
      } catch (error) {
        console.error("Error parsing patient data from URL:", error);
        message.error("Failed to load patient data from URL");
      }
    }
  }, [searchParams, patient_data, isEditModeState, patientData, navigate, location.pathname, fetchAbhaDetailsAndSetForm]);

  const applyNewPatient = useCallback((newPatient) => {
    setPatientData(newPatient);
    setPatientDetails({
      patientName: newPatient.pm_fullname,
      mobileNumber: newPatient.pm_contact_no,
      patientUniqueId: newPatient.patient_unique_id,
      patientId: newPatient.pm_pid,
    });
    setIsEditingName(false);
    fetchAbhaDetailsAndSetForm(newPatient.patient_unique_id || newPatient.pm_pid);
  }, [fetchAbhaDetailsAndSetForm]);

  // Handle return from AddNewPatient page with new patient data
  useEffect(() => {
    if (patient_data && !isEditModeState && !patientData) {
      applyNewPatient(patient_data);
    }
  }, [patient_data, isEditModeState, patientData, applyNewPatient]);

  // Folded sections stay mounted, so values and validation are kept. A section
  // with an error always shows it.
  const [folded, setFolded] = useState({});
  const isOpen = (section) =>
    !folded[section.key] || section.fieldIds.some((id) => errors[id]);

  const onPatientAdded = (newPatient) => {
    if (!newPatient) return;
    window.Moengage?.track_event("TP_Patient_added", {
      clinic_name: getClinicName(profile?.hospital_data),
      patient_number: newPatient.pm_contact_no,
      patient_id: newPatient.patient_unique_id,
    });
    applyNewPatient(newPatient);
  };

  const demographics = patientDemographics(
    patientData?.pm_gender || patientDetails?.gender,
    patientData?.ageYears ?? patientDetails?.ageYears
  );

  return (
    <div className={`create-admission-page-container ${styles.page} ${styles.create}${embedded ? " is-embedded" : ""}`}>
      {addPatientOpen && (
        <AddPatientDrawer
          open
          onClose={() => setAddPatientOpen(false)}
          onSaved={onPatientAdded}
        />
      )}
      <SubHeader
        showConfirmAdmissionButton={isPatientSelected}
        headerTitle={isEditModeState ? "Edit Admission" : "Create New Admission"}
        onConfirmAdmissionClick={() => handleSubmit(onSubmit)()}
        isConfirmDisabled={isConfirmDisabled || isSubmitting}
        isConfirmLoading={isSubmitting}
        helperMessage={helperMessage}
        onDisabledClick={() => {
          if (helperMessage) {
            message.warning(helperMessage);
          }
        }}
        isEditMode={isEditModeState}
        hideBack={embedded}
      />
      <div className="create-admission-page">
        <section className={styles.card}>
          <div className={styles.head}>
            <TPIcon name="profile-circle" variant="bulk" size={20} />
            Patient Details
          </div>
          <div className={styles.body}>
            {(isPatientSelected || lockPatient) && (
              <div className={styles.patient}>
                <span className={styles.name}>
                  {patientData?.pm_fullname ||
                    patientData?.patientName ||
                    patientDetails?.patientName ||
                    "-"}{" "}
                  {demographics && <span className={styles.demo}>({demographics})</span>}
                </span>
                <span className={styles.fact}>
                  <em>Mobile </em>
                  {patientData?.pm_contact_no ||
                    patientData?.mobileNumber ||
                    patientDetails?.mobileNumber ||
                    "-"}
                </span>
                <span className={styles.fact}>
                  <em>Patient ID </em>
                  {patientData?.pm_pid ||
                    patientData?.pmPid ||
                    patientDetails?.patientId ||
                    "-"}
                </span>
                {!lockPatient && !isEditingName && (
                  <Button
                    variant="ghost"
                    theme="primary"
                    size="sm"
                    leftIcon={<TPIcon name="edit-2" size={16} />}
                    onClick={() => setIsEditingName(true)}
                  >
                    Change
                  </Button>
                )}
              </div>
            )}
            {isEditingName && !lockPatient && (
                <AutoComplete
                  ref={nameAutoCompleteRef}
                  value={searchQueryName}
                  onSearch={(value) => {
                    setSearchQueryName(value);
                    onSearchName(value);
                    onSearchMobile(value);
                  }}
                  options={patientSearchOptions}
                  onSelect={onSelect}
                  className="w-100"
                  open={autoCompleteFlagName}
                  onFocus={() => {
                    setAutoCompleteFlagName(true);
                  }}
                  onBlur={() => {
                    setTimeout(() => {
                      setAutoCompleteFlagName(false);
                      setIsEditingName(true);
                    }, 200);
                  }}
                  popupClassName={POPUP_CLASS}
                >
                  <Input
                    placeholder="Search by Patient's Name, Mobile number or Id"
                    prefix={<TPIcon name="search-normal" size={18} />}
                    suffix={
                      searchQueryName.length > 0 && (
                        <Button
                          variant="ghost"
                          theme="neutral"
                          size="sm"
                          className={styles.clear}
                          aria-label="Clear search"
                          icon={<TPIcon name="essential:close-circle" size={18} />}
                          onClick={() => {
                            setSearchQueryName("");
                            setSearchQueryMobile("");
                          }}
                        />
                      )
                    }
                  />
                </AutoComplete>
            )}
          </div>
        </section>

        {!isPatientSelected && !lockPatient && (
          <IpdEmptyState icon="user-search" title="Find a patient to start">
            {helperMessage}
          </IpdEmptyState>
        )}

        <Spin spinning={loadingInitial && (isPatientSelected || lockPatient)}>
          {isPatientSelected && (
            <form onSubmit={handleSubmit(onSubmit)}>
              {SECTION_LAYOUT.map((section) => (
                <section className={styles.card} key={section.key}>
                  <button
                    type="button"
                    className={styles.head}
                    aria-expanded={isOpen(section)}
                    onClick={() =>
                      setFolded((prev) => ({ ...prev, [section.key]: !prev[section.key] }))
                    }
                  >
                    <TPIcon name={section.icon} variant="bulk" size={20} />
                    {section.title}
                    <TPIcon name="arrow-down4" size={16} />
                  </button>
                  <div className={styles.body} hidden={!isOpen(section)}>
                    <div className={styles.grid}>
                      {renderSectionFields(section.fieldIds)}
                    </div>
                  </div>
                </section>
              ))}
            </form>
          )}
        </Spin>
      </div>

      <WardBedDrawer
        open={wardBedDrawerOpen}
        onClose={() => setWardBedDrawerOpen(false)}
        wards={wards}
        selectedWardId={selectedWardId}
        selectedRoomId={selectedRoomId}
        onConfirm={handleWardBedConfirm}
      />
    </div>
  );
}
