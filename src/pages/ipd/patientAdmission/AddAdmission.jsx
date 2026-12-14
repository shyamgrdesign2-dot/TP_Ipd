import React, { useCallback, useEffect, useRef, useState } from "react";
import { Input, Skeleton } from "antd";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import dayjs from "dayjs";
import { clearPatientsSearch } from "../../../redux/ipd/ipdSlice";
import { searchPatients } from "../../../redux/appointmentsSlice";
import IpdEmptyState from "../presentation/IpdEmptyState";
import IpdPageHeader from "../presentation/IpdPageHeader";
import { patientDemographics } from "../presentation/IpdPatientIdentity";
import styles from "../presentation/IpdAdmission.module.scss";

function calcAgeFromDOB(dobISO) {
  if (!dobISO) return null;
  const dob = dayjs(dobISO);
  if (!dob.isValid()) return null;
  const totalMonths = dayjs().diff(dob, "month");
  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;
  return { years, months };
}

const COUNTRY_CODES = ["+91", "+1", "+44", "+61", "+81"];

export default function AddAdmission() {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const { loading, patients: list } = useSelector((state) => state.records);
  const [countryCode, setCountryCode] = useState("+91");
  const [mobile, setMobile] = useState("");

  // debounce
  const debounceRef = useRef();
  const triggerSearch = useCallback((code, mob) => {
    if (!mob || mob.trim().length < 3) {
      dispatch(clearPatientsSearch());
      return;
    }
    dispatch(searchPatients({ searchQuery: mob.trim(), company: "zydus" }));
  }, []);

  const onMobileChange = (e) => {
    const val = e?.target?.value || "";
    setMobile(val);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      triggerSearch(countryCode, val);
    }, 400);
  };

  useEffect(() => {
    clearTimeout(debounceRef.current);
    if (mobile.trim()) {
      debounceRef.current = setTimeout(
        () => triggerSearch(countryCode, mobile),
        300
      );
    }
    // cleanup on unmount
    return () => clearTimeout(debounceRef.current);
  }, [countryCode]); // eslint-disable-line

  const onSelectPatient = (patient) => {
    const ageObj = calcAgeFromDOB(patient?.dob);
    const zydusAdditionalData = {
      dobStr: patient?.dobStr || "",
      status: patient?.patientstatus,
      registrationdate: patient?.registrationdate,
      registrationdatestr: patient?.registrationdatestr || "",
      hospital: patient?.hospital,
      email: patient?.email || "",
      dob: patient?.dob,
    }
    const patientDetails = {
      id: patient?.patientId || patient?._id,
      name: patient?.patientname,
      gender: patient?.gender,
      contact: patient?.mobilenumber || patient?.phone,
      mrno: patient?.mrno || patient?.mrNo,
      prefix: patient?.prefix,
      age: ageObj?.years,
      ageMonths: ageObj?.months,
      bloodGroup: patient?.bloodGroup,
      zydusAdditionalData
    };

    navigate("/ipd/patient-admission", { state: { patientDetails } });
  };

  const demographics = (p) => {
    const age = typeof p?.age === "number" ? null : calcAgeFromDOB(p?.dob);
    return patientDemographics(p?.gender, age ? `${age.years}Y ${age.months}M` : p?.age);
  };

  const handleBackClick = () => {
    navigate("/ipd/inPatients", { replace: true });
  };

  return (
    <div className={styles.page}>
      <IpdPageHeader title="Add Admission" onBack={handleBackClick} />
      <div className={styles.zydus}>
        <Input
          placeholder="Enter Patient's Name / Mobile Number"
          value={mobile}
          onChange={onMobileChange}
          allowClear
          inputMode="numeric"
        />
        <p className={styles.listTitle}>Existing Patients</p>
        {loading ? (
          <Skeleton active title paragraph={{ rows: 3 }} />
        ) : list && list.length > 0 ? (
          <div>
            {list.map((item) => (
              <button
                type="button"
                key={item?.patientId || item?._id || item?.mrno}
                className={styles.result}
                onClick={() => onSelectPatient(item)}
              >
                <span className={styles.name}>
                  {item?.prefix || ""} {item?.patientname || "-"}{" "}
                  <span>{demographics(item) && `(${demographics(item)})`}</span>
                </span>
                <span>
                  Mobile {item?.mobilenumber || item?.contact || item?.phone || "-"}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <IpdEmptyState icon="user-search" title="No patients found" />
        )}
      </div>
    </div>
  );
}
