/**
 * DateRangeFilterV2 (lab-records-activity): thin wrapper over the kit DateRangeFilter (promoted by the integrator
 * from this area's former local copy) with this area's legacy placeholder and no disabled dates.
 */
import React from "react";
import DateRangeFilter from "../kit/DateRangeFilter";

export { RANGE_PRESETS, fromIsoDay, toDisplayDate } from "../kit/DateRangeFilter";

export default function DateRangeFilterV2(props) {
  return <DateRangeFilter placeholder="Filter by date" disableFuture={false} {...props} />;
}
