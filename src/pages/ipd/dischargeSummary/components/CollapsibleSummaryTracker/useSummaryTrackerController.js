/**
 * Summary tracker controllers: behaviour of the "Summary Progress" tracker beside the read-only
 * discharge summary, shared by the legacy views (DischargeSummaryTracker.jsx,
 * CollapsibleSummaryTracker.jsx) and the v2 view (v2/discharge/preview/SummaryTrackerV2.jsx).
 * Moved VERBATIM at git HEAD 69d3d75dc:
 *   useDischargeSummaryTrackerController   DischargeSummaryTracker.jsx lines 9-15
 *   useCollapsibleSummaryTrackerController CollapsibleSummaryTracker.jsx lines 29-40
 * Do not edit behaviour here. Presentation lives in the views.
 */
import { useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { IPD } from "../../../../../utils/locale";
import { mapSectionsWithData } from "../../../../../utils/utils";

export function useDischargeSummaryTrackerController() {
  const dischargeSummaryState = useSelector((state) => state.dischargeSummary);
  const [openId, setOpenId] = useState(null);

  const sectionsWithData = mapSectionsWithData(
    IPD.DEFAULT_DISCHARGE_SUMMARY_FORM_STRUCTURE,
    dischargeSummaryState.actualDischargeSummaryData
  );

  return { dischargeSummaryState, openId, setOpenId, sectionsWithData };
}

export function useCollapsibleSummaryTrackerController({ section, openId, setOpenId }) {
  const isOpen = openId === section.id;

  const stats = useMemo(() => {
    const total = section?.children?.length ?? 0;
    const filled =
      section?.children?.filter((i) => i.isDataFilled)?.length ?? 0;
    return { total, filled };
  }, [section.children]);

  const handleToggle = () => {
    setOpenId(isOpen ? null : section.id);
  };

  return { isOpen, stats, handleToggle };
}
