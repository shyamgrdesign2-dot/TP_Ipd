/**
 * Referral Information, read-only, at the top of the v2 consultant response form (legacy:
 * <ReferralInformationView data={referralInformationData} uniqueId={id} isCollapsible={false} />).
 * Values and the hide rule come from the shared useReferralInformationViewController (owned by
 * crossref-preview). Legacy rendered no edit / cancel actions here (isEditable false,
 * isCollapsible false), and neither does v2.
 *
 *   hidden when no Referred By name, no Referred To name, no department and an empty reason (legacy)
 *   ValueGrid  Referred By (name | speciality), Referred To (name | speciality), Referring Department
 *   Reason for Referral   RichTextView (shown only when not empty, as legacy)
 *   Informed sentence     shown only when Referred By has a name; legacy wording, "visitors" when
 *                         no relation, " on <date>" and " at <time>" only when present
 */
import React from "react";
import { PreviewSection, SectionStack, ValueGrid, ValueItem, PreviewValue, V2_ICONS } from "../../kit";
import { RichTextView } from "../../kit/bridges";
import { isEmptyRichText } from "../../../../../utils/utils";
import useReferralInformationViewController from "../../../crossReferral/useReferralInformationViewController";
import EditorSection from "./EditorSection";
import { editorSectionIcon } from "./editorIcons";
import styles from "./ReferralSummaryV2.module.css";

export const REFERRAL_SUMMARY_TITLE = "Referral Information";

function Person({ name, role }) {
  if (!name) return null;
  return (
    <span className={styles.person}>
      <span className={styles.name}>{name}</span>
      {role ? <span className={styles.role}>{role}</span> : null}
    </span>
  );
}

/** Legacy sentence, as plain parts (bold parts become 500 weight). */
export function informedSentenceParts({ informedByDoctor, informedTo, informedOnDate, informedOnTime }) {
  if (!informedByDoctor?.name) return null;
  return {
    by: informedByDoctor.name,
    to: informedTo || "visitors",
    on: informedOnDate || null,
    at: informedOnTime || null,
  };
}

export default function ReferralSummaryV2({ sectionData, data, uniqueId }) {
  const { referringTo, referringDepartment, reasonForReferral, informedByDoctor, informedTo, informedOnDate, informedOnTime } =
    useReferralInformationViewController({ data, uniqueId, isCollapsible: false });

  if (!informedByDoctor?.name && !referringTo?.name && !referringDepartment && isEmptyRichText(reasonForReferral)) {
    return null;
  }
  const sentence = informedSentenceParts({ informedByDoctor, informedTo, informedOnDate, informedOnTime });

  return (
    <EditorSection id={sectionData?.id || "referralInformation"} title={REFERRAL_SUMMARY_TITLE} icon={editorSectionIcon(sectionData || { id: "referralInformation" })}>
      <SectionStack divider="solid">
        <ValueGrid columns={3}>
          <ValueItem label="Referred By" value={informedByDoctor?.name ? <Person name={informedByDoctor.name} role={informedByDoctor?.speciality} /> : null} />
          <ValueItem label="Referred To" value={referringTo?.name ? <Person name={referringTo.name} role={referringTo?.speciality} /> : null} />
          <ValueItem label="Referring Department" value={referringDepartment || null} />
        </ValueGrid>
        {!isEmptyRichText(reasonForReferral) ? (
          <PreviewSection title="Reason for Referral" icon={V2_ICONS.note}>
            <RichTextView value={reasonForReferral} label="Reason for Referral" />
          </PreviewSection>
        ) : null}
        {sentence ? (
          <PreviewValue>
            <span className={styles.strong}>{sentence.by}</span> informed patient’s <span className={styles.strong}>{sentence.to}</span>{" "}
            regarding the cross reference
            {sentence.on ? (
              <>
                {" "}
                on <span className={styles.strong}>{sentence.on}</span>
              </>
            ) : null}
            {sentence.at ? (
              <>
                {" "}
                at <span className={styles.strong}>{sentence.at}</span>
              </>
            ) : null}
            .
          </PreviewValue>
        ) : null}
      </SectionStack>
    </EditorSection>
  );
}
