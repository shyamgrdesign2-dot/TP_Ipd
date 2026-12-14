import tableStyles from "../presentation/IpdAuxiliaryTables.module.scss";
import filterStyles from "../presentation/IpdAuxiliaryFilters.module.scss";
import BillingDashboard from "../../opdBilling/components/billingDashboard/BillingDashboard";

const IpdBillingHistory = () => {
  return (
    <div className={`billing-page-wrap ${filterStyles.scope} ${tableStyles.scope}`}>
      <BillingDashboard
        patientData={null}
        fromPath="ipdDashboard"
        isIpd={true}
        ipdFilterPresentation
      />
    </div>
  );
};

export default IpdBillingHistory;
