/**
 * EntryModeButtonV2: the "+ Stylus ..." split button that starts a new entry with the Stylus or
 * the typed form (v2). Same props and choices as legacy EntryModeButton (titles, hints and
 * icons come from the shared entryModeHelpers; "Write" reads "Stylus" per SPEC 18.7). Built on the
 * DS Button split shape (`menu`), owner 07-Dec-2026: Tesseract CTAs only; on the hero banner it
 * takes the dark surface (white CTA).
 *
 * Props: label, onSelect(mode), defaultMode, size ("default" | "small"), showPlus, typeRxLabel,
 * noun, single, typeMeta.
 */
import React, { useCallback, useRef } from "react";
import { Badge, Button, TPLibraryIcon } from "@dhspl-tatvacare/tesseract-ui";
import { PlusGlyph, useSurface } from "../kit";
import { ENTRY_MODES } from "../../tabRx/constants";
import { modeMeta } from "../../tabRx/components/entryModeHelpers";
import { HW_ICONS } from "./handwrittenIcons";
import { stylusCopy } from "./stylusCopy";
import styles from "./EntryModeButtonV2.module.css";

/** Installed-library names for the legacy namespaced choice icons. */
/** Space kept between the opened menu and the viewport's right edge. */
const MENU_GUTTER = 16;

/**
 * The DS split menu opens at the trigger group's left edge and does not flip, so on the hero
 * banner (right side of the page) it ran off-screen on iPad. After it opens, shift it left just
 * enough to keep the gutter. Layout only: the menu, its items and their handlers are the DS ones.
 */
export function keepMenuOnScreen(root, tries = 0, { noWrap = false } = {}) {
  const trigger = root?.querySelector('[data-split-part="trigger"]');
  const menuId = trigger?.getAttribute("aria-controls");
  const menu = menuId ? document.getElementById(menuId) : null;
  if (!menu) {
    // The menu portal can mount a few frames after the click; look again for ~0.5s.
    if (tries < 30) setTimeout(() => keepMenuOnScreen(root, tries + 1, { noWrap }), 16);
    return;
  }
  // Optional: keep each item on one line (the menu is shrink-to-fit at its left edge, so short
  // labels like "Save written" wrapped before the shift).
  if (noWrap) menu.style.whiteSpace = "nowrap";
  const fit = () => {
    const rect = menu.getBoundingClientRect();
    const overflow = rect.right - (window.innerWidth - MENU_GUTTER);
    if (overflow > 0) menu.style.left = `${Math.max(MENU_GUTTER, rect.left - overflow)}px`;
  };
  fit();
  // The DS re-positions the open menu (layout settling, scroll, resize) and writes `left` back;
  // keep the gutter while it is open. fit() only writes when it overflows, so it cannot loop.
  const watch = new MutationObserver(() => {
    if (!menu.isConnected) watch.disconnect();
    else fit();
  });
  watch.observe(menu, { attributes: true, attributeFilter: ["style"] });
  setTimeout(() => watch.disconnect(), 8000);
}

const CHOICE_ICON = {
  [ENTRY_MODES.TAB_RX]: HW_ICONS.pen,
  [ENTRY_MODES.TYPE_RX]: HW_ICONS.type,
};

export default function EntryModeButtonV2({
  label,
  onSelect,
  defaultMode = ENTRY_MODES.TAB_RX,
  size = "default",
  showPlus = true,
  typeRxLabel,
  noun = "Form",
  single = false,
  typeMeta = null,
}) {
  const MODE_META = modeMeta(noun, typeMeta);
  // SPEC 18.7: the handwriting path reads "Stylus" in v2 copy (display only).
  const surface = useSurface();
  const btnSize = size === "small" ? "sm" : "md";
  const rootRef = useRef(null);
  // Runs after the DS sets the menu position on open (two frames: render, then layout).
  const onClickCapture = useCallback(() => {
    // Timers, not animation frames: frames pause in a hidden or background window.
    setTimeout(() => keepMenuOnScreen(rootRef.current), 32);
  }, []);

  const items = [ENTRY_MODES.TAB_RX, ENTRY_MODES.TYPE_RX].map((mode) => {
    const meta = MODE_META[mode];
    const title = stylusCopy(mode === ENTRY_MODES.TYPE_RX && typeRxLabel && !typeMeta?.title ? typeRxLabel : meta.title);
    return {
      id: mode,
      icon: <TPLibraryIcon name={CHOICE_ICON[mode]} variant="linear" size={18} />,
      onClick: () => onSelect(mode),
      label: (
        <span className={styles.choice}>
          <span className={styles.choiceTitle}>
            {title}
            {mode === defaultMode ? (
              <Badge size="sm" variant="soft" color="neutral">
                Default
              </Badge>
            ) : null}
          </span>
          <span className={styles.choiceHint}>{meta.hint}</span>
        </span>
      ),
    };
  });

  return (
    <span
      ref={rootRef}
      className={styles.split}
      data-single={single || undefined}
      data-v2-entry-mode=""
      onClickCapture={single ? undefined : onClickCapture}
    >
      <Button
        variant="solid"
        theme="primary"
        surface={surface}
        size={btnSize}
        className={styles.main}
        leftIcon={showPlus && !single ? <PlusGlyph /> : undefined}
        menu={single ? undefined : items}
        onClick={() => onSelect(defaultMode)}
      >
        {stylusCopy(label)}
      </Button>
    </span>
  );
}
