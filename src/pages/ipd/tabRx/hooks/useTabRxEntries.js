import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  listTabRxEntries,
  subscribeTabRx,
} from "../store/tabRxStore";
import toast from "../components/tabRxToast";

// Live list of Tab Rx entries for one admission (optionally one form).
// Re-reads whenever any entry for this admission is saved, patched or deleted,
// including background digitization finishing after the doctor left the editor.
export const useTabRxEntries = ({ admissionId, formKey } = {}) => {
  const [entries, setEntries] = useState([]);
  const [loaded, setLoaded] = useState(false);
  // Set when the local store cannot be read (private mode, blocked storage). The
  // page should show an error with Retry rather than the empty state, which would
  // let a second single-entry form (assessment) be started.
  const [error, setError] = useState(null);
  // One error toast per failure streak: reload runs on every store change and
  // cross-tab message, so a broken store would otherwise toast again and again.
  const toastedRef = useRef(false);

  const reload = useCallback(async () => {
    if (!admissionId) {
      setEntries([]);
      setError(null);
      setLoaded(true);
      return;
    }
    try {
      const rows = await listTabRxEntries({ admissionId, formKey });
      setEntries(rows);
      setError(null);
      toastedRef.current = false;
    } catch (e) {
      // Keep what is already on screen and flag the failure.
      console.error("[useTabRxEntries] failed to load", e);
      setError(e || new Error("Could not load the written forms"));
      if (!toastedRef.current) {
        toastedRef.current = true;
        toast.error("Could not load the written forms. Refresh to try again.");
      }
    } finally {
      setLoaded(true);
    }
  }, [admissionId, formKey]);

  useEffect(() => {
    setLoaded(false);
    reload();
    return subscribeTabRx((change) => {
      if (!change?.admissionId || String(change.admissionId) === String(admissionId)) {
        reload();
      }
    });
  }, [reload, admissionId]);

  return { entries, loaded, error, reload };
};

// Identity of an entry's handwritten pages: only changes when new ink is saved, not
// when any row in the admission is re-read (digitization patches, other tabs).
export const pagesKey = (entry) =>
  entry ? `${entry.id}:${entry.contentVersion ?? 0}:${(entry.pageImages || []).length}` : "";

// Object URLs for an entry's flattened page images, revoked on change/unmount.
export const usePageImageUrls = (entry) => {
  const key = pagesKey(entry);
  const imagesRef = useRef(entry?.pageImages);
  imagesRef.current = entry?.pageImages;
  const urls = useMemo(
    () => (imagesRef.current || []).map((blob) => (blob ? URL.createObjectURL(blob) : null)),
    // Keyed on the pages' identity, not the array reference (see pagesKey).
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key]
  );
  useEffect(
    () => () => urls.forEach((url) => url && URL.revokeObjectURL(url)),
    [urls]
  );
  return urls;
};
