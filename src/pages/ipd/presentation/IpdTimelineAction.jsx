import { forwardRef } from "react";
import { Button, TPLibraryIcon } from "@dhspl-tatvacare/tesseract-ui";
import styles from "./IpdTimelines.module.scss";

const IpdTimelineAction = forwardRef(function IpdTimelineAction(
  { label, icon, className, ...props },
  ref
) {
  return (
    <Button
      {...props}
      ref={ref}
      type="button"
      variant="tonal"
      theme="primary"
      size="sm"
      className={[styles.action, className].filter(Boolean).join(" ")}
      aria-label={label}
      title={label}
      icon={<TPLibraryIcon name={icon} variant="bulk" size={18} />}
    />
  );
});

export default IpdTimelineAction;
