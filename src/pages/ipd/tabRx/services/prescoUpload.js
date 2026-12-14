import { v4 as uuidv4 } from "uuid";
import { uploadPrescoFiles } from "./prescoApi";

/**
 * Presco Write Form page names (UAT): smartipd_<uuid>_page_<n>.jpeg
 * Same uuid for every page of one note; edit re-uploads with the same names (overwrite).
 */
const NAME_RE = /^smartipd_([A-Za-z0-9-]+)_page_(\d+)\.(jpe?g|png|webp)$/i;

export const extractSmartIpdUuid = (fileName) => {
  const m = String(fileName || "").match(NAME_RE);
  return m ? m[1] : null;
};

export const smartIpdPageName = (uuid, pageIndex1Based) =>
  `smartipd_${uuid}_page_${pageIndex1Based}.jpeg`;

export const buildSmartIpdPageFiles = (blobs, entryUuid, existingNames = []) => {
  const fromExisting = existingNames.map(extractSmartIpdUuid).find(Boolean);
  const uuid = entryUuid || fromExisting || uuidv4();
  const files = (blobs || []).map((blob, index) => {
    const name =
      (existingNames[index] && NAME_RE.test(existingNames[index])
        ? existingNames[index]
        : null) || smartIpdPageName(uuid, index + 1);
    const type = blob?.type || "image/jpeg";
    return new File([blob], name, { type });
  });
  return { files, entryUuid: uuid, fileNames: files.map((f) => f.name) };
};

const isConflict = (err) =>
  err?.response?.status === 409 ||
  err?.status === 409 ||
  /409|already|conflict/i.test(String(err?.response?.data?.message || err?.message || ""));

/**
 * POST /api/v1/presco/upload-files — JWT + image parts only.
 * On 409 (name held by another doctor), mint a new uuid and retry once.
 *
 * @returns {{ fileNames: string[], entryUuid: string }}
 */
export const uploadWrittenPageBlobs = async ({
  blobs,
  entryUuid,
  existingFileNames = [],
}) => {
  if (!blobs?.length) {
    throw new Error("No page images to upload");
  }
  const empty = blobs.findIndex((b) => !b || !b.size);
  if (empty >= 0) {
    throw new Error(
      `Page ${empty + 1} export was empty. Keep writing on the canvas and try again.`
    );
  }

  const attempt = async (uuid, names) => {
    const { files, entryUuid: id, fileNames: generatedNames } = buildSmartIpdPageFiles(
      blobs,
      uuid,
      names
    );
    // Wait for API — Progress Notes must use these response names only.
    const uploaded = await uploadPrescoFiles(files);
    if (!uploaded?.length) {
      throw new Error("Upload returned no file names");
    }
    return { fileNames: uploaded, entryUuid: id };
  };

  try {
    return await attempt(entryUuid, existingFileNames);
  } catch (err) {
    if (!isConflict(err)) throw err;
    // Name owned by another doctor — new uuid, never reuse their names.
    // eslint-disable-next-line no-console
    console.warn("[prescoUpload] 409 conflict — retrying with a new uuid");
    return attempt(uuidv4(), []);
  }
};
