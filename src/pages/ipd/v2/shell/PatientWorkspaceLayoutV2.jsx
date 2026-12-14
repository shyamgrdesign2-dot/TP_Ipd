/**
 * PatientWorkspaceLayoutV2 (owner: shell): the v2 patient workspace chrome. Rendered by
 * patientDetails.jsx in place of the remote shared-ui `PatientDetailsLayout` when the IPD UI v2
 * flag is on, with the SAME props (plus the v2-only ones listed below). Legacy mode keeps the
 * remote layout untouched.
 *
 * Parity with the remote layout (pm-storybook-ui src/components/PatientDetails/PatientDetails.jsx):
 *   - Back button calls onRequestClose.
 *   - Identity: name with the ABHA mark when showAbhaLogo && abhaLogoUrl; gender and age; ward /
 *     bed, "Consultant:", "Admitted on:" (each only when present).
 *   - Menu: one entry per item, in order, labelled item.name; the active entry starts from the
 *     first item with isActive (else the first item); selecting sets it active, then calls
 *     onActiveItemChange(item) and onHandleSelect(id). The host remounts the layout (key) to
 *     move the highlight, exactly as with the remote.
 *   - Hero strip: title = item.mainHeading || item.name; contentHeaderActions() when given; the
 *     "Add <title>" CTA (activeItem.ctaClick) when showAddCTA.
 *   - Content: renderContent(activeItem) when given; otherwise the empty state: "Add" + title when
 *     item.showAddOption, item.emptyStateText (or the legacy default text), and the "Add <title>"
 *     CTA (activeItem.ctaClick) when showAddOption.
 *
 * v2-only props (the host passes them only in v2 mode)
 *   identifier, identifierLabel  patient ID shown in the identity facts ("UHID" / "Patient ID")
 *   loading       true while the host would have rendered its spinner (renderLoader)
 *   renderEmpty   () => node, the Write Notes empty state when the host would have used it
 *   contentHeaderTitleSide  () => node, a control drawn right after the hero title (the
 *                 Discharge Summary AI Smart / Written switch); the CTAs stay at the far right
 *
 * Geometry: the shell fills the viewport; the identity bar and hero strip stay put and the
 * content region is the ONE scroll owner, with bottom clearance for the floating glass toolbar
 * (ToolbarActions is position: fixed and rendered by each surface, unchanged).
 */
import React, { useMemo, useState } from "react";
import { Avatar, Button, Header, TPLibraryIcon, Tooltip } from "@dhspl-tatvacare/tesseract-ui";
import { EmptyState, HeroToolsSlot, LoadingSkeleton, ModuleRail, PageHero, PlusGlyph, ScopeRoot } from "../kit";
import { SHELL_ICONS, railIconFor } from "./shellIcons";
import { identityFacts } from "./shellHelpers";
import styles from "./PatientWorkspaceLayoutV2.module.css";

/** Linear icons for the admission chips in the header (validated names, see shellIcons.test.js). */
/** Page-shaped loading shimmer per workspace tab (owner, 07-Dec-2026: never one generic shimmer). */
const SKELETON_BY_TAB = Object.freeze({
  assessment: "document",
  progress: "timeline",
  consultantNotes: "timeline",
  otNotes: "timeline",
  crossReferral: "timeline",
  labResults: "table",
  records: "gallery",
  activityLogs: "list",
  dischargeSummary: "document",
  opd: "list",
  certificate: "gallery",
});

const CHIP_ICONS = Object.freeze({ ward: "hospital-bed", consultant: "stethoscope", admittedOn: "calendar" });

const GENDER_WORDS = { F: "Female", M: "Male", O: "Other" };

/** Second identity line, as the legacy header: "Female, 18Y" (only the parts that exist). */
export function genderAgeLine(gender, age) {
  const g = String(gender || "").trim();
  const word = GENDER_WORDS[g.toUpperCase()] || (g ? g.charAt(0).toUpperCase() + g.slice(1).toLowerCase() : "");
  const raw = String(age || "").trim();
  const a = /^\d+$/.test(raw) ? `${raw}Y` : raw;
  return [word, a && a.toUpperCase() !== "Y" ? a : ""].filter(Boolean).join(", ");
}

/** Remote rule: items.map((it, i) => ({ ...it, isActive: it.isActive ?? i === 0 })), first active. */
export function initialActiveId(items = []) {
  const marked = items.map((it, i) => ({ id: it?.id, isActive: it?.isActive ?? i === 0 }));
  return (marked.find((m) => m.isActive) ?? marked[0])?.id;
}

/** Legacy default empty-state text (remote EmptyState when the item has none). */
export const DEFAULT_EMPTY_TEXT = (
  <>
    <span> such as</span>
    <br />
    <span>Chief complaints, Findings, Vital parameters etc.</span>
  </>
);

export default function PatientWorkspaceLayoutV2({
  items = [],
  onRequestClose,
  renderContent,
  fullName = "",
  gender = "",
  age = "",
  wardBedNumber = "",
  consultant = "",
  admittedOn = "",
  onActiveItemChange,
  showAddCTA = false,
  onHandleSelect = () => {},
  contentHeaderActions = null,
  contentHeaderTitleSide = null,
  showAbhaLogo = false,
  abhaLogoUrl = "",
  identifier,
  identifierLabel = "Patient ID",
  loading = false,
  renderEmpty = null,
}) {
  const [activeId, setActiveId] = useState(() => initialActiveId(items));

  // Same id semantics as the remote (internal state, moved only by a pick or a remount), but the
  // item itself is read from the current props so handlers (ctaClick) and dots are never stale.
  const activeItem = useMemo(() => {
    const found = items.find((m) => m.id === activeId) ?? items[0];
    return found ? { ...found, isActive: true } : undefined;
  }, [items, activeId]);

  const handleSelect = (id) => {
    setActiveId(id);
    onActiveItemChange?.(items.find((m) => m.id === id));
    onHandleSelect?.(id);
  };

  const mainHeading = activeItem?.mainHeading || activeItem?.name;
  const emptyStateText = activeItem?.emptyStateText || "";
  const showAddOption = activeItem?.showAddOption || false;
  const addLabel = `Add ${mainHeading}`;

  const personLine = genderAgeLine(gender, age);
  const facts = identityFacts({ identifier, identifierLabel, wardBedNumber, consultant, admittedOn });
  const headerActions = contentHeaderActions ? contentHeaderActions() : null;
  const headerTitleSide = contentHeaderTitleSide ? contentHeaderTitleSide() : null;

  const chips = facts.filter((f) => f.id !== "identifier");

  const railItems = useMemo(
    () =>
      items.map((it) => ({
        id: it.id,
        label: it.name,
        icon: railIconFor(it.id),
        // Legacy dots: the host's neo-dot classes (showDot) and the remote editable-dot (isEditable).
        signal: Boolean(it.showDot || it.isEditable),
      })),
    [items],
  );

  // On the hero banner the CTA takes the dark surface (white); in the empty state it is solid.
  const addButtonOn = (surface) => (
    <Button
      variant="solid"
      theme="primary"
      surface={surface}
      size="md"
      leftIcon={<PlusGlyph />}
      onClick={activeItem?.ctaClick}
    >
      {addLabel}
    </Button>
  );

  let body;
  if (renderContent) {
    body = renderContent(activeItem);
  } else if (loading) {
    body = <LoadingSkeleton layout={SKELETON_BY_TAB[activeItem?.id] || "document"} label={`Loading ${mainHeading || ""}`.trim()} />;
  } else if (renderEmpty) {
    body = renderEmpty();
  } else {
    body = (
      <EmptyState
        icon={railIconFor(activeItem?.id)}
        title={showAddOption ? addLabel : mainHeading}
        description={emptyStateText || DEFAULT_EMPTY_TEXT}
        action={showAddOption ? addButtonOn("light") : undefined}
      />
    );
  }

  return (
    <ScopeRoot surface="workspace-shell" className={styles.shell}>
      {/* Same DS Header as the IPD home bar: 52px, outline back arrow with its divider. */}
      <Header
        className={styles.header}
        height={52}
        back
        onBack={onRequestClose}
        backIcon={SHELL_ICONS.back}
        backIconVariant="outline"
        logo={fullName ? <Avatar name={fullName} size={36} color="slate" className={styles.avatar} /> : undefined}
        title={
          fullName ? (
            <span className={styles.name}>
              <span className={styles.nameText}>{fullName}</span>
              {showAbhaLogo && abhaLogoUrl ? <img src={abhaLogoUrl} alt="ABHA" className={styles.abha} /> : null}
            </span>
          ) : undefined
        }
        subtitle={personLine ? <span className={styles.idLine}>{personLine}</span> : undefined}
        trailing={
          chips.length ? (
            <div className={styles.chips} role="list" aria-label="Admission">
              {chips.map((fact) => {
                const labelled = fact.id !== "ward";
                const text = labelled ? `${fact.label}: ${fact.value}` : fact.value;
                return (
                  <Tooltip key={fact.id} content={text} side="bottom" whenTruncated>
                    <span role="listitem" className={styles.fact}>
                      <TPLibraryIcon name={CHIP_ICONS[fact.id]} variant="linear" size={16} />
                      <span className={styles.factText}>
                        {labelled ? <span className={styles.factLabel}>{`${fact.label}:`} </span> : null}
                        <span className={styles.factValue}>{fact.value}</span>
                      </span>
                    </span>
                  </Tooltip>
                );
              })}
            </div>
          ) : undefined
        }
      />

      <div className={styles.body}>
        {/* White module rail, same geometry and states as the IPD home rail. */}
        <ModuleRail items={railItems} activeId={activeItem?.id} onSelect={handleSelect} label="Patient workspace sections" />

        <main className={styles.main} data-active-tab={activeItem?.id}>
          {/* Same hero banner as the IPD home pages (InPatients, Discharged Patients ...). */}
          <PageHero title={mainHeading} compact titleSide={headerTitleSide}>
            <HeroToolsSlot />
            {headerActions}
            {showAddCTA ? addButtonOn("dark") : null}
          </PageHero>
          {/* Only the workspace card scrolls; the header and hero banner stay put (owner, 07-Dec-2026). */}
          <div className={styles.card} data-shell-scroll="">
            {body}
          </div>
        </main>
      </div>
    </ScopeRoot>
  );
}
