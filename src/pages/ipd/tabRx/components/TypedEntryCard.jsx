import React, { useRef, useState } from "react";
import {
  Button,
  TesseractThemeProvider,
  TPLibraryIcon,
  Tooltip,
} from "@dhspl-tatvacare/tesseract-ui";
import "@dhspl-tatvacare/tesseract-ui/styles.css";
import TabRxAuthorStrip from "./TabRxAuthorStrip";
import PeriodTitle from "./PeriodTitle";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "./TpMenu";
import DismissOnClickTooltip from "./DismissOnClickTooltip";
import toast from "./tabRxToast";
import "./TabRxEntryCard.scss";
import "./TabRxCardFooter.scss";

const isCoarsePointer = () =>
  typeof window !== "undefined" && !!window.matchMedia?.("(pointer: coarse)").matches;

// Subtle neutral marker for an entry that was typed (not handwritten). Used in the
// typed card header and in the floating toolbar of a typed Admission Assessment,
// where a written entry would show the Written | Digital switch.
export const TypedTag = ({ label = "Typed", floating = false, icon = "essential:type-text-square" }) => (
  <span className={`tabrx-typed-tag ${floating ? "tabrx-typed-tag--floating" : ""}`}>
    <TPLibraryIcon name={icon} variant="linear" size={floating ? 18 : 16} />
    {label}
  </span>
);

// A typed (Type Notes) timeline entry in the same card shell as a written entry:
// same header actions, the legacy readable card inside, and the one-line author
// strip at the bottom. In place of the Written | Digital switch it carries a quiet
// "Typed" tag, since there is no handwriting to switch to.
const TypedEntryCard = ({
  children,
  author = null, // { name, role, at }
  onEdit = null,
  editLabel = "Edit",
  onPrint = null,
  onDownload = null,
  // Why editing is unavailable (e.g. the 24 hour window); shown on a disabled edit icon.
  lockReason = null,
  typedLabel = "Typed",
  // Progress notes: { period, at }, the header reads like the legacy card and the
  // Typed tag sits in the row below it (where written notes have their switch).
  periodHeader = null,
  // Timeline cards (Progress, Consultant): the Typed tag on top, the actions in the
  // footer next to the author, like the written cards. Typed entries have no
  // Repeat: the typed forms only open an existing note for editing.
  actionsInFooter = false,
  // Header mode: Download as its own icon next to Print instead of under More.
  downloadInline = false,
  // The bottom author line shows the date; off where the timeline row already does.
  showAuthorDate = true,
}) => {
  const [coarse] = useState(isCoarsePointer);
  const size = coarse ? "md" : "sm";
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  const run = async (fn, errorMessage) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      toast.error(errorMessage);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const tipSide = actionsInFooter ? "top" : "bottom";
  const actions = (
    <>
            {onEdit ? (
              <Tooltip content={editLabel} side={tipSide}>
                <Button
                  variant="tonal"
                  theme="primary"
                  size={size}
                  aria-label={editLabel}
                  icon={<TPLibraryIcon name="edit" variant="bulk" size={18} />}
                  onClick={onEdit}
                />
              </Tooltip>
            ) : (
              lockReason && (
                <Tooltip content={lockReason} side={tipSide}>
                  <span className="tabrx-card__tip-wrap">
                    <Button
                      variant="tonal"
                      theme="primary"
                      size={size}
                      aria-label={lockReason}
                      disabled
                      icon={<TPLibraryIcon name="edit" variant="bulk" size={18} />}
                    />
                  </span>
                </Tooltip>
              )
            )}
            {onPrint && (
              <DismissOnClickTooltip
                content="Print"
                side={tipSide}
                disabled={busy}
              >
                <Button
                  variant="tonal"
                  theme="primary"
                  size={size}
                  aria-label="Print"
                  loading={busy}
                  disabled={busy}
                  icon={<TPLibraryIcon name="printer" variant="bulk" size={18} />}
                  onClick={() =>
                    run(onPrint, "Could not open the print view. Try again.")
                  }
                />
              </DismissOnClickTooltip>
            )}
            {onDownload && downloadInline && (
              <Tooltip content="Download PDF" side={tipSide}>
                <Button
                  variant="tonal"
                  theme="primary"
                  size={size}
                  aria-label="Download PDF"
                  loading={busy}
                  disabled={busy}
                  icon={<TPLibraryIcon name="document-download" variant="bulk" size={18} />}
                  onClick={() => run(onDownload, "Could not create the PDF. Try again.")}
                />
              </Tooltip>
            )}
            {onDownload && !downloadInline && (
              <Menu>
                <Tooltip content="More actions" side={tipSide}>
                  <MenuTrigger asChild>
                    <Button
                      variant="tonal"
                      theme="primary"
                      size={size}
                      aria-label="More actions"
                      icon={<TPLibraryIcon name="3-dots-more" corner="straight" variant="bold" size={18} />}
                    />
                  </MenuTrigger>
                </Tooltip>
                <MenuContent side={tipSide} align="end">
                  <MenuItem
                    disabled={busy}
                    onSelect={() => run(onDownload, "Could not create the PDF. Try again.")}
                  >
                    Download PDF
                  </MenuItem>
                </MenuContent>
              </Menu>
            )}
    </>
  );

  // Timeline footer: Edit + Print outside; Download in More.
  const footerBar = (
    <div className="tabrx-card__actionbar">
      <div className="tabrx-card__actionbar-icons">
        {onEdit ? (
          <Tooltip content={editLabel || "Edit"} side="top">
            <Button
              variant="tonal"
              theme="primary"
              size={size}
              aria-label={editLabel}
              icon={<TPLibraryIcon name="edit" variant="bulk" size={18} />}
              onClick={onEdit}
            />
          </Tooltip>
        ) : (
          lockReason && (
            <Tooltip content={lockReason} side="top">
              <span className="tabrx-card__tip-wrap">
                <Button
                  variant="tonal"
                  theme="neutral"
                  size={size}
                  aria-label={lockReason}
                  disabled
                  icon={<TPLibraryIcon name="edit" variant="bulk" size={18} />}
                />
              </span>
            </Tooltip>
          )
        )}
        {onPrint && (
          <DismissOnClickTooltip content="Print" side="top" disabled={busy}>
            <Button
              variant="tonal"
              theme="primary"
              size={size}
              aria-label="Print"
              loading={busy}
              disabled={busy}
              icon={<TPLibraryIcon name="printer" variant="bulk" size={18} />}
              onClick={() =>
                run(onPrint, "Could not open the print view. Try again.")
              }
            />
          </DismissOnClickTooltip>
        )}
        {onDownload && (
          <Menu>
            <Tooltip content="More actions" side="top">
              <MenuTrigger asChild>
                <Button
                  variant="tonal"
                  theme="primary"
                  size={size}
                  aria-label="More actions"
                  icon={
                    <TPLibraryIcon
                      name="3-dots-more"
                      corner="straight"
                      variant="bold"
                      size={18}
                    />
                  }
                />
              </MenuTrigger>
            </Tooltip>
            <MenuContent side="top" align="end">
              <MenuItem
                disabled={busy}
                onSelect={() =>
                  run(onDownload, "Could not create the PDF. Try again.")
                }
              >
                Download PDF
              </MenuItem>
            </MenuContent>
          </Menu>
        )}
      </div>
    </div>
  );

  return (
    <div
      className={`tabrx-card tabrx-card--fill tabrx-card--fill-viewport tabrx-card--typed ${
        periodHeader ? "tabrx-card--period" : ""
      }`}
    >
      <TesseractThemeProvider colorScheme="light">
        <div
          className={`tabrx-card__head ${
            periodHeader ? "tabrx-card__head--period progress-notes-card__header" : ""
          }`}
        >
          {periodHeader ? (
            <PeriodTitle period={periodHeader.period} at={periodHeader.at} />
          ) : (
            <div className="tabrx-card__head-left">
              <TypedTag label={typedLabel} />
            </div>
          )}
          {actionsInFooter ? (
            periodHeader && (
              <div className="tabrx-card__head-right">
                <TypedTag label={typedLabel} />
              </div>
            )
          ) : (
            <div className="tabrx-card__head-right">{actions}</div>
          )}
        </div>
        {periodHeader && !actionsInFooter && (
          <div className="tabrx-card__switch-row">
            <TypedTag label={typedLabel} />
          </div>
        )}
      </TesseractThemeProvider>

      <div className="tabrx-card__content">
        <div className="tabrx-legacy">{children}</div>
      </div>

      {!actionsInFooter && author && (author.name || (showAuthorDate && author.at)) && (
        <TabRxAuthorStrip name={author.name} role={author.role} at={author.at} showDate={showAuthorDate} />
      )}
      {actionsInFooter && (
        <TesseractThemeProvider colorScheme="light">
          <div className="tabrx-card__foot">
            {author && author.name ? (
              // Who wrote it (the time is already in the header).
              <TabRxAuthorStrip compact showDate={false} name={author.name} role={author.role} />
            ) : (
              <span />
            )}
            {footerBar}
          </div>
        </TesseractThemeProvider>
      )}
    </div>
  );
};

export default TypedEntryCard;
