import config from "../../../config";
import api from "../axiosService";
const baseUrl = { customBaseUrl: config.ipd_api_url };

const ApiMedicalRecords = {};

const getMedicalRecordsRequestConfig = ({ authToken, genxAccessToken } = {}, options = {}) => {
  if (!authToken && !genxAccessToken) {
    return { ...baseUrl, ...options };
  }

  return {
    ...baseUrl,
    ...options,
    headers: {
      ...(options.headers || {}),
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      ...(genxAccessToken ? { genxAccessToken } : {}),
    },
    ipdMedicalRecordsTokenAuth: true,
  };
};

// GET: List documents
// Maps to: GET /api/v1/docs?patientId=...&admissionId=...&category=...
ApiMedicalRecords.getDocuments = function ({ patientId, admissionId, category = "medical_records", authToken, genxAccessToken }) {
  const query = new URLSearchParams();
  if (patientId) query.append("patientId", patientId);
  if (admissionId) query.append("admissionId", admissionId);
  if (category) query.append("category", category);
  
  return api.get(
    `/docs?${query.toString()}`,
    getMedicalRecordsRequestConfig({ authToken, genxAccessToken })
  );
};

// PUT: Upload/Update a document via multipart form
// Maps to: PUT /api/v1/docs?patientId=...&admissionId=...
// Form fields: category, subCategory, file, name, thumbnail
ApiMedicalRecords.putDocument = function ({
  _id,
  patientId,
  admissionId,
  category,
  subCategory,
  file,
  name,
  thumbnail,
  notes,
  date,
  authToken,
  genxAccessToken
}) {
  const query = new URLSearchParams();

  if (patientId) query.append("patientId", patientId);
  if (admissionId) query.append("admissionId", admissionId);
  if (_id) query.append("_id", _id);

  const formData = new FormData();
  if (category) formData.append("category", category);
  if (subCategory) formData.append("subCategory", subCategory);
  if (!_id && file) {
    formData.append("file", file, file.name || "upload.bin");
  }
  if (!_id && name) formData.append("name", name);
  if (!_id && thumbnail) {
    formData.append("thumbnail", thumbnail, thumbnail.name || "thumbnail.bin");
  }
  if (notes) formData.append("notes", notes);
  if (date) formData.append("date", date);

  return api.put(
    `/docs?${query.toString()}`,
    formData,
    getMedicalRecordsRequestConfig(
      { authToken, genxAccessToken },
      { timeout: 120000 }
    )
  );
};

// DELETE: Delete a document
// Maps to: DELETE /api/v1/docs?patientId=...&_id=...&admissionId=...
ApiMedicalRecords.deleteDocument = function ({ patientId, admissionId, id }) {
  const query = new URLSearchParams();
  if (patientId) query.append("patientId", patientId);
  if (id) query.append("_id", id);
  if (admissionId) query.append("admissionId", admissionId);

  return api.delete(`/docs?${query.toString()}`, baseUrl);
};

export default ApiMedicalRecords;
