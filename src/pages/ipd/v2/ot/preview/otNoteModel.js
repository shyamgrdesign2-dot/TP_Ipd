/**
 * otNoteModel: display model of ONE typed OT note for the v2 preview. Pure functions, no JSX.
 *
 * Every rule mirrors the legacy READ-ONLY renderers the timeline used at git HEAD 69d3d75dc, so
 * v2 shows exactly the rows legacy showed, in the same order:
 *   - section order: Object.keys(entry.otNotes), known keys only (OtNotesTimeline.jsx 681-737)
 *   - Surgery Details: otNotes/components/SurgeryDetails.jsx 10-95
 *   - Surgery Team:    otNotes/components/SurgeryTeam.jsx 7-73
 *   - Operative Notes: otNotes/OperativeNotes.jsx 57-64, 340-402 (isEditable false)
 *   - Intra-operative: otNotes/IntraOperativeNotes.jsx 21-45, 360-369, 445-497 (isEditable false)
 *   - Post-operative:  otNotes/PostOperativeNotes.jsx 50-66, 244-275 (isEditable false)
 *   - custom modules:  OtNotesTimeline.jsx 738-749 + components/IpdCustomModule.jsx (read-only)
 *   - Created By / Last Filled By: otNotes/components/FilledByCards.jsx
 * Section titles of the three note sections come from the doctor's customization
 * (state.ipd.customization.otNotes), exactly as legacy (`sectionData`).
 * Display only: nothing here feeds a payload.
 */
import {
  groupIpdCustomModulesById,
  hasNoData,
  isEmptyRichText,
  isZydus,
} from "../../../../../utils/utils";

export const SECTION_KEYS = Object.freeze([
  "surgeryDetails",
  "surgeryTeam",
  "operativeNotes",
  "intraOperativeNotes",
  "postOperativeNotes",
]);

/** SurgeryDetails.jsx SURGERY_DETAILS_MAP (labels verbatim). */
export const SURGERY_DETAILS_MAP = Object.freeze({
  procedureName: "Surgery/Procedure Name",
  anaesthesiaType: "Anaesthesia Type",
  diagnosis: "Diagnosis",
});

/** SurgeryTeam.jsx member order and labels (verbatim, including "Floor/ Circulating Nurse"). */
export const SURGERY_TEAM_ROLES = Object.freeze([
  ["primarySurgeon", "Primary Surgeon"],
  ["secondarySurgeon", "Secondary Surgeon"],
  ["assistant", "Assistant"],
  ["anaesthesiologist", "Anaesthesiologist"],
  ["scrubNurse", "Scrub Nurse"],
  ["floorCirculatingNurse", "Floor/ Circulating Nurse"],
]);

/** OperativeNotes.jsx getReduxKey (section id to stored key). */
const OPERATIVE_KEYS = Object.freeze({
  operativeFindings: "operativeFindings",
  procedures: "operativeProcedure",
  additionalNotes: "operativeAdditionalNotes",
});
const operativeKey = (id) => OPERATIVE_KEYS[id] || id;

const isRich = (value) => Array.isArray(value) && !!value?.[0]?.children;

/** Plain text of a scalar / list / {title|name|value} value (never "[object Object]"). */
export const plainText = (value) => {
  if (value == null) return "";
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (Array.isArray(value)) return value.map(plainText).filter(Boolean).join(", ");
  if (typeof value === "object") return plainText(value.title ?? value.name ?? value.label ?? value.value ?? "");
  return "";
};

/** Procedure title of the record header: legacy joins the procedureName list with ", ". */
export const procedureTitle = (surgeryDetails) => plainText(surgeryDetails?.procedureName).trim();

/**
 * Surgery Details rows. Hidden (legacy returns null) when the details object is missing.
 * Rows: empty string, null / undefined and empty rich text are skipped; strings are text, rich
 * text renders as rich text, lists are joined with ", ".
 */
export function surgeryDetailsModel(surgeryDetails) {
  if (!surgeryDetails) return null;
  const rows = Object.keys(SURGERY_DETAILS_MAP)
    .map((key) => {
      const value = surgeryDetails[key];
      if (
        (typeof value === "string" && value === "") ||
        (Array.isArray(value) && value?.[0]?.children && isEmptyRichText(value)) ||
        value === null ||
        value === undefined
      ) {
        return null;
      }
      const label = SURGERY_DETAILS_MAP[key];
      if (typeof value === "string") return { key, label, kind: "text", value };
      if (isRich(value)) {
        if (isEmptyRichText(value)) return null;
        return { key, label, kind: "rich", value };
      }
      return { key, label, kind: "text", value: plainText(value) };
    })
    .filter(Boolean);
  return { rows };
}

/** SurgeryTeam.jsx renderTeamMember display value. */
export const teamDisplayValue = (value) => {
  if (!value || (Array.isArray(value) && value.length === 0)) return "";
  if (Array.isArray(value)) {
    return value
      .map((item) => item?.name || "")
      .filter((name) => name)
      .join(", ");
  }
  if (typeof value === "object") return value.name ? String(value.name) : "";
  return String(value);
};

/**
 * Surgery Team members. Hidden (null) when the team is missing or no key holds data (legacy
 * filter: a non-empty list or a non-empty string).
 */
export function surgeryTeamModel(surgeryTeam) {
  if (!surgeryTeam) return null;
  const hasAny =
    Object.keys(surgeryTeam).filter(
      (key) =>
        surgeryTeam[key]?.length > 0 ||
        (typeof surgeryTeam[key] === "string" && !!surgeryTeam[key])
    ).length > 0;
  if (!hasAny) return null;
  const members = SURGERY_TEAM_ROLES.map(([key, label]) => {
    const value = teamDisplayValue(surgeryTeam[key]);
    return value ? { key, label, value } : null;
  }).filter(Boolean);
  return { members };
}

/** Operative Notes: every child of the customization section (legacy does NOT filter `enabled`). */
export function operativeNotesModel(sectionData, data) {
  if (!sectionData) return null;
  const notes = data || {};
  if (hasNoData(notes)) return null;
  const items = (sectionData.children || [])
    .map((item) => {
      const value = notes?.[operativeKey(item?.id)];
      if (isEmptyRichText(value)) return null;
      return { id: item.id, kind: "rich", title: item.title, value };
    })
    .filter(Boolean);
  return { id: sectionData.id, title: sectionData.title, items };
}

/** Intra-operative Notes: enabled children; a child group with values becomes a "Metrics" list. */
export function intraOperativeModel(sectionData, data) {
  if (!sectionData) return null;
  const notes = data || {};
  if (hasNoData(notes)) return null;
  const items = (sectionData.children || [])
    .filter((item) => item.enabled)
    .map((item) => {
      if (item?.children) {
        const enabledChildItems = item.children.filter((child) => child.enabled);
        if (
          enabledChildItems.length > 0 &&
          enabledChildItems.some((child) => child.id && !!notes?.[child.id])
        ) {
          return {
            id: item.id,
            kind: "metrics",
            title: "Metrics",
            facts: enabledChildItems
              .filter((child) => !!notes?.[child.id])
              .map((child) => ({ id: child.id, label: child.title, value: plainText(notes[child.id]) })),
          };
        }
      }
      const entry = notes?.[item?.id];
      const value = Array.isArray(entry) ? entry : entry?.value;
      if (isEmptyRichText(value)) return null;
      return { id: item.id, kind: "rich", title: item.title, value };
    })
    .filter(Boolean);
  return { id: sectionData.id, title: sectionData.title, items };
}

/** Post-operative Notes: enabled children; the destination always shows (legacy prints it bare). */
export function postOperativeModel(sectionData, data) {
  if (!sectionData) return null;
  const notes = data || {};
  if (hasNoData(notes)) return null;
  const items = (sectionData.children || [])
    .filter((item) => item.enabled)
    .map((item) => {
      switch (item?.id) {
        case "postOpDestination":
          return { id: item.id, kind: "fact", title: item.title, value: plainText(notes?.[item.id]) };
        case "additionalInstructions": {
          if (isEmptyRichText(notes?.[item.id])) return null;
          return { id: item.id, kind: "rich", title: item.title, value: notes[item.id] };
        }
        default:
          return null;
      }
    })
    .filter(Boolean);
  return { id: sectionData.id, title: sectionData.title, items };
}

const DEFAULT_SLATE_VALUE = [{ type: "paragraph", children: [{ text: "" }] }];

/** IpdCustomModule.jsx ensureSlateValue (copied verbatim; the legacy one is not exported). */
export const ensureSlateValue = (value) => {
  if (Array.isArray(value) && value.every((node) => node?.children)) {
    return value;
  }
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed) && parsed.every((node) => node?.children)) {
        return parsed;
      }
    } catch (error) {
      return DEFAULT_SLATE_VALUE;
    }
  }
  return DEFAULT_SLATE_VALUE;
};

/** Custom modules grouped by id; empty ones are hidden (IpdCustomModule read-only). */
export function customModulesModel(customModules) {
  return groupIpdCustomModulesById(customModules)
    .map((module) => {
      const title =
        module?.moduleName || module?.title || module?.module_name || module?.name || "Custom Module";
      const value = ensureSlateValue(module?.content);
      if (isEmptyRichText(value)) return null;
      return { id: module?.moduleId || title, kind: "custom", title, value };
    })
    .filter(Boolean);
}

/**
 * The visible sections of one typed note in legacy order. `otNotesCustomization` is
 * state.ipd.customization.otNotes (array of { id, title, children }).
 */
export function otNoteSections(entry, otNotesCustomization = []) {
  const otNotes = entry?.otNotes || {};
  const sectionData = (id) => (otNotesCustomization || []).find((item) => item.id === id);
  const sections = [];
  Object.keys(otNotes).forEach((key) => {
    switch (key) {
      case "surgeryDetails": {
        const model = surgeryDetailsModel(otNotes[key]);
        if (model) sections.push({ key, kind: "surgeryDetails", title: "Surgery Details", ...model });
        break;
      }
      case "surgeryTeam": {
        const model = surgeryTeamModel(otNotes[key]);
        if (model) sections.push({ key, kind: "surgeryTeam", title: "Surgery Team", ...model });
        break;
      }
      case "operativeNotes": {
        const model = operativeNotesModel(sectionData(key), otNotes[key]);
        if (model) sections.push({ key, kind: "notes", ...model });
        break;
      }
      case "intraOperativeNotes": {
        const model = intraOperativeModel(sectionData(key), otNotes[key]);
        if (model) sections.push({ key, kind: "notes", ...model });
        break;
      }
      case "postOperativeNotes": {
        const model = postOperativeModel(sectionData(key), otNotes[key]);
        if (model) sections.push({ key, kind: "notes", ...model });
        break;
      }
      default:
        break;
    }
  });
  customModulesModel(otNotes.customModules).forEach((module) => {
    sections.push({ key: `custom-${module.id}`, kind: "custom", title: module.title, value: module.value });
  });
  return sections;
}

/**
 * Created By / Last Filled By (FilledByCards.jsx). The timeline passes only the LAST update.
 * Zydus nursing entries read "Nurse" and hide the role. Returns null when legacy rendered nothing.
 */
export function filledByModel(entry) {
  const allUpdates = Array.isArray(entry?.updates) ? entry.updates : [];
  const updates = allUpdates.length ? [allUpdates[allUpdates.length - 1]] : [];
  const createdByRole = entry?.createdByRole;
  const createdByName = entry?.createdByName;
  const createdAt = entry?.createdAt;
  const isCreatedByNursing =
    isZydus() && String(createdByRole || "").trim().toLowerCase() === "nursing";
  const createdByDisplayName = isCreatedByNursing ? "Nurse" : createdByName || "-";
  const role = createdByRole && !isCreatedByNursing ? createdByRole : null;
  if (!updates.length && !createdByName && !createdByRole && !createdAt) return null;
  return {
    updates: updates.map((update) => ({
      name: update?.updatedByName || update?.updatedBy || "-",
      at: update?.updatedBy ? update.updatedAt : null,
      role,
    })),
    created: { name: createdByDisplayName, at: createdAt || null, role },
  };
}
