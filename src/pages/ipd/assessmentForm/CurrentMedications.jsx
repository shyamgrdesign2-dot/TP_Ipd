import React from "react";
import "./styles.scss";
import MedicationsBox from "../../../components/MedicationsBox";
import { useSelector } from "react-redux";
import { isMobile } from "react-device-detect";
// import IpdMedicationBox from "../../../components/ipdMedicationBox";
import MedicationBoxIpd from "../../../components/medicationBoxIpd";
import { isGenxIntegratedIpdHospital } from "../../../utils/utils";
import MedicationReadonlyTable from "../components/MedicationReadonlyTable";

const CurrentMedications = (props) => {
  const { isEditable = true, isDischargeSummary = false } = props || {};
  let { medicationData } = useSelector((state) => state.prescription);

  if (!isEditable && !medicationData?.length) return null;

  return (
    <div
      className={`ipdaf-medication-box-container ${
        !isEditable ? "ipdaf-medication-box-container-readonly" : ""
      }`}
    >
      {isEditable ? (
        isMobile ? (
          <MedicationBoxIpd isEditable={isEditable} isIpd={isGenxIntegratedIpdHospital()} />
        ) : (
          <MedicationsBox isEditable={isEditable} isDischargeSummary={isDischargeSummary} isIpd={isGenxIntegratedIpdHospital()} />
        )
      ) : (
        <MedicationReadonlyTable
          medications={medicationData}
          title="Meds (Rx)"
        />
      )}
    </div>
  );
};

export default CurrentMedications;
