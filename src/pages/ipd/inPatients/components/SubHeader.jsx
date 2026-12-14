import IpdPageHeader from "../../presentation/IpdPageHeader";
import { Button, TPIcon } from "@dhspl-tatvacare/tesseract-ui";
import "./SubHeader.scss";
import { useNavigate } from "react-router-dom";
import { useFeatureIsOn } from "@growthbook/growthbook-react";
import { GB_NEW_IPD_ZYDUS } from "../../../../utils/constants";
import { isGenxIntegratedIpdHospital } from "../../../../utils/utils";

const SubHeader = ({ headerTitle, showAddAdmission = true, actions = null }) => {
  const isNewIPDZydusAccessableFromGB = useFeatureIsOn(
    GB_NEW_IPD_ZYDUS
  );
  const navigate = useNavigate();
  const shouldShowAddAdmission =
    showAddAdmission && !isGenxIntegratedIpdHospital();

  const handleAddAdmission = () => {
    if(isNewIPDZydusAccessableFromGB) {
      navigate(`/ipd/add-admission`);
    } else {
      navigate(`/ipd/create-admission`);
    }
  };

  return (
    <IpdPageHeader title={headerTitle}>
      {shouldShowAddAdmission && (
        <div>
        <Button
          variant="solid"
          theme="primary"
          surface="dark"
          size="md"
          leftIcon={<TPIcon name="essential:add" size={20} />}
          onClick={handleAddAdmission}
          className="add-admission-button"
        >
          Create New Admission
        </Button>
        </div>
      )}
      {actions}
    </IpdPageHeader>
  );
};

export default SubHeader;
