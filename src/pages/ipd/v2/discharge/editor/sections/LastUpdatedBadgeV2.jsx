/**
 * The header pill a remote rich text editor shows beside its title.
 * Legacy: a green gradient pill with a tick image and "Last Updated on <date>"
 * (CourseInHospital.jsx showLastUpdatedAt, only when the summary has a date).
 * v2: a Tesseract success Badge with the same text; the date is the dense v2 date (04 Dec'26).
 * Returned as a function because the remote headerComponent prop takes one (as legacy passed).
 */
import React from "react";
import { Badge } from "@dhspl-tatvacare/tesseract-ui";
import { formatDateShort } from "../../../kit";

export const lastUpdatedHeader = (date) => () => {
  if (!date) return null;
  return (
    <Badge variant="soft" color="success" size="sm">
      {`Last Updated on ${formatDateShort(date)}`}
    </Badge>
  );
};
