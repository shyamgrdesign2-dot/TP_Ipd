import { Outlet } from "react-router-dom";
import IPDHeader from "./components/IPDHeader";
import IPDNavBar from "./components/IPDNavBar";
import { isReceptionistDashboard } from "../../utils/receptionistDashboard";

export default function HomePageLayout() {
  // Inside the Kea receptionist iframe the portal header is never shown, so the
  // content area takes back the height the header would have occupied.
  const isReceptionistIframe = isReceptionistDashboard();

  return (
    <div data-ipd-shell>
      {!isReceptionistIframe && <IPDHeader />}
      <div className="d-flex" data-ipd-shell-row>
        <IPDNavBar />
        <div
          data-ipd-shell-content
          className={`w-100 bg-body ${
            isReceptionistIframe
              ? "home-page-layout-height-full"
              : "home-page-layout-height"
          }`}
          style={{ overflow: "auto" }}
        >
          <Outlet />
        </div>
      </div>
    </div>
  );
}
