import api from "../../../../api/services/axiosService";
import { env } from "../../../../EnvironmentConfig";
import { PERSISTANT_STORAGE_KEY_AUTH_TOKEN } from "../../../../utils/constants";

const baseUrl = { customBaseUrl: env.digitization_api_url };

const authHeaders = () => {
  try {
    const raw = localStorage.getItem(PERSISTANT_STORAGE_KEY_AUTH_TOKEN);
    const token = raw ? JSON.parse(raw) : null;
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
};

/**
 * GET /api/v1/presco/templates?type=ipd&formKey=progress
 */
export const listPrescoTemplates = async ({ type = "ipd", formKey } = {}) => {
  const params = new URLSearchParams({ type });
  if (formKey) params.set("formKey", formKey);
  const res = await api.get(`/api/v1/presco/templates?${params}`, {
    ...baseUrl,
    headers: authHeaders(),
  });
  const data = res?.data || res;
  return data?.records || [];
};

/**
 * POST /api/v1/presco/upload-files
 * Same multipart shape as OPD TabRx: empty field name + File (name = storage key).
 * Returns uploaded_files in order — exact client File.name values when preserve-name is on.
 */
export const uploadPrescoFiles = async (files) => {
  if (!files?.length) {
    throw new Error("At least one page image is required");
  }

  const formData = new FormData();
  files.forEach((fileItem, index) => {
    if (!fileItem) {
      throw new Error(`File at index ${index} is missing`);
    }
    let file;
    if (fileItem instanceof File || fileItem instanceof Blob) {
      file = fileItem;
    } else if (fileItem.file) {
      file = fileItem.file;
    } else {
      throw new Error(
        `Invalid file at index ${index}. Expected File, Blob, or { file }`
      );
    }
    if (!(file instanceof File) && !(file instanceof Blob)) {
      throw new Error(`File at index ${index} is not a File/Blob`);
    }
    if (!file.size) {
      throw new Error(`File at index ${index} is empty (0 bytes)`);
    }
    // OPD TabRx: formData.append('', file) — File.name is the storage key.
    // DevTools often shows Form Data as "(empty)" for empty keys; that is normal.
    formData.append("", file);
  });

  const res = await api.post(`/api/v1/presco/upload-files`, formData, {
    ...baseUrl,
    headers: {
      ...authHeaders(),
      // Do not set Content-Type — axios must add multipart boundary.
    },
    timeout: 600000,
  });

  // axiosService unwraps response.data on success; 400/403 may return the raw
  // AxiosResponse instead of throwing — treat non-2xx / missing names as failure.
  if (res?.status && (res.status < 200 || res.status >= 300)) {
    const msg =
      res?.data?.message ||
      res?.data?.error ||
      `Upload failed (${res.status})`;
    throw new Error(msg);
  }

  const data = res?.status && res?.data !== undefined ? res.data : res?.data || res;
  const uploaded =
    data?.uploaded_files ||
    data?.data?.uploaded_files ||
    data?.fileNames ||
    [];

  if (!Array.isArray(uploaded) || !uploaded.length) {
    // eslint-disable-next-line no-console
    console.error("[prescoApi] upload-files missing uploaded_files", {
      status: res?.status,
      data,
    });
    throw new Error("Upload did not return file names — Progress Notes not saved");
  }

  return uploaded;
};

/**
 * GET /api/v1/presco/file-url?fileName=
 * Signed URL for a page uploaded by the calling doctor (uploader-only today).
 */
export const getPrescoFileUrl = async (fileName) => {
  if (!fileName) throw new Error("fileName is required");
  const params = new URLSearchParams({ fileName });
  const res = await api.get(`/api/v1/presco/file-url?${params}`, {
    ...baseUrl,
    headers: authHeaders(),
  });
  const data = res?.data || res;
  return data?.fileUrl || data?.data?.fileUrl || null;
};

/**
 * POST /api/v1/presco/digitize
 * Body: { templateId, fileNames }
 */
export const digitizePrescoPages = async ({ templateId, fileNames }) => {
  if (!templateId) {
    throw new Error("Presco templateId is required to digitize");
  }
  if (!fileNames?.length) {
    throw new Error("fileNames are required to digitize");
  }
  const res = await api.post(
    `/api/v1/presco/digitize`,
    { templateId, fileNames },
    {
      ...baseUrl,
      headers: {
        "Content-Type": "application/json",
        ...authHeaders(),
      },
      timeout: 600000,
    }
  );
  return res?.data || res;
};
