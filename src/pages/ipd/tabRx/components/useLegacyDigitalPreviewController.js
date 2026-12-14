import { useEffect, useState } from "react";
import { loadDisplayMeta } from "../utils/digitizedDisplay";

/**
 * useLegacyDigitalPreviewController: data step of the Digital tab of a written entry (the
 * reviewed values and the template display meta), shared by the legacy view
 * (LegacyDigitalPreview.jsx) and the v2 view (v2/handwritten/DigitalPreviewV2.jsx).
 * Moved VERBATIM from LegacyDigitalPreview.jsx lines 28-44 (git HEAD 69d3d75dc).
 * Do not edit behaviour here.
 */
export default function useLegacyDigitalPreviewController({ entry }) {
  const raw = entry?.digitization?.data;
  const values = raw?.__values || raw;
  const [meta, setMeta] = useState(null);

  useEffect(() => {
    let cancelled = false;
    loadDisplayMeta(entry?.formKey || "progress", entry?.prescoTemplateId)
      .then((next) => {
        if (!cancelled) setMeta(next);
      })
      .catch(() => {
        if (!cancelled) setMeta(null);
      });
    return () => {
      cancelled = true;
    };
  }, [entry?.id, entry?.formKey, entry?.prescoTemplateId]);

  return { raw, values, meta };
}
