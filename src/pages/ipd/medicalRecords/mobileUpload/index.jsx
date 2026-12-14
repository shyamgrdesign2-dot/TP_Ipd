import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button, DatePicker, Input, Select, message } from "antd";
import {
  CheckCircleFilled,
  DeleteOutlined,
  FilePdfOutlined,
  UploadOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import { useSearchParams } from "react-router-dom";
import ApiMedicalRecords from "../../../../api/services/ipd/ApiMedicalRecords";
import websiteLogo from "../../../../assets/images/website-images/logo.png";
import {
  loadPdf,
  uploadDocURLtoFile,
} from "../../../medicalRecords/utils/helper";
import {
  MAX_DOCUMENT_FILE_SIZE,
  MESSAGE_KEY,
} from "../../../../utils/constants";
import "./styles.scss";

const DOCUMENT_OPTIONS = [
  { label: "Prescription", value: "prescription" },
  { label: "Radiology", value: "radiology" },
  { label: "Pathology", value: "pathology" },
  { label: "Other", value: "other" },
];

const MAX_FILES_PER_UPLOAD = 5;
const MAX_UPLOAD_LINK_AGE = 24 * 60 * 60 * 1000;
const MOBILE_UPLOAD_PARAM_KEYS = [
  "type",
  "patientId",
  "admissionId",
  "doctorId",
  "timestamp",
  "authToken",
  "genxAccessToken",
  "patientName",
  "patientGender",
  "patientAge",
  "patientPhone",
];

const getUploadPayload = (uploadParams) => {
  if (!uploadParams) {
    return null;
  }

  try {
    return JSON.parse(uploadParams);
  } catch (error) {
    try {
      return JSON.parse(decodeURIComponent(uploadParams));
    } catch (decodeError) {
      return null;
    }
  }
};

const getUploadPayloadFromSearchParams = (searchParams) => {
  const payload = {};

  MOBILE_UPLOAD_PARAM_KEYS.forEach((key) => {
    const value = searchParams.get(key);
    if (value !== null) {
      payload[key] = value;
    }
  });

  return Object.keys(payload).length ? payload : null;
};

const isSupportedFile = (file) => {
  if (!file) {
    return false;
  }

  const fileName = file.name || "";
  const isImage = file.type?.startsWith("image/");
  const isPdf = file.type === "application/pdf";
  const hasSupportedExtension = /\.(png|jpe?g|gif|pdf)$/i.test(fileName);

  return isImage || isPdf || hasSupportedExtension;
};

const isImageFile = (file) =>
  file?.type?.startsWith("image/") || /\.(png|jpe?g|gif)$/i.test(file?.name || "");

const isPdfFile = (file) =>
  file?.type === "application/pdf" || /\.pdf$/i.test(file?.name || "");

const getCorrectedFileName = (fileName) => {
  const parts = fileName.split(".");
  const extension = parts.pop();
  const baseName = parts.join(".").replace(/\./g, "").replace(/\s+/g, "-");
  return `${baseName || "medical-record"}.${extension || "bin"}`;
};

const MobileMedicalRecordsUpload = () => {
  const [searchParams] = useSearchParams();
  const fileInputRef = useRef(null);
  const fileItemsRef = useRef([]);
  const [data, setData] = useState(null);
  const [isInvalidLink, setIsInvalidLink] = useState(false);
  const [isExpiredLink, setIsExpiredLink] = useState(false);
  const [fileItems, setFileItems] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  useEffect(() => {
    const uploadParamsFromUrl = searchParams.get("uploadParams");
    const uploadParamsFromQuery = getUploadPayloadFromSearchParams(searchParams);
    const storedUploadParams = localStorage.getItem("uploadParams");
    const parsedData =
      uploadParamsFromQuery ||
      getUploadPayload(uploadParamsFromUrl || storedUploadParams);

    if (uploadParamsFromQuery) {
      localStorage.setItem("uploadParams", JSON.stringify(uploadParamsFromQuery));
    } else if (uploadParamsFromUrl) {
      localStorage.setItem("uploadParams", uploadParamsFromUrl);
    }

    if (
      !parsedData ||
      parsedData?.type !== "ipd_medical_records_upload" ||
      !parsedData?.patientId ||
      !parsedData?.admissionId ||
      !parsedData?.authToken
    ) {
      setIsInvalidLink(true);
      return;
    }

    if (parsedData?.timestamp) {
      const linkAge = Date.now() - new Date(parsedData.timestamp).getTime();
      if (Number.isFinite(linkAge) && linkAge > MAX_UPLOAD_LINK_AGE) {
        setIsExpiredLink(true);
      }
    }

    setData(parsedData);
  }, [searchParams]);

  useEffect(() => {
    fileItemsRef.current = fileItems;
  }, [fileItems]);

  useEffect(() => {
    return () => {
      fileItemsRef.current.forEach((item) => {
        if (item?.previewUrl) {
          URL.revokeObjectURL(item.previewUrl);
        }
      });
    };
  }, []);

  const canSubmit = useMemo(() => {
    if (!fileItems.length || isSubmitting || isExpiredLink || isInvalidLink) {
      return false;
    }

    return fileItems.every((item) => item.recordType && item.date);
  }, [fileItems, isExpiredLink, isInvalidLink, isSubmitting]);

  const handleSelectFiles = () => {
    fileInputRef.current?.click();
  };

  const createPdfThumbnail = async (file) => {
    const pdfObjectURL = URL.createObjectURL(file);
    try {
      const thumbnailUrl = await loadPdf(pdfObjectURL);
      if (!thumbnailUrl) {
        return { thumbnailUrl: "", thumbnailFile: null };
      }

      return {
        thumbnailUrl,
        thumbnailFile: uploadDocURLtoFile(
          thumbnailUrl,
          `thumbnail_${file?.name?.replace(/\.[^.]+$/, "") || "medical-record"}.png`
        ),
      };
    } finally {
      URL.revokeObjectURL(pdfObjectURL);
    }
  };

  const handleFileChange = async (event) => {
    const selectedFiles = Array.from(event.target.files || []);
    event.target.value = "";

    if (!selectedFiles.length) {
      return;
    }

    if (fileItems.length + selectedFiles.length > MAX_FILES_PER_UPLOAD) {
      message.error(`You can upload up to ${MAX_FILES_PER_UPLOAD} files`);
      return;
    }

    const nextItems = [];
    for (const file of selectedFiles) {
      if (!isSupportedFile(file)) {
        message.error(`${file.name} is not supported`);
        continue;
      }

      if (file.size > MAX_DOCUMENT_FILE_SIZE) {
        message.error(`${file.name} exceeds 15MB`);
        continue;
      }

      const cleanFileName = getCorrectedFileName(file.name || "");
      const uploadFile =
        cleanFileName === file.name
          ? file
          : new File([file], cleanFileName, { type: file.type });

      let previewUrl = "";
      let thumbnailFile = null;

      if (isImageFile(uploadFile)) {
        previewUrl = URL.createObjectURL(uploadFile);
        thumbnailFile = uploadFile;
      } else if (isPdfFile(uploadFile)) {
        const pdfThumbnail = await createPdfThumbnail(uploadFile);
        previewUrl = pdfThumbnail.thumbnailUrl;
        thumbnailFile = pdfThumbnail.thumbnailFile;
      }

      nextItems.push({
        id: `${Date.now()}-${Math.random()}`,
        file: uploadFile,
        previewUrl,
        thumbnailFile,
        recordType: undefined,
        date: dayjs(),
        notes: "",
      });
    }

    if (nextItems.length) {
      setFileItems((prev) => [...prev, ...nextItems]);
    }
  };

  const updateFileItem = useCallback((id, key, value) => {
    setFileItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [key]: value } : item))
    );
  }, []);

  const removeFileItem = useCallback((id) => {
    setFileItems((prev) => {
      const itemToRemove = prev.find((item) => item.id === id);
      if (itemToRemove?.previewUrl) {
        URL.revokeObjectURL(itemToRemove.previewUrl);
      }
      return prev.filter((item) => item.id !== id);
    });
  }, []);

  const handleSubmit = async () => {
    if (!canSubmit || !data) {
      return;
    }

    setIsSubmitting(true);
    try {
      for (const item of fileItems) {
        await ApiMedicalRecords.putDocument({
          patientId: data.patientId,
          admissionId: data.admissionId,
          category: "medical_records",
          subCategory: item.recordType,
          file: item.file,
          name: item.file.name,
          thumbnail: item.thumbnailFile || null,
          notes: item.notes?.trim(),
          date: item.date.format("YYYY-MM-DD"),
          authToken: data.authToken,
          genxAccessToken: data.genxAccessToken,
        });
      }

      setIsSubmitted(true);
      message.success({
        key: MESSAGE_KEY,
        content: "Medical records uploaded successfully",
      });
      fileItems.forEach((item) => {
        if (item?.previewUrl) {
          URL.revokeObjectURL(item.previewUrl);
        }
      });
      setFileItems([]);
    } catch (error) {
      const status = error?.response?.status;
      message.error(
        status === 401 || status === 403
          ? "Upload link is not authorized"
          : "Failed to upload medical records"
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderStateMessage = (title, description) => (
    <div className="mobile-medical-records-state">
      <img src={websiteLogo} alt="TatvaCare" className="mobile-records-logo" />
      <div className="mobile-medical-records-state-box">
        <div className="mobile-medical-records-state-title">{title}</div>
        <div className="mobile-medical-records-state-description">
          {description}
        </div>
      </div>
    </div>
  );

  if (isInvalidLink) {
    return renderStateMessage(
      "Invalid upload link",
      "Please scan the QR code again from the patient medical records screen."
    );
  }

  if (isExpiredLink) {
    return renderStateMessage(
      "Upload link expired",
      "Please refresh the QR code from the desktop screen and scan again."
    );
  }

  if (isSubmitted) {
    return (
      <div className="mobile-medical-records-page">
        <div className="mobile-medical-records-shell mobile-medical-records-success">
          <img src={websiteLogo} alt="TatvaCare" className="mobile-records-logo" />
          <CheckCircleFilled className="mobile-medical-records-success-icon" />
          <h1>Upload complete</h1>
          <p>Medical records are now available on the desktop screen.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="mobile-medical-records-page">
      <div className="mobile-medical-records-shell">
        <header className="mobile-medical-records-header">
          <img src={websiteLogo} alt="TatvaCare" className="mobile-records-logo" />
          <div>
            <h1>Upload Medical Records</h1>
            {data?.patientName ? (
              <div className="mobile-medical-records-patient">
                {data.patientName}
                {data?.patientAge ? `, ${data.patientAge}` : ""}
                {data?.patientGender ? `, ${data.patientGender}` : ""}
              </div>
            ) : null}
          </div>
        </header>

        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/*,application/pdf"
          onChange={handleFileChange}
          className="mobile-medical-records-file-input"
        />

        <Button
          type="primary"
          className="mobile-medical-records-upload-btn"
          icon={<UploadOutlined />}
          onClick={handleSelectFiles}
          disabled={fileItems.length >= MAX_FILES_PER_UPLOAD}
        >
          Upload new report
        </Button>

        <div className="mobile-medical-records-list">
          {fileItems.map((item, index) => (
            <section className="mobile-medical-records-item" key={item.id}>
              <div className="mobile-medical-records-file-row">
                <div className="mobile-medical-records-thumb">
                  {item.previewUrl ? (
                    <img src={item.previewUrl} alt={item.file.name} />
                  ) : (
                    <FilePdfOutlined />
                  )}
                </div>
                <div className="mobile-medical-records-file-meta">
                  <div className="mobile-medical-records-file-name">
                    {item.file.name}
                  </div>
                  <div className="mobile-medical-records-file-count">
                    Report {index + 1}
                  </div>
                </div>
                <Button
                  type="text"
                  className="mobile-medical-records-delete"
                  icon={<DeleteOutlined />}
                  onClick={() => removeFileItem(item.id)}
                />
              </div>

              <label className="mobile-medical-records-field">
                <span>Record Type*</span>
                <Select
                  value={item.recordType}
                  placeholder="Select"
                  options={DOCUMENT_OPTIONS}
                  onChange={(value) => updateFileItem(item.id, "recordType", value)}
                />
              </label>

              <label className="mobile-medical-records-field">
                <span>Date of Investigation*</span>
                <DatePicker
                  value={item.date}
                  format="DD MMM YYYY"
                  allowClear={false}
                  disabledDate={(current) =>
                    current && current.isAfter(dayjs(), "day")
                  }
                  onChange={(value) => updateFileItem(item.id, "date", value)}
                />
              </label>

              <label className="mobile-medical-records-field mobile-medical-records-notes">
                <span>Notes</span>
                <Input.TextArea
                  value={item.notes}
                  rows={3}
                  maxLength={300}
                  placeholder="Enter remarks"
                  showCount
                  onChange={(event) =>
                    updateFileItem(item.id, "notes", event.target.value)
                  }
                />
              </label>
            </section>
          ))}
        </div>

        {!fileItems.length ? (
          <div className="mobile-medical-records-empty-copy">
            PDF, JPG, JPEG, PNG, or GIF. Max file size 15MB.
          </div>
        ) : null}

        <Button
          type="primary"
          className="mobile-medical-records-submit"
          disabled={!canSubmit}
          loading={isSubmitting}
          onClick={handleSubmit}
        >
          Submit
        </Button>
      </div>
    </div>
  );
};

export default MobileMedicalRecordsUpload;
