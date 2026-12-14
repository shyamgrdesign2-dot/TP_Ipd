import React, { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import IPDConfigurePrintSetting from "../../../components/IPD/IPDConfigurePrintSetting";

function ConfigurePrintSettings() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const leftRef = useRef(false);
  const moduleType = state?.moduleType;
  const data = state?.data;
  const printSettings = state?.printSettings;

  useEffect(() => {
    if (moduleType || leftRef.current) return;
    leftRef.current = true;
    if (window.history.length > 1) navigate(-1);
    else navigate("/ipd/inPatients", { replace: true });
  }, [moduleType, navigate]);

  if (!moduleType) return null;

  return (
    <IPDConfigurePrintSetting
      printSettings={printSettings}
      moduleType={moduleType}
      data={data}
    />
  );
}

export default ConfigurePrintSettings;
