/**
 * HeroTools: puts a page's small tools (the date filter) on the hero banner's action row, left
 * of the CTA, instead of a full-width row inside the card (owner, 09-Dec-2026: a filter alone
 * should not take a whole bar). The shell renders <HeroToolsSlot /> in the hero; a preview wraps
 * its filter in <HeroTools>. State and handlers stay in the preview (React portal). With no slot
 * on the page (tests, a hero without one) the tools render in place, as before.
 */
import React, { useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import styles from "./HeroTools.module.css";

export const HERO_TOOLS_ID = "ipd-v2-hero-tools";

export function HeroToolsSlot() {
  return <span id={HERO_TOOLS_ID} className={styles.slot} data-kit="hero-tools" />;
}

export default function HeroTools({ children, label }) {
  const [target, setTarget] = useState(null);
  useLayoutEffect(() => {
    setTarget(document.getElementById(HERO_TOOLS_ID));
  }, []);
  const content = (
    <div className={styles.tools} role="group" aria-label={label}>
      {children}
    </div>
  );
  return target ? createPortal(content, target) : content;
}
