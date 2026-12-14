import React, { useEffect, useMemo, useState } from "react";
import { Button, Drawer, Select, message } from "antd";
import { useDispatch, useSelector } from "react-redux";
import {
  createCrossConsultation,
  fetchTransferDepartments,
  fetchTransferEmployees,
  fetchTransferSpecialities,
} from "../../../../redux/ipd/ipdSlice";
import "./TransferDoctorDepartmentDrawer.scss";
import { Button as TesseractButton, TPIcon } from "@dhspl-tatvacare/tesseract-ui";
import { withDr } from "../../presentation/ipdNames";
import popupStyles from "../../presentation/IpdPopup.module.scss";
import styles from "./ListDrawer.module.scss";

const getPagedContent = (response) => {
  if (Array.isArray(response?.content)) return response.content;
  if (Array.isArray(response?.data?.content)) return response.data.content;
  if (Array.isArray(response)) return response;
  return [];
};

const getEmployees = (response) => {
  if (Array.isArray(response?.employees)) return response.employees;
  if (Array.isArray(response?.data?.employees)) return response.data.employees;
  if (Array.isArray(response)) return response;
  return [];
};

const TransferDoctorDepartmentDrawer = ({
  open,
  onClose,
  patientData,
}) => {
  const dispatch = useDispatch();
  const { transferMasters = {} } = useSelector((state) => state.ipd);

  const [selectedDepartmentId, setSelectedDepartmentId] = useState(null);
  const [selectedSpecialityCode, setSelectedSpecialityCode] = useState(null);
  const [selectedDoctorId, setSelectedDoctorId] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const currentDepartment = patientData?.doctor?.speciality;
  const currentDoctor = patientData?.doctor?.name;
  const currentDoctorId = patientData?.doctor?.id;

  const departments = useMemo(() => {
    return getPagedContent(transferMasters?.departments);
  }, [transferMasters?.departments]);

  const specialities = useMemo(() => {
    if (!selectedDepartmentId) return [];
    return getPagedContent(
      transferMasters?.specialitiesByDepartment?.[selectedDepartmentId]
    );
  }, [selectedDepartmentId, transferMasters?.specialitiesByDepartment]);

  const doctorsBySpeciality = useMemo(() => {
    if (!selectedSpecialityCode) return [];
    return getEmployees(
      transferMasters?.employeesBySpeciality?.[selectedSpecialityCode]
    );
  }, [selectedSpecialityCode, transferMasters?.employeesBySpeciality]);

  const selectedDepartment = useMemo(() => {
    return departments.find(
      (d) => d?.deptId?.toString() === selectedDepartmentId?.toString()
    );
  }, [departments, selectedDepartmentId]);

  const selectedSpeciality = useMemo(() => {
    return specialities.find(
      (s) => s?.code?.toString() === selectedSpecialityCode?.toString()
    );
  }, [specialities, selectedSpecialityCode]);

  const selectedDoctor = useMemo(() => {
    return doctorsBySpeciality.find(
      (doc) => doc?.employeeId?.toString() === selectedDoctorId?.toString()
    );
  }, [doctorsBySpeciality, selectedDoctorId]);

  useEffect(() => {
    if (open && (!departments || departments.length === 0)) {
      dispatch(fetchTransferDepartments());
    }
  }, [open, departments, dispatch]);

  useEffect(() => {
    if (!open || !selectedDepartmentId) return;
    if (!transferMasters?.specialitiesByDepartment?.[selectedDepartmentId]) {
      dispatch(fetchTransferSpecialities({ departmentId: selectedDepartmentId }));
    }
  }, [
    open,
    selectedDepartmentId,
    transferMasters?.specialitiesByDepartment,
    dispatch,
  ]);

  useEffect(() => {
    if (!open || !selectedSpecialityCode) return;
    if (!transferMasters?.employeesBySpeciality?.[selectedSpecialityCode]) {
      dispatch(fetchTransferEmployees({ speciality: selectedSpecialityCode }));
    }
  }, [
    open,
    selectedSpecialityCode,
    transferMasters?.employeesBySpeciality,
    dispatch,
  ]);

  useEffect(() => {
    if (!open) {
      setSelectedDepartmentId(null);
      setSelectedSpecialityCode(null);
      setSelectedDoctorId(null);
      setSubmitting(false);
    }
  }, [open]);

  const admissionId =
    patientData?.admissionId ||
    patientData?.admission_id ||
    patientData?.admission?.id ||
    patientData?._id;

  const handleSave = async () => {
    if (
      !selectedDepartmentId ||
      !selectedSpecialityCode ||
      !selectedDoctorId ||
      !admissionId
    ) {
      return;
    }
    if (!selectedDoctor?.empNo || !selectedSpeciality?.id) {
      message.warning("Selected doctor or speciality details are incomplete");
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        admissionId: admissionId?.toString(),
        referredDoctorEmpNo: selectedDoctor?.empNo,
        referredDepartmentId: selectedDepartmentId?.toString(),
        referredSpecialityId: selectedSpeciality?.id?.toString(),
        referredSpecialityCode: selectedSpecialityCode,
        referredSpecialityLabel: selectedSpeciality?.speciality,
        priorityCode: "STAT",
      };
      const res = await dispatch(
        createCrossConsultation(payload)
      );

      if (res?.payload?.status === 400) {
        message.warning(
          res?.payload?.data?.message || "Unable to Cross Consult"
        );
      } else if (res?.error) {
        message.error(
          res?.error?.message ||
            res?.payload?.message ||
            "Unable to Cross Consult"
        );
      } else {
        message.success("Cross consultation request created successfully");
        onClose?.();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const isSaveDisabled =
    !selectedDepartmentId ||
    !selectedSpecialityCode ||
    !selectedDoctorId ||
    !selectedDoctor?.empNo ||
    !selectedSpeciality?.id ||
    !admissionId ||
    submitting;

  return (
    <Drawer
      open={open}
      width="min(720px, 100vw)"
      onClose={onClose}
      closeIcon={false}
      destroyOnClose
      rootClassName={popupStyles.scope}
      className={`transfer-doctor-department-drawer ${styles.drawer}`}
    >
      <div className="drawer-header">
        <div className="header-left">
          <span className="header-title">Cross Consultation</span>
        </div>
        <div className={styles.actions}>
        <Button
          type="primary"
          onClick={handleSave}
          disabled={isSaveDisabled}
          loading={submitting}
        >
          Save
        </Button>
          <TesseractButton variant="ghost" theme="neutral" size="sm" className={styles.close} aria-label="Close" title="Close"
            icon={<TPIcon name="close-square" variant="bold" size={24} />} onClick={onClose} />
        </div>
      </div>

      <div className="drawer-body">
        <div className="current-info">
          <div className="info-block">
            <p className="label">Current Admitted Department</p>
            <div className="value-box">{currentDepartment || "-"}</div>
          </div>
          <div className="info-block">
            <p className="label">Current Admitted Doctor</p>
            <div className="value-box">{withDr(currentDoctor)}</div>
          </div>
        </div>

        <div className="transfer-separator">
          <span>Transfer to</span>
        </div>

        <div className="field-block">
          <p className="label">Select Department <span className={styles.required}>*</span></p>
          <Select
            aria-label="Select Department"
            aria-required="true"
            placeholder="Search & Select by Department name"
            showSearch
            optionFilterProp="label"
            value={selectedDepartmentId}
            onChange={(value) => {
              setSelectedDepartmentId(value);
              setSelectedSpecialityCode(null);
              setSelectedDoctorId(null);
            }}
            loading={transferMasters?.loadingDepartments}
            className="wide-select"
            options={(departments || []).map((d) => ({
              value: d?.deptId,
              label: d?.deptName,
            }))}
          />
        </div>

        <div className="field-block">
          <p className="label">Select Speciality <span className={styles.required}>*</span></p>
          <Select
            aria-label="Select Speciality"
            aria-required="true"
            placeholder="Search & Select by Speciality name"
            showSearch
            optionFilterProp="label"
            value={selectedSpecialityCode}
            onChange={(value) => {
              setSelectedSpecialityCode(value);
              setSelectedDoctorId(null);
            }}
            loading={transferMasters?.loadingSpecialities}
            className="wide-select"
            disabled={!selectedDepartmentId}
            options={specialities.map((speciality) => ({
              value: speciality?.code,
              label: speciality?.speciality,
            }))}
          />
        </div>

        <div className="field-block">
          <p className="label">Select Doctor <span className={styles.required}>*</span></p>
          <Select
            aria-label="Select Doctor"
            aria-required="true"
            placeholder="Search & Select by Doctor name"
            showSearch
            optionFilterProp="label"
            value={selectedDoctorId}
            onChange={(value) => setSelectedDoctorId(value)}
            loading={transferMasters?.loadingEmployees}
            className="wide-select"
            disabled={!selectedSpecialityCode}
            options={doctorsBySpeciality.map((doc) => {
              const docId = doc?.employeeId;
              const isCurrent =
                currentDoctorId &&
                currentDoctorId?.toString() === docId?.toString();
              const baseLabel = withDr(doc?.empFullName);
              return {
                value: docId,
                label: isCurrent ? `${baseLabel} (Current Doctor)` : baseLabel,
                disabled: isCurrent,
              };
            })}
          />
        </div>
      </div>
    </Drawer>
  );
};

export default TransferDoctorDepartmentDrawer;
