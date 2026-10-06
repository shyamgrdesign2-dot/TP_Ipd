// Prototype persistence for IPD Tab Rx entries.
//
// The IPD backend has no field for handwritten pages yet, so entries live in this
// browser's IndexedDB, keyed by admission. The record shape below is the proposed
// backend contract: swap these functions for API calls and the UI stays the same.
//
// Entry:
// {
//   id, formKey, patientId, admissionId,
//   createdAt, updatedAt,           // ISO
//   entryDate, timePeriod,          // what the doctor picked in the Filled By card
//   createdBy: { id, name, role },
//   canvasData,                     // TabRxCanvas getCanvasData(): pages + raw strokes (re-editable)
//   pageImages: Blob[],             // flattened JPEG per page (preview, print, digitize)
//   typedNotes,                     // optional manual-typing panel text
//   contentVersion,                 // bumps on every save of new ink/notes
//   digitization: { status, data, digitizedAt, digitizedVersion, error },
// }
import { v4 as uuidv4 } from "uuid";
import { DIGITIZE_STATUS } from "../constants";

const DB_NAME = "ipd-tab-rx";
const DB_VERSION = 1;
const STORE = "entries";

let dbPromise = null;
const listeners = new Set();
const channel =
  typeof BroadcastChannel !== "undefined"
    ? new BroadcastChannel("ipd-tab-rx")
    : null;

const openDb = () => {
  if (dbPromise) return dbPromise;
  const opening = new Promise((resolve, reject) => {
    let req;
    try {
      req = indexedDB.open(DB_NAME, DB_VERSION);
    } catch (e) {
      // indexedDB missing or blocked (e.g. some private modes): throws right away.
      reject(e);
      return;
    }
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: "id" });
        store.createIndex("byAdmission", "admissionId", { unique: false });
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      // Another tab upgrading the database: close so it can proceed, and reopen on
      // the next call.
      db.onversionchange = () => {
        db.close();
        if (dbPromise === opening) dbPromise = null;
      };
      resolve(db);
    };
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error("The written forms store is open in another tab. Close it and try again."));
  });
  dbPromise = opening;
  // Never cache a failure: the next call tries again.
  opening.catch(() => {
    if (dbPromise === opening) dbPromise = null;
  });
  return opening;
};

const run = async (mode, fn) => {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const store = tx.objectStore(STORE);
    const result = fn(store);
    // An IDBRequest resolves to its own result. A get() for a missing key leaves
    // result undefined; returning the request object then would read as "found".
    const isRequest = typeof IDBRequest !== "undefined" && result instanceof IDBRequest;
    tx.oncomplete = () => resolve(isRequest ? result.result : result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
};

const notify = (change) => {
  listeners.forEach((cb) => {
    try {
      cb(change);
    } catch (e) {
      console.error("[tabRxStore] listener failed", e);
    }
  });
};

if (channel) {
  channel.onmessage = (event) => notify(event.data);
}

const emit = (change) => {
  notify(change);
  channel?.postMessage(change);
};

export const subscribeTabRx = (cb) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

export const getTabRxEntry = async (id) => {
  if (!id) return null;
  return (await run("readonly", (store) => store.get(id))) ?? null;
};

export const listTabRxEntries = async ({ admissionId, formKey } = {}) => {
  if (!admissionId) return [];
  const rows = await run("readonly", (store) =>
    store.index("byAdmission").getAll(String(admissionId))
  );
  return (rows || [])
    .filter((row) => !formKey || row.formKey === formKey)
    .sort((a, b) => new Date(b.entryDate) - new Date(a.entryDate));
};

export const saveTabRxEntry = async (entry) => {
  const now = new Date().toISOString();
  const existing = entry.id ? await getTabRxEntry(entry.id) : null;
  const record = {
    digitization: { status: DIGITIZE_STATUS.NONE },
    contentVersion: 0,
    ...existing,
    ...entry,
    id: entry.id || uuidv4(),
    admissionId: String(entry.admissionId ?? existing?.admissionId),
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };
  await run("readwrite", (store) => store.put(record));
  emit({ type: "saved", id: record.id, admissionId: record.admissionId });
  return record;
};

// Merge-patch used by background work (digitization) so it never clobbers
// ink the doctor saved while the request was in flight.
export const patchTabRxEntry = async (id, patchFn) => {
  const existing = await getTabRxEntry(id);
  if (!existing) return null;
  const record = { ...existing, ...patchFn(existing) };
  await run("readwrite", (store) => store.put(record));
  emit({ type: "saved", id, admissionId: record.admissionId });
  return record;
};

export const deleteTabRxEntry = async (id) => {
  const existing = await getTabRxEntry(id);
  await run("readwrite", (store) => store.delete(id));
  emit({ type: "deleted", id, admissionId: existing?.admissionId });
};

export const isDigitizationStale = (entry) =>
  entry?.digitization?.status === DIGITIZE_STATUS.DONE &&
  (entry.digitization.digitizedVersion ?? 0) < (entry.contentVersion ?? 0);
