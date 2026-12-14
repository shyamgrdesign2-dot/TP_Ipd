import { useEffect, useMemo, useRef, useState } from "react";
import { getPrescoFileUrl } from "../services/prescoApi";

// Identity of an entry's handwritten pages (for memo / revoke).
export const pagesKey = (entry) =>
  entry
    ? `${entry.id}:${entry.contentVersion ?? 0}:${(entry.pageImages || entry.pageUrls || []).length}:${(entry.smartIpdFiles || []).join(",")}`
    : "";

const isBlobLike = (v) =>
  typeof Blob !== "undefined" && (v instanceof Blob || v instanceof File);

const isDirectUrl = (v) =>
  typeof v === "string" &&
  (v.startsWith("http://") ||
    v.startsWith("https://") ||
    v.startsWith("data:") ||
    v.startsWith("blob:"));

/**
 * Object URLs for Blob pages, pass-through string URLs, or resolve
 * smartIpdFiles via GET /api/v1/presco/file-url?fileName=
 */
export const usePageImageUrls = (entry) => {
  const key = pagesKey(entry);
  const imagesRef = useRef(entry?.pageImages || entry?.pageUrls);
  imagesRef.current = entry?.pageImages || entry?.pageUrls;

  const localUrls = useMemo(() => {
    const pages = imagesRef.current || [];
    return pages.map((item) => {
      if (!item) return null;
      if (typeof item === "string") return item;
      if (isBlobLike(item)) return URL.createObjectURL(item);
      return null;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const [remoteUrls, setRemoteUrls] = useState([]);
  const fileNames = entry?.smartIpdFiles || [];

  useEffect(() => {
    // Prefer in-memory / passed page images when present.
    if ((imagesRef.current || []).some(Boolean)) {
      setRemoteUrls([]);
      return undefined;
    }
    if (!fileNames.length) {
      setRemoteUrls([]);
      return undefined;
    }

    let cancelled = false;
    (async () => {
      const urls = await Promise.all(
        fileNames.map(async (name) => {
          if (!name) return null;
          if (isDirectUrl(name)) return name;
          try {
            return await getPrescoFileUrl(name);
          } catch (e) {
            // eslint-disable-next-line no-console
            console.warn("[usePageImageUrls] file-url failed", name, e);
            return null;
          }
        })
      );
      if (!cancelled) setRemoteUrls(urls);
    })();

    return () => {
      cancelled = true;
    };
  }, [key, fileNames.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(
    () => () => {
      localUrls.forEach((url, i) => {
        const src = (imagesRef.current || [])[i];
        if (url && isBlobLike(src)) URL.revokeObjectURL(url);
      });
    },
    [localUrls]
  );

  const hasLocal = localUrls.some(Boolean);
  return hasLocal ? localUrls : remoteUrls;
};

export default usePageImageUrls;
