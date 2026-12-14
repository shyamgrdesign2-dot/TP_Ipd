/**
 * PageHero: the IPD page hero banner (DS HeroBanner), configured exactly like the IPD home pages'
 * IpdPageHeader (presentation/IpdPageHeader.jsx) so v2 screens share their architecture:
 * violet tone, rays + lattice pattern, 18px title, optional info tooltip, CTAs on the right, and a
 * 120px band that the white content card overlaps by 36px.
 *
 * Props: title (node), info (string, optional tooltip beside the title), onBack (optional),
 * compact (bool), children (CTAs, rendered on the dark surface), titleSide (node, optional: a
 * control that sits right after the title on the left, e.g. a view switch; the CTAs stay at the
 * far right. It is drawn in the actions row, not inside the h1, so the heading text stays clean).
 *
 * Title type is the DS HeroBanner default, as in HMS V3: body font (Inter) 18px bold, white.
 * `compact` (patient workspace tabs, owner 07-Dec-2026): one shorter geometry on every tab, CTA or
 * not, so the card never jumps between tabs: a 96px band, the title row (36px CTA line) centred
 * around 30px, and the content card starting at 64px instead of HMS's 84px.
 */
import React from "react";
import { Button, HeroBanner, TPIcon, Tooltip } from "@dhspl-tatvacare/tesseract-ui";
import { SurfaceContext } from "./SurfaceContext";
import styles from "./PageHero.module.css";

export default function PageHero({ title, info, onBack, compact = false, titleSide = null, children }) {
  const actions = React.Children.toArray(children).filter(Boolean);
  const hasSide = Boolean(titleSide);
  return (
    <HeroBanner
      className={styles.hero}
      data-compact={compact || undefined}
      data-title-side={hasSide || undefined}
      size="md"
      tone="violet"
      align="center"
      rays
      pattern
      titleSize="sm"
      title={
        info ? (
          <span className={styles.titleRow}>
            {title}
            <Tooltip content={info} side="bottom">
              <Button
                className={styles.info}
                variant="ghost"
                theme="neutral"
                size="sm"
                aria-label={`About ${title}`}
                icon={<TPIcon name="info-circle" size={18} />}
              />
            </Tooltip>
          </span>
        ) : (
          title
        )
      }
      showBackButton={Boolean(onBack)}
      onBack={onBack}
      actions={
        hasSide
          ? [
              <SurfaceContext.Provider value="dark" key="actions">
                <div className={styles.actions} data-has-side="">
                  <div className={styles.titleSide}>{titleSide}</div>
                  {actions.length ? <div className={styles.actionsEnd}>{actions}</div> : null}
                </div>
              </SurfaceContext.Provider>,
            ]
          : actions.length
            ? [
                <SurfaceContext.Provider value="dark" key="actions">
                  <div className={styles.actions}>{actions}</div>
                </SurfaceContext.Provider>,
              ]
            : undefined
      }
    />
  );
}
