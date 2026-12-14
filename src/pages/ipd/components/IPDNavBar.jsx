import React from "react";
import { NavLink } from "react-router-dom";
import { TPIcon } from "@dhspl-tatvacare/tesseract-ui";
import styles from "../presentation/IpdSidebar.module.scss";
import { getTokenData, isGenxIntegratedIpdHospital } from "../../../utils/utils";
import axios from "axios";
import config from "../../../config";
import { env } from "../../../EnvironmentConfig";
import { GB_ZYDUS_USER, NHCX_NAV_USER_IDS } from "../../../utils/constants";
import { useFeatureIsOn } from "@growthbook/growthbook-react";
import { isReceptionistDashboard } from "../../../utils/receptionistDashboard";
import usePermission from "../../../hooks/usePermission";
import { IPD_PRIVILEGES } from "../../../utils/genxPrivileges";

// Match the HMS V3 module rail chip without changing NavLink navigation semantics.
function RailIcon({ name, active }) {
  return <span className={styles.iconChip} aria-hidden="true"><TPIcon name={name} size={20} variant={active ? "bulk" : "linear"} /></span>;
}

function IPDNavbar() {
  const isZydusUserAccessableFromGB = useFeatureIsOn(GB_ZYDUS_USER);
  const canEditDischargeConfig = usePermission(IPD_PRIVILEGES.LOOKUP_EDIT);
  async function SSO_TO_PM() {
    const tokenData = await getTokenData();
    try {
      const sendData = {
        doctor_unique_id: tokenData?.doctor_unique_id,
        mobile_no: tokenData?.mobile_no,
        clinic_id: tokenData?.clinic_id,
        hm_business_id: tokenData?.hospital_business_id,
        from: "app",
      };

      const formData = new FormData();
      Object.keys(sendData).forEach((key) => {
        formData.append(key, sendData[key]);
      });

      const response = await axios.post(config.sso_to_pm_url, formData, {
        auth: {
          username: config.sso_to_pm_username,
          password: config.sso_to_pm_password,
        },
      });

      return response.data;
    } catch (err) {
      console.log(err.message);
      console.log(err.response?.status);
    }
  }

  // Ward & bed management is not exposed to the receptionist inside the Kea iframe.
  const isReceptionistIframe = isReceptionistDashboard();

  const isZydusHospital =
    getTokenData()?.hospital_business_id == env.zydus_business_id;
  const isGenxIntegratedHospital = isGenxIntegratedIpdHospital();
  const izZydusUser = isZydusHospital && isZydusUserAccessableFromGB;
  const isMaheUser = isGenxIntegratedHospital;

  // Zydus no longer gets Intimate Discharge in the nav — MAHE only.
  const showNhcxNav = NHCX_NAV_USER_IDS.includes(Number(getTokenData()?.user_id));
  const showIntimateDischargeNav = isMaheUser;
  // v0.8 — GenX's pre-discharge-planning bucket (DISCHARGE_PLANNED, between In-Patients and
  // Intimate Discharge in their status order). MAHE only, same as the other discharge tabs.
  const showDischargePlannedNav = isMaheUser;
  const showDischargeQueueNav = izZydusUser || isMaheUser;
  console.log('INTEL ==> isMaheUser', isZydusHospital, isGenxIntegratedHospital, isMaheUser, showIntimateDischargeNav, showDischargeQueueNav)

  const handleWardBedManagementClick = async () => {
    // SSO_TO_PM().then(async (data) => {
    //   if (data.success == 200) {
    //     await window.open(`${data.url}&module=ipd&key=print`, "_blank");
    //   }
    // });
  };

  return (
    <div className={`SidebarDoctor ipd-sidebar ${styles.rail}`}>
      <div>
        <NavLink to="/ipd/inPatients" replace={true} end>
          {({ isActive }) => (
            <>
              <RailIcon name="profile-2user" active={isActive} />
              <div className="mt-1 px-2">
                <div className={isActive ? "text-primary" : ""}>InPatients</div>
              </div>
            </>
          )}
        </NavLink>
      </div>

      {showNhcxNav ? <div>
        <NavLink to="/ipd/nhcx" replace={true} end>
          {({ isActive }) => (
            <>
              <RailIcon name="shield-tick" active={isActive} />
              <div className="mt-1 px-2">
                <div className={isActive ? "text-primary" : ""}>NHCX</div>
              </div>
            </>
          )}
        </NavLink>
      </div> : null}

      {showDischargePlannedNav ? (
        <div>
          <NavLink to="/ipd/discharge-planned" replace={true} end>
            {({ isActive }) => (
              <>
                <RailIcon name="calendar-tick" active={isActive} />
                <div className="mt-1 px-2">
                  <div className={isActive ? "text-primary" : ""}>
                    Discharge Planned
                  </div>
                </div>
              </>
            )}
          </NavLink>
        </div>
      ) : null}

      {showIntimateDischargeNav ? (
        <div>
          <NavLink to="/ipd/intimate-discharge" replace={true} end>
            {({ isActive }) => (
              <>
                <RailIcon name="logout" active={isActive} />
                <div className="mt-1 px-2">
                  <div className={isActive ? "text-primary" : ""}>
                    Intimate Discharge
                  </div>
                </div>
              </>
            )}
          </NavLink>
        </div>
      ) : null}

      {showDischargeQueueNav ? (
        <div>
          <NavLink to="/ipd/approveToDischagePatients" replace={true} end>
            {({ isActive }) => (
              <>
                <RailIcon name="clipboard-tick" active={isActive} />
                <div className="mt-1 px-2">
                  <div className={isActive ? "text-primary" : ""}>
                    Discharge Queue
                  </div>
                </div>
              </>
            )}
          </NavLink>
        </div>
      ) : null}
      {canEditDischargeConfig ? (
        <div>
          <NavLink to="/ipd/discharge-config" replace={true} end>
            {({ isActive }) => (
              <>
                <RailIcon name="settings:setting" active={isActive} />
                <div className="mt-1 px-2">
                  <div className={isActive ? "text-primary" : ""}>
                    Discharge Config
                  </div>
                </div>
              </>
            )}
          </NavLink>
        </div>
      ) : null}
      <div>
        <NavLink to="/ipd/dischargedPatients" replace={true} end>
          {({ isActive }) => (
            <>
              <RailIcon name="clipboard-export" active={isActive} />
              <div className="mt-1 px-2">
                <div className={isActive ? "text-primary" : ""}>
                  Discharged Patients
                </div>
              </div>
            </>
          )}
        </NavLink>
      </div>

      <div>
        <NavLink to="/ipd/neo-captures" replace={true}>
          {({ isActive }) => (
            <>
              <RailIcon name="ai-audio" active={isActive} />
              <div className="mt-1 px-2">
                <div className={isActive ? "text-primary" : ""}>
                  Tatva Pendant
                </div>
              </div>
            </>
          )}
        </NavLink>
      </div>

      {!isGenxIntegratedHospital && !isZydusHospital && !isReceptionistIframe ? (
        <NavLink to="/ipd/ward-bed-management" replace={true}>
          {({ isActive }) => (
            <>
              <RailIcon name="hospital-bed" active={isActive} />
              <div className="mt-1 px-2">
                <div className={isActive ? "text-primary" : ""}>
                  Ward & Bed Management
                </div>
              </div>
            </>
          )}
        </NavLink>
      ) : null}

      {!isGenxIntegratedHospital ? <NavLink to="/ipd/billing-history" replace={true} end>
        {({ isActive }) => (
          <>
            <RailIcon name="receipt-text" active={isActive} />
            <div className="mt-1 px-2">
              <div>Billing</div>
            </div>
          </>
        )}
      </NavLink> : null}

      {izZydusUser ? (
        <div>
          <NavLink to="/ipd/research-dashboard" replace={true} end>
            {({ isActive }) => (
              <>
                <RailIcon name="status-up" active={isActive} />
                <div className="mt-1 px-2">
                  <div className={isActive ? "text-primary" : ""}>
                    Research Dashboard
                  </div>
                </div>
              </>
            )}
          </NavLink>
        </div>
      ) : null}
    </div>
  );
}

export default React.memo(IPDNavbar);
