import React from "react";
import { createPortal } from "react-dom";
import {
  Button,
  SegmentedControl,
  TesseractThemeProvider,
  TPLibraryIcon,
  Tooltip,
} from "@dhspl-tatvacare/tesseract-ui";
import "@dhspl-tatvacare/tesseract-ui/styles.css";
import LegacyDigitalPreview from "./LegacyDigitalPreview";
import { createRemoteComponent } from "../../../../shared/remoteComponents";
import TabRxAuthorStrip from "./TabRxAuthorStrip";
import PeriodTitle from "./PeriodTitle";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "./TpMenu";
import DismissOnClickTooltip from "./DismissOnClickTooltip";
import useWrittenViewController from "./useWrittenViewController";
import useTabRxEntryCardController, { VIEWS } from "./useTabRxEntryCardController";
import "./TabRxEntryCard.scss";
import "./TabRxCardFooter.scss";
import ToolbarActions from "../../components/ToolbarActions/ToolbarActions";

// Shared IPD "Filled By" card (same one the typed / digital assessment uses).
const FilledByCard = createRemoteComponent("FilledByCard");

// Written: the handwritten pages on a neutral surface, fitted to show one whole
// page by default, with zoom, a page counter and an expand-to-window action.
// `expandable` false hides the expand / collapse control (e.g. on the review page).
export const WrittenView = ({ pageCount, urls = [], expandable = true }) => {
  const {
    viewportRef,
    rootEl,
    setRootEl,
    setZoom,
    page,
    isFull,
    coarse,
    zoomRef,
    targetZoomRef,
    zoomAnchorRef,
    setRatios,
    toggleFull,
    pageWidthFor,
    onScroll,
  } = useWrittenViewController({ pageCount, urls });

  if (!pageCount) {
    return <div className="tabrx-written__empty">No handwritten pages on this entry.</div>;
  }

  const ctlSize = coarse ? "md" : "sm";
  const iconSize = coarse ? 20 : 18;
  const portalContainer = isFull && rootEl ? rootEl : undefined;
  const iconBtn = (label, icon, onClick, { disabled = false, className } = {}) => (
    <Tooltip content={label} side="bottom" portalContainer={portalContainer}>
      <Button
        variant="ghost"
        theme="neutral"
        size={ctlSize}
        className={className}
        aria-label={label}
        disabled={disabled}
        icon={icon}
        onClick={onClick}
      />
    </Tooltip>
  );

  const viewer = (
    <div
      ref={setRootEl}
      className={`tabrx-written tabrx-viewer ${isFull ? "is-expanded" : ""}`}
      role={isFull ? "dialog" : undefined}
      aria-modal={isFull ? true : undefined}
      aria-label={isFull ? "Handwritten pages" : undefined}
    >
      <div
        className="tabrx-viewer__scroll"
        ref={viewportRef}
        // Focusable so keyboard users can scroll the pages; named for screen readers.
        tabIndex={0}
        role="region"
        aria-label={`Handwritten pages, page ${page} of ${pageCount}`}
        onScroll={onScroll}
        onDoubleClick={() => {
          const next = zoomRef.current === 1 ? 2 : 1;
          targetZoomRef.current = next;
          zoomAnchorRef.current = null;
          setZoom(next);
        }}
      >
        {urls.map((url, i) => (
          <figure key={url} className="tabrx-viewer__page" style={{ width: pageWidthFor(url) }}>
            <img
              src={url}
              alt={`Handwritten page ${i + 1}`}
              draggable={false}
              onLoad={(e) => {
                const { naturalWidth: w, naturalHeight: h } = e.currentTarget;
                if (w && h) setRatios((prev) => (prev[url] === h / w ? prev : { ...prev, [url]: h / w }));
              }}
            />
          </figure>
        ))}
      </div>
      {expandable && (
        <TesseractThemeProvider colorScheme="light">
          <div className={`tabrx-written__float ${coarse ? "is-touch" : ""}`}>
            {iconBtn(
              isFull ? "Close (Esc)" : "Expand",
              <TPLibraryIcon name={isFull ? "close" : "expand-full"} variant="linear" size={iconSize} />,
              toggleFull,
              { className: "tabrx-viewer__toggle" }
            )}
          </div>
        </TesseractThemeProvider>
      )}
      {/* Page position, quietly at the bottom (like a PDF reader). */}
      <span className="tabrx-viewer__pageno" aria-hidden="true">
        {page} of {pageCount}
      </span>
    </div>
  );

  if (!isFull) return viewer;
  // Expanded: move the viewer to <body> so it sits above the page chrome, and keep
  // the card body's space with a quiet placeholder.
  return (
    <>
      <div className="tabrx-written tabrx-viewer tabrx-written--placeholder" />
      {createPortal(viewer, document.body)}
    </>
  );
};

// A handwritten entry and its digitized version. Digitized content only exists once
// it has been digitized and saved on the review page; until then the Digital tab
// offers a single "Digitize" action.
const TabRxEntryCard = (props) => {
  const {
    entry,
    showTitle,
    digitalFallback,
    digitalFallbackAuthor,
    fillPage,
    fillViewport,
    floatingToolbar,
    periodHeader,
    actionsInFooter,
    outputOnDateRow,
    showAuthorDate,
    canEdit,
    canDelete,
    onDigitize,
    lockedReason,
    cardRef,
    headBtnSize,
    confirmDialog,
    pageHeight,
    urls,
    isDigitized,
    activeView,
    setActiveView,
    form,
    entryLabel,
    onDigital,
    exporting,
    handlePrint,
    handleDownload,
    editAction,
    handleDelete,
    author,
    floatingToolbarModel,
    tipSide,
    editLabel,
    canDigitize,
    onRepeat,
  } = useTabRxEntryCardController(props);

  const renderDigital = () => {
    if (isDigitized) {
      return (
        <div className="tabrx-legacy">
          <LegacyDigitalPreview entry={entry} />
        </div>
      );
    }
    if (digitalFallback) {
      return (
        <div className={digitalFallbackAuthor ? "tabrx-legacy" : undefined}>{digitalFallback}</div>
      );
    }
    return (
      <div className={`tabrx-digital__state ${urls.length ? "has-preview" : ""}`}>
        {urls.length > 0 && (
          // The handwriting itself, blurred behind the prompt: a hint of what will
          // become the digital form.
          <div className="tabrx-dp__backdrop" aria-hidden="true">
            {urls.map((url) => (
              <img key={url} src={url} alt="" />
            ))}
          </div>
        )}
        <TesseractThemeProvider colorScheme="light">
          <div className="tabrx-dp__glass">
            <span className="tabrx-dp__icon">
              <TPLibraryIcon name="magicpen" variant="linear" size={28} />
            </span>
            <div className="tabrx-dp__title">This {entryLabel} is not digitized yet</div>
            <p className="tabrx-dp__hint">
              {lockedReason && !onDigitize ? `${lockedReason}. ` : ""}
              {onDigitize
                ? `${urls.length ? "It exists only as handwriting for now. " : ""}Digitize it to see it as a structured digital form you can read and print.`
                : urls.length
                  ? "Only the handwritten version is available. See the Written tab."
                  : "There is nothing to show on this entry yet."}
            </p>
            {onDigitize && (
              <Button
                variant="solid"
                theme="primary"
                size="lg"
                className="tabrx-ai-btn tabrx-ai-btn--solid"
                leftIcon={<TPLibraryIcon name="magicpen" variant="linear" size={20} />}
                onClick={() => onDigitize(entry)}
              >
                Digitize {entryLabel}
              </Button>
            )}
          </div>
        </TesseractThemeProvider>
      </div>
    );
  };

  // Floating toolbar (single-form pages): the switch leads; the actions follow
  // whatever the page is showing.
  const renderFloatingToolbar = () => {
    const toggle = (
      <TesseractThemeProvider colorScheme="light">
        <SegmentedControl
          size="sm"
          theme="neutral"
          radius={10}
          className="tabrx-card__mode tabrx-card__mode--floating"
          aria-label="Preview mode"
          value={activeView}
          onValueChange={setActiveView}
          options={[
            { value: VIEWS.WRITTEN, label: "Written" },
            { value: VIEWS.DIGITAL, label: "Digital" },
          ]}
        />
      </TesseractThemeProvider>
    );
    const { props: toolbarProps, digitizeLead } = floatingToolbarModel();
    let leadingExtra = null;
    if (digitizeLead) {
        leadingExtra = (
          <TesseractThemeProvider colorScheme="light">
            <Button
              variant="tonal"
              theme="primary"
              size="sm"
              className="tabrx-ai-btn"
              leftIcon={<TPLibraryIcon name="magicpen" variant="linear" size={18} />}
              onClick={() => onDigitize(entry)}
            >
              Digitize
            </Button>
          </TesseractThemeProvider>
        );
    }
    return (
      <div className="ipd-toolbar-edit-custom-print-download tabrx-floating-toolbar">
        <ToolbarActions
          leading={
            leadingExtra ? (
              <div className="tabrx-floating-leading">
                {toggle}
                {leadingExtra}
              </div>
            ) : (
              toggle
            )
          }
          {...toolbarProps}
        />
      </div>
    );
  };

  // Card actions (header, or footer for timeline cards). Footer tooltips open upward.
  const actionButtons = (
    <>
            {!onDigital && !isDigitized && onDigitize && (
              <Button
                variant="tonal"
                theme="primary"
                size={headBtnSize}
                className="tabrx-ai-btn"
                leftIcon={<TPLibraryIcon name="magicpen" variant="linear" size={18} />}
                onClick={() => onDigitize(entry)}
              >
                Digitize
              </Button>
            )}
            {lockedReason && !(canEdit && editAction) && (!onDigital || isDigitized) && (
              // Locked (e.g. past the edit window): say why instead of hiding Edit.
              <Tooltip content={lockedReason} side={tipSide}>
                <span className="tabrx-card__tip-wrap">
                  <Button
                    variant="tonal"
                    theme="primary"
                    size={headBtnSize}
                    aria-label={lockedReason}
                    disabled
                    icon={<TPLibraryIcon name="edit" variant="bulk" size={18} />}
                  />
                </span>
              </Tooltip>
            )}
            {canEdit && editAction && (
              <Tooltip content={onDigital ? "Edit digital" : "Edit written"} side={tipSide}>
                <Button
                  variant="tonal"
                  theme="primary"
                  size={headBtnSize}
                  aria-label={onDigital ? "Edit digital" : "Edit written"}
                  icon={<TPLibraryIcon name="edit" variant="bulk" size={18} />}
                  onClick={editAction}
                />
              </Tooltip>
            )}
            {onRepeat && (
              <Tooltip content="Repeat" side={tipSide}>
                <Button
                  variant="tonal"
                  theme="primary"
                  size={headBtnSize}
                  aria-label="Repeat"
                  icon={<TPLibraryIcon name="repeat-arrow" variant="linear" size={18} />}
                  onClick={() => onRepeat(entry, { withDigital: onDigital && isDigitized })}
                />
              </Tooltip>
            )}
            {!outputOnDateRow && (
              <DismissOnClickTooltip
                content="Print"
                side={tipSide}
                disabled={exporting}
              >
                <Button
                  variant="tonal"
                  theme="primary"
                  size={headBtnSize}
                  aria-label="Print"
                  loading={exporting}
                  disabled={exporting}
                  icon={<TPLibraryIcon name="printer" variant="bulk" size={18} />}
                  onClick={handlePrint}
                />
              </DismissOnClickTooltip>
            )}
            {(!outputOnDateRow || canDelete) && (
            <Menu>
              <Tooltip content="More actions" side={tipSide}>
                <MenuTrigger asChild>
                  <Button
                    variant="tonal"
                    theme="primary"
                    size={headBtnSize}
                    aria-label="More actions"
                    icon={<TPLibraryIcon name="3-dots-more" corner="straight" variant="bold" size={18} />}
                  />
                </MenuTrigger>
              </Tooltip>
              <MenuContent side={tipSide} align="end">
                {!outputOnDateRow && (
                  <MenuItem disabled={exporting} onSelect={handleDownload}>
                    Download handwritten PDF
                  </MenuItem>
                )}
                {canDelete && (
                  <>
                    {!outputOnDateRow && <div className="tp-menu__divider" aria-hidden="true" />}
                    <MenuItem danger onSelect={handleDelete}>
                      Delete
                    </MenuItem>
                  </>
                )}
              </MenuContent>
            </Menu>
            )}
    </>
  );

  // Timeline footer: Edit + Print outside; Digitize / Repeat / Download / Delete in More.
  let editBtn = null;
  if (canEdit && editAction) {
    editBtn = (
      <Tooltip content={editLabel} side="top">
        <Button
          variant="tonal"
          theme="primary"
          size={headBtnSize}
          aria-label={editLabel}
          icon={<TPLibraryIcon name="edit" variant="bulk" size={18} />}
          onClick={editAction}
        />
      </Tooltip>
    );
  } else if (lockedReason && (!onDigital || isDigitized)) {
    editBtn = (
      <Tooltip content={lockedReason} side="top">
        <span className="tabrx-card__tip-wrap">
          <Button
            variant="tonal"
            theme="neutral"
            size={headBtnSize}
            aria-label={lockedReason}
            disabled
            icon={<TPLibraryIcon name="edit" variant="bulk" size={18} />}
          />
        </span>
      </Tooltip>
    );
  }


  const footerBar = (
    <div className="tabrx-card__actionbar">
      <div className="tabrx-card__actionbar-icons">
        {editBtn}
        <DismissOnClickTooltip content="Print" side="top" disabled={exporting}>
          <Button
            variant="tonal"
            theme="primary"
            size={headBtnSize}
            aria-label="Print"
            loading={exporting}
            disabled={exporting}
            icon={<TPLibraryIcon name="printer" variant="bulk" size={18} />}
            onClick={handlePrint}
          />
        </DismissOnClickTooltip>
        <Menu>
          <Tooltip content="More actions" side="top">
            <MenuTrigger asChild>
              <Button
                variant="tonal"
                theme="primary"
                size={headBtnSize}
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
            {canDigitize && (
              <MenuItem onSelect={() => onDigitize(entry)}>Digitize</MenuItem>
            )}
            {onRepeat && (
              <MenuItem
                onSelect={() =>
                  onRepeat(entry, {
                    withDigital: onDigital && isDigitized,
                  })
                }
              >
                Repeat
              </MenuItem>
            )}
            <MenuItem disabled={exporting} onSelect={handleDownload}>
              {onDigital ? "Download PDF" : "Download handwritten PDF"}
            </MenuItem>
            {canDelete && (
              <>
                <div className="tp-menu__divider" aria-hidden="true" />
                <MenuItem danger onSelect={handleDelete}>
                  Delete
                </MenuItem>
              </>
            )}
          </MenuContent>
        </Menu>
      </div>
    </div>
  );

  const modeSwitch = (
    <SegmentedControl
      size="sm"
      theme="primary"
      radius={10}
      className="tabrx-card__mode"
      aria-label="Preview mode"
      value={activeView}
      onValueChange={setActiveView}
      options={[
        { value: VIEWS.WRITTEN, label: "Written" },
        { value: VIEWS.DIGITAL, label: "Digital" },
      ]}
    />
  );

  return (
    <div
      ref={cardRef}
      className={`tabrx-card ${fillPage || fillViewport ? "tabrx-card--fill" : ""} ${
        fillViewport && !fillPage ? "tabrx-card--fill-viewport" : ""
      } ${floatingToolbar ? "tabrx-card--bare" : ""} ${periodHeader ? "tabrx-card--period" : ""}`}
      style={fillPage && pageHeight ? { height: pageHeight } : undefined}
    >
      {!floatingToolbar && (
        <>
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
              {modeSwitch}
              {showTitle && <span className="tabrx-card__title">{form?.entryLabel}</span>}
            </div>
          )}
          {!actionsInFooter && <div className="tabrx-card__head-right">{actionButtons}</div>}
          {actionsInFooter && periodHeader && <div className="tabrx-card__head-right">{modeSwitch}</div>}
        </div>
        {periodHeader && !actionsInFooter && <div className="tabrx-card__switch-row">{modeSwitch}</div>}
      </TesseractThemeProvider>
        </>
      )}

      {floatingToolbar && !onDigital && (
        // Admission Assessment, Written: the same Filled By / Created At card the
        // Digital (assessment) view shows at its top.
        <div className="tabrx-assess-filled">
          <FilledByCard
            showBeing={false}
            filledBy={entry.createdBy?.name || ""}
            filledOnText="Created At:"
            role={entry.createdBy?.role || ""}
            showFilledOnDate
            selectedDate={entry.entryDate || entry.createdAt}
            selectedTime={entry.entryDate || entry.createdAt}
          />
        </div>
      )}
      <div className={`tabrx-card__content ${onDigital ? "" : "is-written"}`}>
        {onDigital ? (
          renderDigital()
        ) : (
          <WrittenView key={entry.id} pageCount={urls.length} urls={urls} />
        )}
      </div>

      {author && !actionsInFooter && (
        <TabRxAuthorStrip name={author.name} role={author.role} at={author.at} showDate={showAuthorDate} />
      )}
      {!floatingToolbar && actionsInFooter && (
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


      {confirmDialog}

      {floatingToolbar && renderFloatingToolbar()}
    </div>
  );
};

export default TabRxEntryCard;
