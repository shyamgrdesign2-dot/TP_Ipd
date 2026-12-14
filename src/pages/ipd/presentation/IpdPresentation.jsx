import React, { useEffect, useRef } from "react";
import IpdSidebarIcons from "./IpdSidebarIcons";
import { useLocation } from "react-router-dom";
import styles from "./IpdPresentation.module.scss";
import previewStyles from "./IpdPreviews.module.scss";
import clinicalStyles from "./IpdClinical.module.scss";
import auxiliaryStyles from "./IpdAuxiliary.module.scss";
import typographyStyles from "./IpdTypography.module.scss";
import sidebarStyles from "./IpdSidebar.module.scss";
import controlsStyles from "./IpdControls.module.scss";
import sectionCardStyles from "./IpdSectionCards.module.scss";
import polishStyles from "./IpdPolish.module.scss";
import geometryStyles from "./IpdGeometry.module.scss";
import contrastStyles from "./IpdContrast.module.scss";
import railStyles from "./IpdResponsiveRails.module.scss";
import installIpdScrollEdges from "./ipdScrollEdges";
import { useIpdUiQueryParam } from "../v2/kit/useIpdUiV2";
import readOnlyStyles from "./IpdReadOnly.module.scss";
import filledByStyles from "./IpdFilledBy.module.scss";

// A stable, boxless host avoids remounting routed editors on resize/navigation.
// Never set document/body theme variables: OPD and external portal consumers
// must retain their existing styles when the user leaves IPD.
export default function IpdPresentation({ children }) {
  const hostRef = useRef(null);
  const { pathname, search } = useLocation();
  const isIpd = pathname === "/ipd" || pathname.startsWith("/ipd/");
  // ?ipdUi=v2|legacy on any IPD route persists the IPD UI choice (docs/ipd-v2/SPEC.md).
  useIpdUiQueryParam(isIpd ? search : "");
  useEffect(() => (isIpd ? installIpdScrollEdges(hostRef.current) : undefined), [isIpd]);
  if (!isIpd) return children;
  return (
    <div ref={hostRef}
      className={`${styles.scope} ${previewStyles.previewScope} ${clinicalStyles.clinicalScope} ${auxiliaryStyles.auxiliaryScope} ${typographyStyles.typographyScope} ${sidebarStyles.workspaceScope} ${controlsStyles.controlsScope} ${readOnlyStyles.readOnlyScope} ${polishStyles.scope} ${sectionCardStyles.scope} ${geometryStyles.scope} ${contrastStyles.scope} ${railStyles.scope} ${filledByStyles.scope}`}
      data-ipd-presentation="tesseract"
      style={{ display: "contents" }}
    >
      {children}
      <IpdSidebarIcons hostRef={hostRef} />
    </div>
  );
}
