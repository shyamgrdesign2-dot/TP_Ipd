/**
 * LabResultsPageV2: the Lab Results page, v2.
 * Route element for /ipd/patient-details/lab-results (App.js wraps the route in IpdUiSwitch with
 * this lazy component). Props contract: none from the route (forwarded props are ignored, as the
 * legacy page takes none).
 *
 * Behaviour: useLabResultsController (shared with the legacy LabResults.jsx): the active tab
 * lives in redux (labResults.activeTab) and changes through setActiveTab, as before.
 * Presentation: ONE page cluster (DS SectionCard look: border, radius, no shadow) with the tab
 * bar as its header (Pathology Results, Scan Results; same order and wording, Tesseract icons),
 * separated from the body by the tab bar's divider. Only the active tab's content mounts, as in
 * legacy (each tab fires its own read on mount).
 */
import React from "react";
import { Tabs, TabsList, TabsTrigger, TPLibraryIcon } from "@dhspl-tatvacare/tesseract-ui";
import useLabResultsController from "../../labResults/useLabResultsController";
import { ScopeRoot } from "../kit";
import PathologyResultsV2 from "./PathologyResultsV2";
import ScanResultsV2 from "./ScanResultsV2";
import { AUX_ICONS } from "./auxIcons";
import styles from "./LabResultsPageV2.module.css";

const TABS = [
  { key: "pathology", label: "Pathology Results", icon: AUX_ICONS.lab },
  { key: "scan", label: "Scan Results", icon: AUX_ICONS.scan },
];

export default function LabResultsPageV2() {
  const { activeTab, onTabChange } = useLabResultsController();

  return (
    <ScopeRoot surface="lab-results-page" className={styles.page}>
      <section className={styles.card} aria-label="Lab Results">
        <div className={styles.tabBar}>
          <Tabs value={activeTab} onValueChange={onTabChange} size="md" activationMode="manual">
            <TabsList className={styles.tabsList}>
              {TABS.map((tab) => (
                <TabsTrigger
                  key={tab.key}
                  value={tab.key}
                  leftIcon={<TPLibraryIcon name={tab.icon} variant={activeTab === tab.key ? "bulk" : "linear"} size={18} />}
                >
                  {tab.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>
        <div className={styles.body}>
          {activeTab === "pathology" && <PathologyResultsV2 />}
          {activeTab === "scan" && <ScanResultsV2 />}
        </div>
      </section>
    </ScopeRoot>
  );
}
