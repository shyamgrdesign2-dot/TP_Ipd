import React from "react";
import { Drawer, Spin } from "antd";
import dayjs from "dayjs";
import { useResearchDetail } from "./hooks/useResearchDetail";
import ClinicalSnapshotView from "./components/ClinicalSnapshotView";
import "./researchDashboard.scss";

const ResearchDashboardDetailDrawer = ({ open, id, onClose }) => {
  const { detail, loading, error } = useResearchDetail(open ? id : null);

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={detail?.researchName || "Research Record"}
      width="60%"
      destroyOnClose
    >
      {loading ? (
        <div className="d-flex justify-content-center py-5">
          <Spin />
        </div>
      ) : error ? (
        <div className="text-danger">{error}</div>
      ) : detail ? (
        <div style={{padding:"1.5rem"}}>
          <div className="research-detail-header">
            <div className="research-detail-header-item">
              <div className="label">Research Name</div>
              <div className="value">{detail.researchName}</div>
            </div>
            <div className="research-detail-header-item">
              <div className="label">Marked On</div>
              <div className="value">
                {detail.markedAt
                  ? dayjs(detail.markedAt).format("DD MMM YYYY, hh:mm A")
                  : "-"}
              </div>
            </div>
            <div className="research-detail-header-item">
              <div className="label">Age</div>
              <div className="value">{detail.patient?.age || "-"}</div>
            </div>
            <div className="research-detail-header-item">
              <div className="label">Gender</div>
              <div className="value">{detail.patient?.gender || "-"}</div>
            </div>
          </div>
          <ClinicalSnapshotView clinicalSnapshot={detail.clinicalSnapshot} />
        </div>
      ) : null}
    </Drawer>
  );
};

export default ResearchDashboardDetailDrawer;
