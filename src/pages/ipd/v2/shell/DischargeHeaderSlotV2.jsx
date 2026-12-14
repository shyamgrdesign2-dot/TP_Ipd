/**
 * DischargeHeaderSlotV2 (owner: shell): the v2 discharge summary header slot in the workspace
 * hero strip. Rebuild of patientDetails.jsx renderDischargeSummarySharedHeaderSlot (which joins
 * renderDischargeSummaryHeaderActions and renderDischargeSummaryHeaderCTA) on Tesseract.
 *
 * Every condition is the legacy one; every handler is the host's (passed in, never re-built):
 *   - version picker (carries the status): hidden when versionsNotFound or there are no versions.
 *     Versions sorted latest first; value = the latest version; selecting calls onVersionSelect
 *     with the version (the DS Dropdown fires on every pick, like antd onSelect, so re-picking
 *     the latest approved version still opens its preview).
 *   - CTA group: hidden when versionsNotFound or when there is neither a primary action nor an
 *     overflow action. Primary button shows loading and is disabled while submitting.
 *   - overflow (legacy antd Dropdown, "More actions"): same items and handlers; destructive
 *     items (Revoke Approval, Cancel Discharge) are listed last in red. Each still opens the
 *     host's reason modal (unchanged), which is the confirmation step.
 *   - leading (Write Notes on): the host's DischargeViewSwitch, unchanged, drawn first. With
 *     Write Notes on, legacy showed the version / CTA slot only in the Smart view; the host passes
 *     showSlot=false for the Written view, so only the switch renders.
 *   - the whole slot renders nothing when every part is hidden.
 *
 * Props
 *   leading      node, drawn before the slot (the Written / Smart switch)
 *   showSlot     boolean, default true; false hides the version / status / CTA parts
 *   versions, versionsLoading, versionsNotFound, latestVersion, onVersionSelect
 *   displayStatus, isDischarged, statusLabelFor(status, isDischarged)
 *   statusColorFor(...) is still accepted from the host but unused: the status is text now
 *   primaryAction { label, onClick } | null, primaryLoading boolean
 *   moreActions [{ key, label, onClick }]
 *
 * On the violet hero banner (owner 07-Dec-2026) the row reads as one 36px line: the CTA is the DS
 * dark-surface Button (white, from kit useSurface), and the version picker and kebab take a
 * frosted translucent treatment from the CSS Module. No separate status tag (owner): the status
 * is inside the version picker: "v1" then the status as a small tag on the trigger (the legacy badge's status for the
 * selected version) and each option with its own status. Values, order and onVersionSelect are
 * unchanged. Behaviour is unchanged.
 *
 * Title side (owner 07-Dec-2026): the host renders this slot a second time with only `leading`
 * (the unchanged DischargeViewSwitch) and showSlot=false as the PageHero titleSide, so the switch
 * sits right after "Discharge Summary" on the same frosted treatment while the version picker,
 * CTA and kebab stay at the far right.
 */
import React from "react";
import { Button, Dropdown } from "@dhspl-tatvacare/tesseract-ui";
import { OverflowMenu, useSurface } from "../kit";
import { toOverflowItems } from "./shellHelpers";
import styles from "./DischargeHeaderSlotV2.module.css";

// Status tag tone from the legacy status label (display only).
const statusTone = (status) => {
  const text = String(status || "").toLowerCase();
  if (/revok|cancel|reject/.test(text)) return "error";
  if (/pending/.test(text)) return "info";
  if (/approved|discharged|final/.test(text)) return "success";
  if (/draft/.test(text)) return "warning";
  return "neutral";
};

export default function DischargeHeaderSlotV2({
  leading = null,
  showSlot = true,
  versions,
  versionsLoading = false,
  versionsNotFound = false,
  latestVersion,
  onVersionSelect,
  displayStatus,
  isDischarged = false,
  statusLabelFor = (status) => status,
  primaryAction = null,
  primaryLoading = false,
  moreActions = [],
}) {
  const surface = useSurface();
  const showMeta = showSlot && !(versionsNotFound || !versions?.length);
  const hasPrimary = !!primaryAction;
  const hasMore = moreActions.length > 0;
  const showCta = showSlot && !versionsNotFound && (hasPrimary || hasMore);
  if (!leading && !showMeta && !showCta) return null;

  const sortedVersions = showMeta
    ? [...(versions || [])].sort((a, b) => Number(b.version) - Number(a.version))
    : [];
  const statusLabel = statusLabelFor(displayStatus, isDischarged);
  // "v1" then the status as a small tag (owner, 09-Dec-2026). The " · " stays in the text for
  // screen readers (visually hidden), so the accessible name is still "v1 · Draft".
  const versionLabel = (item) => {
    const status = item.version === latestVersion ? statusLabel : statusLabelFor(item.status);
    if (!status) return `v${item.version}`;
    return (
      <span className={styles.versionLabel}>
        <span>{`v${item.version}`}</span>
        <span className={styles.srOnly}> · </span>
        <span className={styles.statusTag} data-tone={statusTone(status)}>
          {status}
        </span>
      </span>
    );
  };

  return (
    <div className={styles.slot} data-shell="ds-header-slot" data-surface={surface}>
      {leading ? <div className={styles.leading}>{leading}</div> : null}
      {showMeta ? (
        <div className={styles.meta}>
          <div className={styles.version}>
            <Dropdown
              ariaLabel="Select version"
              placeholder="Select version"
              options={sortedVersions.map((item) => ({
                value: item.version,
                label: versionLabel(item),
              }))}
              twoLine={false}
              withIcons={false}
              value={latestVersion}
              onChange={(version) => onVersionSelect?.(version)}
              loading={versionsLoading}
              width="auto"
            />
          </div>
        </div>
      ) : null}
      {showCta ? (
        <div className={styles.cta}>
          {hasPrimary ? (
            <Button
              variant="solid"
              theme="primary"
              surface={surface}
              size="sm"
              className={styles.primary}
              onClick={primaryAction.onClick}
              loading={primaryLoading}
              disabled={primaryLoading}
            >
              {primaryAction.label}
            </Button>
          ) : null}
          {hasMore ? <OverflowMenu items={toOverflowItems(moreActions)} label="More actions" /> : null}
        </div>
      ) : null}
    </div>
  );
}

