import React from "react";
import { useLocation } from "react-router-dom";

import { ADD } from "../../../utils/constants";

import PatientForm from "../../../components/PatientForm";
import SubHeader from "../createAdmission/components/SubHeader";
import { isMobile } from "react-device-detect";
import styles from "../presentation/IpdAdmission.module.scss";

function IpdAddNewPatient() {
    const { state } = useLocation();
    const { patient_data } = state != null && state;

    return (
        <div className={isMobile ? undefined : `${styles.page} ${styles.addPatient}`}>
            { !isMobile && (
                <SubHeader headerTitle="Add New Patient" backButton={true} backButtonPath="/ipd/create-admission" showConfirmAdmissionButton={false} />
            )}
            <PatientForm mode={ADD} patient_data={patient_data} />
        </div>
    );
}

export default React.memo(IpdAddNewPatient);

