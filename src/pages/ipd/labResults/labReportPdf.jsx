import React from "react";
import { Document, Page, Text, View, StyleSheet, pdf } from "@react-pdf/renderer";

const styles = StyleSheet.create({
  page: { padding: 40, fontSize: 9, fontFamily: "Helvetica" },
  title: { fontSize: 14, fontFamily: "Helvetica-Bold", textAlign: "center", marginBottom: 12 },
  infoBox: { flexDirection: "row", borderWidth: 1, borderColor: "#888888", padding: 8, marginBottom: 14 },
  infoColumn: { flex: 1 },
  infoRow: { flexDirection: "row", marginBottom: 3 },
  infoLabel: { width: 90, fontFamily: "Helvetica-Bold" },
  sectionTitle: { fontSize: 11, fontFamily: "Helvetica-Bold", marginBottom: 2 },
  sectionMeta: { fontSize: 7, color: "#555555", marginBottom: 6 },
  headerRow: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: "#555555", paddingVertical: 4, fontFamily: "Helvetica-Bold" },
  row: { flexDirection: "row", borderBottomWidth: 0.5, borderBottomColor: "#cccccc", paddingVertical: 4 },
  colParameter: { flex: 2.5 },
  colResult: { flex: 2 },
  colUnit: { flex: 1 },
  colRange: { flex: 2.5 },
  colMethod: { flex: 1 },
  flagged: { fontFamily: "Helvetica-Bold" },
  signatory: { textAlign: "right", fontSize: 8, marginTop: 10, marginBottom: 14 },
});

const decodeReport = (contentBase64) => {
  const bytes = Uint8Array.from(atob(contentBase64), (c) => c.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
};

const toIstDateTime = (value) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).formatToParts(date);
  const get = (type) => parts.find((part) => part.type === type)?.value;
  return `${get("day")}-${get("month")}-${get("year")} ${get("hour")}:${get("minute")} ${get("dayPeriod").toUpperCase()}`;
};

const InfoRow = ({ label, value }) => (
  <View style={styles.infoRow}>
    <Text style={styles.infoLabel}>{label}</Text>
    <Text>{value || "-"}</Text>
  </View>
);

const LabReportDocument = ({ report, sampleId }) => {
  const patient = report?.patient || {};
  const specimen = report?.specimen || {};
  const verification = report?.verification || {};
  const sections = report?.sections || [];
  const ageGender = [patient.ageLabel, patient.gender].filter(Boolean).join(" / ");

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <Text style={styles.title}>Laboratory Report</Text>
        <View style={styles.infoBox}>
          <View style={styles.infoColumn}>
            <InfoRow label="Patient Name" value={patient.name} />
            <InfoRow label="UHID" value={patient.uhid} />
            <InfoRow label="Age / Gender" value={ageGender} />
          </View>
          <View style={styles.infoColumn}>
            <InfoRow label="Sample No." value={verification.accessionNumber || sampleId} />
            <InfoRow label="Specimen" value={specimen.specimenName} />
            <InfoRow label="Collected At" value={toIstDateTime(specimen.collectedAt)} />
            <InfoRow label="Reported At" value={toIstDateTime(specimen.reportedAt)} />
          </View>
        </View>

        {sections.map((section, sectionIndex) => (
          <View key={sectionIndex} wrap={false}>
            <Text style={styles.sectionTitle}>{section.serviceName}</Text>
            <Text style={styles.sectionMeta}>
              {[section.labDepartmentName, section.certifiedAt && `Certified ${toIstDateTime(section.certifiedAt)}`]
                .filter(Boolean)
                .join("  |  ")}
            </Text>
            <View style={styles.headerRow}>
              <Text style={styles.colParameter}>Parameter</Text>
              <Text style={styles.colResult}>Result</Text>
              <Text style={styles.colUnit}>Unit</Text>
              <Text style={styles.colRange}>Reference Range</Text>
              <Text style={styles.colMethod}>Method</Text>
            </View>
            {(section.investigations || []).map((investigation, index) => {
              const flagged = !!investigation.resultFlag;
              const resultText = flagged
                ? `${investigation.resultValue} (${investigation.resultFlag})`
                : investigation.resultValue;
              return (
                <View key={index} style={styles.row}>
                  <Text style={styles.colParameter}>{investigation.parameter}</Text>
                  <Text style={[styles.colResult, flagged ? styles.flagged : {}]}>{resultText}</Text>
                  <Text style={styles.colUnit}>{investigation.resultUnit || "-"}</Text>
                  <Text style={styles.colRange}>{investigation.resultRange || "-"}</Text>
                  <Text style={styles.colMethod}>{investigation.resultMethod || "-"}</Text>
                </View>
              );
            })}
            {section.signatoryName && (
              <Text style={styles.signatory}>Authorised by: {section.signatoryName}</Text>
            )}
          </View>
        ))}
      </Page>
    </Document>
  );
};

const blobToBase64 = (blob) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result.split(",")[1]);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });

export const buildLabReportBase64 = async (result) => {
  const report = decodeReport(result.print.contentBase64);
  const blob = await pdf(<LabReportDocument report={report} sampleId={result.sampleId} />).toBlob();
  return blobToBase64(blob);
};

export const base64ToPdfBlob = (base64) => {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  return new Blob([bytes], { type: "application/pdf" });
};
