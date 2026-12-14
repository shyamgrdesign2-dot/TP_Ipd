import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import styles from "./IpdPatientIdentity.module.scss";

export const patientInitials = (name) => {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  return parts.length ? (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() : "?";
};

// The federated patient header has no identity render slot. Add only display
// content, leaving its navigation, ABHA indicator and clinical state intact.
export const patientDemographics = (gender, age) => {
  const normalized = String(gender || "").trim();
  const sex = /^(female|f)$/i.test(normalized) ? "F" : /^(male|m)$/i.test(normalized) ? "M" : normalized;
  const ageValue = String(age ?? "").trim();
  const years = ageValue.match(/^(\d+(?:\.\d+)?)\s*(?:y|years?)?$/i);
  const ageText = years ? `${years[1]}Y` : ageValue;
  return [sex, ageText].filter(Boolean).join(", ");
};
export default function IpdPatientIdentity({ name, gender, age, consultant, admittedOn, identifier, identifierLabel = "Patient ID" }) {
  const [targets, setTargets] = useState({});
  useEffect(() => {
    const root = document.querySelector(".patient-details-neo-menu-dots");
    if (!root) return;
    const sync = () => {
      const avatar = root.querySelector(".patient-details-header .patient-meta .avatar");
      const meta = root.querySelector(".patient-details-header .patient-meta .meta-text");
      const nameNode = meta?.querySelector(".name");
      if (meta) meta.classList.add(styles.meta);
      const pills = [...root.querySelectorAll(".patient-details-header .header-pills .pill")];
      const consultantPill = pills.find(el => el.querySelector(":scope > span:not([data-ipd-identity])")?.textContent.startsWith("Consultant:"));
      const admittedPill = pills.find(el => el.querySelector(":scope > span:not([data-ipd-identity])")?.textContent.startsWith("Admitted on:"));
      [consultantPill, admittedPill].filter(Boolean).forEach(el => el.classList.add(styles.pill));
      if (avatar) avatar.classList.add(styles.avatar);
      setTargets(previous => previous.avatar === avatar && previous.meta === meta && previous.nameNode === nameNode && previous.consultantPill === consultantPill && previous.admittedPill === admittedPill ? previous : { avatar, meta, nameNode, consultantPill, admittedPill });
    };
    const observer = new MutationObserver(sync);
    observer.observe(root, { childList: true, subtree: true });
    sync();
    return () => { observer.disconnect(); [styles.avatar, styles.meta, styles.pill].forEach(cls => root.querySelectorAll(`.${cls}`).forEach(el => el.classList.remove(cls))); };
  }, []);
  const demographics = patientDemographics(gender, age);
  return <>
    {targets.nameNode && demographics && createPortal(<span className={styles.demographics}> ({demographics})</span>, targets.nameNode)}
    {targets.consultantPill && consultant && createPortal(<span data-ipd-identity className={styles.context}><span>Consultant: </span><strong>{consultant}</strong></span>, targets.consultantPill)}
    {targets.admittedPill && admittedOn && createPortal(<span data-ipd-identity className={styles.context}><span>Admitted on: </span><strong>{admittedOn}</strong></span>, targets.admittedPill)}
    {targets.avatar && createPortal(<span className={styles.initials} aria-label={`${name || "Patient"} avatar`}>{patientInitials(name)}</span>, targets.avatar)}
    {targets.meta && identifier && createPortal(<div className={styles.identifier} title={`${identifierLabel}: ${identifier}`}>{identifierLabel}: {identifier}</div>, targets.meta)}
  </>;
}
