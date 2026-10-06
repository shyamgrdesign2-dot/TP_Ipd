// Unsaved handwriting drafts, so a reload, an iPad tab eviction or a crash does not
// lose a note that was being written. Kept in its own small IndexedDB database so
// the entries database never needs a version upgrade for it. Every call is best
// effort: a failure only means there is no draft.

const DB_NAME = "ipd-tab-rx-drafts";
const STORE = "drafts";

let dbPromise = null;

const openDb = () => {
  if (dbPromise) return dbPromise;
  const opening = new Promise((resolve, reject) => {
    let req;
    try {
      req = indexedDB.open(DB_NAME, 1);
    } catch (e) {
      reject(e);
      return;
    }
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "key" });
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => {
        db.close();
        if (dbPromise === opening) dbPromise = null;
      };
      resolve(db);
    };
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error("drafts store blocked"));
  });
  dbPromise = opening;
  opening.catch(() => {
    if (dbPromise === opening) dbPromise = null;
  });
  return opening;
};

const run = async (mode, fn) => {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(req?.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
};

export const tabRxDraftKey = ({ admissionId, formKey, entryId }) =>
  `${admissionId || "none"}_${formKey || "form"}_${entryId || "new"}`;

export const getTabRxDraft = async (key) => {
  try {
    return (await run("readonly", (store) => store.get(key))) || null;
  } catch (e) {
    return null;
  }
};

export const putTabRxDraft = async (draft) => {
  try {
    await run("readwrite", (store) => store.put(draft));
  } catch (e) {
    // A draft is a safety net; ignore quota or blocked storage.
  }
};

export const deleteTabRxDraft = async (...keys) => {
  try {
    await run("readwrite", (store) => {
      let last = null;
      keys.filter(Boolean).forEach((k) => {
        last = store.delete(k);
      });
      return last;
    });
  } catch (e) {
    // ignore
  }
};
