import IpdPageHeader from "../../presentation/IpdPageHeader";
import styles from "../../presentation/IpdAdmission.module.scss";
import { Button } from "@dhspl-tatvacare/tesseract-ui";
import { useRef, useState } from "react";
import "../../inPatients/components/SubHeader.scss";
import { defaultIcons } from "../../../../assets/images/icons";
import { useNavigate } from "react-router-dom";
import { useFeatureIsOn } from "@growthbook/growthbook-react";
import { GB_NEW_IPD_ZYDUS } from "../../../../utils/constants";

const SubHeader = ({
  headerTitle,
  showConfirmAdmissionButton = false,
  backButtonPath = "/ipd/inPatients",
  onConfirmAdmissionClick,
  isConfirmDisabled = false,
  isConfirmLoading = false,
  helperMessage = "",
  onDisabledClick,
  isEditMode = false,
  hideBack = false,
}) => {
  const [isClickLocked, setIsClickLocked] = useState(false);
  const clickLockRef = useRef(false);

  const navigate = useNavigate();

  const handleConfirmClick = async (e) => {
    if (isConfirmDisabled || isConfirmLoading || clickLockRef.current) {
      if (isConfirmDisabled) {
        onDisabledClick?.();
      }
      return;
    }
    clickLockRef.current = true;
    setIsClickLocked(true);
    try {
      const result = onConfirmAdmissionClick?.(e);
      if (result && typeof result.then === "function") {
        await result;
      }
    } finally {
      clickLockRef.current = false;
      setIsClickLocked(false);
    }
  };

  return (
    <IpdPageHeader
      title={headerTitle}
      onBack={!hideBack ? () => navigate(backButtonPath) : undefined}
    >
      {showConfirmAdmissionButton && (
        <div className="sub-header-actions">
          {helperMessage && <span id="admission-disabled-reason" className={styles.reason}>{helperMessage}</span>}
          <Button
            aria-describedby={helperMessage ? "admission-disabled-reason" : undefined}
            variant="solid"
            theme="primary"
            surface="dark"
            size="md"
            //   icon={<img src={defaultIcons.plusIcon} alt="+" />}
            onClick={handleConfirmClick}
            className={`add-admission-button ${
              isConfirmDisabled || isConfirmLoading || isClickLocked
                ? "is-disabled glass-button"
                : ""
            }`}
            disabled={isConfirmDisabled || isConfirmLoading || isClickLocked}
            loading={isConfirmLoading}
          >
            {isEditMode ? "Edit Admission" : "Confirm Admission"}
          </Button>
        </div>
      )}
    </IpdPageHeader>
  );
};

export default SubHeader;
