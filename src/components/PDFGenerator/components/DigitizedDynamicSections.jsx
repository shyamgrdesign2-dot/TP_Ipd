/**
 * Print every filled section from digitized reviewedData (Presco / Form Studio).
 * Used when the note is dynamic and does not match typed module section ids.
 */
import React from "react";
import { Image, View, StyleSheet } from "@react-pdf/renderer";
import SectionTitle from "../sections/SectionTitle";
import { Text } from "./MultilingualText";
import {
  calendarPartForKey,
  formatCalendarDate,
  imageSrcOf,
  isImageSrc,
  isUnitKey,
  labelFor,
  sectionTitleFor,
  unitFor,
  withUnit,
} from "../../../pages/ipd/tabRx/utils/digitizedDisplay";

const SKIP_KEYS = new Set([
  "isDigitized",
  "isWritten",
  "writtenPageUrls",
  "period",
  "timePeriod",
  "filledBy",
  "createdByName",
  "createdByRole",
  "smartIpdFiles",
  "smartIpdUuid",
  "prescoTemplateId",
  "pageMetadata",
  "ocrData",
  "reviewedData",
  "customModules",
  "contentVersion",
  "_id",
  "id",
  "grounding",
  "groundingData",
  "confidence",
  "displayMeta",
  "__reviewed",
  "__values",
]);

const styles = StyleSheet.create({
  section: { marginBottom: 12 },
  row: { flexDirection: "row", marginBottom: 2, flexWrap: "wrap" },
  bullet: { width: 12, color: "#454551", lineHeight: 1.8 },
  label: { fontWeight: 500, color: "#171725", lineHeight: 1.8 },
  value: { fontWeight: 400, color: "#454551", lineHeight: 1.8, flex: 1 },
  sign: { maxWidth: 180, maxHeight: 64, marginTop: 4, marginBottom: 4 },
});

const humanize = (key = "", meta) => labelFor(key, meta);

const isDataImage = (value) => !!imageSrcOf(value);

const isBlank = (value) => {
  if (value == null || value === "") return true;
  if (typeof value === "boolean") return false;
  if (Array.isArray(value)) return value.length === 0 || value.every(isBlank);
  if (typeof value === "object") {
    return Object.entries(value)
      .filter(([k]) => !SKIP_KEYS.has(k))
      .every(([, v]) => isBlank(v));
  }
  return false;
};

const slateToText = (value) => {
  if (!Array.isArray(value)) return null;
  const looksLikeSlate = value.every(
    (node) => node && typeof node === "object" && Array.isArray(node.children)
  );
  if (!looksLikeSlate) return null;
  const walk = (node) =>
    typeof node?.text === "string"
      ? node.text
      : (node?.children || []).map(walk).join("");
  return value.map(walk).join("\n").trim();
};

const formatValue = (value, meta, key) => {
  if (value == null) return "";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (isImageSrc(value)) return "";
  const slate = slateToText(value);
  if (slate !== null) return slate;
  if (
    value &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    "title" in value &&
    "value" in value &&
    !value.name
  ) {
    if (value.value === 0 || value.value === "0") return "";
    return String(value.title);
  }
  if (Array.isArray(value)) {
    return value
      .map((item) => {
        if (item == null) return "";
        if (isImageSrc(item)) return "";
        if (typeof item === "string") return formatCalendarDate(item, calendarPartForKey(key));
        if (typeof item === "number") return String(item);
        if (typeof item === "object") {
          if (item.name && !isImageSrc(item.name)) {
            const rest = Object.entries(item)
              .filter(
                ([k, v]) =>
                  k !== "name" &&
                  k !== "title" &&
                  !SKIP_KEYS.has(k) &&
                  !isUnitKey(k) &&
                  !isBlank(v) &&
                  !isDataImage(v)
              )
              .map(([k, v]) => `${humanize(k, meta)}: ${formatValue(v, meta, k)}`)
              .filter(Boolean)
              .join(" | ");
            return rest ? `${item.name} | ${rest}` : String(item.name);
          }
          if (item.title && "value" in item) {
            return String(item.title);
          }
          if (item.title) return String(item.title);
          return Object.entries(item)
            .filter(([k, v]) => !SKIP_KEYS.has(k) && !isUnitKey(k) && !isBlank(v) && !isDataImage(v))
            .map(([k, v]) => `${humanize(k, meta)}: ${formatValue(v, meta, k)}`)
            .filter(Boolean)
            .join(", ");
        }
        return String(item);
      })
      .filter(Boolean)
      .join(", ");
  }
  if (typeof value === "object") {
    return Object.entries(value)
      .filter(([k, v]) => !SKIP_KEYS.has(k) && !isUnitKey(k) && !isBlank(v) && !isDataImage(v))
      .map(([k, v]) => {
        const text = withUnit(
          formatValue(v, meta, k),
          unitFor(k, value[`${k}__unit`], meta)
        );
        return text ? `${humanize(k, meta)}: ${text}` : "";
      })
      .filter(Boolean)
      .join(" | ");
  }
  return typeof value === "string"
    ? formatCalendarDate(value, calendarPartForKey(key))
    : String(value);
};

const FieldRow = ({ label, value, unit, meta, fieldKey }) => {
  const image = imageSrcOf(value);
  const text = withUnit(formatValue(value, meta, fieldKey), unit);
  if (!text && !image) return null;
  return (
    <View style={styles.row}>
      <Text style={styles.bullet}>•</Text>
      <View style={{ flex: 1 }}>
        {text ? (
          <Text>
            <Text style={styles.label}>{label}: </Text>
            <Text style={styles.value}>{text}</Text>
          </Text>
        ) : (
          <Text style={styles.label}>{label}:</Text>
        )}
        {image ? <Image src={image} style={styles.sign} /> : null}
      </View>
    </View>
  );
};

const renderObjectFields = (obj, meta) =>
  Object.entries(obj || {})
    .filter(([k, v]) => !SKIP_KEYS.has(k) && !isUnitKey(k) && !isBlank(v))
    .map(([k, v]) => {
      const label = humanize(k, meta);
      const unit = unitFor(k, obj[`${k}__unit`], meta);
      if (v && typeof v === "object" && !Array.isArray(v) && !isDataImage(v)) {
        const nested = Object.entries(v).filter(
          ([nk, nv]) => !SKIP_KEYS.has(nk) && !isUnitKey(nk) && !isBlank(nv)
        );
        const allPrimitive = nested.every(
          ([, nv]) =>
            isDataImage(nv) ||
            nv == null ||
            ["string", "number", "boolean"].includes(typeof nv) ||
            slateToText(nv) !== null
        );
        if (!allPrimitive) {
          return (
            <View key={k} style={{ marginBottom: 4 }}>
              <Text style={styles.label}>{label}</Text>
              {nested.map(([nk, nv]) => (
                <FieldRow
                  key={nk}
                  fieldKey={nk}
                  label={humanize(nk, meta)}
                  value={nv}
                  unit={unitFor(nk, v[`${nk}__unit`], meta)}
                  meta={meta}
                />
              ))}
            </View>
          );
        }
      }
      return <FieldRow key={k} fieldKey={k} label={label} value={v} unit={unit} meta={meta} />;
    });

/**
 * @param {object} bag - digitized note body (reviewed values + flags)
 * @param {string} [keyPrefix] - react key prefix
 * @returns {Array|null}
 */
export const renderDigitizedDynamicSections = (bag, keyPrefix = "dg") => {
  if (!bag || typeof bag !== "object") return null;
  const meta = bag.displayMeta || null;
  const sections = Object.entries(bag).filter(
    ([k, v]) => !SKIP_KEYS.has(k) && !isUnitKey(k) && !isBlank(v)
  );
  if (!sections.length) return null;

  return sections.map(([key, value]) => {
    const title = sectionTitleFor(key, meta);
    if (isDataImage(value) || typeof value !== "object" || Array.isArray(value)) {
      return (
        <View key={`${keyPrefix}-${key}`} style={styles.section}>
          <SectionTitle title={title} />
          <FieldRow
            fieldKey={key}
            label={humanize(key, meta)}
            value={value}
            unit={unitFor(key, bag[`${key}__unit`], meta)}
            meta={meta}
          />
        </View>
      );
    }
    const rows = renderObjectFields(value, meta);
    if (!rows.length) return null;
    return (
      <View key={`${keyPrefix}-${key}`} style={styles.section}>
        <SectionTitle title={title} />
        {rows}
      </View>
    );
  }).filter(Boolean);
};

export default renderDigitizedDynamicSections;
