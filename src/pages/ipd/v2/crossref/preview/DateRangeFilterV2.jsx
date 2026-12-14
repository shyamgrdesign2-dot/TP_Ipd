/**
 * DateRangeFilterV2 (crossref-preview): thin wrapper over the kit DateRangeFilter (promoted by the integrator
 * from this area's former local copy) with this area's legacy placeholder.
 */
import React from "react";
import DateRangeFilter from "../../kit/DateRangeFilter";

export { RANGE_PRESETS, fromIsoDay, toDisplayDate } from "../../kit/DateRangeFilter";

export default function DateRangeFilterV2(props) {
  return <DateRangeFilter placeholder="Filter by date" disableFuture={true} {...props} />;
}
