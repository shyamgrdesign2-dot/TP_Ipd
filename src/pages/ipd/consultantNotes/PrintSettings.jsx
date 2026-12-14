import React, { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import IPDConfigurePrintSetting from "../../../components/IPD/IPDConfigurePrintSetting";

function PrintSettings() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const leftRef = useRef(false);
  const moduleType = state?.moduleType;
  const data = state?.data;

  // Browser back, refresh, or a history entry that could not store the payload
  // all land here with a null location state. Destructuring that throws and the
  // error screen then ignores further clicks.
  useEffect(() => {
    if (moduleType || leftRef.current) return;
    leftRef.current = true;
    if (window.history.length > 1) navigate(-1);
    else navigate("/ipd/inPatients", { replace: true });
  }, [moduleType, navigate]);

  if (!moduleType) return null;

  return <IPDConfigurePrintSetting moduleType={moduleType} data={data} />;
}

export default PrintSettings;
