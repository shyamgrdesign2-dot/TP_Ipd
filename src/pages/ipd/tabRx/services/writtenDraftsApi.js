// Placeholder for optional server-side handwriting drafts.
// Prototype used IndexedDB; we do not persist drafts locally — leave-guard only.
// Wire to GET/PUT /written-drafts when available.

const LOG = (method, payload) => {
  // eslint-disable-next-line no-console
  console.log(`[writtenDraftsApi] ${method}`, payload);
};

export const tabRxDraftKey = ({ admissionId, formKey, entryId }) =>
  `${admissionId}_${formKey}_${entryId || "new"}`;

export const getTabRxDraft = async (key) => {
  LOG("getTabRxDraft — TODO: GET /written-drafts/:key (no-op)", { key });
  return null;
};

export const putTabRxDraft = async (draft) => {
  LOG("putTabRxDraft — TODO: PUT /written-drafts/:key (no-op)", {
    key: draft?.key,
    baseVersion: draft?.baseVersion,
  });
};

export const deleteTabRxDraft = async (key) => {
  LOG("deleteTabRxDraft — TODO: DELETE /written-drafts/:key (no-op)", { key });
};
