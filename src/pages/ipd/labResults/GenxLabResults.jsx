import React from "react";
import { Button, Card, Drawer, Spin } from "antd";
import { Col, Row } from "react-bootstrap";
import { saveAs } from "file-saver";
import EmptyState from "./EmptyState";
import DocumentPreview from "../../medicalRecords/components/documentPreview/DocumentPreview";
import emptyFile from "../../../assets/images/empty-file.svg";
import emptyBg from "../../../assets/images/empty-bg.svg";
import "../../medicalRecords/MedicalRecords.scss";
import "../../medicalRecords/components/recordCard/RecordCard.scss";
import "../../medicalRecords/components/documentPreview/DocumentPreview.scss";
import { base64ToPdfBlob } from "./labReportPdf";
import { fileNameFor, pdfPreviewUrl, toIsoDate } from "./genxLabResultsHelpers";
import useGenxLabResultsController from "./useGenxLabResultsController";

const LabResultCard = ({ result, onOpen, onDownload }) => {
  return (
    <div>
      <div className="image-wrapper">
        <div
          className="image-container"
          style={{
            backgroundImage: `url('${emptyBg}')`,
            backgroundPosition: "center",
            backgroundRepeat: "no-repeat",
            cursor: "pointer",
          }}
          onClick={onOpen}
        >
          <img className="doc-image" src={emptyFile} alt="lab report" />
          <div className="file-name">{result.serviceName}</div>
        </div>
        <div className="document-details">
          <div className="category">{result.serviceName}</div>
          <Button type="link" className="p-0" onClick={onDownload}>
            Download
          </Button>
        </div>
      </div>
    </div>
  );
};

const GenxLabResults = () => {
  const {
    uhid,
    results,
    page,
    isLoading,
    hasError,
    preview,
    setPreview,
    loadPage,
    openPreview,
    downloadReport,
    hasMore,
  } = useGenxLabResultsController();

  return (
    <div className="appointment-wrap PatientDetailswrap m-0">
      <Card>
        <div
          className="d-flex flex-column"
          style={{ height: "calc(100vh - 150px)", overflow: "auto", paddingBottom: "40px" }}
        >
          {!uhid ? (
            <EmptyState label="No Lab Results available" />
          ) : hasError ? (
            <EmptyState label="Could not load lab results. Please try again." />
          ) : results.length === 0 && !isLoading ? (
            <EmptyState label="No Lab Results available" />
          ) : (
            <div className="medical-records">
              <Row xs={2} sm={3} md={3} lg={4} className="gy-4 w-100" style={{ paddingLeft: "24px", paddingTop: "24px" }}>
                {results.map((result) => (
                  <Col key={result.labResultId} className="gx-4">
                    <LabResultCard
                      result={result}
                      onOpen={() => openPreview(result)}
                      onDownload={() => downloadReport(result)}
                    />
                  </Col>
                ))}
              </Row>
              {isLoading && (
                <div className="d-flex justify-content-center mt-4">
                  <Spin />
                </div>
              )}
              {hasMore && !isLoading && (
                <div className="d-flex justify-content-center mt-4">
                  <Button onClick={() => loadPage(page + 1)}>Load more</Button>
                </div>
              )}
            </div>
          )}
        </div>
      </Card>
      {preview && (
        <Drawer
          closeIcon={false}
          placement="right"
          bodyStyle={{ backgroundColor: "#222222" }}
          onClose={() => setPreview(null)}
          open={!!preview}
          width="100%"
          height="100%"
          push={false}
        >
          <DocumentPreview
            onClose={() => setPreview(null)}
            cardData={{
              url: pdfPreviewUrl(preview.base64, fileNameFor(preview.result)),
              investigation_date: toIsoDate(preview.result.certifiedDate),
            }}
            handleEdit={() => {}}
            toggleDeletePopup={() => {}}
            handleInAppDownload={() => saveAs(base64ToPdfBlob(preview.base64), fileNameFor(preview.result))}
            handleDownload={() => saveAs(base64ToPdfBlob(preview.base64), fileNameFor(preview.result))}
            isEditable={false}
          />
        </Drawer>
      )}
    </div>
  );
};

export default GenxLabResults;
