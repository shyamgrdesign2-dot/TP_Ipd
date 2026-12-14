/**
 * OtNoteBodyV2: the read-only body of ONE typed OT note (v2). Sections and rows come from
 * otNoteModel.js (legacy read-only rules); this file is presentation only.
 *
 * Card body (owner, 07-Dec-2026, the Progress Notes card body): every section is a section tag
 * with its content right below (SectionStack divider="tags"), no inner boxes, no hairlines. Inner
 * note fields (Operative Findings, Procedure ...) are unboxed SubGroups. Surgery Team members are
 * "Role: Name" facts on one wrapping line (no boxed chips).
 */
import React from "react";
import {
  InlineFacts,
  PreviewSection,
  PreviewValue,
  SectionStack,
  SubGroup,
  ValueGrid,
  ValueItem,
  V2_ICONS,
  sectionIcon,
} from "../../kit";
import { RichTextView } from "../../kit/bridges";
import styles from "./OtNoteBodyV2.module.css";

function SurgeryDetailsSection({ section }) {
  return (
    <PreviewSection title={section.title} icon={sectionIcon("Surgery Details")} data-ot-section="surgeryDetails">
      {section.rows.length ? (
        <ValueGrid columns={3}>
          {section.rows.map((row) => (
            <ValueItem
              key={row.key}
              label={row.label}
              full={row.kind === "rich"}
              value={row.kind === "rich" ? <RichTextView value={row.value} label={row.label} /> : row.value}
            />
          ))}
        </ValueGrid>
      ) : (
        <PreviewValue>{null}</PreviewValue>
      )}
    </PreviewSection>
  );
}

function SurgeryTeamSection({ section }) {
  return (
    <PreviewSection title={section.title} icon={sectionIcon("Surgery Team")} data-ot-section="surgeryTeam">
      {section.members.length ? (
        <ul className={styles.team} aria-label={section.title}>
          {section.members.map((member) => (
            <li className={styles.member} key={member.key}>
              <span className={styles.memberLabel}>{member.label}</span>
              <span className={styles.memberName}>{member.value}</span>
            </li>
          ))}
        </ul>
      ) : (
        <PreviewValue>{null}</PreviewValue>
      )}
    </PreviewSection>
  );
}

/** A section with one line whose label repeats the section title shows the value alone. */
const sameTitle = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();

function NoteItem({ item, hideLabel = false }) {
  if (item.kind === "metrics") {
    return (
      <SubGroup label={hideLabel ? null : item.title}>
        <InlineFacts items={item.facts} />
      </SubGroup>
    );
  }
  if (item.kind === "fact") {
    return hideLabel ? (
      <PreviewValue>{item.value}</PreviewValue>
    ) : (
      <InlineFacts items={[{ id: item.id, label: item.title, value: item.value }]} />
    );
  }
  return (
    <SubGroup label={hideLabel ? null : item.title}>
      <RichTextView value={item.value} label={item.title} />
    </SubGroup>
  );
}

function NotesSection({ section }) {
  const single = section.items.length === 1 && sameTitle(section.items[0].title, section.title);
  return (
    <PreviewSection title={section.title} icon={sectionIcon(section.title, section.key)} data-ot-section={section.key}>
      {section.items.length ? (
        <SectionStack divider="dashed">
          {section.items.map((item) => (
            <NoteItem key={item.id} item={item} hideLabel={single} />
          ))}
        </SectionStack>
      ) : (
        <PreviewValue>{null}</PreviewValue>
      )}
    </PreviewSection>
  );
}

function CustomSection({ section }) {
  return (
    <PreviewSection title={section.title} icon={V2_ICONS.note} data-ot-section="custom">
      <RichTextView value={section.value} label={section.title} />
    </PreviewSection>
  );
}

const RENDERERS = {
  surgeryDetails: SurgeryDetailsSection,
  surgeryTeam: SurgeryTeamSection,
  notes: NotesSection,
  custom: CustomSection,
};

export default function OtNoteBodyV2({ sections = [] }) {
  if (!sections.length) return <PreviewValue>{null}</PreviewValue>;
  return (
    <SectionStack divider="tags">
      {sections.map((section) => {
        const Renderer = RENDERERS[section.kind];
        return Renderer ? <Renderer key={section.key} section={section} /> : null;
      })}
    </SectionStack>
  );
}
